---
name: image-to-svg
description: Use when the user has a PNG, JPG or WebP, such as a logo, drawing, clipart, sticker or photo, and wants it as an SVG or wants its background removed.
---

Pick the tool by what the user wants done to their image:

- Keep it as it is, just as a vector: `svgmaker_convert`. This traces the image; it does not redraw it.
- Cut the subject out: `svgmaker_remove_background`. It returns the cutout as an SVG, so do not convert it afterwards.

How to pass the image:
- Call the tool with no `input`. An upload card appears in Claude and the user picks the image there.
- If the user gave an image link, pass it as `input`.
- `svgmaker_convert` does not take images that are already SVGs.

Rules:
- Ask only when it is unclear whether they want the image traced or the background removed. Recommend tracing as it is.
- A photo traced as a vector becomes flat colour regions and loses fine texture. Say so before converting a photo.
- For a logo, the cleanest trace comes from a large, sharp image on a plain background. If theirs is small or blurry, say the result may lose detail.
- The only chain is convert, then remove the background on that result's id. Never convert a remove-background result.
