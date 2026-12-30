---
name: generate-svg
description: Use when the user wants a new SVG made from a description, such as an icon, logo, illustration, pattern or hero graphic for their project, and has no source image.
---

Use `svgmaker_generate`. It draws a new SVG from a text prompt and spends credits.

Before you call it:
- Look at the project for where images live (for example `public/`, `assets/`, `src/assets/`) and for the colours and style already in use. Put those in the prompt.
- Ask only when the subject is unclear. Do not ask about settings the user did not bring up.

The prompt:
- Say the subject, the style, the colours and the layout in plain words.
- For an icon or logo, ask for a simple shape that still reads at small size.
- For text in the picture, give the exact words.

Settings:
- Leave `quality` at medium unless the user asks for more or less. High forces a square picture.
- Set `aspectRatio`, `background` and `style` only when the user asks for them. Use a transparent background for icons and logos that sit on a page.

After the call:
- The result is a hosted link that expires. Download it into the project now, with a clear file name ending in `.svg`.
- Show where the file was saved and how to use it in the code.
- To look at a result, call `svgmaker_generations_preview` with its id. Do not download it only to look at it.
- If the call failed or timed out, the image may still have been made and charged. Call `svgmaker_generations_list` to check before you try again.
- To change the result, use `svgmaker_edit` with the result's id as `input`. Do not generate again for a small change.

Other file types:
- The result is always an SVG. For a PNG, WebP or a smaller SVG of it, call `svgmaker_generations_download` with the result's id and a `format` (svg, svg-optimized, svgz, png, webp). This needs a paid account.
- On a free account, convert the SVG to PNG in the project with the tools already there.

For a common icon, the gallery may already have one: see the find-svg skill.

If the SVGMaker tools are not available, tell the user and stop. Never write or draw the SVG yourself, even when a call fails.
