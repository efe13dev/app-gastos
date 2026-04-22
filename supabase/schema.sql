create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  paid_by_user_id uuid not null references auth.users(id) on delete restrict,
  split_mode text not null default 'shared_50' check (split_mode in ('shared_50', 'for_other')),
  owed_by_user_id uuid references auth.users(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.expenses
  drop constraint if exists expenses_split_mode_owed_by_check;

alter table public.expenses
  add constraint expenses_split_mode_owed_by_check
  check (
    (split_mode = 'shared_50' and owed_by_user_id is null)
    or (split_mode = 'for_other' and owed_by_user_id is not null and owed_by_user_id <> paid_by_user_id)
  );

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
before update on public.expenses
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.expenses enable row level security;

create policy "profiles_owner_select"
on public.profiles
for select
using (auth.uid() = id);

create policy "profiles_owner_upsert"
on public.profiles
for insert
with check (auth.uid() = id);

create policy "profiles_owner_update"
on public.profiles
for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "households_member_select"
on public.households
for select
using (
  exists (
    select 1
    from public.household_members hm
    where hm.household_id = households.id
      and hm.user_id = auth.uid()
  )
);

create policy "households_member_insert"
on public.households
for insert
with check (true);

create policy "household_members_member_select"
on public.household_members
for select
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.household_members hm
    where hm.household_id = household_members.household_id
      and hm.user_id = auth.uid()
  )
);

create policy "household_members_self_insert"
on public.household_members
for insert
with check (user_id = auth.uid());

create policy "household_members_self_upsert"
on public.household_members
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "expenses_member_select"
on public.expenses
for select
using (
  exists (
    select 1
    from public.household_members hm
    where hm.household_id = expenses.household_id
      and hm.user_id = auth.uid()
  )
);

create policy "expenses_member_insert"
on public.expenses
for insert
with check (
  created_by = auth.uid()
  and exists (
    select 1
    from public.household_members hm
    where hm.household_id = expenses.household_id
      and hm.user_id = auth.uid()
  )
);

create policy "expenses_member_update"
on public.expenses
for update
using (
  exists (
    select 1
    from public.household_members hm
    where hm.household_id = expenses.household_id
      and hm.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.household_members hm
    where hm.household_id = expenses.household_id
      and hm.user_id = auth.uid()
  )
);

create policy "expenses_member_delete"
on public.expenses
for delete
using (
  exists (
    select 1
    from public.household_members hm
    where hm.household_id = expenses.household_id
      and hm.user_id = auth.uid()
  )
);
