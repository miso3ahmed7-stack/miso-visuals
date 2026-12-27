Sources of the four films in `public/films` and the tools in `public/tools.glb`.

Run from this folder with `pip install bpy==5.2.6 opencv-python-headless pillow`: `python cinematic.py all` renders 96 frames to `out/`, `post.py 'out/lens/*.png' cinematic` grades and encodes them.
They expect `f.ttf` (Instrument Sans) and stills or frame sequences of the edits in `tex/` (`r0`–`r4` as 432 px wide jpg sequences at 24 fps, `w0`–`w7` as 16:9 stills).

`FILM=tall` renders the upright cut for phones, `FILM=hd` the wide one.

The opening: `python camera.py tall x all` and `python camera.py wide x all` render the camera coming apart; `restA` and `restB` instead of `x` render the two exposures of the first screen. `post_camera.py` then writes `public/camera`. The monitor plays `tex/show` (any 16:9 jpg sequence).
