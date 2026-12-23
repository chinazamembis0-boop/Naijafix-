UPDATE public.services
SET active = false
WHERE slug = 'package-delivery';

UPDATE public.services
SET description = 'Motorcycle dispatch, parcel pickup and delivery'
WHERE slug = 'dispatch-riders';
