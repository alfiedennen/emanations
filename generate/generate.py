#!/usr/bin/env python3
"""
Generate Emanations room paintings via OpenAI gpt-image-2 with reference
photos.

Each painting is a per-room axonometric illustration (Hopper meets
Monument Valley) that the Emanations Here Viewer (../viewer/stage.js)
swaps based on who's home in which room.

Variants per room:
  <room>.png         Person A alone
  <room>-person-b.png  Person B alone
  <room>-both.png    Both together

For a single-person household, generate only the <room>.png variant.
For two-person, generate all three per room.

USAGE:
    # Generate every (room, variant) the script knows about
    python generate.py

    # Generate just one
    python generate.py library-both

    # Generate a subset of rooms (all three variants each)
    python generate.py --rooms=library,office

    # Print prompts without calling the API
    python generate.py --dry-run

    # Skip outputs that already exist (resume after a crash)
    python generate.py --skip-existing

REQUIRES (set in your environment OR a `.env` file in this directory):
    OPENAI_API_KEY=sk-...

REQUIRES (your reference photos — see refs/README.md):
    refs/person_a.png           the Person A reference photo
    refs/person_b.png           the Person B reference photo (optional, for
                                multi-person households)
    refs/<room>.png             a real photo of each room (one per room),
                                used as the architectural-truth reference
                                so the painter renders YOUR layout, not
                                a hallucinated one

OUTPUT:
    rooms/<slug>.png            ready to drop into the viewer's rooms/

PIPELINE:
    For each painting:
    1. Build the prompt: likeness preamble (descriptions of your people)
       + style (axonometric, Hopper/Monument-Valley palette) + per-room
       scene description + per-variant scene action (who's in the room
       doing what)
    2. Call openai.images.edit with [person_a_ref, person_b_ref, room_ref]
       as input images
    3. Save the returned PNG to rooms/

CUSTOMISE FOR YOUR HOUSEHOLD:
    - Edit `LIKENESS_PREAMBLE` with descriptions of your household members
      (hair, glasses, distinctive accessories) — read by the model from
      ref images 1 and 2 to inform faces
    - Add YOUR rooms to `ROOM_DESC` with rich axonometric descriptions
      of furniture, walls, light direction, palette (see prompts/room-prompt.template.txt
      for the formula)
    - Add YOUR variants to `PROMPTS` describing what each person is doing
      in each room (reading on the sofa, cooking, working at the desk)
    - Provide a real photo of each room in refs/ named to match the room
      slug (e.g. refs/library.png) — the painter uses it as architectural
      truth. Without these the model hallucinates a room layout
"""
from __future__ import annotations

import argparse
import base64
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

# Force UTF-8 output on Windows (where consoles default to cp1252 and
# choke on the box-drawing / arrow characters in our status output).
try:
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
except Exception:
    pass

# ── paths ────────────────────────────────────────────────────────────
HERE     = Path(__file__).resolve().parent
ENV      = HERE / ".env"
REFS_DIR = HERE / "refs"
OUT_DIR  = HERE.parent / "rooms"
PERSON_A = REFS_DIR / "person_a.png"
PERSON_B = REFS_DIR / "person_b.png"

# ── model ────────────────────────────────────────────────────────────
DEFAULT_MODEL = "gpt-image-2"

# ── style preamble ───────────────────────────────────────────────────
# Two parts: people likenesses (reads from ref images 1+2) and style
# instructions (axonometric, palette, brushwork). Customise the
# LIKENESS section for your household members.

LIKENESS_PREAMBLE = """\
LIKENESSES (inform the figures only — style is set by the scene description):
- Person A (reference image 1): describe their hair (length, colour,
  texture), distinctive accessories (glasses, jewellery, tattoos, beard),
  build (lean, athletic, broad), and skin tone. The model READS the
  reference photo for these — written description anchors what to look
  for. Do not photo-copy the face; render in the axonometric style.
- Person B (reference image 2): same. Distinctive jewellery / hair /
  posture / clothing cues that read well at painting scale.

CAMERA AND LAYOUT: Reference image 3 is the room to render — its actual
furniture, walls, doors, windows, and proportions. Translate that real
photographic space into the axonometric illustration style described in
the scene below. Preserve the room's architectural truth (positions of
sofa/bed/desk/window/doorway etc.) but transform photo-realism into the
hand-drawn axonometric idiom.
"""

# ── style opener / closer (every prompt is wrapped with these) ───────
STYLE_OPENER = (
    "Axonometric interior illustration, 30-degree isometric projection, "
    "portrait orientation, Monument Valley meets Edward Hopper. "
)

STYLE_CLOSER = (
    "High contrast, hand-drawn line quality, matte paper texture, no "
    "photorealism. Bold slatted light-and-shadow pattern as a defining "
    "motif where applicable. No text, no watermark, no UI, no clutter, "
    "no random objects on the floor. --ar 1:1 --style raw"
)

# ── per-room scene descriptions ───────────────────────────────────────
# Add ONE entry per room. Rich description in the order: time of day,
# viewpoint, dominant furniture, light source, palette. See
# prompts/room-prompt.template.txt for the formula.
#
# Examples below are GENERIC — replace with your own room descriptions.
# The richer + more specific, the better the painting.

ROOM_DESC: dict[str, str] = {
    "kitchen": (
        "An open-plan kitchen in midday light, viewed from the dining-side "
        "looking toward the cooking wall. Far wall: range cooker with a "
        "stainless extractor hood, flanked by white shaker cabinets with "
        "brushed-nickel handles, pale subway-tile splashback. The worktop "
        "is a peninsula extending out from the left-side cabinet wall, "
        "speckled white quartz counter, with one bar stool at the open end. "
        "A square skylight in the ceiling pours bright cool daylight straight "
        "down — the dominant light source. Floor: wide-plank pale wood. "
        "Limited palette — white cabinetry, brushed steel, pale wood floor, "
        "cool noon-skylight white, speckled stone counter. "
    ),
    # Add more rooms for your house. The reference deployment had six:
    # living-room, kitchen, bedroom, hallway, library, office.
}

# ── per-(room, variant) scene actions ────────────────────────────────
# Each entry maps a slug to "what the people are doing in this room".
# Slug convention:
#   <room>             Person A alone (or single inhabitant)
#   <room>-person-b    Person B alone
#   <room>-both        Both together
#
# Examples below are GENERIC — replace with descriptions of YOUR people
# doing things in YOUR rooms.

PROMPTS: dict[str, str] = {
    "kitchen": (
        "Person A in the kitchen shown in reference image 3. Standing at "
        "the peninsula counter making coffee, t-shirt and casual trousers, "
        "morning light streaming down from the skylight catching the steam "
        "from the coffee. Quiet, settled, unhurried. Preserve ref 3's "
        "isometric cutaway, layout, palette, and brushwork."
    ),
    "kitchen-person-b": (
        "Person B in the kitchen shown in reference image 3. Sitting on "
        "the bar stool at the peninsula reading something on a phone, mug "
        "of tea on the counter, soft midday light from the skylight. "
        "Preserve ref 3's isometric cutaway, layout, palette, and "
        "brushwork."
    ),
    "kitchen-both": (
        "Person A and Person B in the kitchen shown in reference image 3. "
        "Person A at the counter, Person B mid-laugh on the bar stool — "
        "telling a story, hands raised expressively. Both relaxed, "
        "morning. Preserve ref 3's isometric cutaway, layout, palette, "
        "and brushwork."
    ),
    # Add more for your rooms.
}


# ── env loading ──────────────────────────────────────────────────────
def load_env() -> str:
    """Read OPENAI_API_KEY from environment or local .env file."""
    if "OPENAI_API_KEY" in os.environ and os.environ["OPENAI_API_KEY"]:
        return os.environ["OPENAI_API_KEY"]
    if not ENV.exists():
        sys.exit(
            f"ERROR: OPENAI_API_KEY not in env and {ENV} not found.\n"
            f"Either `export OPENAI_API_KEY=sk-...` or create {ENV}."
        )
    for line in ENV.read_text(encoding="utf-8").splitlines():
        if line.startswith("OPENAI_API_KEY="):
            return line.split("=", 1)[1].strip()
    sys.exit(f"ERROR: OPENAI_API_KEY not in {ENV} either")


def check_refs(slug: str) -> list[Path]:
    """Verify reference images exist for this slug. Returns the list of
    refs in the order the prompt expects: [person_a, person_b, room]."""
    needs_b = "-person-b" in slug or "-both" in slug
    if not PERSON_A.exists():
        sys.exit(
            f"ERROR: refs/person_a.png missing. See refs/README.md for "
            f"what photo to provide."
        )
    if needs_b and not PERSON_B.exists():
        sys.exit(
            f"ERROR: refs/person_b.png missing — needed for slug '{slug}'."
        )

    room = _room_slug_for(slug)
    room_ref = REFS_DIR / f"{room}.png"
    if not room_ref.exists():
        sys.exit(
            f"ERROR: refs/{room}.png missing. Provide a real photo of the "
            f"{room} so the painter renders YOUR architectural layout."
        )

    out = [PERSON_A]
    if needs_b:
        out.append(PERSON_B)
    out.append(room_ref)
    return out


def _room_slug_for(slug: str) -> str:
    """Strip variant suffixes to get the underlying room slug."""
    for suffix in ("-both", "-person-b"):
        if slug.endswith(suffix):
            return slug[: -len(suffix)]
    return slug


# ── generation ───────────────────────────────────────────────────────
def build_prompt(slug: str) -> str:
    if slug not in PROMPTS:
        sys.exit(f"Unknown slug '{slug}'. Available: {', '.join(PROMPTS)}")
    room = _room_slug_for(slug)
    if room not in ROOM_DESC:
        sys.exit(
            f"No ROOM_DESC entry for room '{room}'. Add one to ROOM_DESC."
        )
    return (
        LIKENESS_PREAMBLE
        + "\nScene:\n"
        + STYLE_OPENER
        + ROOM_DESC[room]
        + PROMPTS[slug]
        + " "
        + STYLE_CLOSER
    )


def generate(slug: str, api_key: str, model: str, dry_run: bool) -> None:
    prompt = build_prompt(slug)
    out = OUT_DIR / f"{slug}.png"
    out.parent.mkdir(parents=True, exist_ok=True)

    print(f"\n── {slug} → {out.name} " + "─" * 40)
    if dry_run:
        print(prompt)
        return

    refs = check_refs(slug)

    try:
        from openai import OpenAI
    except ImportError:
        sys.exit("Install the OpenAI SDK:  pip install openai")

    client = OpenAI(api_key=api_key)

    open_files = [open(p, "rb") for p in refs]
    try:
        resp = client.images.edit(
            model=model,
            image=open_files,
            prompt=prompt,
            size="1024x1536",
            quality="high",
        )
    finally:
        for f in open_files:
            f.close()

    b64 = resp.data[0].b64_json
    out.write_bytes(base64.b64decode(b64))
    print(f"  ✓ wrote {out} ({out.stat().st_size // 1024} KB)")


# ── cli ──────────────────────────────────────────────────────────────
def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug", nargs="?", help="generate just one slug (e.g. library-both)")
    ap.add_argument("--rooms", help="comma-separated list of rooms to generate (all variants each)")
    ap.add_argument("--model", default=DEFAULT_MODEL, help=f"OpenAI model (default {DEFAULT_MODEL})")
    ap.add_argument("--dry-run", action="store_true", help="print prompts, don't call the API")
    ap.add_argument("--workers", type=int, default=4,
                    help="parallel requests (default 4). Back off to 2 if you see 429s.")
    ap.add_argument("--skip-existing", action="store_true",
                    help="skip slugs whose output PNG already exists (useful to resume)")
    args = ap.parse_args()

    all_slugs = list(PROMPTS.keys())
    if args.slug:
        if args.slug not in PROMPTS:
            sys.exit(f"Unknown slug. Options: {', '.join(all_slugs)}")
        targets = [args.slug]
    elif args.rooms:
        rooms = [r.strip() for r in args.rooms.split(",")]
        targets = [s for s in all_slugs if any(_room_slug_for(s) == r for r in rooms)]
    else:
        targets = all_slugs

    if args.skip_existing:
        before = len(targets)
        targets = [s for s in targets if not (OUT_DIR / f"{s}.png").exists()]
        skipped = before - len(targets)
        if skipped:
            print(f"Skipping {skipped} already-generated image(s)")

    api_key = "" if args.dry_run else load_env()

    if args.dry_run or len(targets) == 1:
        for i, slug in enumerate(targets, 1):
            print(f"\n[{i}/{len(targets)}]")
            generate(slug, api_key, args.model, args.dry_run)
    else:
        n_workers = min(args.workers, len(targets))
        print(f"Generating {len(targets)} image(s) with {n_workers} parallel workers…")
        with ThreadPoolExecutor(max_workers=n_workers) as pool:
            futures = {pool.submit(generate, s, api_key, args.model, False): s for s in targets}
            done = 0
            for fut in as_completed(futures):
                slug = futures[fut]
                done += 1
                try:
                    fut.result()
                    print(f"  [{done}/{len(targets)}] ✓ {slug}")
                except Exception as e:
                    print(f"  [{done}/{len(targets)}] ✗ {slug} — {e}")

    if not args.dry_run:
        print(f"\n✓ done. Output in {OUT_DIR}")


if __name__ == "__main__":
    main()
