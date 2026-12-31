alter table public.production_plans add column if not exists planned_start_date date;
alter table public.production_plans add column if not exists duration_days integer;
alter table public.production_plans drop constraint if exists production_plans_duration_days_check;
alter table public.production_plans add constraint production_plans_duration_days_check check (duration_days is null or duration_days between 1 and 365);
