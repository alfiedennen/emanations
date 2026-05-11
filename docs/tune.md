# Tune

Both the generation pipeline and the viewer have knobs. Defaults are calibrated against the haroldathome reference deployment; your situation likely differs.

## Generation tuning

### The style spectrum

The default style produces "Hopper meets Monument Valley" — bold slatted shadows, axonometric projection, hand-drawn paper texture. Variations:

| Goal | Tweak |
|---|---|
| Softer, more painterly | Add "soft watercolour wash, visible brush strokes" to STYLE_OPENER |
| Cleaner, more graphic | Add "flat-colour cel-shading, bold black outlines" |
| More photographic | DROP "no photorealism" from STYLE_CLOSER. Risky — can produce uncanny-valley figures |
| Architectural drawing | "blueprint elevation, blue-on-white, hand-drafted line, no shading" |
| Specific painter reference | Add to STYLE_OPENER: "in the style of [Hopper / Hockney / Hammershøi / etc.]" |

Re-generate the whole set after style changes — paintings need to match each other.

### The quality knob

The script defaults to `quality="high"` on the OpenAI call. Available values: `low` / `medium` / `high` / `auto`. Trade-offs:

- **low**: ~$0.04 per painting, faster. Useful while iterating on prompts
- **high**: ~$0.15 per painting, ~30s render. Production
- **auto**: model decides. Fine for most cases

If you're prompt-engineering, switch to `low` for the iteration loop, then `high` for the final pass.

### The size knob

Default is `size="1024x1536"` (portrait 2:3). Other valid:
- `1024x1024` — square
- `1536x1024` — landscape

Match to your display. The reference deployment uses portrait because the Fire HD 10 wall tablet is mounted portrait.

### The reference-image strategy

The script passes 3-4 reference images per generation:
1. Person A reference (always)
2. Person B reference (when the variant includes them)
3. Room photo (always — anchors architectural truth)
4. (Optional) "preserve" reference (an existing rendering passed for surgical edits)

For surgical edits — you have a painting that's 95% right but the cat is in the wrong spot — pass the existing painting as image 4, prompt the model to reproduce ref 4 EXCEPT for the specific change. This costs a re-roll but lets you iterate on details without losing the rest.

## Viewer tuning

### Crossfade timing

In `stage.js`'s `STAGE_CSS`:

```css
.pane-image { transition: opacity 800ms ease; }
.pane { transition: flex-basis 900ms cubic-bezier(0.4, 0, 0.2, 1), ...; }
```

- **Faster** (`400ms ease`): more responsive, slightly jarring
- **Slower** (`1500ms ease-out`): more contemplative, more "ambient"
- **Bouncier** (`cubic-bezier(0.34, 1.56, 0.64, 1)`): playful pop on resize

The default 800ms image fade + 900ms pane resize is calibrated to feel ambient — you notice the change peripherally, not the change itself.

### Cache-bust strategy

Every painting URL has `?v=N` appended. Bump N when you re-deploy paintings, redeploy stage.js, browsers re-fetch once.

DO NOT use `Date.now()` (a tempting fix to "always re-fetch"). The reference deployment tried this in 2026-04-25 and the Fire HD 10 wall tablet was re-downloading 50+ MB per page reload. Static cache-bust is correct.

### Room mapping flexibility

`ROOM_TO_SLUG` maps committed_room state values to image slugs. The default handles capitalised forms (`'Living Room'`) and HA-area-id forms (`'living_room'`). Add your own room labels:

```js
const ROOM_TO_SLUG = {
  'Living Room':   'living-room',
  'Office':        'office',
  // ... add your rooms
  'Studio':        'studio',
  'Laundry':       'utility',   // alias
};
```

The viewer will fall back to "no painting" if it sees a room it doesn't know — useful sentinel during setup.

### Office handling

Office is special-cased to render `office.png` for all states (see `../rooms/README.md` for the rationale). To change:

```js
// At the top of stage.js
const OFFICE_FALLBACK = null;   // disable special-casing
// Then office uses the normal <slug>{,-person-b,-both}.png pattern
```

### Per-pane label visibility

By default, each pane shows a small italic label ("Person A · Library") in the bottom-left corner that fades in 300ms after the painting. To hide:

```css
.pane-label { display: none; }
```

Or to make them more prominent:

```css
.pane-label {
  font-size: clamp(20px, 2.4vw, 32px);
  background: rgba(10, 11, 13, 0.85);
}
```

### The away chip

The corner chip ("Person B away since 14:32") only appears when EXACTLY ONE inhabitant is away. To always show it (e.g. for a single-person view of "I'm in the kitchen, Partner away since X"):

```js
// In render(), replace the chip-visibility check with:
if (state.personAHome || state.personBHome) {
  const who = state.personAHome ? PERSON_B_LABEL : PERSON_A_LABEL;
  // ... existing chip logic
}
```

## Performance tuning

The viewer is intentionally lightweight — ~12 KB stage.js + however big your paintings are.

Per-painting weight matters most:
- 17 paintings × 500 KB = 8.5 MB. Acceptable on modern WiFi
- 17 paintings × 5 MB = 85 MB. Causes pain on Fire HD 10 / older devices
- Run paintings through `pngquant` or convert to JPG quality ~80 if you're hitting weight issues

The viewer pre-loads only the CURRENT pair of paintings (not all 17). On state change, the new painting fetches fresh — there's a moment of "old painting → empty → new painting" if the new one isn't cached. To preload everything:

```js
// Add at the bottom of stage.js, before the IIFE close:
window.addEventListener('load', () => {
  const slugs = Object.values(ROOM_TO_SLUG);
  for (const s of slugs) {
    for (const variant of ['', '-person-b', '-both']) {
      const i = new Image();
      i.src = `rooms/${s}${variant}.png${CACHE_BUST}`;
    }
  }
});
```

Trade-off: 8 MB upfront fetch on every page load vs occasional ~500 ms gap on state change. Don't enable on bandwidth-constrained displays.

## See also

- `generate.md` — the generation recipe
- `deploy-viewer.md` — the deployment recipe
- `known-limits.md` — what this stack can't do
