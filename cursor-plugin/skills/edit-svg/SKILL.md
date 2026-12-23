---
name: edit-svg
description: Use when the user wants an existing image or an earlier SVGMaker result changed with AI, such as a new colour, a different style, an added or removed element, and wants the result as an SVG.
---

Use `svgmaker_edit`. It changes an image from a written instruction, returns an SVG and spends credits.

Pick the right tool first:
- Change how the image looks: `svgmaker_edit`.
- Keep the image as it is, only as a vector: `svgmaker_convert`.
- Only cut the subject out: `svgmaker_remove_background`.
- A small change to an SVG file in the project, such as one fill colour or a size: edit the SVG code directly. That is exact and free.

How to pass the image as `input`:
- An earlier result or a public gallery item: its id.
- An image on the web: its https link.
- A file in the project: call `svgmaker_upload` with the file name, send the file to the upload link it returns, then pass the `upl_` id. Do this straight away, the link expires in minutes.

The prompt:
- Say exactly what to change and what to keep. Example: "Make the background dark blue. Keep the bird and the text as they are."

After the call:
- The result is a hosted link that expires. Download it into the project now. Ask before you overwrite the original file.
- If the call failed or timed out, the image may still have been made and charged. Call `svgmaker_generations_list` to check before you try again.

Other file types:
- The result is an SVG saved in the account. For a PNG, WebP or a smaller SVG of it, call `svgmaker_generations_download` with the result's id and a `format` (svg, svg-optimized, svgz, png, webp). This needs a paid account.
- For a quick PNG with no SVG, set `raster` to true. That result is a short-lived link and is not saved in the account.
