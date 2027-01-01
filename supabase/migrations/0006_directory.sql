-- S5: company directory.
-- Extends the directory_entries table from 0001 (column names moved to English),
-- adds review status for self-submitted companies and links to stablecoins.

alter table directory_entries rename column nombre to name;
alter table directory_entries rename column tipo to category;
alter table directory_entries rename column cadenas to chains;
alter table directory_entries rename column pais to country;
alter table directory_entries rename column descripcion to description;

alter table directory_entries
  alter column chains set default '{}',
  add column if not exists slug text,
  add column if not exists tagline text,
  add column if not exists founded_year int check (founded_year between 1700 and 2100),
  add column if not exists website text,
  add column if not exists twitter text,
  add column if not exists logo_url text,
  -- DefiLlama ids, same as stablecoins.id (no FK: the directory may list coins below the market-cap floor).
  add column if not exists stablecoin_ids text[] not null default '{}',
  add column if not exists sources text[] not null default '{}',
  add column if not exists status text not null default 'published',
  add column if not exists submitted_by uuid references auth.users(id) on delete set null,
  add column if not exists submitter_email text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table directory_entries add constraint directory_entries_status_check
  check (status in ('pending', 'published', 'rejected'));
alter table directory_entries add constraint directory_entries_category_check
  check (category in ('issuer', 'infrastructure', 'custody', 'payments', 'exchange', 'defi', 'security', 'analytics')) not valid;
alter table directory_entries add constraint directory_entries_country_check
  check (country is null or country ~ '^[A-Z]{2}$') not valid;

create unique index if not exists directory_entries_slug_idx on directory_entries (slug);
create index if not exists directory_entries_status_idx on directory_entries (status, featured desc, name);

-- Reads: published entries for everyone; people also see their own submissions.
drop policy if exists "public read directory_entries" on directory_entries;
create policy "read published or own directory_entries" on directory_entries
  for select using (status = 'published' or submitted_by = auth.uid());

-- Self-submission: signed-in users can only create pending, non-featured entries as themselves.
create policy "submit directory_entries" on directory_entries
  for insert to authenticated
  with check (status = 'pending' and featured = false and submitted_by = auth.uid());

grant insert on directory_entries to authenticated;
grant select, insert, update, delete on directory_entries to service_role;
