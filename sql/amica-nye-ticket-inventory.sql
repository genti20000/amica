begin;
create table if not exists public.amica_nye_inventory (
 kind text primary key check(kind in ('party','dinner')),
 capacity integer not null check(capacity>=0),
 price_pence integer not null check(price_pence>0)
);
insert into public.amica_nye_inventory values ('party',50,2000),('dinner',30,5500) on conflict do nothing;
create table if not exists public.amica_nye_orders (
 id uuid primary key default gen_random_uuid(),
 kind text not null references public.amica_nye_inventory(kind),
 quantity integer not null check(quantity>0),
 amount_pence integer not null check(amount_pence>0),
 email text not null,
 booking_reference text,
 stripe_session text unique,
 state text not null default 'held' check(state in ('held','paid','released')),
 created_at timestamptz not null default now()
);
alter table public.amica_nye_inventory enable row level security;
alter table public.amica_nye_orders enable row level security;
revoke all on public.amica_nye_inventory,public.amica_nye_orders from anon,authenticated;
grant select,insert,update on public.amica_nye_inventory,public.amica_nye_orders to service_role;
create or replace function public.amica_nye_reserve(p_kind text,p_quantity integer,p_email text,p_reference text)
returns public.amica_nye_orders language plpgsql security invoker set search_path=public as $$
declare inv public.amica_nye_inventory; ord public.amica_nye_orders; used integer;
begin
select * into strict inv from public.amica_nye_inventory where kind=p_kind for update;
if p_quantity is null or p_quantity<1 or p_quantity>inv.capacity then raise exception 'Invalid quantity'; end if;
if p_kind='dinner' and coalesce(trim(p_reference),'')='' then raise exception 'Table reference required'; end if;
select coalesce(sum(quantity),0) into used from public.amica_nye_orders where kind=p_kind and state in ('held','paid');
if used+p_quantity>inv.capacity then raise exception 'Insufficient availability'; end if;
insert into public.amica_nye_orders(kind,quantity,amount_pence,email,booking_reference) values(p_kind,p_quantity,p_quantity*inv.price_pence,p_email,p_reference) returning * into ord;
return ord;
end $$;
revoke all on function public.amica_nye_reserve(text,integer,text,text) from public,anon,authenticated;
grant execute on function public.amica_nye_reserve(text,integer,text,text) to service_role;
commit;
