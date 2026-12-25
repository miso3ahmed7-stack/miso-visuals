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

-- Starter content: the biceps before/after, then the three Instagram reels.
insert into projects (id, data, position) values ('prj-biceps', '{"title":"Biceps workout","description":"Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade.","category":"Fitness reel","year":"","coverUrl":"","posterUrl":"/videos/biceps-after.jpg","instagramUrl":"","videoUrl":"/videos/biceps-after.mp4","featured":true}', 0) on conflict do nothing;
insert into comparisons (id, data, position) values ('cmp-biceps', '{"title":"Biceps workout","description":"Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade.","beforeLabel":"BEFORE","afterLabel":"AFTER","instagramUrl":"","videoUrl":"/videos/biceps-after.mp4","posterUrl":"/videos/biceps-after.jpg","beforeVideoUrl":"/videos/biceps-before.mp4","afterVideoUrl":"/videos/biceps-after.mp4","beforePosterUrl":"/videos/biceps-before.jpg","afterPosterUrl":"/videos/biceps-after.jpg"}', 0) on conflict do nothing;
insert into comparisons (id, data, position)
select 'cmp-seed-' || n, jsonb_build_object('title','Reel 0'||n,
  'description','Raw footage on one side, the finished edit on the other. Watch the full transformation on Instagram.',
  'beforeLabel','BEFORE','afterLabel','AFTER','videoUrl','','posterUrl','','beforeVideoUrl','','afterVideoUrl','',
  'beforePosterUrl','','afterPosterUrl','','instagramUrl','https://www.instagram.com/reel/'||code||'/'), n
from (values (1,'DblGVEPB0hQ'),(2,'DfkCw1rOMni'),(3,'DfGVvcABgWT')) v(n,code) on conflict do nothing;
