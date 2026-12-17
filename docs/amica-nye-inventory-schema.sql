create schema if not exists amica_tickets;
revoke all on schema amica_tickets from public, anon, authenticated;

create table amica_tickets.allocation (
  event_key text primary key,
  party_limit integer not null check (party_limit between 0 and 50),
  dinner_limit integer not null check (dinner_limit between 0 and 30),
  legacy_party integer not null default 0 check (legacy_party >= 0),
  legacy_dinner integer not null default 0 check (legacy_dinner >= 0),
  party_enabled boolean not null default false,
  dinner_enabled boolean not null default false
);
insert into amica_tickets.allocation(event_key,party_limit,dinner_limit) values ('nye-2026',50,30);

create table amica_tickets.orders (
  id uuid primary key,
  event_key text not null references amica_tickets.allocation(event_key),
  kind text not null check (kind in ('party','dinner')),
  qty integer not null check (qty between 1 and 20),
  unit_pence integer not null check (unit_pence in (2000,5500)),
  email text not null,
  buyer_name text not null,
  booking_ref text,
  table_time text,
  state text not null check (state in ('creating','open','paid','expired')),
  stripe_id text unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  paid_at timestamptz,
  emailed_at timestamptz
);
create index on amica_tickets.orders(event_key,kind,state);
create index on amica_tickets.orders(expires_at) where state='open';
create index on amica_tickets.orders(booking_ref) where booking_ref is not null;
create table amica_tickets.passes (
  code uuid primary key,
  order_id uuid not null references amica_tickets.orders(id),
  checked_in_at timestamptz
);
create index on amica_tickets.passes(order_id);
alter table amica_tickets.allocation enable row level security;
alter table amica_tickets.orders enable row level security;
alter table amica_tickets.passes enable row level security;
revoke all on all tables in schema amica_tickets from public, anon, authenticated;
