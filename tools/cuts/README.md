# The timelines in the player

Every built-in film has a raw take cut to the same frames (`public/videos/<film>-before.mp4` and `-after.mp4`). These scripts compare the two and write what the player shows: `public/cuts/<film>.json` (cuts, titles, graphics, motion and loudness, in frames at 30 a second) and `public/cuts/<film>.webp` (a sheet of stills).

Needs Python with numpy, scipy, opencv and pillow, and ffmpeg.

1. `python gfx.py <film>` grades the raw take to the finished one and saves, for every frame, how far each pixel is from it: what was put on top.
2. `python build.py <film>` reads from that when each title, muscle map and moving graphic comes and goes. The names of the titles and where they stand in the picture are listed per film in the script.
3. `python final.py` adds the sound and the stills and writes the files. "Coach explainer" is listed by hand, because most of it is full-screen graphics.

A film without these files still plays; its timeline is one plain clip. `cards.js` (Playwright, with the site running on port 3500) makes the pictures that links to a film carry, `public/cards/<film>.jpg`.
