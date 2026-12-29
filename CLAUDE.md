# TraWeller Map - standing instructions

Project: standalone single-file browser tool that turns a journey (manual stops, or a Google
Timeline JSON import) into a route map, an animated GIF, or a 9:16 story video. Moved out of the
Schemify project. Targets: GitHub repo arkarjun/TraWellerMap, GitHub Pages, and Netlify at
labs.geominds.in/traweller.

Full history, file-by-file notes, what failed and why, and the next-steps list: see `handoff.md`
(written at the end of each session - read it first in any new session, before this file goes stale).

## Current state (as of 2026-12-29 handoff)
- Built and passing automated tests (logic, gif, dom - all against a stubbed MapLibre/canvas).
  Never opened in a real browser: WebGL rendering, 3D terrain look, camera framing,
  MediaRecorder, mobile layout and touch dragging are all still unverified.
- Not a git repo yet. Nothing committed or pushed.
- GitHub Pages and Netlify are not set up for this repo yet.
- Schemify cleanup (deleting the old travel-map/ items from the Schemify repo/folders) is
  pending Arjun's explicit deletion approval - nothing deleted yet.
- Live old page https://arkarjun.github.io/Schemify/travel-map/ still serves the old Leaflet version.

## Standing rules
- Do not create any artefacts before confirming.
- Do not edit the code before confirming.
- Always ask, never assume.
- Start only when there is enough clarity.
- Optimise tokens as far as possible.
- For any UI/UX change, use the rubric in `ux-ui-auditor.md`: audit against it before
  proposing/implementing changes, and re-check the affected areas against it afterwards.
- Update all relevant places according to any change; check this before pushing to the git repo.
- Do not push any changes to git without Arjun's confirmation.
- Ask relevant permission before any deletion (Arjun will provide it).
- Never expose internal sandbox paths; final deliverables go in this workspace folder.
- Keep replies concise.
- No browser fetching via bash curl - use the provided fetch/browser tools.
- Branding: "TraWeller Map" everywhere; brand text is always on.
