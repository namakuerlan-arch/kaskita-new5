create extension if not exists pgcrypto;
create table households(id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz default now());
create table members(household_id uuid references households on delete cascade, user_id uuid references auth.users on delete cascade, name text, role text default 'member', primary key(household_id,user_id));
create unique index on members(user_id);
create function my_hid() returns uuid language sql stable security definer set search_path=public as $$ select household_id from members where user_id=auth.uid() $$;

create table categories(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), name text, type text, icon text);
create table transactions(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), type text, amount numeric, category_id uuid references categories on delete restrict, date date default current_date, note text, created_name text);
create table budgets(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), name text, start_date date, end_date date, initial_amount numeric default 0, description text);
create table budget_items(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), budget_id uuid references budgets on delete cascade, type text, name text, amount numeric, category_id uuid references categories on delete set null);
create table assets(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), name text, kind text, amount numeric, acquired_on date, monthly_yield numeric default 0, note text);
create table debts(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), creditor text, kind text, rate numeric default 0, principal numeric, outstanding numeric, tenor int, monthly_payment numeric, due_day int, payoff_date date, status text default 'Aktif');
create table goals(id uuid primary key default gen_random_uuid(), household_id uuid default my_hid(), created_at timestamptz default now(), name text, target_amount numeric, target_month date, saved numeric default 0, priority text default 'Sedang');

do $$ declare t text; begin
 foreach t in array array['categories','transactions','budgets','budget_items','assets','debts','goals'] loop
  execute format('alter table %I enable row level security', t);
  execute format('create policy hh on %I for all to authenticated using (household_id = my_hid()) with check (household_id = my_hid())', t);
 end loop; end $$;
alter table households enable row level security; alter table members enable row level security;
create policy hh_sel on households for select to authenticated using (id = my_hid());
create policy mem_sel on members for select to authenticated using (household_id = my_hid());
create policy mem_del on members for delete to authenticated using (household_id = my_hid() and exists(select 1 from members m where m.user_id=auth.uid() and m.role='admin'));

create function create_household(hname text, myname text) returns uuid language plpgsql security definer set search_path=public as $$
declare h uuid; begin
 insert into households(name) values(hname) returning id into h;
 insert into members(household_id,user_id,name,role) values(h,auth.uid(),myname,'admin');
 insert into categories(household_id,name,type,icon) values
  (h,'Makan & Minum','expense','🍔'),(h,'Tagihan','expense','🏠'),(h,'Belanja Dapur','expense','🛒'),(h,'Transportasi','expense','🚗'),
  (h,'Kesehatan','expense','🏥'),(h,'Pendidikan','expense','🎓'),(h,'Pakaian','expense','👕'),(h,'Hiburan','expense','🎉'),(h,'Lain-lain','expense','📦'),
  (h,'Gaji','income','💰'),(h,'Bonus/THR','income','🎁'),(h,'Investasi','income','📈'),(h,'Pendapatan Lain','income','💵');
 return h; end $$;
create function join_household(hid uuid, myname text) returns void language plpgsql security definer set search_path=public as $$
begin
 if (select count(*) from members where household_id=hid) >= 5 then raise exception 'Maksimal 5 anggota'; end if;
 insert into members(household_id,user_id,name,role) values(hid,auth.uid(),myname,'member'); end $$;
