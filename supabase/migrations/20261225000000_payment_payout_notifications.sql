-- Ewizzy: verified payment notifications and provider payout ledger.
-- Additive, forward-only, idempotent. Existing payment records are preserved.
--
-- New objects:
--   * notifications.dedupe_key (nullable, unique when present)
--   * public.provider_payout_details
--   * public.provider_payouts
--   * notification/payout helper RPCs (service_role or admin only)
--
-- State machines:
--   payment: unpaid -> pending -> authorized -> released | failed -> refunded
--   payout:  pending -> processing -> succeeded | failed
--            pending_review -> pending -> processing -> succeeded | failed
--
-- A payout can only be created for a payment that is authorized/captured and
-- a booking that is already in the authoritative Completed state. The unique
-- payment_id on provider_payouts makes a second payout impossible.

-- ============================================================
-- A. Notification deduplication
-- ============================================================
alter table public.notifications
  add column if not exists dedupe_key text;

do $$
begin
  if exists (
    select 1
      from public.notifications
     where dedupe_key is not null
     group by dedupe_key
    having count(*) > 1
  ) then
    raise exception 'duplicate non-null notification dedupe keys exist; reconcile before applying this migration';
  end if;
end $$;

create unique index if not exists notifications_dedupe_key_key
  on public.notifications (dedupe_key);

-- ============================================================
-- B. Provider payout details
-- ============================================================
create table if not exists public.provider_payout_details (
  provider_user_id uuid primary key references auth.users(id) on delete cascade,
  bank_name text not null,
  bank_code text not null,
  account_name text not null,
  account_number text not null,
  currency char(3) not null default 'NGN',
  is_verified boolean not null default false,
  verified_at timestamptz,
  verified_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_payout_details_bank_code_format check (bank_code ~ '^[0-9]{3}$'),
  constraint provider_payout_details_account_number_format check (account_number ~ '^[0-9]{10}$'),
  constraint provider_payout_details_currency_check check (currency in ('NGN', 'USD', 'GBP'))
);

create or replace function public.set_provider_payout_details_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists provider_payout_details_set_updated_at on public.provider_payout_details;
create trigger provider_payout_details_set_updated_at
  before update on public.provider_payout_details
  for each row execute function public.set_provider_payout_details_updated_at();

-- A provider may save/edit details, but cannot self-verify them. Any change
-- to bank/account fields clears verification so an admin must review it.
create or replace function public.enforce_provider_payout_detail_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.verified_at := null;
    new.verified_by := null;
    return new;
  end if;

  if (
    new.bank_name, new.bank_code, new.account_name, new.account_number, new.currency
  ) is distinct from (
    old.bank_name, old.bank_code, old.account_name, old.account_number, old.currency
  ) then
    if current_setting('ewizzy.verify_payout_details', true) is distinct from '1' then
      new.is_verified := false;
      new.verified_at := null;
      new.verified_by := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists provider_payout_details_verification_guard on public.provider_payout_details;
create trigger provider_payout_details_verification_guard
  before insert or update on public.provider_payout_details
  for each row execute function public.enforce_provider_payout_detail_verification();

alter table public.provider_payout_details enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payout_details'
      and policyname = 'Providers can view their payout details'
  ) then
    create policy "Providers can view their payout details"
      on public.provider_payout_details for select to authenticated
      using (provider_user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payout_details'
      and policyname = 'Providers can manage their payout details'
  ) then
    create policy "Providers can manage their payout details"
      on public.provider_payout_details for all to authenticated
      using (provider_user_id = auth.uid())
      with check (provider_user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payout_details'
      and policyname = 'Admins can view all payout details'
  ) then
    create policy "Admins can view all payout details"
      on public.provider_payout_details for select to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.user_id = auth.uid() and p.role = 'admin'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payout_details'
      and policyname = 'Admins can manage all payout details'
  ) then
    create policy "Admins can manage all payout details"
      on public.provider_payout_details for all to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.user_id = auth.uid() and p.role = 'admin'
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.user_id = auth.uid() and p.role = 'admin'
        )
      );
  end if;
end
$$;

revoke insert, update on public.provider_payout_details from authenticated;

grant select, insert (provider_user_id, bank_name, bank_code, account_name, account_number, currency)
  on public.provider_payout_details to authenticated;
grant update (bank_name, bank_code, account_name, account_number, currency)
  on public.provider_payout_details to authenticated;

-- ============================================================
-- C. Provider payout ledger
-- ============================================================
create table if not exists public.provider_payouts (
  id bigint generated by default as identity primary key,
  booking_id bigint not null references public.bookings(id) on delete restrict,
  payment_id bigint not null references public.payments(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  commission numeric(12,2) not null default 0,
  currency char(3) not null default 'NGN',
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'succeeded', 'failed', 'pending_review', 'canceled')),
  nomba_transfer_id text,
  nomba_reference text,
  failure_reason text,
  details_valid boolean not null default false,
  initiated_at timestamptz,
  completed_at timestamptz,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_payouts_one_per_payment unique (payment_id),
  constraint provider_payouts_nomba_transfer_unique unique (nomba_transfer_id)
);

create index if not exists idx_provider_payouts_booking
  on public.provider_payouts (booking_id);

do $$
begin
  if exists (
    select 1
      from public.provider_payouts
     group by booking_id
    having count(*) > 1
  ) then
    raise exception 'multiple provider payouts exist for the same booking; reconcile before applying this migration';
  end if;
end $$;

create unique index if not exists provider_payouts_one_per_booking
  on public.provider_payouts (booking_id);
create index if not exists idx_provider_payouts_provider_status
  on public.provider_payouts (provider_user_id, status);
create index if not exists idx_provider_payouts_status
  on public.provider_payouts (status);
create index if not exists idx_provider_payouts_nomba_reference
  on public.provider_payouts (nomba_reference);

create or replace function public.set_provider_payouts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists provider_payouts_set_updated_at on public.provider_payouts;
create trigger provider_payouts_set_updated_at
  before update on public.provider_payouts
  for each row execute function public.set_provider_payouts_updated_at();

alter table public.provider_payouts enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payouts'
      and policyname = 'Providers can view their own payouts'
  ) then
    create policy "Providers can view their own payouts"
      on public.provider_payouts for select to authenticated
      using (provider_user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payouts'
      and policyname = 'Customers can view payouts for their bookings'
  ) then
    create policy "Customers can view payouts for their bookings"
      on public.provider_payouts for select to authenticated
      using (
        exists (
          select 1 from public.payments p
          where p.id = provider_payouts.payment_id
            and p.customer_user_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'provider_payouts'
      and policyname = 'Admins can view all payouts'
  ) then
    create policy "Admins can view all payouts"
      on public.provider_payouts for select to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.user_id = auth.uid() and p.role = 'admin'
        )
      );
  end if;
end
$$;

grant select on public.provider_payouts to authenticated;

-- ============================================================
-- D. Notification helpers
-- ============================================================
create or replace function public.notify_payment_received(
  p_payment_id bigint,
  p_provider text,
  p_reference text,
  p_amount numeric,
  p_currency text,
  p_booking_id bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_booking public.bookings%rowtype;
  v_admin_id uuid;
  v_customer_name text;
  v_provider_name text;
  v_reference text;
  v_amount_text text;
  v_date_text text;
  v_payment_status text;
  v_metadata jsonb;
begin
  if p_payment_id is null then
    raise exception 'payment_id is required';
  end if;

  select * into v_payment
    from public.payments p
   where p.id = p_payment_id
   for update;

  if not found then
    raise exception 'payment not found';
  end if;

  if p_booking_id is null or v_payment.booking_id <> p_booking_id then
    raise exception 'booking does not belong to this payment';
  end if;

  select * into v_booking
    from public.bookings b
   where b.id = v_payment.booking_id;

  if not found then
    raise exception 'booking not found';
  end if;

  v_reference := coalesce(
    nullif(btrim(coalesce(p_reference, '')), ''),
    v_payment.paystack_reference,
    v_payment.nomba_reference,
    'N/A'
  );

  v_amount_text := '₦' || to_char(v_payment.amount, 'FM999,999,999.00');
  v_date_text := to_char(
    coalesce(v_payment.authorized_at, v_payment.created_at),
    'DD Mon YYYY HH24:MI'
  );
  v_payment_status := case
    when v_payment.status in ('authorized', 'captured', 'released') then 'PAID'
    else upper(v_payment.status)
  end;

  select coalesce(nullif(btrim(b.customer_name), ''), pr.full_name, 'Customer')
    into v_customer_name
    from public.bookings b
    left join public.profiles pr on pr.user_id = b.customer_user_id
   where b.id = v_booking.id;

  select coalesce(nullif(btrim(b.provider_name), ''), pr.full_name, 'Provider')
    into v_provider_name
    from public.bookings b
    left join public.profiles pr on pr.user_id = b.provider_user_id
   where b.id = v_booking.id;

  v_metadata := jsonb_build_object(
    'payment_id', v_payment.id,
    'booking_id', v_booking.id,
    'provider', p_provider,
    'reference', v_reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'payment_status', v_payment_status,
    'payout_status', 'awaiting_completion'
  );

  -- Customer receipt/notification.
  insert into public.notifications
    (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
  values (
    v_booking.customer_user_id,
    'payment',
    'Payment received for booking #' || v_booking.id,
    'Payment of ' || v_amount_text || ' via ' || p_provider ||
      ' was received for ' || coalesce(v_booking.service_name, 'the service') ||
      ' with ' || coalesce(v_provider_name, 'your provider') ||
      '. Reference: ' || v_reference ||
      '. Date: ' || v_date_text ||
      '. Status: PAID. Booking: #' || v_booking.id || '.',
    false,
    v_metadata,
    now(),
    'payment:' || v_payment.id || ':customer:' || v_booking.customer_user_id
  )
  on conflict (dedupe_key) do nothing;

  -- Provider notification. The message is intentionally exact: Ewizzy is
  -- holding the funds and has NOT paid the provider yet.
  if v_booking.provider_user_id is not null then
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_booking.provider_user_id,
      'payment',
      'Payment received for booking #' || v_booking.id,
      'Payment received!' || chr(10) || chr(10) ||
        'The customer has successfully paid for this booking. Your payment is being held by Ewizzy and will be released to you immediately after the work is marked as completed and the completion requirements are satisfied.' || chr(10) || chr(10) ||
        'Thank you for providing services on Ewizzy.',
      false,
      v_metadata || jsonb_build_object(
        'payout_status', 'awaiting_completion',
        'amount', v_payment.amount,
        'currency', v_payment.currency
      ),
      now(),
      'payment:' || v_payment.id || ':provider:' || v_booking.provider_user_id
    )
    on conflict (dedupe_key) do nothing;
  end if;

  -- Admin notification for every verified successful payment. All required
  -- fields are present and recipients are resolved from profiles (never from
  -- the caller).
  for v_admin_id in
    select p.user_id from public.profiles p where p.role = 'admin'
  loop
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_admin_id,
      'payment',
      'Payment received — booking #' || v_booking.id,
      'Customer: ' || v_customer_name ||
        ' • Provider: ' || v_provider_name ||
        ' • Booking ID: ' || v_booking.id ||
        ' • Amount paid: ' || v_amount_text ||
        ' • Payment provider: ' || p_provider ||
        ' • Transaction reference: ' || v_reference ||
        ' • Payment date: ' || v_date_text ||
        ' • Payment status: PAID',
      false,
      v_metadata || jsonb_build_object(
        'customer_name', v_customer_name,
        'provider_name', v_provider_name,
        'booking_id', v_booking.id,
        'amount', v_payment.amount,
        'currency', v_payment.currency,
        'provider', p_provider,
        'reference', v_reference,
        'paid_at', coalesce(v_payment.authorized_at, v_payment.created_at),
        'payment_status', 'PAID'
      ),
      now(),
      'payment:' || v_payment.id || ':admin:' || v_admin_id
    )
    on conflict (dedupe_key) do nothing;
  end loop;
end;
$$;

revoke execute on function public.notify_payment_received(bigint, text, text, numeric, text, bigint) from public;
revoke execute on function public.notify_payment_received(bigint, text, text, numeric, text, bigint) from anon;
revoke execute on function public.notify_payment_received(bigint, text, text, numeric, text, bigint) from authenticated;
grant execute on function public.notify_payment_received(bigint, text, text, numeric, text, bigint) to service_role;

create or replace function public.notify_payout_result(
  p_payout_id bigint,
  p_status text,
  p_transfer_id text default null,
  p_reference text default null,
  p_failure_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payout public.provider_payouts%rowtype;
  v_booking public.bookings%rowtype;
  v_payment public.payments%rowtype;
  v_admin_id uuid;
  v_provider_name text;
  v_amount_text text;
  v_date_text text;
  v_status_text text;
  v_reference text;
  v_transfer_id text;
  v_failure_reason text;
  v_metadata jsonb;
begin
  if p_payout_id is null then
    raise exception 'payout_id is required';
  end if;

  select * into v_payout
    from public.provider_payouts p
   where p.id = p_payout_id
   for update;

  if not found then
    raise exception 'payout not found';
  end if;

  select * into v_booking from public.bookings b where b.id = v_payout.booking_id;
  select * into v_payment from public.payments p where p.id = v_payout.payment_id;

  v_reference := coalesce(nullif(btrim(coalesce(p_reference, '')), ''), v_payout.nomba_reference, 'N/A');
  v_transfer_id := coalesce(nullif(btrim(coalesce(p_transfer_id, '')), ''), v_payout.nomba_transfer_id, 'N/A');
  v_failure_reason := coalesce(nullif(btrim(coalesce(p_failure_reason, '')), ''), v_payout.failure_reason, '');
  v_status_text := case p_status
    when 'succeeded' then 'SUCCESSFUL'
    when 'failed' then 'FAILED'
    else 'PENDING'
  end;
  v_amount_text := '₦' || to_char(v_payout.amount, 'FM999,999,999.00');
  v_date_text := to_char(
    coalesce(v_payout.completed_at, v_payout.initiated_at, now()),
    'DD Mon YYYY HH24:MI'
  );

  select coalesce(b.provider_name, pr.full_name, 'Provider')
    into v_provider_name
    from public.bookings b
    left join public.profiles pr on pr.user_id = b.provider_user_id
   where b.id = v_booking.id;

  v_metadata := jsonb_build_object(
    'payout_id', v_payout.id,
    'booking_id', v_booking.id,
    'payment_id', v_payout.payment_id,
    'provider_user_id', v_payout.provider_user_id,
    'amount', v_payout.amount,
    'currency', v_payout.currency,
    'status', p_status,
    'payout_status', p_status,
    'payout_reference', v_reference,
    'transfer_id', v_transfer_id,
    'failure_reason', nullif(v_failure_reason, ''),
    'completed_at', v_payout.completed_at
  );

  if p_status = 'succeeded' then
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_payout.provider_user_id,
      'payment',
      'Payout successful for booking #' || v_booking.id,
      'Payout successful!' || chr(10) || chr(10) ||
        'Amount: ' || v_amount_text || chr(10) ||
        'Payout reference: ' || coalesce(v_reference, 'N/A') || chr(10) ||
        'Nomba transfer ID: ' || coalesce(v_transfer_id, 'N/A') || chr(10) ||
        'Date: ' || v_date_text || chr(10) ||
        'Status: PAID',
      false,
      v_metadata,
      now(),
      'payout:' || v_payout.id || ':' || lower(v_status_text) || ':provider:' || v_payout.provider_user_id
    )
    on conflict (dedupe_key) do nothing;

    for v_admin_id in
      select p.user_id from public.profiles p where p.role = 'admin'
    loop
      insert into public.notifications
        (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
      values (
        v_admin_id,
        'payment',
        'Provider payout successful — booking #' || v_booking.id,
        'Provider: ' || v_provider_name ||
          ' • Booking ID: ' || v_booking.id ||
          ' • Payout amount: ' || v_amount_text ||
          ' • Payout reference: ' || coalesce(v_reference, 'N/A') ||
          ' • Nomba transfer ID: ' || coalesce(v_transfer_id, 'N/A') ||
          ' • Payout date: ' || v_date_text ||
          ' • Payout status: SUCCESSFUL',
        false,
        v_metadata,
        now(),
        'payout:' || v_payout.id || ':' || lower(v_status_text) || ':admin:' || v_admin_id
      )
      on conflict (dedupe_key) do nothing;
    end loop;
  elsif p_status = 'failed' then
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_payout.provider_user_id,
      'payment',
      'Payout not completed for booking #' || v_booking.id,
      'Payout not completed yet.' || chr(10) || chr(10) ||
        'Booking: #' || v_booking.id || chr(10) ||
        'Amount: ' || v_amount_text || chr(10) ||
        'Status: ' || v_status_text || chr(10) ||
        'Reason: ' || coalesce(nullif(v_failure_reason, ''), 'Ewizzy is reconciling this payout.') || chr(10) || chr(10) ||
        'No further payment will be taken from the customer. Ewizzy will retry or reconcile safely.',
      false,
      v_metadata,
      now(),
      'payout:' || v_payout.id || ':' || lower(v_status_text) || ':provider:' || v_payout.provider_user_id
    )
    on conflict (dedupe_key) do nothing;

    for v_admin_id in
      select p.user_id from public.profiles p where p.role = 'admin'
    loop
      insert into public.notifications
        (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
      values (
        v_admin_id,
        'payment',
        'Provider payout failed — booking #' || v_booking.id,
        'Provider: ' || v_provider_name ||
          ' • Booking ID: ' || v_booking.id ||
          ' • Payout amount: ' || v_amount_text ||
          ' • Payout status: FAILED' ||
          case when nullif(v_failure_reason, '') is not null
            then ' • Reason: ' || v_failure_reason
            else ''
          end ||
          ' • Payout reference: ' || coalesce(v_reference, 'N/A') ||
          ' • Nomba transfer ID: ' || coalesce(v_transfer_id, 'N/A') ||
          ' • Updated: ' || v_date_text,
        false,
        v_metadata,
        now(),
        'payout:' || v_payout.id || ':' || lower(v_status_text) || ':admin:' || v_admin_id
      )
      on conflict (dedupe_key) do nothing;
    end loop;
  else
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_payout.provider_user_id,
      'payment',
      'Payout awaiting completion for booking #' || v_booking.id,
      'Your payout for booking #' || v_booking.id || ' is ' || lower(v_status_text) ||
        '. Amount: ' || v_amount_text ||
        '. Ewizzy is holding the customer payment and has not released a failed or unverified payout. Status: ' || v_status_text || '.',
      false,
      v_metadata,
      now(),
      'payout:' || v_payout.id || ':' || lower(v_status_text) || ':provider:' || v_payout.provider_user_id
    )
    on conflict (dedupe_key) do nothing;

    for v_admin_id in
      select p.user_id from public.profiles p where p.role = 'admin'
    loop
      insert into public.notifications
        (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
      values (
        v_admin_id,
        'payment',
        'Provider payout pending — booking #' || v_booking.id,
        'Provider: ' || v_provider_name ||
          ' • Booking ID: ' || v_booking.id ||
          ' • Payout amount: ' || v_amount_text ||
          ' • Payout status: PENDING' ||
          case when nullif(v_failure_reason, '') is not null
            then ' • Reason: ' || v_failure_reason
            else ''
          end ||
          ' • Payout reference: ' || coalesce(v_reference, 'N/A') ||
          ' • Updated: ' || v_date_text,
        false,
        v_metadata,
        now(),
        'payout:' || v_payout.id || ':' || lower(v_status_text) || ':admin:' || v_admin_id
      )
      on conflict (dedupe_key) do nothing;
    end loop;
  end if;
end;
$$;

revoke execute on function public.notify_payout_result(bigint, text, text, text, text) from public;
revoke execute on function public.notify_payout_result(bigint, text, text, text, text) from anon;
revoke execute on function public.notify_payout_result(bigint, text, text, text, text) from authenticated;
grant execute on function public.notify_payout_result(bigint, text, text, text, text) to service_role;

-- ============================================================
-- E. Enqueue payout when a booking is authoritatively completed
-- ============================================================
create or replace function public.enqueue_provider_payout(p_booking_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_payment public.payments%rowtype;
  v_existing public.provider_payouts%rowtype;
  v_details public.provider_payout_details%rowtype;
  v_commission numeric(5,2);
  v_setting numeric(5,2);
  v_payout_amount numeric(12,2);
  v_status text;
  v_failure_reason text;
  v_details_valid boolean := false;
begin
  if p_booking_id is null then
    raise exception 'booking_id is required';
  end if;

  select * into v_booking
    from public.bookings b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'booking not found';
  end if;

  if lower(coalesce(v_booking.status, '')) <> 'completed' then
    return jsonb_build_object(
      'success', false,
      'reason', 'booking is not completed',
      'booking_id', p_booking_id
    );
  end if;

  select * into v_payment
    from public.payments p
   where p.booking_id = p_booking_id
     and p.status in ('authorized', 'captured')
   order by p.created_at desc
   limit 1
   for update;

  if not found then
    -- Idempotent: a released payment already has a payout row.
    select * into v_existing
      from public.provider_payouts p
     where p.payment_id in (
       select id from public.payments where booking_id = p_booking_id
     )
     order by p.id desc
     limit 1;

    if found then
      return jsonb_build_object(
        'success', true,
        'payout_id', v_existing.id,
        'status', v_existing.status,
        'idempotent', true
      );
    end if;

    return jsonb_build_object(
      'success', false,
      'reason', 'no successful payment found for this booking',
      'booking_id', p_booking_id
    );
  end if;

  select * into v_existing
    from public.provider_payouts p
   where p.payment_id = v_payment.id
   for update;

  if found then
    return jsonb_build_object(
      'success', true,
      'payout_id', v_existing.id,
      'status', v_existing.status,
      'idempotent', true
    );
  end if;

  select coalesce(p.service_commission_percent, 0)
    into v_setting
    from public.marketplace_settings p
   where p.id = 1;

  v_commission := coalesce(v_payment.commission_percent, v_setting, 0);
  v_payout_amount := round(v_payment.amount * (1 - (v_commission / 100)), 2);

  if v_payout_amount <= 0 then
    v_status := 'pending_review';
    v_failure_reason := 'payout amount is zero after commission';
    v_payout_amount := v_payment.amount;
    v_commission := 0;
  else
    v_status := 'pending';
    v_failure_reason := null;
  end if;

  select * into v_details
    from public.provider_payout_details d
   where d.provider_user_id = v_booking.provider_user_id
     and d.is_verified = true;

  if found then
    v_details_valid := true;
  else
    v_status := 'pending_review';
    v_failure_reason := 'Provider payout details are missing or not verified by Ewizzy';
  end if;

  insert into public.provider_payouts (
    booking_id,
    payment_id,
    provider_user_id,
    amount,
    commission,
    currency,
    status,
    failure_reason,
    details_valid,
    metadata
  ) values (
    v_booking.id,
    v_payment.id,
    v_booking.provider_user_id,
    v_payout_amount,
    round(v_payment.amount - v_payout_amount, 2),
    v_payment.currency,
    v_status,
    v_failure_reason,
    v_details_valid,
    jsonb_build_object(
      'commission_percent', v_commission,
      'payment_id', v_payment.id,
      'booked_at', v_booking.completed_at,
      'enqueued_at', now()
    )
  )
  returning * into v_existing;

  -- Keep the payment ledger's payout fields in sync when possible.
  update public.payments p
     set provider_payout = coalesce(p.provider_payout, v_payout_amount),
         platform_fee = coalesce(p.platform_fee, v_payment.amount - v_payout_amount),
         commission_percent = coalesce(p.commission_percent, v_commission)
   where p.id = v_payment.id;

  return jsonb_build_object(
    'success', true,
    'payout_id', v_existing.id,
    'status', v_existing.status,
    'amount', v_existing.amount,
    'commission', v_existing.commission,
    'details_valid', v_existing.details_valid,
    'idempotent', false
  );
exception
  when unique_violation then
    select * into v_existing
      from public.provider_payouts p
     where p.payment_id = v_payment.id
     limit 1;

    if found then
      return jsonb_build_object(
        'success', true,
        'payout_id', v_existing.id,
        'status', v_existing.status,
        'idempotent', true
      );
    end if;
    raise;
end;
$$;

revoke execute on function public.enqueue_provider_payout(bigint) from public;
revoke execute on function public.enqueue_provider_payout(bigint) from anon;
revoke execute on function public.enqueue_provider_payout(bigint) from authenticated;
grant execute on function public.enqueue_provider_payout(bigint) to service_role;

-- ============================================================
-- F. Payment confirmation RPCs: notifications + booking status
-- ============================================================


create or replace function public.confirm_nomba_payment(
  p_booking_id bigint,
  p_nomba_reference text,
  p_authorized boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_new_status text;
begin
  if p_booking_id is null then
    raise exception 'booking_id is required';
  end if;

  if p_nomba_reference is null or btrim(p_nomba_reference) = '' then
    raise exception 'nomba_reference is required';
  end if;

  -- Lock the booking row to serialize with create_payment_for_booking.
  perform 1 from public.bookings b where b.id = p_booking_id for update;

  select * into v_payment
    from public.payments p
   where p.booking_id = p_booking_id
     and p.nomba_reference = p_nomba_reference
   for update;

  if not found then
    raise exception 'payment not found for this booking and Nomba reference';
  end if;

  if v_payment.status = 'authorized' or v_payment.status = 'captured'
     or v_payment.status = 'released' then
    if v_payment.status = 'released' then
      update public.bookings b
         set payment_status = 'PAID',
             payment_completed_at = coalesce(b.payment_completed_at, now())
       where b.id = p_booking_id;
    else
      update public.bookings b
         set payment_status = 'PAID',
             payment_authorized_at = coalesce(b.payment_authorized_at, now())
       where b.id = p_booking_id;
    end if;

    perform public.notify_payment_received(
      v_payment.id,
      'Nomba',
      v_payment.nomba_reference,
      v_payment.amount,
      v_payment.currency,
      v_payment.booking_id
    );

    if lower(coalesce((select b.status from public.bookings b where b.id = p_booking_id), '')) = 'completed' then
      perform public.enqueue_provider_payout(p_booking_id);
    end if;

    return jsonb_build_object(
      'success', true,
      'payment_id', v_payment.id,
      'status', v_payment.status,
      'idempotent', true
    );
  end if;

  if v_payment.status = 'failed' and not p_authorized then
    update public.bookings b
       set payment_status = 'FAILED',
           payment_failed_at = coalesce(b.payment_failed_at, now())
     where b.id = p_booking_id;

    return jsonb_build_object(
      'success', true,
      'payment_id', v_payment.id,
      'status', v_payment.status,
      'idempotent', true
    );
  end if;

  v_new_status := case when p_authorized then 'authorized' else 'failed' end;

  if not public.payment_transition_allowed(v_payment.status, v_new_status) then
    raise exception 'invalid payment transition from % to %', v_payment.status, v_new_status;
  end if;

  update public.payments p
     set status = v_new_status,
         nomba_reference = p_nomba_reference,
         authorized_at = case when v_new_status = 'authorized' then now() else v_payment.authorized_at end,
         captured_at = case when v_new_status = 'authorized' then now() else v_payment.captured_at end,
         metadata = coalesce(v_payment.metadata, '{}'::jsonb) || jsonb_build_object('confirmed_at', now())
   where p.id = v_payment.id
  returning * into v_payment;

  if v_new_status = 'authorized' then
    update public.bookings b
       set payment_status = 'PAID',
           payment_authorized_at = coalesce(b.payment_authorized_at, now())
     where b.id = p_booking_id;

    perform public.notify_payment_received(
      v_payment.id,
      'Nomba',
      v_payment.nomba_reference,
      v_payment.amount,
      v_payment.currency,
      v_payment.booking_id
    );
  else
    update public.bookings b
       set payment_status = 'FAILED',
           payment_failed_at = now()
     where b.id = p_booking_id;
  end if;

  if v_new_status = 'authorized'
     and lower(coalesce((select b.status from public.bookings b where b.id = p_booking_id), '')) = 'completed' then
    perform public.enqueue_provider_payout(p_booking_id);
  end if;

  return jsonb_build_object(
    'success', true,
    'payment_id', v_payment.id,
    'status', v_payment.status,
    'idempotent', false
  );
end;
$$;

revoke execute on function public.confirm_nomba_payment(bigint, text, boolean) from public;
revoke execute on function public.confirm_nomba_payment(bigint, text, boolean) from anon;
revoke execute on function public.confirm_nomba_payment(bigint, text, boolean) from authenticated;
grant execute on function public.confirm_nomba_payment(bigint, text, boolean) to service_role;

-- ============================================================
-- G. Booking completion enqueues the payout once, atomically
-- ============================================================
create or replace function public.confirm_booking_completion(p_booking_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_confirmed integer := 0;
begin
  if p_booking_id is null then
    raise exception 'booking_id is required';
  end if;

  select * into v_booking
    from public.bookings b
   where b.id = p_booking_id;

  if not found then
    raise exception 'booking not found';
  end if;

  if v_booking.customer_user_id is null or v_booking.customer_user_id <> auth.uid() then
    raise exception 'forbidden';
  end if;

  if v_booking.provider_completed_at is null then
    raise exception 'provider has not marked this service complete yet';
  end if;

  update public.bookings b
     set status = 'Completed',
         completed_at = now()
   where b.id = p_booking_id
     and b.customer_user_id = auth.uid()
     and b.provider_completed_at is not null
     and lower(coalesce(b.status, '')) <> 'completed';

  get diagnostics v_confirmed = row_count;

  select * into v_booking
    from public.bookings b
   where b.id = p_booking_id;

  if v_confirmed > 0 and v_booking.provider_user_id is not null then
    insert into public.notifications
      (user_id, type, title, message, is_read, metadata, created_at, dedupe_key)
    values (
      v_booking.provider_user_id,
      'booking',
      'Booking confirmed',
      'The customer confirmed completion for booking #' || p_booking_id || '.',
      false,
      jsonb_build_object('booking_id', p_booking_id),
      now(),
      'booking_completion:' || p_booking_id || ':provider:' || v_booking.provider_user_id
    )
    on conflict (dedupe_key) do nothing;

    -- Authoritative completion reached. Queue the provider payout in the
    -- same transaction. Edge processing verifies the Nomba transfer and
    -- updates this row to succeeded/failed; a duplicate completion cannot
    -- enqueue a second payout because provider_payouts.payment_id is unique.
    perform public.enqueue_provider_payout(p_booking_id);
  end if;

  -- A booking that is already Completed must still be able to enqueue a
  -- payout when payment is authorized after completion. enqueue_provider_payout
  -- is idempotent by payment_id, so repeated calls cannot create duplicates.
  if lower(coalesce(v_booking.status, '')) = 'completed'
     and v_booking.provider_user_id is not null then
    perform public.enqueue_provider_payout(p_booking_id);
  end if;

  return jsonb_build_object(
    'booking_id', v_booking.id,
    'status', v_booking.status,
    'completed_at', v_booking.completed_at,
    'already_confirmed', coalesce(v_confirmed, 0) = 0
  );
end;
$$;

revoke execute on function public.confirm_booking_completion(bigint) from public;
revoke execute on function public.confirm_booking_completion(bigint) from anon;
grant execute on function public.confirm_booking_completion(bigint) to authenticated;

-- ============================================================
-- H. Payout state machine RPCs (service_role only)
-- ============================================================
create or replace function public.prepare_provider_payout(p_payout_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payout public.provider_payouts%rowtype;
  v_booking public.bookings%rowtype;
  v_payment public.payments%rowtype;
  v_details public.provider_payout_details%rowtype;
  v_details_valid boolean := false;
begin
  if p_payout_id is null then
    raise exception 'payout_id is required';
  end if;

  select * into v_payout
    from public.provider_payouts p
   where p.id = p_payout_id
   for update;

  if not found then
    raise exception 'payout not found';
  end if;

  if v_payout.status = 'succeeded' then
    return jsonb_build_object('action', 'none', 'payout', v_payout);
  end if;

  if v_payout.status = 'processing' then
    return jsonb_build_object('action', 'reconcile', 'payout', v_payout);
  end if;

  if v_payout.status = 'canceled' then
    return jsonb_build_object(
      'action', 'hold',
      'reason', 'payout is canceled and cannot be transferred',
      'payout', v_payout
    );
  end if;

  if v_payout.status = 'failed' then
    return jsonb_build_object(
      'action', 'reconcile',
      'reason', 'failed payout requires Nomba reconciliation before retry',
      'payout', v_payout
    );
  end if;

  select * into v_booking from public.bookings b where b.id = v_payout.booking_id;

  if lower(coalesce(v_booking.status, '')) <> 'completed' then
    return jsonb_build_object(
      'action', 'hold',
      'reason', 'booking is not authoritatively completed',
      'payout', v_payout
    );
  end if;

  select * into v_payment from public.payments p where p.id = v_payout.payment_id;

  if v_payment.status not in ('authorized', 'captured') then
    return jsonb_build_object(
      'action', 'hold',
      'reason', 'payment is not authorized/captured',
      'payout', v_payout
    );
  end if;

  select * into v_details
    from public.provider_payout_details d
   where d.provider_user_id = v_payout.provider_user_id
     and d.is_verified = true;

  if found then
    v_details_valid := true;
  end if;

  if v_payout.status = 'pending_review' and not v_details_valid then
    return jsonb_build_object(
      'action', 'hold',
      'reason', 'provider payout details are missing or unverified',
      'payout', v_payout
    );
  end if;

  if v_payout.status = 'pending_review' and (
       v_payout.amount <= 0
       or coalesce(v_payout.failure_reason, '') ilike '%zero after commission%'
     ) then
    return jsonb_build_object(
      'action', 'hold',
      'reason', 'payout amount is invalid and requires review',
      'payout', v_payout
    );
  end if;

  if v_payout.status = 'pending_review' then
    update public.provider_payouts p
       set status = 'pending',
           details_valid = v_details_valid,
           updated_at = now()
     where p.id = v_payout.id
    returning * into v_payout;

    if v_details_valid then
      update public.provider_payouts p
         set status = 'processing',
             initiated_at = coalesce(p.initiated_at, now()),
             updated_at = now()
       where p.id = v_payout.id
      returning * into v_payout;
    end if;
  elsif v_payout.status = 'pending' and (
       v_payout.amount <= 0
       or coalesce(v_payout.failure_reason, '') ilike '%zero after commission%'
     ) then
    update public.provider_payouts p
       set status = 'pending_review',
           details_valid = false,
           failure_reason = 'payout amount is invalid and requires review',
           updated_at = now()
     where p.id = v_payout.id
    returning * into v_payout;

    return jsonb_build_object(
      'action', 'hold',
      'reason', 'payout amount is invalid and requires review',
      'payout', v_payout
    );
  elsif v_payout.status = 'pending' and not v_details_valid then
    update public.provider_payouts p
       set status = 'pending_review',
           details_valid = false,
           failure_reason = 'Provider payout details are missing or not verified by Ewizzy',
           updated_at = now()
     where p.id = v_payout.id
    returning * into v_payout;

    return jsonb_build_object(
      'action', 'hold',
      'reason', 'provider payout details are missing or unverified',
      'payout', v_payout
    );
  elsif v_payout.status = 'pending' then
    update public.provider_payouts p
       set status = 'processing',
           details_valid = true,
           initiated_at = coalesce(p.initiated_at, now()),
           updated_at = now()
     where p.id = v_payout.id
    returning * into v_payout;
  end if;

  return jsonb_build_object('action', 'transfer', 'payout', v_payout);
end;
$$;

revoke execute on function public.prepare_provider_payout(bigint) from public;
revoke execute on function public.prepare_provider_payout(bigint) from anon;
revoke execute on function public.prepare_provider_payout(bigint) from authenticated;
grant execute on function public.prepare_provider_payout(bigint) to service_role;

create or replace function public.finish_provider_payout(
  p_payout_id bigint,
  p_status text,
  p_transfer_id text default null,
  p_reference text default null,
  p_failure_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payout public.provider_payouts%rowtype;
  v_payment public.payments%rowtype;
begin
  if p_payout_id is null then
    raise exception 'payout_id is required';
  end if;

  if p_status not in ('succeeded', 'failed', 'processing') then
    raise exception 'invalid payout status: %', p_status;
  end if;

  select * into v_payout
    from public.provider_payouts p
   where p.id = p_payout_id
   for update;

  if not found then
    raise exception 'payout not found';
  end if;

  if v_payout.status = 'succeeded' and p_status = 'succeeded' then
    return jsonb_build_object(
      'success', true,
      'payout_id', v_payout.id,
      'status', v_payout.status,
      'idempotent', true
    );
  end if;

  if v_payout.status = 'succeeded' and p_status in ('failed', 'pending', 'processing') then
    raise exception 'succeeded payout cannot be downgraded to %', p_status;
  end if;

  if v_payout.status in ('failed', 'canceled') and p_status in ('processing', 'succeeded') then
    raise exception 'payout in status % cannot transition to %', v_payout.status, p_status;
  end if;

  if p_status = 'processing' then
    if v_payout.status not in ('processing', 'pending') then
      raise exception 'only processing payouts can receive transfer updates, currently %', v_payout.status;
    end if;
    update public.provider_payouts p
       set status = 'processing',
           nomba_transfer_id = coalesce(nullif(btrim(p_transfer_id), ''), p.nomba_transfer_id),
           nomba_reference = coalesce(nullif(btrim(p_reference), ''), p.nomba_reference),
           updated_at = now()
     where p.id = p_payout_id
    returning * into v_payout;
    return jsonb_build_object('success', true, 'payout_id', v_payout.id, 'status', v_payout.status);
  end if;

  if p_status = 'succeeded' then
    if v_payout.status not in ('processing', 'pending') then
      raise exception 'payout must be processing before it can succeed, currently %', v_payout.status;
    end if;

    select * into v_payment from public.payments p where p.id = v_payout.payment_id for update;
    if v_payment.status not in ('authorized', 'captured') then
      raise exception 'payment is not authorized/captured; cannot mark payout successful';
    end if;

    update public.provider_payouts p
       set status = 'succeeded',
           nomba_transfer_id = coalesce(nullif(btrim(p_transfer_id), ''), p.nomba_transfer_id),
           nomba_reference = coalesce(nullif(btrim(p_reference), ''), p.nomba_reference),
           failure_reason = null,
           completed_at = now(),
           updated_at = now()
     where p.id = p_payout_id
    returning * into v_payout;

    update public.payments p
       set status = 'released',
           released_at = now(),
           metadata = coalesce(p.metadata, '{}'::jsonb) || jsonb_build_object(
             'payout_id', p_payout_id,
             'payout_status', 'succeeded'
           )
     where p.id = v_payout.payment_id
       and p.status in ('authorized', 'captured');

    update public.bookings b
       set payment_status = 'PAID',
           payment_completed_at = coalesce(b.payment_completed_at, now())
     where b.id = v_payout.booking_id;

    perform public.notify_payout_result(
      v_payout.id,
      'succeeded',
      v_payout.nomba_transfer_id,
      v_payout.nomba_reference,
      null
    );
  else
    select * into v_payment from public.payments p where p.id = v_payout.payment_id for update;
    update public.provider_payouts p
       set status = 'failed',
           nomba_transfer_id = coalesce(nullif(btrim(p_transfer_id), ''), p.nomba_transfer_id),
           nomba_reference = coalesce(nullif(btrim(p_reference), ''), p.nomba_reference),
           failure_reason = coalesce(nullif(btrim(p_failure_reason), ''), 'Payout failed'),
           completed_at = now(),
           updated_at = now()
     where p.id = p_payout_id
    returning * into v_payout;

    perform public.notify_payout_result(
      v_payout.id,
      'failed',
      v_payout.nomba_transfer_id,
      v_payout.nomba_reference,
      v_payout.failure_reason
    );
  end if;

  return jsonb_build_object(
    'success', true,
    'payout_id', v_payout.id,
    'status', v_payout.status,
    'payment_status', coalesce(v_payment.status, 'unknown')
  );
exception
  when others then
    -- Do not leave a half-written success. The edge caller can reconcile.
    raise;
end;
$$;

revoke execute on function public.finish_provider_payout(bigint, text, text, text, text) from public;
revoke execute on function public.finish_provider_payout(bigint, text, text, text, text) from anon;
revoke execute on function public.finish_provider_payout(bigint, text, text, text, text) from authenticated;
grant execute on function public.finish_provider_payout(bigint, text, text, text, text) to service_role;

-- ============================================================
-- I. Admin payout-detail verification
-- ============================================================
create or replace function public.verify_provider_payout_details(
  p_provider_user_id uuid,
  p_verified boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated public.provider_payout_details%rowtype;
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.role = 'admin'
  ) then
    raise exception 'forbidden';
  end if;

  if p_provider_user_id is null then
    raise exception 'provider_user_id is required';
  end if;

  perform set_config('ewizzy.verify_payout_details', '1', true);

  update public.provider_payout_details d
     set is_verified = coalesce(p_verified, false),
         verified_at = case when coalesce(p_verified, false) then now() else null end,
         verified_by = case when coalesce(p_verified, false) then auth.uid() else null end,
         updated_at = now()
   where d.provider_user_id = p_provider_user_id
  returning * into v_updated;

  if not found then
    raise exception 'payout details not found for provider';
  end if;

  return jsonb_build_object(
    'success', true,
    'provider_user_id', p_provider_user_id,
    'is_verified', coalesce(p_verified, false),
    'reason', p_reason
  );
end;
$$;

revoke execute on function public.verify_provider_payout_details(uuid, boolean, text) from public;
revoke execute on function public.verify_provider_payout_details(uuid, boolean, text) from anon;
grant execute on function public.verify_provider_payout_details(uuid, boolean, text) to authenticated;

-- ============================================================
-- J. Helpful indexes for admin/provider views
-- ============================================================
create index if not exists idx_payments_provider_status
  on public.payments (provider_user_id, status);
create index if not exists idx_payments_booking_status
  on public.payments (booking_id, status);

do $$
begin
  if exists (
    select 1
      from public.payments
     where status in ('unpaid', 'pending')
     group by booking_id
    having count(*) > 1
  ) then
    raise exception 'duplicate unpaid or pending payments exist; reconcile before applying this migration';
  end if;
end $$;

create unique index if not exists payments_one_pending_per_booking
  on public.payments (booking_id)
  where status in ('unpaid', 'pending');

-- ============================================================
-- K. Create payment with preserved commission rules
-- ============================================================
create or replace function public.create_payment_for_booking(p_booking_id bigint)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking       public.bookings%rowtype;
  v_package       public.service_packages%rowtype;
  v_existing      public.payments;
  v_result        public.payments;
  v_commission    numeric(5,2);
  v_setting       numeric(5,2);
  v_payout_amount numeric(12,2);
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking not found';
  end if;
  if v_booking.customer_user_id <> auth.uid() then
    raise exception 'forbidden';
  end if;

  if lower(coalesce(v_booking.status, '')) not in ('accepted', 'provider on the way', 'in progress', 'completed') then
    raise exception 'booking is not eligible for payment';
  end if;

  if v_booking.package_id is null then
    raise exception 'no package selected';
  end if;
  select * into v_package from public.service_packages where id = v_booking.package_id;
  if not found then
    raise exception 'package not found';
  end if;
  if v_package.provider_user_id <> v_booking.provider_user_id then
    raise exception 'invalid package';
  end if;
  if v_package.price <= 0 then
    raise exception 'invalid package price';
  end if;

  select * into v_existing from public.payments
    where booking_id = p_booking_id
      and status in ('unpaid', 'pending')
    order by created_at desc
    limit 1;
  if found then
    return v_existing;
  end if;

  -- Never create a second payment when a successful payment already exists.
  select * into v_existing from public.payments
    where booking_id = p_booking_id
      and status in ('authorized', 'captured', 'released', 'paid', 'succeeded')
    order by created_at desc
    limit 1;
  if found then
    return v_existing;
  end if;

  select coalesce(p.service_commission_percent, 0)
    into v_setting
    from public.marketplace_settings p
   where p.id = 1;

  v_commission := coalesce(v_setting, 0);
  v_payout_amount := round(v_package.price * (1 - (v_commission / 100)), 2);

  insert into public.payments (
    booking_id,
    customer_user_id,
    provider_user_id,
    amount,
    currency,
    commission_percent,
    provider_payout,
    platform_fee,
    metadata
  ) values (
    p_booking_id,
    auth.uid(),
    v_booking.provider_user_id,
    v_package.price,
    'NGN',
    v_commission,
    v_payout_amount,
    v_package.price - v_payout_amount,
    jsonb_build_object('created_by', 'create_payment_for_booking')
  )
  on conflict (booking_id) where status in ('unpaid', 'pending') do nothing
  returning * into v_result;

  if v_result is null then
    select * into v_existing from public.payments
      where booking_id = p_booking_id
        and status in ('unpaid', 'pending')
      order by created_at desc
      limit 1;
    if found then
      return v_existing;
    end if;
    raise exception 'payment creation conflict';
  end if;

  return v_result;
end;
$$;

grant execute on function public.create_payment_for_booking(bigint) to authenticated;
revoke execute on function public.create_payment_for_booking(bigint) from public;
revoke execute on function public.create_payment_for_booking(bigint) from anon;