---
name: image-to-svg
description: Use when the user has a PNG, JPG or WebP, such as a logo, drawing, clipart, sticker or photo, and wants it as an SVG or wants its background removed.
---

Pick the tool by what the user wants done to their image:

- Keep it as it is, just as a vector: `svgmaker_convert`. This traces the image; it does not redraw it.
- Cut the subject out: `svgmaker_remove_background`. It returns the cutout as an SVG, so do not convert it afterwards.
- Change how it looks: `svgmaker_edit`.

How to pass the image as `input`:
- An image on the web: its https link.
- A file in the project: call `svgmaker_upload` with the file name, send the file to the upload link it returns, then pass the `upl_` id. Do this straight away, the link expires in minutes.
- `svgmaker_convert` does not take images that are already SVGs, and does not take generation ids.

Rules:
- Ask only when it is unclear whether they want the image traced or the background removed. Recommend tracing as it is.
- A photo traced as a vector becomes flat colour regions and loses fine texture. Say so before converting a photo.
- For a logo, the cleanest trace comes from a large, sharp image on a plain background. If theirs is small or blurry, say the result may lose detail.
- The only chain is convert, then remove the background on that result's id. Never convert a remove-background result.

After the call:
- The result is a hosted link that expires. Download it into the project now, next to the source image unless the user names a place.

If the SVGMaker tools are not available, tell the user and stop. Never write or draw the SVG yourself, even when a call fails.
