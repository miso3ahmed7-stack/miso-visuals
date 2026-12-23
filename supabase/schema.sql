-- Run once in the Supabase SQL editor.
create table if not exists site_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table if not exists projects (
  id text primary key, data jsonb not null default '{}', published boolean not null default true,
  position int not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists comparisons (like projects including all);

-- RLS on, no policies: only the server's service-role key can touch these.
alter table site_settings enable row level security;
alter table projects enable row level security;
alter table comparisons enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 209715200,
  array['image/jpeg','image/png','image/webp','image/avif','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

-- Starter content: the three reels.
insert into projects (id, data, position)
select 'prj-seed-' || n, jsonb_build_object('title','Reel 0'||n,'description','A short-form edit published on @miso_visuals.',
  'category','Before & After','year','','coverUrl','','posterUrl','','videoUrl','','featured', n=1,
  'instagramUrl','https://www.instagram.com/reel/'||code||'/'), n-1
from (values (1,'DblGVEPB0hQ'),(2,'DfkCw1rOMni'),(3,'DfGVvcABgWT')) v(n,code) on conflict do nothing;
insert into comparisons (id, data, position)
select 'cmp-seed-' || n, jsonb_build_object('title','Before & After — 0'||n,
  'description','Raw footage on one side, the finished edit on the other. Watch the full transformation on Instagram.',
  'beforeLabel','BEFORE','afterLabel','AFTER','videoUrl','','posterUrl','','beforeVideoUrl','','afterVideoUrl','',
  'beforePosterUrl','','afterPosterUrl','','instagramUrl','https://www.instagram.com/reel/'||code||'/'), n-1
from (values (1,'DblGVEPB0hQ'),(2,'DfkCw1rOMni'),(3,'DfGVvcABgWT')) v(n,code) on conflict do nothing;
