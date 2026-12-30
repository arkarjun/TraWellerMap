# TraWeller Map

Turn a journey into a route map, an animated GIF or a 9:16 story video. Everything runs in the browser.

- Live: https://labs.geominds.in/TraWellerMap
- Licence: MIT (see [LICENSE](LICENSE))

## Why This Exists

A few months back, people in my feed started sharing animated maps of their year, Google Timeline
turned into a moving route with music and a title card. I wanted one too, and ran into the same
wall three times.

Most tools that make these need a paid AI plan. What about people who don't have one? What about
people like me, who care about privacy and turned Location History off years ago, so there's no
Timeline sitting anywhere to feed in? And what if you only want four trips shown, not the whole
year?

So I built TraWeller Map to answer all three at once. No AI model runs anywhere in it, nothing is
stored on a server, just your own browser tab, your own data, your own choice of what goes in. Add
stops by hand or import your own Timeline export, then pick exactly which trips make the final map.

## About

TraWeller Map is a small, single-file browser tool for turning a trip into something shareable: a
static route map, an animated GIF, or a 9:16 "story" video of the kind you would post to Instagram
or WhatsApp Status. It started life as a Leaflet-based travel map inside the Schemify project, built so
participants at FOSS4G India could mark where they were travelling from, for a display at the
conference's India booth. It has since been rebuilt from scratch on MapLibre GL as its own
standalone tool, part of Geominds' labs.geominds.in, and grown well beyond that one event. There
is no backend and no account: everything, including the Google Timeline import, happens in your
own browser tab.

## Features

- **Two ways in**: add stops manually (place name or `lat, lon`, mode of arrival, date - kept
  sorted by date, or click straight on the map), or import a Google Timeline `.json` export.
- **Timeline cleanup**: GPS glitches are filtered out, routes are simplified, flights are drawn as
  great-circle arcs, and your home location is hidden down to city level rather than shown exactly.
- **23 base maps** with adjustable darkness and optional 3D terrain, plus an India boundary
  overlay, a frame overlay and a map title.
- **Studio editor**: multiple draggable text overlays (font, size, colour, bold/italic/underline,
  position), and a locked TraWeller Map brand text that is always on.
- **Three export formats**: a 9:16 story video (recorded in the browser, or rendered to MP4
  locally with the bundled script), an animated GIF, or a static PNG (current frame, final
  overview, or summary card).
- **Mobile-friendly**: responsive layout, a visible back button and history/back-gesture handling.
- **Private by design**: your Timeline file is parsed entirely in the browser and never uploaded;
  only ~5 km grid-cell centres are sent to Nominatim to name places.

## Tutorial

1. **Start modal** - choose *Enter manually* or *Import Google Timeline*.
2. **Manual**: add stops one at a time (place name or `lat, lon`, mode of arrival, date), or click
   on the map to add a stop there. Stops are kept in date order automatically.
   **Timeline**: upload your Google Timeline `.json` export (or try the synthetic sample data
   first). Trips are cleaned, your home is hidden, and places are named for you.
3. **Studio**: preview the route with play/scrub controls, then adjust the base map, darkness, 3D
   terrain, map title, India boundary and frame overlay. Add your own text overlays by dragging
   them on the preview.
4. **Export**: pick **video** for a 9:16 story, **GIF** for an animated loop, or **PNG** for a
   single still - current frame, final overview, or a summary card.

## Develop

Source lives in `src/` and is inlined into a single `index.html`:

```
python3 build.py          # writes index.html
npm test                  # build + logic, gif and DOM tests (needs jsdom, @napi-rs/canvas)
```

- `src/logic.js` - pure logic (Timeline parsing/cleaning, story pacing). No DOM.
- `src/gif.js` - GIF89a encoder.
- `src/app.js` - UI, MapLibre maps, studio, exports.
- `src/template.html` - markup + CSS.
- `export-video.mjs` - optional local 1080x1920 MP4 renderer (Playwright + ffmpeg).
- `test/` - tests. `test/visual.js` renders HUD frames to PNG for eyeballing.

## MP4 export (optional)

In the studio, download the story data (.json), then:

```
npm i playwright && npx playwright install chromium     # one time; ffmpeg must be on PATH
node export-video.mjs traweller-story.json traweller-story.mp4 --url https://labs.geominds.in/TraWellerMap --headed
```

## Deploy

- **GitHub Pages**: Settings > Pages > deploy from `main`, root. This is the canonical deployment.
- **labs.geominds.in/TraWellerMap**: served by the
  [lab-geominds](https://github.com/arkarjun/lab-geominds) repo's Netlify site, which proxies that
  path through to the GitHub Pages deployment above - nothing to configure in this repo for that.
- A `netlify.toml` is still included here too, in case this repo is ever deployed to its own
  Netlify site directly instead.

## Credits & data

Map engine MapLibre GL JS. Base maps: OpenStreetMap, Re:Earth Papers styles, OpenTopoMap, Esri
World Imagery, Stamen Watercolor, NASA/ESA/Natural Earth imagery. Terrain: Mapzen / AWS Terrain
Tiles. Geocoding: Nominatim. India boundary: DataMeet. Credits for the active map are shown on
every export.

Privacy: Timeline files are read in the browser only and never uploaded. Only ~5 km grid cells are
sent to Nominatim to name cities. The live deployments (GitHub Pages and labs.geominds.in) use
privacy-friendly, cookieless GoatCounter analytics to count visits; this is switched off
automatically for local development and for any other fork or deployment.

## Contributing

TraWeller Map is open source under the MIT licence. Fork it, change it, add whatever feature you
want that I haven't built yet. If it turns out useful beyond just you, send a pull request.

## Bugs & Feedback

Found a bug, or have an idea for what's missing? [Open an issue on
GitHub](https://github.com/arkarjun/TraWellerMap/issues), or find me as @arkarjun on X and
LinkedIn, or at [arkives.in](https://arkives.in).

Built with [Claude](https://claude.com).

## Licence

MIT - see [LICENSE](LICENSE).
