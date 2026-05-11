# Generate your painting set

End-to-end recipe to take a fresh clone of this repo to a complete, household-specific painting set in `rooms/`.

## What you'll spend

- **Time**: ~1-2 hours, mostly waiting on OpenAI to render
- **Money**: ~$1.50–$2.50 for a 17-painting set
- **Effort**: writing a paragraph of architectural description per room, picking reference photos

## Prerequisites

- Python 3.11+
- An OpenAI API key with access to `gpt-image-2`
- Reference photos: one per inhabitant + one per room

## Step 1 — install

```sh
cd generate
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

## Step 2 — set your API key

Either in env:
```sh
export OPENAI_API_KEY=sk-...
```

Or in a local `.env` file:
```sh
echo "OPENAI_API_KEY=sk-..." > .env
```

(`.env` is gitignored — don't commit it.)

## Step 3 — provide reference photos

```sh
mkdir -p refs
cp /path/to/your/face_photo_partner_a.png refs/person_a.png
cp /path/to/your/face_photo_partner_b.png refs/person_b.png    # optional, for 2-person
cp /path/to/your/kitchen_wide_shot.png   refs/kitchen.png
cp /path/to/your/library_wide_shot.png   refs/library.png
# ... one per room
```

See `generate/refs/README.md` for the full file guidance (format, size, what makes a good reference).

## Step 4 — describe your rooms

Open `generate/generate.py` and edit `ROOM_DESC`. Add one entry per room you have a reference photo for. Each entry is a ~150-word architectural description in this shape:

> *"What it is + time of day. Viewpoint (where the camera is). Dominant furniture piece (rich detail). Secondary elements. Light source + colour. Limited palette — colour, colour, colour, accent."*

See `generate/prompts/room-prompt.template.txt` for the annotated template + a worked example.

The richer + more architecturally specific your prompt, the more your painting will read as YOUR room rather than a generic kitchen / library. Don't be afraid of long sentences with lots of clauses — the model is a literalist.

## Step 5 — describe what each person is doing

Edit `PROMPTS` in `generate.py`. Add per-(room, variant) scene actions:

```python
PROMPTS = {
    "kitchen": "Person A in the kitchen shown in reference image 3. Standing at the counter making coffee, ...",
    "kitchen-person-b": "Person B in the kitchen shown in reference image 3. Sitting at the bar reading a book, ...",
    "kitchen-both": "Both Person A and Person B in the kitchen shown in reference image 3. Mid-conversation at the peninsula, ...",
    # ... one per (room, variant)
}
```

For a single-person household, only the bare slug entries (`"kitchen"`, `"library"`, etc.) are needed.

## Step 6 — dry-run

```sh
python generate.py --dry-run
```

This prints every assembled prompt without calling the API. You'll see the full likeness preamble + style opener + room description + scene action stitched together. Read a few; if a prompt isn't producing the right mental image, tighten the room description.

## Step 7 — generate

```sh
# All rooms / all variants in parallel
python generate.py

# Or one at a time
python generate.py library-both
python generate.py kitchen
```

Output appears in `../rooms/<slug>.png`. Console shows progress + KB.

## Step 8 — review

Open `../rooms/` in a file browser. Some paintings will be perfect. Some will have hallucinations (the wrong sofa, an invented door, the cat in the wrong place).

For misfires:

```sh
# Re-roll a single one
python generate.py library

# Or tweak the prompt and re-roll
${EDITOR:-nano} generate.py
python generate.py library
```

The prompt-engineering loop here is real — expect 2-3 re-rolls per room to land. Cost per re-roll is ~$0.10.

## Step 9 — deploy

Once you're happy:

```sh
# Drop into your HA install
scp ../rooms/* root@homeassistant.local:/config/www/emanations/rooms/
```

Bump the `CACHE_BUST` constant in `../viewer/stage.js` so browsers re-fetch:
```js
const CACHE_BUST = '?v=5';   // was 4
```

Re-deploy stage.js. Reload the viewer. New paintings appear.

## Common gotchas

| Symptom | Likely cause | Fix |
|---|---|---|
| All paintings look the same | Style closer overpowers room descriptions | Make ROOM_DESC entries longer + more specific |
| People look generic / wrong race / wrong gender | Reference photos too small / poorly lit | Use higher-quality refs; the model needs to read the photo clearly |
| Furniture in wrong place | Room reference photo wasn't supplied | Provide refs/<room>.png; without it the model invents the layout |
| Hallway looks like a living room | Room description not specific enough about "narrow corridor" | Add language like "narrow ground-floor hallway viewed from the back, dominated by stairs" |
| OpenAI returns 429 | Hitting the per-minute rate limit | Drop `--workers` to 2 |
| Generated images look photorealistic, not painted | Style closer not landing | Move STYLE_OPENER to be the very first sentence; sometimes the model anchors more on the scene description than the style |

## Style variations

Default is "axonometric, Monument Valley meets Edward Hopper". To shift the whole set:

- **Watercolour wash**: change STYLE_OPENER to "Loose watercolour wash interior illustration, soft edges, visible brush strokes, warm warm warm palette."
- **Cel-shaded**: "Flat-colour cel-shaded interior illustration, bold black ink outlines, limited 5-colour palette."
- **Architectural drawing**: "Blue-on-white architectural elevation drawing, hand-drafted line, no shading, scale annotations visible."

Then re-generate (existing paintings get overwritten).
