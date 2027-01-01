-- S6: regulation tracker and research library.
-- Extends the regulations and research_items tables from 0001 (column names moved to English)
-- and adds a timeline of regulatory events. Safe to re-run.

-- ---------------------------------------------------------------- regulations
-- One row per jurisdiction (a country, or the EU as a bloc).
do $$
declare
  r record;
begin
  for r in select * from (values
      ('regulations', 'pais', 'jurisdiction'), ('regulations', 'regulacion', 'framework'),
      ('regulations', 'estado', 'status'), ('regulations', 'fecha', 'effective_date'), ('regulations', 'enlace', 'url'),
      ('research_items', 'titulo', 'title'), ('research_items', 'autor', 'authors')
    ) as m(tbl, old_name, new_name)
  loop
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = r.tbl and column_name = r.old_name) then
      execute format('alter table public.%I rename column %I to %I', r.tbl, r.old_name, r.new_name);
    end if;
  end loop;
end $$;

alter table regulations
  alter column framework drop not null,
  add column if not exists name text,
  add column if not exists region text,
  add column if not exists regulator text,
  add column if not exists summary text,
  add column if not exists next_step text,
  add column if not exists sources text[] not null default '{}',
  add column if not exists last_reviewed date,
  add column if not exists updated_at timestamptz not null default now();

alter table regulations drop constraint if exists regulations_status_check;
alter table regulations add constraint regulations_status_check
  check (status in ('in_force', 'enacted', 'in_progress', 'none', 'restricted')) not valid;
alter table regulations drop constraint if exists regulations_jurisdiction_check;
alter table regulations add constraint regulations_jurisdiction_check
  check (jurisdiction ~ '^[A-Z]{2}$') not valid;

create unique index if not exists regulations_jurisdiction_idx on regulations (jurisdiction);

-- ---------------------------------------------------------- regulatory_events
create table if not exists regulatory_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  event_date date not null,
  -- 'month' when only the month is known (shown as "Jul 2025").
  date_precision text not null default 'day' check (date_precision in ('day', 'month')),
  -- ISO code of the jurisdiction, EU, or XX for international bodies (FSB, BIS...).
  jurisdiction text not null check (jurisdiction ~ '^[A-Z]{2}$'),
  title text not null,
  description text,
  kind text not null check (kind in ('law', 'regulation', 'guidance', 'consultation', 'licensing', 'enforcement', 'market', 'standard')),
  url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists regulatory_events_date_idx on regulatory_events (event_date desc);
create index if not exists regulatory_events_jurisdiction_idx on regulatory_events (jurisdiction, event_date desc);

alter table regulatory_events enable row level security;
drop policy if exists "public read regulatory_events" on regulatory_events;
create policy "public read regulatory_events" on regulatory_events for select using (true);

grant select on regulatory_events to anon, authenticated;
grant select, insert, update, delete on regulations, regulatory_events to service_role;

-- ------------------------------------------------------------- research_items
alter table research_items
  add column if not exists slug text,
  add column if not exists publisher text,
  add column if not exists year int check (year between 1900 and 2100),
  add column if not exists category text,
  add column if not exists summary text,
  add column if not exists updated_at timestamptz not null default now();

alter table research_items alter column tags set default '{}';
alter table research_items drop constraint if exists research_items_category_check;
alter table research_items add constraint research_items_category_check
  check (category in ('academic', 'policy', 'industry', 'whitepaper')) not valid;

create unique index if not exists research_items_slug_idx on research_items (slug);
create index if not exists research_items_year_idx on research_items (year desc);

grant select, insert, update, delete on research_items to service_role;
