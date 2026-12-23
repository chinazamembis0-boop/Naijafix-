-- Ewizzy: Require approved rider verification before claiming a parcel-dispatch booking
-- Additive security hardening only. No tables, columns, policies, or other
-- functions are dropped, renamed, or repurposed.
--
-- claim_dispatch_booking() previously required only an active and available
-- rider record. This migration adds a server-side check that the calling
-- rider also has an approved rider_verifications record (status = 'approved').
-- Pending, rejected, and missing verification records are rejected before the
-- booking is assigned.
--
-- The atomic conditional UPDATE (single row, concurrency-safe claiming) and
-- every existing argument, return type, permission, security-definer setting,
-- and search_path are preserved unchanged. profiles.role is not checked, so a
-- provider-plus-rider account (profiles.role = 'provider') that has a valid
-- rider record and an approved verification can still claim dispatch bookings.

create or replace function public.claim_dispatch_booking(p_booking_id bigint)
returns public.dispatch_bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rider public.riders%rowtype;
  v_booking public.dispatch_bookings%rowtype;
begin
  if p_booking_id is null then
    raise exception 'booking_id is required' using errcode = '22023';
  end if;

  select r.*
    into v_rider
    from public.riders r
   where r.user_id = auth.uid()
     and r.active = true
   limit 1;

  if not found then
    raise exception 'You are not an active Ewizzy rider' using errcode = '42501';
  end if;

  if not v_rider.available then
    raise exception 'Go online before accepting a dispatch' using errcode = '42501';
  end if;

  -- Require an approved rider verification before assigning a dispatch booking.
  -- Pending, rejected, and missing verification records are all rejected here.
  if not public.rider_is_verified() then
    raise exception
      'Your Ewizzy rider account is pending verification. You can receive dispatch bookings once an admin approves it.'
      using errcode = '42501';
  end if;

  -- Atomic conditional claim. Exactly one concurrent caller can win.
  update public.dispatch_bookings o
     set rider_id = v_rider.id,
         status = 'accepted',
         accepted_at = now(),
         updated_at = now()
   where o.id = p_booking_id
     and o.status in ('pending', 'searching_for_rider')
     and o.rider_id is null
  returning * into v_booking;

  if not found then
    raise exception
      'This dispatch booking is no longer available. It was just taken by another rider.'
      using errcode = 'P0001';
  end if;

  return v_booking;
end;
$$;

revoke execute on function public.claim_dispatch_booking(bigint) from public;
revoke execute on function public.claim_dispatch_booking(bigint) from anon;
grant execute on function public.claim_dispatch_booking(bigint) to authenticated;

comment on function public.claim_dispatch_booking(bigint) is
  'Atomically assigns an unclaimed pending/searching dispatch booking to the current rider. Requires an approved rider verification.';
