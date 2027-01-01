-- S4: peg monitor and alerts.
-- The 5-minute sync (/api/cron/sync-markets) records a price snapshot per
-- monitored stablecoin (USD peg, market cap > $10M), opens/closes peg events
-- and emails users whose alert threshold was crossed.

-- Raw snapshots are kept 7 days (pruned by the sync); events are kept for history.
create index if not exists peg_snapshots_coin_time_idx on peg_snapshots (stablecoin_id, captured_at desc);
create index if not exists peg_snapshots_time_idx on peg_snapshots (captured_at);

-- A peg event is a continuous period with |deviation| > 0.1%. It closes once
-- the deviation is back under 0.05% (hysteresis, so noise doesn't flap it).
create table if not exists peg_events (
  id bigserial primary key,
  stablecoin_id text not null references stablecoins(id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  peak_level numeric not null check (peak_level in (0.1, 0.5, 1)),  -- highest threshold exceeded
  peak_deviation_pct numeric not null,   -- signed, largest |deviation| seen
  peak_price numeric,
  last_deviation_pct numeric not null,
  updated_at timestamptz not null default now()
);
create unique index if not exists peg_events_one_active_idx on peg_events (stablecoin_id) where ended_at is null;
create index if not exists peg_events_started_idx on peg_events (started_at desc);

alter table peg_events enable row level security;
create policy "public read peg_events" on peg_events for select using (true);
grant select on peg_events to anon, authenticated;
grant select, insert, update, delete on peg_events to service_role;
grant usage, select on sequence peg_events_id_seq to service_role;

-- Alerts: the address to notify (the signed-in user's email) and delivery tracking.
alter table alerts
  add column if not exists email text,
  add column if not exists last_notified_at timestamptz;
create unique index if not exists alerts_user_coin_threshold_idx on alerts (user_id, stablecoin_id, threshold_pct);

-- Per-coin stats for the monitor table: hourly average price over 24h
-- (sparkline) and the largest |deviation| over 24h and 7 days.
create or replace function peg_stats()
returns table (stablecoin_id text, prices_24h numeric[], max_dev_24h numeric, max_dev_7d numeric)
language sql stable
set search_path = public
as $$
  select
    s.stablecoin_id,
    (
      select array_agg(h.avg_price order by h.bucket)
      from (
        select date_trunc('hour', x.captured_at) as bucket, avg(x.price) as avg_price
        from peg_snapshots x
        where x.stablecoin_id = s.stablecoin_id and x.captured_at > now() - interval '24 hours'
        group by 1
      ) h
    ) as prices_24h,
    max(abs(s.deviation_pct)) filter (where s.captured_at > now() - interval '24 hours') as max_dev_24h,
    max(abs(s.deviation_pct)) as max_dev_7d
  from peg_snapshots s
  where s.captured_at > now() - interval '7 days'
  group by s.stablecoin_id
$$;

-- Price series for one coin, bucketed (avg/min/max per bucket) for the chart.
create or replace function peg_series(p_stablecoin text, p_hours int, p_bucket_minutes int)
returns table (bucket timestamptz, avg_price numeric, min_price numeric, max_price numeric)
language sql stable
set search_path = public
as $$
  select
    to_timestamp(floor(extract(epoch from captured_at) / (greatest(p_bucket_minutes, 1) * 60)) * greatest(p_bucket_minutes, 1) * 60) as bucket,
    avg(price), min(price), max(price)
  from peg_snapshots
  where stablecoin_id = p_stablecoin
    and captured_at > now() - make_interval(hours => least(greatest(p_hours, 1), 168))
  group by 1
  order by 1
$$;

grant execute on function peg_stats() to anon, authenticated, service_role;
grant execute on function peg_series(text, int, int) to anon, authenticated, service_role;
