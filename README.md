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
- `src/components/site/wordmark-scene.ts`: the metal 3D wordmark. `glyphs.json` holds the letter outlines (Anybody, width 110, weight 900). Brands with other characters fall back to plain text.
- `src/components/site/EditMark.tsx`: the playhead that follows the mouse or finger.
- `src/components/site/Guide.tsx`: the little director who shows visitors around. Its stops and lines are in `plan()`; `guide-scene.ts` draws it.
- `public/frames/`: stills in the 3D ring, listed in `FRAMES` (`src/lib/defaults.ts`).
- `src/lib/store/`: the content backends.

Instagram reels only play through Instagram's own embed; upload a video in the dashboard to play it directly.
