# refs/

Reference photos for the generation script. **Gitignored — never commit your own.**

## What you need

| File | Purpose | Required? |
|---|---|---|
| `person_a.png` | A photo of one inhabitant — a face shot or upper body. The painter reads hair, glasses, distinctive features from this | Yes (always) |
| `person_b.png` | A photo of the second inhabitant | Only if you generate `*-person-b.png` or `*-both.png` variants |
| `<room>.png` | A real photo of each room in your house — the painter uses this as architectural-truth reference. One per room you want a painting of | Yes per room |

## File guidance

- **Format**: PNG. JPG also works but PNG is what we test against
- **Size**: anything 1024×1024 or larger works. Larger doesn't help; smaller might lose detail
- **Person photos**: face or upper body. Plain background ideal but not required. Good lighting matters
- **Room photos**: wide shot from a typical viewpoint into the room. Real proportions, real furniture, real light direction. The painter will translate the photo's geometry into the axonometric style

## What happens if a file is missing

The generation script checks at runtime and exits with a clear message:

```
ERROR: refs/library.png missing. Provide a real photo of the library so
the painter renders YOUR architectural layout.
```

Provide it and re-run.

## Privacy

These photos stay on YOUR machine. The generation script uploads them as references to OpenAI's `images/edit` endpoint — they go to OpenAI for processing of YOUR generation request, then are not retained per OpenAI's data-handling policy for API requests (verify current terms before relying on this).

The generated paintings are derivative works informed by the references. Whether the resulting painting depicts a recognisable person depends on the reference + prompt; the axonometric style typically abstracts faces enough that the painting reads as "someone with their hair / glasses / accessories" rather than a portrait.

For absolute privacy, use stylised non-photo references (e.g. an illustration of yourself).
