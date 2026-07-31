alter table public.brand_kits alter column created_by drop not null;
alter table public.brand_kits drop constraint if exists brand_kits_created_by_fkey;
alter table public.brand_kits
  add constraint brand_kits_created_by_fkey
  foreign key (created_by) references public.profiles(id) on delete set null;

alter table public.projects alter column created_by drop not null;
alter table public.projects drop constraint if exists projects_created_by_fkey;
alter table public.projects
  add constraint projects_created_by_fkey
  foreign key (created_by) references public.profiles(id) on delete set null;

alter table public.assets alter column uploaded_by drop not null;
alter table public.assets drop constraint if exists assets_uploaded_by_fkey;
alter table public.assets
  add constraint assets_uploaded_by_fkey
  foreign key (uploaded_by) references public.profiles(id) on delete set null;
