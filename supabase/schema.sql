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

-- Starter content: the finished edits with their raw cuts, then the three Instagram reels.
insert into projects (id, data, position)
select 'prj-'||s, jsonb_build_object('title',t,'description',d,'category', case when s='coach' then 'Talking head' else 'Fitness reel' end,'year','','coverUrl','','instagramUrl','',
  'videoUrl','/videos/'||s||'-after.mp4','posterUrl','/videos/'||s||'-after.jpg','featured',n=0), n
from (values (1,'shoulders','Shoulder workout','Sixteen exercises in 45 seconds. Neon motion arcs, 3D titles and anatomy cards turn raw gym takes into a guided session.'),
  (2,'muscle-guide','Muscle guide','Eight muscle groups filmed against one plain wall. Bold 3D titles, animated arrows and live exercise lists turn it into a training guide.'),
  (0,'coach','Coach explainer','One locked-off take at a table. Glowing Arabic captions, animated charts and full-screen motion graphics carry the argument.'),
  (3,'full-body','Full body workout','Eight exercises, one minute. Raw takes turned into a guided session with glowing titles, set counts and muscle maps.'),
  (4,'biceps','Biceps workout','Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade.')) v(n,s,t,d) on conflict do nothing;
insert into comparisons (id, data, position)
select 'cmp-'||s, jsonb_build_object('title',t,'description',d,'beforeLabel','BEFORE','afterLabel','AFTER','instagramUrl','',
  'videoUrl','/videos/'||s||'-after.mp4','posterUrl','/videos/'||s||'-after.jpg',
  'beforeVideoUrl','/videos/'||s||'-before.mp4','afterVideoUrl','/videos/'||s||'-after.mp4',
  'beforePosterUrl','/videos/'||s||'-before.jpg','afterPosterUrl','/videos/'||s||'-after.jpg'), n
from (values (0,'shoulders','Shoulder workout','Sixteen exercises in 45 seconds. Neon motion arcs, 3D titles and anatomy cards turn raw gym takes into a guided session.'),
  (1,'muscle-guide','Muscle guide','Eight muscle groups filmed against one plain wall. Bold 3D titles, animated arrows and live exercise lists turn it into a training guide.'),
  (2,'coach','Coach explainer','One locked-off take at a table. Glowing Arabic captions, animated charts and full-screen motion graphics carry the argument.'),
  (3,'full-body','Full body workout','Eight exercises, one minute. Raw takes turned into a guided session with glowing titles, set counts and muscle maps.'),
  (4,'biceps','Biceps workout','Raw gym takes turned into a guided workout reel, with animated titles, anatomy callouts and a new grade.')) v(n,s,t,d) on conflict do nothing;
insert into comparisons (id, data, position)
select 'cmp-seed-' || n, jsonb_build_object('title','Reel 0'||n,
  'description','Raw footage on one side, the finished edit on the other. Watch the full transformation on Instagram.',
  'beforeLabel','BEFORE','afterLabel','AFTER','videoUrl','','posterUrl','','beforeVideoUrl','','afterVideoUrl','',
  'beforePosterUrl','','afterPosterUrl','','instagramUrl','https://www.instagram.com/reel/'||code||'/'), n+4
from (values (1,'DblGVEPB0hQ'),(2,'DfkCw1rOMni'),(3,'DfGVvcABgWT')) v(n,code) on conflict do nothing;
