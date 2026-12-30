# TraWeller Map - handoff (read this first in a new session)

Owner: Arjun (arkives.in / Geominds). Date of this handoff: 2026-12-29.

## 1. Goal
TraWeller Map is a standalone, single-file browser tool that turns a journey into a route map, animated GIF or 9:16 story video.
Two inputs: manual stops (place, mode of arrival, date) or Google Timeline JSON. It started inside the Schemify project and is now moved out.
Targets: GitHub repo https://github.com/arkarjun/TraWellerMap, GitHub Pages (https://arkarjun.github.io/TraWellerMap/), and Netlify at `labs.geominds.in/traweller`.

## 2. Current state (end of this session)
- Built and passing automated tests (logic 31 checks pass fresh; gif/dom need `npm install` first - jsdom/@napi-rs/canvas are not committed, see .gitignore). **Never opened in a real browser**: WebGL rendering, 3D terrain look, camera framing, MediaRecorder, mobile layout and touch dragging are untested. One known test-infra gap: 2 dom.test.js assertions fail with `f.text is not a function` on a freshly `npm install`-ed jsdom (File.text() missing) - not caused by app code, not yet fixed.
- **Pushed to GitHub**: repo is live, public, at https://github.com/arkarjun/TraWellerMap (main branch). Local repo was created and committed via GitHub Desktop (author: ark Arjun, GitHub Desktop's logged-in identity - do not reset this in future sessions). The remote already existed with a placeholder README+LICENSE (unrelated history) and was overwritten with a **force push**, with Arjun's explicit confirmation. Remote `origin` is configured in `.git/config`, branch `main` tracks `origin/main`.
- Added this session: `LICENSE` (MIT), expanded `README.md` (About/Features/Tutorial/Licence sections, privacy note mentions analytics), host-gated GoatCounter analytics snippet in `src/template.html` (`data-goatcounter`, only loads on `arkarjun.github.io` / `labs.geominds.in` hostnames - never on localhost or a fork).
- GitHub Pages and Netlify are not set up yet for this repo (next step: Settings > Pages on github.com).
- Branding fix: the locked brand overlay (`BRAND_TEXT` in `src/app.js`, stamped on every exported video/GIF/PNG) said just "TraWeller <3 (...)"; now says "TraWeller Map <3 (...)". Also fixed the matching Studio sidebar label ("TraWeller brand text" -> "TraWeller Map brand text") and README's Features bullet. Swept the whole repo for other bare "TraWeller" (no "Map") mentions - none left outside of technical identifiers (repo name TraWellerMap, npm package name traweller-map, GoatCounter hostname), which are correctly left as-is.
- Schemify cleanup (delete travel-map items from the Schemify repo/folders) is **pending Arjun's explicit deletion approval**; nothing deleted yet.
- Live old page https://arkarjun.github.io/Schemify/travel-map/ still serves the old Leaflet version.
- **This session (not yet pushed)**: four passes, all built and test-covered (full suite still only has the one pre-existing jsdom `File.text()` gap, nothing new broken):
  1. Heart emoji instead of `<3`; dropped the "(always on)" wording from the Studio brand-text label (still functionally locked/always-on); added a footer ("Powered by TraWeller Map (heart) - Proudly Open Sourced", linked to the repo) to the sidebar and the import screen.
  2. Split the single Studio modal into two steps: **Layout** (look, overlays, text, title) and **Record & export** (format, new 1x-2.5x speed - scales both preview and recorded duration, real Pause/Resume/Stop wired to `MediaRecorder.pause()/resume()` not just the preview, a live progress bar). Switched the Studio's default base map from Esri satellite (no labels) to OSM Standard (has place-name labels).
  3. Importing a Timeline JSON no longer jumps straight to the Studio: `tlGo` now converts `tl.imported` into the same `waypoints` array manual entry uses (`timelineToWaypoints()` in `src/app.js`) and hands off to the existing map/editor screen, so imported trips are reviewable/editable (place, mode, date) before anything is built or exported - this is the privacy-review feature Arjun asked for. Each stop row gained **Zoom** (map.easeTo to that point) and **+ Insert** (focuses the Add-a-stop form, pre-filled with that row's date) buttons alongside the existing Remove. Editing/inserting a touched trip redraws it as a straight/curved line like manual entry (confirmed with Arjun - not the original GPS path).
  4. Background music: shortlisted 4 real, verified CC BY 4.0 tracks from incompetech.com (Kevin MacLeod) - Our Story Begins, Heroic Age, Adding the Sun, Morning. Built the full picker (`#spMusic`), a start-point trim slider + loop toggle (`#spMusicStart`/`#spMusicLoop`, manual loop-around via `timeupdate`, not the native `loop` attribute, so looping restarts from the chosen point), a Web Audio graph (`ensureAudioGraph()`) that mixes the chosen track into the recorded video via `MediaStreamAudioDestinationNode` + merges its track with the canvas video stream, plays live during preview too, and fades out in the last 1.5s of a recording. **The actual 4 MP3 files are not yet in the repo** - downloading them is blocked by this environment's network allowlist (incompetech.com isn't reachable from here); Arjun needs to supply them (attach in chat, or drop into a new `assets/music/` folder) - exact filenames expected: `Our Story Begins.mp3`, `Heroic Age.mp3`, `Adding the Sun.mp3`, `Morning.mp3`.
- **`CLAUDE.md` is stale** re: "Not a git repo yet" and "brand text is always on" (now: locked/always-on but the UI no longer says so) - worth a tidy-up pass next session.

## 3. Active files (this folder)
- `index.html` - BUILT output (do not edit by hand; run `python3 build.py`).
- `src/template.html` - markup + CSS. Views: `#manualView` (sidebar + `#map`), `#importView`, `#startModal`, `#storyModal` (studio), hidden `#storyMapHost`.
- `src/app.js` - UI + MapLibre. Sections: basemaps (23), main (editor) map, manual stops, Timeline import, story engine (second hidden 1080x1920 map composited with a 2D HUD onto `#storyCanvas`), studio look, text overlays + brand text, exports (video / GIF / PNG), start flow, `window.TM` headless hooks.
- `src/logic.js` - pure logic (`window.TMLogic`): Timeline parsing (3 layouts), cleaning, home detection/hiding, story pacing, sample data.
- `src/gif.js` - GIF encoder (`window.TMGif`).
- `build.py` - inlines logic.js, gif.js, app.js into the template -> `index.html`.
- `export-video.mjs` - local Playwright + ffmpeg MP4 renderer (uses `window.TM`).
- `test/` - `logic.test.js`, `gif.test.js`, `dom.test.js` (jsdom), `visual.js` (skia render of HUD frames). Run with `NODE_PATH` pointing at a folder with `jsdom` and `@napi-rs/canvas` (in the old scratch session it was the outputs `node_modules`; otherwise `npm i`).
- `README.md`, `netlify.toml`, `package.json`, `.gitignore`, `CLAUDE.md` (standing rules), `ux-ui-auditor.md` (UX rubric).

## 4. Changes made (summary of the project history)
1. Old Leaflet "travel map" page (manual stops, mode icons, 23 base maps, India boundary, frame, PNG export) - lives only in the Schemify repo `travel-map/` (to be deleted).
2. Migrated whole tool to MapLibre; added Google Timeline import (clean GPS glitches, RDP simplify, great-circle flights, hide home to city level, name places via Nominatim with ~5 km cell centres only), 9:16 story animation (month label, km counter, route names, summary card), in-browser recording and local MP4 script.
3. Added GIF export (shared 255-colour palette, frame differencing), mobile layout, visible Back button + history/back-gesture handling.
4. This session: merged into one product named **TraWeller Map**: start modal; manual table with place/mode/date (sorted by date; accepts `lat, lon`; click-to-add kept); Timeline import step; studio with Look (base, darkness, terrain, title, India boundary, frame), multiple draggable text overlays (font, size, colour, B/I/U, on/off, position sliders), locked-on brand text `TraWeller <3 (labs.geominds.in/traweller)` (style + position adjustable, draggable, default bottom-centre, cannot be removed), export as video / GIF / static PNG (current frame, final overview, or summary card). Overlays are drawn into every frame so video, GIF and PNG match; story JSON (version 2) carries overlays.

## 5. What failed and why (lessons)
- Edit tool path-recall errors earlier -> use bash + python replace scripts with `assert old in s`.
- Playwright/Chromium cannot download in the sandbox -> the Playwright half of `export-video.mjs` is unverified (ffmpeg half verified with a fake playwright).
- Sandbox has no real browser/WebGL and the in-app browser pane cannot open `file://` or localhost -> only stub-based tests exist.
- Scrub slider bug (pause() reset slider before it was read) - fixed. HUD overlap (month vs km) and attribution overflow - fixed.
- Leaflet-era claim that OpenTopo/Esri tiles block canvas export was wrong; CORS verified OK for OSM, OpenTopo, Esri, AWS terrarium, Papers, DataMeet, Nominatim.
- jsdom: needs stubs for `URL.revokeObjectURL`, `toBlob`, `getImageData`, `map.resize`.
- Deleting files in the mounted Schemify workspace folder is blocked until permission is granted (`allow_cowork_file_delete`).

## 6. Next steps
1. Arjun tests `index.html` locally (`python3 -m http.server 8000` in this folder -> http://localhost:8000/) on desktop and phone; report issues (3D terrain, camera, recording, text drag, GIF size).
2. Add this folder to GitHub Desktop (remote arkarjun/TraWellerMap), commit, push (only on Arjun's go-ahead). Enable GitHub Pages (main, root).
3. Netlify: connect the repo (publish `.`). For `labs.geominds.in/traweller`: the Netlify site serving `labs.geominds.in` is the **Schemify** site (its `netlify.toml` rewrites `/schemify`). Add there: `[[redirects]] from="/traweller/*" to="https://<traweller-site>.netlify.app/:splat" status=200 force=true` (and `/traweller`). Needs Arjun's approval since it edits the Schemify repo.
4. Schemify cleanup after approval: delete `travel-map/` from the repo, delete travel-map files/scratch from the workspace folders; do not touch Schemify's own files.
5. Then: UX polish, README screenshots/GIF, optional LICENSE, favicon/OG tags.
6. Arjun supplies the 4 music MP3s into `assets/music/` (see Current state above for exact filenames/links), then push this session's 4 passes to git on his go-ahead.

## 7. Standing instructions (from CLAUDE.md and project instructions - keep verbatim)
- Do not create any artefacts before confirming.
- Do not edit the code before confirming.
- Always ask, never assume.
- Start only when there is enough clarity.
- Optimise tokens as far as possible.
- For any UI/UX change, use the rubric in `ux-ui-auditor.md`: audit against it before proposing/implementing and re-check affected areas afterwards.
- Update all relevant places according to the new changes; check this before pushing to the git repo.
- Do not push any changes to git without Arjun's confirmation.
- Ask relevant permission before any deletion (Arjun will provide it).
- Also: never expose internal sandbox paths to the user; final deliverables go in the workspace folder (this folder); keep replies concise; no browser fetching via bash curl (use the provided fetch/browser tools).
- Branding: "TraWeller Map" everywhere; brand text is always on.

## 8. Things that may have been missed
- Real-browser verification of everything above (biggest risk), including iOS Safari (MediaRecorder MP4/WebM support, 100dvh, 16 px inputs).
- OSM tile usage policy and Nominatim policy (1 req/s, valid referrer, no heavy use) - fine for personal use; a public launch may need a own tile/geocoding provider or an attribution/contact line.
- Re:Earth Papers and other base-map terms; credits are shown on each export (keep it that way).
- LICENSE for the new repo (Schemify has one; none copied), favicon, social/OG meta, analytics/privacy statement (Timeline never uploaded - say so on the page).
- Frame overlay image is not stored in story JSON, so the MP4 script renders without it.
- No save/load of a project, no undo for stops, no guided tour (rubric weak spots).
- The brand text can be dragged over the map attribution pill (bottom); attribution is drawn last so it stays readable but can overlap.
- The finale shows the map title at y=470; a user text placed there will overlap it.
- Long GIFs (many seconds at Large size) can be big; Auto speed caps at about 40 s.
- Schemify README/TUTORIAL do not mention the travel map (checked), so no doc edits are needed there.
- Old URL `arkarjun.github.io/Schemify/travel-map/` will 404 after cleanup (Arjun chose "just delete it").
