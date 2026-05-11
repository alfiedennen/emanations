# Why this — the lineage

A wall-mounted display in the upstairs hallway that shows a painting of the room you're currently in. The painting changes when you change rooms. When both inhabitants of the house are in the same room, the painting changes again to show them both there together. When they're in different rooms, the screen splits, and you see two paintings — one of each.

That's it. That's the piece.

This document is the why. If you're just here for the recipe, skip to `deploy-viewer.md`.

## The lineage

The piece sits between two design traditions:

### BERG London's *Immaterials* series

Especially the [Light Painting Wi-Fi](https://vimeo.com/20412632) and [Immaterials: WiFi Light Painting](https://vimeo.com/64988460) videos from the early 2010s. The thesis: invisible household systems become beautiful when made visual. Wi-Fi signal strength as long-exposure light streaks; presence as paintings.

Marcin Wichary's writing on what an ambient display can be (the [scrolling-typography](https://medium.com/@mwichary) work, his thinking about non-utility-driven screens) sits adjacent.

### Edward Hopper × *Monument Valley*

Hopper for the bold slatted shadows, the warm interior light, the figure-in-room composition. Monument Valley for the axonometric projection, the limited palette, the architectural truth of a depicted space. The combination produces paintings that read as both INTERIORS (specific rooms) and as STYLE (consistent across the set).

The painter we use (gpt-image-2) renders this style well when given strong prompts (see `../generate/prompts/room-prompt.template.txt`).

## The mechanism

Three pieces have to be true for this to work:

### 1. You know who is where

The painting can only swap if HA can resolve, with reasonable confidence:

- Is Person A home?
- If so, which room?
- Is Person B home?
- If so, which room?

The reference deployment uses [`alfiedennen/presence-paradigm`](https://github.com/alfiedennen/presence-paradigm) — IRK identity + mmWave radar fusion. Other approaches work; the viewer just consumes `sensor.<person>_committed_room` and `person.<person>` regardless of how those sensors get populated.

### 2. You have a painting per (room, who's home)

For a two-person household, that's `<room>` (Person A alone), `<room>-person-b` (Person B alone), `<room>-both` (both together) — three variants per room. For six rooms that's 18 paintings. The reference set has 17 (office is single-image; see `../rooms/README.md`).

The generation script in `../generate/` produces them via OpenAI's `images/edit` endpoint with reference photos (so the rendered figures look like your actual people, not generic stock figures).

### 3. You display them

The viewer in `../viewer/` is a small WebSocket-driven JavaScript bundle that subscribes to the four HA entities, computes the (together / apart / one-home) state, and swaps the painting with a soft crossfade.

That's the whole stack: 200 lines of Python for generation, 400 lines of JavaScript for display, ~17 PNGs.

## What this is NOT

- **Not a slideshow** — paintings are state-driven, not time-driven. The same painting can stay up for hours if you stay in the same room
- **Not a notification system** — there's no "Person B just walked into the kitchen" alert. The display is ambient; if you happen to glance at it you see the current state
- **Not a security system** — the away-corner chip says "Person B away since 14:32" but it's a chip, not an alarm. If you want that, build it separately
- **Not optimised for one-person households** — works fine, just renders a single full-screen painting per room. The split-screen logic is for two
- **Not tied to a specific render style** — the default is axonometric Hopper × Monument Valley, but the same viewer works with any image set. Photographs, Mondrian abstracts, brutalist concrete — anything that lives at `<room>{,-person-b,-both}.png`

## The quietest piece in the studio

From the haroldathome.com piece body: "It is the quietest piece in the studio. It does not announce itself. It is also the piece visitors notice first."

That asymmetry — quiet but immediate — is what we're aiming for. It earns its place on the wall by NOT trying to be a useful display. It's just a painting that happens to know who's home.

## See also

- [haroldathome.com/emanations](https://haroldathome.com/emanations) — narrative
- BERG London's [Immaterials series](https://vimeo.com/berglondon)
- The Marcin Wichary "ambient display" notes (search his Medium archive)
- `../generate/README.md` — making the painting set
- `../viewer/README.md` — displaying it
- `../docs/known-limits.md` — what this stack can't do
