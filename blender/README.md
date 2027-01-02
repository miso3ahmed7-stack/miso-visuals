Sources of the four films in `public/films` and the tools in `public/tools.glb`.

Run from this folder with `pip install bpy==5.2.6 opencv-python-headless pillow`: `python grade.py all`, `mid` and `half` render 96 frames in two halves and then the 96 between them to `out/`, 192 at 60 a second, `post_films.py grade_tall cinematic-tall 900x1600 24` joins them, sharpens and encodes them.
They expect `f.ttf` (Instrument Sans) and stills or frame sequences of the edits in `tex/` (`r0`–`r4` as 432 px wide jpg sequences at 24 fps, `w0`–`w7` as 16:9 stills).

`FILM=tall` renders the upright cut for phones, `FILM=hd` the wide one.

The opening: `python timeline.py` draws the display on the desk, `python desk.py wide bg studio 100 52 out.png` photographs the stage (`bg`: `studio`, `wall`) and the grading desk (`fg`: `studio`, `wall`, `desk`), upright and wide: ten renders. `post_hero.py` packs them and the stills for the first paint into `public/hero`. The line it prints goes into `SEAT` in `src/components/site/sign.ts`.

The studio behind the scenes: `python stage.py takes-wide 100 110 out.png` (also `takes-tall`, `hall-*`, `work-*`) renders it in the perspective of the scene that stands in it, and `post_stage.py` writes `public/set`. Distances and sizes are in halves of the front screen's height and must match `src/components/site/set.ts`.

The last scene: `python sign.py wide bg studio 100 56 out.png` photographs the sign and the stage once for each source of light (`studio`, `wall`, `sign`), the stage (`bg`) apart from the letters (`fg`), upright (`tall`) and wide: twelve renders. `post_sign.py` packs them into `public/set/end-*`. The line it prints goes into `src/components/site/sign.ts`. `brand.ttf` is Anybody at weight 800, width 112.

The film cans of "All projects": `python can.py steel left 1000 110 out.png` and so on, each finish (`steel`, `enamel`, `worn`, and `paper`, the can wrapped in white tape) under each light (`left`, `right`, `top`): twelve renders. `post_can.py` puts them on one sheet, `public/shot/cans.webp`; the page bends the labels round the cans itself.

The slate beside the brief: `slate_ink.py` draws what is printed on it and the digits of its clock, `python slate.py board 1500 120 out.png` and `stick` render it, `post_slate.py` packs it. The desk behind the words about the studio: `python macro.py <wide|tall> 100 50 out.png <far|mid|near>`, six renders with the focus in three places, packed by `post_macro.py` into `public/set/pull-*`.

The guide on phones: `film-guide.js` records the live robot 60 times a second into `raw60/`, `post_guide.py` finds the cleanest loop in each move, packs `public/guide/*.reel` and prints the table that goes into `src/components/site/guide-film.ts`.

The robot itself is `robot/guide-scene.ts` (three.js, not part of the site): bundle it with esbuild for `film-guide.js`.
