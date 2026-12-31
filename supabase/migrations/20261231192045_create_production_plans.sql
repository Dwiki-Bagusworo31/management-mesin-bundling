create table if not exists public.production_plans (
  id uuid primary key default gen_random_uuid(),
  machine_id integer not null references public.machine_records(machine_id) on update cascade on delete restrict,
  machine_code_snapshot text not null,
  machine_name_snapshot text not null,
  product_name text not null,
  product_weight numeric not null check (product_weight > 0),
  packaging text not null,
  pcs integer not null check (pcs > 0),
  bundles_per_box integer not null check (bundles_per_box > 0),
  speed_bundles_per_minute numeric not null check (speed_bundles_per_minute > 0),
  theoretical_boxes_per_hour numeric not null check (theoretical_boxes_per_hour >= 0),
  theoretical_boxes_per_5h numeric not null check (theoretical_boxes_per_5h >= 0),
  theoretical_boxes_per_4_5h numeric not null check (theoretical_boxes_per_4_5h >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.production_plans enable row level security;
revoke all on table public.production_plans from anon, authenticated;
grant select, insert, update, delete on table public.production_plans to authenticated;

create policy "Authenticated users can read production plans"
on public.production_plans for select to authenticated using (true);
create policy "Authenticated users can create production plans"
on public.production_plans for insert to authenticated with check (true);
create policy "Authenticated users can update production plans"
on public.production_plans for update to authenticated using (true) with check (true);
create policy "Authenticated users can delete production plans"
on public.production_plans for delete to authenticated using (true);

create index if not exists production_plans_created_at_idx on public.production_plans (created_at desc);
create index if not exists production_plans_machine_id_idx on public.production_plans (machine_id);
