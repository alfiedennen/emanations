# generate/

The Python pipeline for generating Emanations room paintings via OpenAI gpt-image-2.

## Files

| File | Purpose |
|---|---|
| `generate.py` | The main script — builds prompts, calls OpenAI, writes PNGs |
| `requirements.txt` | `openai>=1.50.0` |
| `refs/` | Where you put YOUR reference photos (gitignored) |
| `prompts/room-prompt.template.txt` | Annotated template for adding new rooms |

## Quickstart

```sh
cd generate
pip install -r requirements.txt

# Set your OpenAI API key — either in env or in a local .env
echo "OPENAI_API_KEY=sk-..." > .env

# Provide reference photos (see refs/README.md)
cp /path/to/your/photo_of_partner_1.png refs/person_a.png
cp /path/to/your/photo_of_partner_2.png refs/person_b.png
cp /path/to/your/kitchen_photo.png refs/kitchen.png
# ... etc per room

# Edit generate.py: add YOUR rooms to ROOM_DESC and YOUR variants to PROMPTS
${EDITOR:-nano} generate.py

# Dry-run to see the assembled prompts
python generate.py --dry-run

# Generate everything
python generate.py
```

Output lands in `../rooms/<slug>.png` ready for the viewer to consume.

## Cost

OpenAI gpt-image-2 image-edit pricing (as of mid-2026):

- ~$0.08–0.15 per generation depending on output size and quality
- Typical 17-painting set (6 rooms × 3 variants) ≈ $1.50–2.50 total

Re-run `--skip-existing` after any failures so you don't pay twice for the same painting.

## Cadence

Generate once per "household state change" — when furniture rearranges, when someone joins/leaves the household, when a room gets painted, when the seasonal palette of light shifts (summer = bright, winter = warm). The viewer will pick up new PNGs on the next page reload (cache-busted via `?v=N` in the URL — bump `CACHE_BUST` in stage.js after redeploying).

## Customising the style

The default style is "axonometric Monument Valley meets Edward Hopper" — defined by `STYLE_OPENER` and `STYLE_CLOSER` constants near the top of generate.py. Edit those to shift the whole set:

- `Bold ink line + flat colour` — change to "limited-palette flat-colour cel-shaded"
- `Watercolour` — change to "watercolour wash with visible brush strokes, soft edges"
- `Architectural blueprint` — change to "blue-on-white architectural elevation drawing"

Anything you'd say to a human illustrator goes in here.

## Adding new rooms

Per `prompts/room-prompt.template.txt`, each new room needs:
1. A reference photo at `refs/<slug>.png`
2. An entry in `ROOM_DESC` (~150 words of architectural description)
3. One or more entries in `PROMPTS` (per-variant scene actions)

Then `python generate.py <slug>`.

## Privacy

See `refs/README.md` for the full discussion. TL;DR: reference photos go to OpenAI for processing; results stay on your machine. The axonometric style abstracts faces enough that a stranger seeing the painting wouldn't recognise the person — they'd see "someone with their hair / glasses / accessories".

The reference deployment of this script generated 17 paintings depicting two adults plus two dogs in six rooms. Three of those 17 are bundled in `../rooms/` as demos; the other 14 stay private to the household. Same principle applies to your own outputs.
