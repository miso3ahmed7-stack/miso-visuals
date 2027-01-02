Sources of the four films in `public/films` and the tools in `public/tools.glb`.

Run from this folder with `pip install bpy==5.2.6 opencv-python-headless pillow`: `python grade.py all`, `mid` and `half` render 96 frames in two halves and then the 96 between them to `out/`, 192 at 60 a second, `post_films.py grade_tall cinematic-tall 900x1600 24` joins them, sharpens and encodes them.
They expect `f.ttf` (Instrument Sans) and stills or frame sequences of the edits in `tex/` (`r0`–`r4` as 432 px wide jpg sequences at 24 fps, `w0`–`w7` as 16:9 stills).

`FILM=tall` renders the upright cut for phones, `FILM=hd` the wide one.

The opening: `python room.py tall fin bg` and so on render the cutting room twice, as it comes in (`raw`) and as it goes out (`fin`), with the timeline (`fg`) apart from the room (`bg`); `post_room.py` writes `public/hero`. The page lays the live videos exactly over the middle screen, so the rectangle that `room.py` prints must match `--sx --sy --sw --sh` in `site.css`. `tex/room` holds matching stills of the raw and finished edits.

The studio behind the scenes: `python stage.py takes-wide 100 110 out.png` (also `takes-tall`, `hall-*`, `work-*`) renders it in the perspective of the scene that stands in it, and `post_stage.py` writes `public/set`. Distances and sizes are in halves of the front screen's height and must match `src/components/site/set.ts`.

The last scene: `python sign.py wide bg studio 100 56 out.png` photographs the sign and the stage once for each source of light (`studio`, `wall`, `sign`), the stage (`bg`) apart from the letters (`fg`), upright (`tall`) and wide: twelve renders. `post_sign.py` packs them into `public/set/end-*`. The line it prints goes into `src/components/site/sign.ts`. `brand.ttf` is Anybody at weight 800, width 112.

The guide on phones: `film-guide.js` records the live robot 60 times a second into `raw60/`, `post_guide.py` finds the cleanest loop in each move, packs `public/guide/*.reel` and prints the table that goes into `src/components/site/guide-film.ts`.

The robot itself is `robot/guide-scene.ts` (three.js, not part of the site): bundle it with esbuild for `film-guide.js`.
