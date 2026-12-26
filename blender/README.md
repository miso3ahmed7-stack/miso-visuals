Sources of the four films in `public/films` and the tools in `public/tools.glb`.

Run from this folder with `pip install bpy==5.2.6 opencv-python-headless pillow`: `python cinematic.py all` renders 96 frames to `out/`, `post.py 'out/lens/*.png' cinematic` grades and encodes them.
They expect `f.ttf` (Instrument Sans) and stills or frame sequences of the edits in `tex/` (`r0`–`r4` as 432 px wide jpg sequences at 24 fps, `w0`–`w7` as 16:9 stills).

The opening: `python camera.py x all` renders the 72 frames of the camera coming apart, `python camera.py idle all` the resting loop, then `post_camera.py` writes `public/camera`. The monitor plays `tex/show` (any 16:9 jpg sequence).
