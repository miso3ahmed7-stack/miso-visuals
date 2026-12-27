# MISO_VISUALS

Portfolio for Ahmed Khamis: Next.js 15, GSAP ScrollTrigger, Lenis and one WebGL light.

```bash
npm install
npm run dev
```

The site works with no configuration, using the content in `src/lib/defaults.ts`.

## Admin (`/admin`)

Copy `.env.example` to `.env.local` and fill in **one** backend:

- **Supabase** (needed on Vercel or Netlify): run `supabase/schema.sql`, create a user in Supabase Auth, put that email in `ADMIN_EMAILS`.
- **Your own server**: set `ADMIN_PASSWORD` (10+ characters). Content and uploads live in `CONTENT_DIR`; back it up. Behind a proxy, use HTTPS, and make sure it sets `X-Forwarded-For` itself, since login limits count by that address.

Both need `ADMIN_SESSION_SECRET` (32+ characters). With neither, the dashboard is off and says so.

## Where things are

- `src/components/site/Atmosphere.tsx`: the light. `SCENES` sets its position per section.
- `src/components/site/Hero.tsx`, `Work.tsx`, `Compare.tsx`, `Process.tsx`: the scroll scenes.
- `src/app/(site)/site.css`: colours, glow and layout.
- `src/components/site/Kinetic.tsx`: the living wordmark. Letters share one line edge to edge through the font's width axis; the underscore takes up the slack.
- `src/components/site/Worlds.tsx`: "What we make". Four films in `public/films`, modelled and rendered in Blender for this site; texts and links are in `FORMATS` (`src/lib/defaults.ts`).
- `src/components/site/space.ts`: the shared 3D room (one WebGL canvas that moves between sections): flying prints, falling editing tools (`public/tools.glb`, modelled in Blender), camera dives.
- `src/components/site/Team.tsx` + `handoff.ts`: the bright team section. The film runs from scroll in that room, using a raw frame, its separated graphics and the finished frame in `public/handoff`.
- `src/components/site/Index.tsx` + `bend.ts`: the project list and its hover preview.
- `src/components/site/flipbook.ts`: scroll-driven frame runs, decoded a few at a time. Phones use it for everything that is live 3D on desktop (`isPhone` in `motion.ts`).
- `src/components/site/Hero.tsx`: the cinema camera that comes apart with the scroll. Frames in `public/camera` (`w` wide, `s` small screens), rendered by `blender/camera.py`.
- `public/videos/*-s.mp4`: 12-second silent copies used wherever a built-in video plays by itself.
- `src/components/site/EditMark.tsx`: the playhead that follows the mouse or finger.
- `src/components/site/Guide.tsx`: the robot that presents the videos. Its stops and lines are in `plan()`; `guide-scene.ts` draws it.
- `public/frames/`: stills that fly in around "Selected work", listed in `FRAMES` (`src/lib/defaults.ts`).
- `src/lib/store/`: the content backends.

Instagram reels only play through Instagram's own embed; upload a video in the dashboard to play it directly.
