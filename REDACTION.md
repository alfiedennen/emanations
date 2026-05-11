# Redaction record

Transparent log of what was scrubbed when this code was extracted from
its original location in the haroldathome.com private repo (specifically
`scripts/generate-emanations.py` for the generator and
`homeassistant/config/www/immaterials/stage.js` + `room.html` for the
viewer) to make it safe for public release.

## What changed

### `generate/generate.py`

The original `scripts/generate-emanations.py` (790 lines) is heavily
household-specific — it contains rich per-room descriptions of Alfie's
1930s house's actual furniture, art, layouts, plus per-variant scene
actions describing Alfie + Elena + their dogs Zucca and Biscotto in
specific real-world poses.

The public version is a generic-ised rewrite. What survives:

| Original element | Public version |
|---|---|
| Script structure (CLI args, parallel workers, dry-run, skip-existing, .env loading) | unchanged |
| `LIKENESS_PREAMBLE_BASE` (descriptions of Alfie + Elena + dogs) | Replaced with `LIKENESS_PREAMBLE` template — generic "Person A / Person B" phrasing, instructs the user to customise |
| `STYLE_OPENER` / `STYLE_CLOSER` | unchanged — these are general-purpose style instructions |
| `ROOM_DESC` dict (6 ~150-word descriptions of Alfie's living room, kitchen, bedroom, hallway, library, office with specific furniture) | Reduced to ONE generic example (`kitchen`) with a comment "add YOUR rooms here". Reference the prompt template doc |
| `PROMPTS` dict (17 entries with per-variant scene actions referencing real people + dogs) | Reduced to THREE generic examples (`kitchen`, `kitchen-person-b`, `kitchen-both`) with comment to customise |
| Dogs handling (`SLUGS_WITH_DOGS`, `DOGS_ADDENDUM`, dogs photo as 4th ref) | Removed — household-specific. Documented in known-limits.md as a future expansion |
| `EXTRA_REFS` (per-slug surgical-edit overrides referencing files in `C:/Users/Alfie/AppData/Local/Temp/preserve_refs`) | Removed — household-specific tooling |
| Reference paths `REFS_DIR = REPO / "property" / "isometric views"` | Replaced with `REFS_DIR = HERE / "refs"` (gitignored, per-clone) |
| Output path `OUT_DIR = REPO / "homeassistant" / "config" / "www" / "immaterials" / "rooms"` | Replaced with `OUT_DIR = HERE.parent / "rooms"` |
| Default model `gpt-image-2` | unchanged (the model used to generate the shipped paintings) |

### `viewer/stage.js`

Extracted from `homeassistant/config/www/immaterials/stage.js` (428 lines).
Identifier renames:

| Original | Public version | Reason |
|---|---|---|
| `ALFIE_ROOM_ENTITY = 'input_text.alfie_committed_room'` | `PERSON_A_ROOM_ENTITY = cfg.PERSON_A_ROOM_ENTITY \|\| 'input_text.person_a_committed_room'` | Generic + config-driven |
| `ELENA_ROOM_ENTITY = 'sensor.elena_committed_room'` | `PERSON_B_ROOM_ENTITY` (same pattern) | Generic + config-driven |
| `ALFIE_PERSON = 'person.alfie_dennen'` | `PERSON_A_ENTITY` (same pattern) | Generic |
| `ELENA_PERSON = 'person.elena'` | `PERSON_B_ENTITY` (same pattern) | Generic |
| All `alfie*` / `elena*` JavaScript identifiers (variables, function names, DOM IDs, CSS classes) | `personA*` / `personB*` throughout | Generic |
| Display labels `'Alfie · '` / `'Elena · '` | `PERSON_A_LABEL` + ' · ' / `PERSON_B_LABEL` + ' · ' (config-driven) | Generic, configurable |
| Image URL pattern `<slug>-elena.png` | `<slug>-person-b.png` | Match new naming |
| `'alfies_office': 'office'` (Bermuda area-id leak handling) | `'person_a_office': 'office'` | Generic |
| Comment "deleted per Alfie's 2026-04-24 call" | "deleted per a 2026-04-24 design call" | Generic |
| `HA_TOKEN_BAKED = 'REPLACE_ME_WITH_HA_TOKEN'` placeholder pattern | unchanged — already public-friendly | — |

The runtime token-resolution logic (tries `parent.hassConnection`, then `localStorage.hassTokens`, then the baked placeholder) is preserved unchanged — it's a general-purpose HA WebSocket auth pattern, not household-specific.

### `viewer/index.html`

Original `room.html` contained the full Nearness Viewer scaffolding (out of scope for this repo) plus the stage overlay setup. Replaced with a minimal new index.html that loads only `viewer-config.js` + `stage.js`. The Cormorant Garamond Google Font load survived for the chip + label typography.

### Bundled paintings (`rooms/*.png`)

Three demo paintings copied from the haroldathome.com site's `public/emanations/`:

- `rooms/office.png` (was `office.jpg` on the site) — Alfie alone in his office
- `rooms/library-person-b.png` (was `library-elena.jpg`) — Elena alone in the library
- `rooms/kitchen-both.png` (was `kitchen-both.jpg`) — both together in the kitchen

These three were vetted public-OK at the haroldathome.com site (per the [_shipping-plan.md decision 6](https://haroldathome.com)). They depict the example household; the README (and `rooms/README.md`) explicitly credit them as such.

### What was NOT shipped

- **The other 14 paintings** from the haroldathome reference set (depict Alfie + Elena in private contexts in the bedroom, hallway, more variants of living room / library / etc) — stay private to the household
- **Reference photos of household members** (`property/isometric views/alfie.png`, `elena.png`, `dogs.png`) — gitignored at source, never in this repo
- **Source room reference photos** (`src_lounge.png`, `src_kitchen.png`, etc — used as the "ref image 3" architectural anchors) — household-specific, never shipped
- **`scripts/deploy-immaterials.sh`** — household-specific deploy that scp's to the household HA. Replaced with documented one-liners in `docs/deploy-viewer.md`
- **Additional rooms in ROOM_DESC** — beyond the one generic kitchen example, household-specific descriptions don't ship. The prompt template documents the formula for users to add their own
- **The `Nearness` viewer (`room.js`, ~908 lines)** — different piece. Live-RSSI position viewer. Conceptually adjacent but out of scope for emanations
- **The `house_dark.svg` floor plan** — depicts the actual household's floor plan + sensor positions. Out of scope; would belong with a future presence-paradigm v2 if anywhere

## Verification before push

The `.githooks/pre-commit` hook scans the staged diff for the patterns
documented above plus generic secret-shape patterns. Bypass is
`--no-verify`; never used legitimately.

## Licence audit

- Code in `generate/` + `viewer/`: MIT (LICENSE)
- Documentation, prose: CC-BY-NC 4.0 (LICENSE-CONTENT)
- Bundled demo paintings: CC-BY-NC 4.0 — depict the example household, used with consent
- No third-party code is bundled. The OpenAI Python SDK and Google Fonts (Cormorant Garamond) are runtime dependencies, not bundled
