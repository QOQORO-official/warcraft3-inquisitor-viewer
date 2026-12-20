# Warcraft III Inquisitor Viewer

A local Three.js viewer for [Inquisitor by ZoomMan](https://www.hiveworkshop.com/threads/inquisitor.368282/). It includes the full-body model, the MDX and Blender portrait exports, and the Garithos portrait with the repaired lips and neck, plus the Daz Garithos portrait. Each GLB embeds its model textures. The original model credits are in [the source readme](assets/source/readme.html).

## Run locally

Install Python and Node.js, then run from the repository root.

```sh
python -m pip install -r requirements.txt
npm ci
python app.py
```

Open [the viewer](http://127.0.0.1:5000/). Use the Model, Portrait, Garithos, and Garithos Daz buttons to switch views. The Blender portrait is available at [its own entry point](http://127.0.0.1:5000/?portrait=blender).

Drag to orbit, scroll to zoom, and right-drag to pan. Press **R** to reframe, **Space** to toggle playback, or **F** for fullscreen. Scrubbing pauses playback. The GLB button downloads the selected model.

## Rebuild and test

`npm run build` regenerates the full-body and MDX portrait GLBs from the bundled MDX files and portrait maps. `node convert.mjs --portrait` regenerates only the MDX portrait. The Blender, Garithos, and Garithos Daz GLBs are prebuilt exports.

With Flask running and Chrome installed, run `npm test` to exercise the model switches, animations, and GLB downloads. The server accepts a `PORT` environment variable. Set `VIEWER_URL` for tests against a different address.
