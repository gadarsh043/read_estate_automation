alter table public.listings
  add column if not exists instagram_status text default 'pending' check (instagram_status in ('pending', 'posted', 'stale')),
  add column if not exists facebook_status text default 'pending' check (facebook_status in ('pending', 'posted', 'stale')),
  add column if not exists email_status text default 'pending' check (email_status in ('pending', 'posted', 'stale'));
