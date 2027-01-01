-- S7: analysis tools.
-- 1. Stablecoin yields from DefiLlama (yields.llama.fi) for Aave v3, Compound v3 and Curve,
--    refreshed about once an hour by the market sync (/api/cron/sync-markets).
-- 2. Daily supply per chain of the largest stablecoins, for the cross-chain flows view.
-- Safe to re-run.

create table if not exists yield_pools (
  pool text primary key,              -- DefiLlama pool id (uuid)
  project text not null,              -- aave-v3 | compound-v3 | curve-dex
  chain text not null,
  symbol text not null,               -- e.g. USDC, or DAI-USDC-USDT for Curve pools
  pool_meta text,
  exposure text,                      -- single | multi
  tvl_usd numeric not null,
  apy numeric,                        -- total APY in %, base + rewards
  apy_base numeric,
  apy_reward numeric,
  apy_mean_30d numeric,
  apy_pct_7d numeric,                 -- change in APY over 7 days, percentage points
  listed boolean not null default true,  -- false once a pool drops out of the feed
  history_backfilled boolean not null default false,  -- a year of daily history loaded from DefiLlama
  updated_at timestamptz not null default now()
);
alter table yield_pools add column if not exists history_backfilled boolean not null default false;
create index if not exists yield_pools_listed_tvl_idx on yield_pools (tvl_usd desc) where listed;

-- One row per pool and day (UTC): APY and TVL history for the charts.
create table if not exists yield_history (
  pool text not null references yield_pools(pool) on delete cascade,
  date date not null,
  apy numeric,
  tvl_usd numeric,
  primary key (pool, date)
);
create index if not exists yield_history_date_idx on yield_history (date);

alter table yield_pools enable row level security;
alter table yield_history enable row level security;
drop policy if exists "public read yield_pools" on yield_pools;
create policy "public read yield_pools" on yield_pools for select using (true);
drop policy if exists "public read yield_history" on yield_history;
create policy "public read yield_history" on yield_history for select using (true);

grant select on yield_pools, yield_history to anon, authenticated;
grant select, insert, update, delete on yield_pools, yield_history to service_role;

-- Daily circulating supply (USD) per stablecoin and chain. The sync writes today's row
-- for the 10 largest stablecoins and backfills past days from DefiLlama, one coin per run.
create table if not exists stablecoin_chain_daily (
  stablecoin_id text not null references stablecoins(id),
  chain text not null,
  date date not null,
  circulating_usd numeric not null,
  primary key (stablecoin_id, chain, date)
);
create index if not exists stablecoin_chain_daily_date_idx on stablecoin_chain_daily (date);
alter table stablecoins add column if not exists chain_history_backfilled boolean not null default false;

alter table stablecoin_chain_daily enable row level security;
drop policy if exists "public read stablecoin_chain_daily" on stablecoin_chain_daily;
create policy "public read stablecoin_chain_daily" on stablecoin_chain_daily for select using (true);
grant select on stablecoin_chain_daily to anon, authenticated;
grant select, insert, update, delete on stablecoin_chain_daily to service_role;
