# The Enchanted Observatory
**MMS102 Multimedia Portfolio Website — Assanova Laura**

## Open the website
Extract the ZIP and keep all of its files and folders together. Double-click `index.html` to open the portfolio, including the 3D models (embedded GLB data enables offline viewing). On Windows, `START_WINDOWS.bat` also opens the home page. To run a local web server when Python is installed, open a terminal in this folder and run:
```
python -m http.server 8000
```
Open http://localhost:8000. The local server provides an alternative way to run the portfolio.

## Contents
- `index.html` — home page and collection navigation
- `about.html` — creator introduction, interests and tools
- `images.html` — seven original illustrations, mixed-aspect masonry gallery and full-window viewer with a separate original-image tab
- `videos.html` — five original video uploads with native playback controls, a full-window viewer and full-screen option
- `audio.html` — three edited MP3 tracks in a vertical list with individual native playback controls
- `models.html` — three clickable model previews and original Blender downloads
- `model.html?id=...` — dedicated 3D view with rotation, zoom and reset for each project
- `js/projects.js` — project titles, concept, tools, work performed and authorship
- `media/` — self-contained project media files

## Media and attribution
The seven images, five videos, three edited MP3 files, and three original Blender files were supplied by Assanova Laura. Descriptive English titles, captions and general techniques were inferred from the supplied visuals and filenames; the exact software and external source credits should be confirmed by the portfolio author. Audio contained in original videos is retained. Video preview posters are frames extracted from the original video works. Model preview posters were rendered from the supplied models’ browser-compatible GLB copies in Blender. The videos were compressed for manageable download and GitHub file size limits without changing their proportions or duration.

The original Blender files were created in Blender 5.x, while the conversion environment had Blender 4.3.2. The browser GLB copies were reconstructed from the original stored mesh vertices, face topology, object transforms, face material assignments, and Principled shader base colours, then exported using Blender 4.3.2. These copies preserve the original geometry and basic material colours, but not advanced shader effects, external textures, animation, camera, lighting or other scene data. The large ground plane of the snowman and bear project is omitted only from the web preview to improve character framing. Original .blend files are provided unchanged. For exact Blender appearance, export originals directly from Blender 5.x as uncompressed glTF Binary (.glb), replacing the corresponding files in `media/models/`. Regenerate `js/model-data.js` with the new GLB bytes for file:// mode.

The audio section contains the three final edited files supplied by the portfolio author: Alice, Bell, and Enchanted Forest. The files are included unchanged. Alice contains an excerpt from Chapter II of Lewis Carroll’s Alice’s Adventures in Wonderland, translated into Russian by Alexandra Rozhdestvenskaya (Александра Рождественская). The attribution was verified against the text at https://books.yandex.kz/books/alisa-v-strane-chudes-alisa-v-zazerkale-StRpRXq9/read-online and the edition details at https://www.litres.ru/book/luis-kerroll/alisa-v-strane-chudes-2477085/. Only after-editing versions were supplied; no before-editing files or invented tracks are included. The captions describe the tracks in general terms rather than claiming specific effects or editing software that have not been confirmed. Original audio tracks within the supplied video files remain intact.

## Implementation and sources
- HTML5, CSS and plain JavaScript. All main pages are separate HTML documents.
- Canvas 2D API draws animated four-point stars using `requestAnimationFrame`. Pointer movement subtly brightens nearby stars.
- CSS animations: hover and focus feedback for collection cards, project tiles and buttons; reduced-motion settings are respected. No audio plays automatically.
- Images maintain aspect ratio and open in a full-window native dialog. Media uses built-in browser controls.
- Google <model-viewer> 4.1.0 (vendored, with license in `js/vendor/`): https://modelviewer.dev/examples/staging-and-camera-control.html — uses the camera-controls attribute to orbit and zoom each GLB on its own page. The example is referenced in the assignment. The local fallback provides interaction when WebGL 2 or JavaScript modules are unavailable.
- Custom offline WebGL viewer: uncompressed static GLB 2.0 triangular meshes with scene transformations, material base colours and embedded base-colour textures; camera orbit, zoom and reset. Complex material shaders, animation and compressed geometry are not supported. Software Canvas fallback supports rotation and zoom with simplified materials and depth-tested rendering.
- Design: portfolio mockups supplied by Assanova Laura, including the background and fox illustration excerpt. Fonts: Caveat and Cormorant Garamond (SIL Open Font License; licenses in assets/fonts).
- AI assistance (ChatGPT) was used to implement website code, prepare 3D compatibility exports.

## GitHub submission
Create a public repository under your own GitHub account, upload these exact files, and make actual meaningful commits as you review and revise the project. Submit the final repository URL, final commit hash, and matching ZIP as required. No GitHub repository is created or historical commits fabricated by this archive.
