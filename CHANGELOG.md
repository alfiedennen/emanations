# Changelog

## 1.0.0 — 2026-05-11

Initial public release. Extracted from the haroldathome.com private
monorepo (`scripts/generate-emanations.py` for the generator,
`homeassistant/config/www/immaterials/stage.js` + `room.html` for the
viewer) and generic-ised for public use.

### What's in 1.0.0

- **`generate/generate.py`** — the OpenAI gpt-image-2 generation pipeline (parallel workers, dry-run, skip-existing, .env loading, per-room ROOM_DESC + per-variant PROMPTS dicts)
- **`generate/prompts/room-prompt.template.txt`** — annotated formula for adding new rooms
- **`viewer/stage.js`** — 430-line WebSocket-driven painting renderer (three viewport states, portrait + landscape adaptive, configurable via `EMANATIONS_CONFIG`)
- **`viewer/index.html`** — minimal host page
- **`viewer/viewer-config.example.js`** — per-deployment config template
- **3 bundled demo paintings** in `rooms/`: `office.png`, `library-person-b.png`, `kitchen-both.png` (from the haroldathome example household, vetted public-OK)
- **5 docs**: why-this (BERG Immaterials lineage), generate (recipe), deploy-viewer (recipe), tune (per-knob tuning), known-limits

### Reference deployment

The haroldathome.com household runs this stack on a Fire HD 10 mounted
in the upstairs hallway, with 17 paintings (6 rooms × ~3 variants),
generated against gpt-image-2 with reference photos of the household
members. See [haroldathome.com/emanations](https://haroldathome.com/emanations)
for the narrative version + the design lineage.

### Companion repositories

- [alfiedennen/presence-paradigm](https://github.com/alfiedennen/presence-paradigm) — provides the per-person `committed_room` sensors this viewer subscribes to
- [alfiedennen/wall-display-kit](https://github.com/alfiedennen/wall-display-kit) — OLED hardening for the wall display
- [alfiedennen/the-long-take](https://github.com/alfiedennen/the-long-take) — sibling visualisation of household state
