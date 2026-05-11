# rooms/

Where the painting set lives. The viewer (`../viewer/stage.js`) reads from this directory, swapping `<room>{,-person-b,-both}.png` based on (committed_room, who's home) state.

## Bundled demo paintings

| File | What it is |
|---|---|
| `office.png` | Person A alone in their office. From the haroldathome example household — Alfie at his desk, two monitors, the green-leather writing desk |
| `library-person-b.png` | Person B alone in the library. From the haroldathome example household — Elena reading, the round oak table, the iconic hand-shaped armchair in the foreground |
| `kitchen-both.png` | Both inhabitants together in the kitchen. From the haroldathome example household — mid-laugh at the peninsula counter |

These three demos let a fresh clone show SOMETHING in the viewer immediately without first running the generation pipeline. They depict the household that built this stack — see `../credits/haroldathome.md`.

## Naming convention

The viewer expects this exact filename pattern:

| State | Filename |
|---|---|
| Person A alone in `<room>` | `<room>.png` |
| Person B alone in `<room>` | `<room>-person-b.png` |
| Both together in `<room>` | `<room>-both.png` |

Where `<room>` is one of the slugs the viewer's `ROOM_TO_SLUG` knows about. The defaults are `living-room`, `kitchen`, `bedroom`, `hallway`, `library`, `office` — adjust in `../viewer/stage.js` if you need different rooms.

For a single-person household, only `<room>.png` files are needed.

## Office is special

The viewer treats `office.png` as the SOLE office painting for all states (Person A alone, Person B alone, both together) — there's only one `office.png`, no `-person-b` or `-both` variants. This is a deliberate choice from the reference deployment (the office is one specific person's; rendering it for the wrong inhabitant or "together" felt wrong). Adjust the `OFFICE_FALLBACK` logic in stage.js if you want office-specific multi-person variants.

## Replacing with your own

Generate your own set via `../generate/generate.py` (see `../generate/README.md`), then drop them in here. The viewer will pick them up on next page reload.

After replacing, bump the `CACHE_BUST` constant near the top of `../viewer/stage.js` so browsers re-fetch (otherwise old cached images stick around).

## Image specs

- **Format**: PNG (transparent or solid)
- **Size**: 1024×1024 minimum recommended; 1024×1536 (portrait) works well
- **File size**: ~300-500 KB after PNG compression is normal for the demos. If yours are 5 MB+, consider running them through a re-encoder (`pngquant`, `oxipng`, or just `ffmpeg -i in.png -q:v 4 out.jpg` to convert to JPG)
