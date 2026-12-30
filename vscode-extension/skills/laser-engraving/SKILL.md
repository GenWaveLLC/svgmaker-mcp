---
name: laser-engraving
description: Use when the user wants an SVG for a laser engraver or laser cutter such as a Glowforge, xTool or LightBurn setup, such as an engraved coaster, sign or cutting board, from their own image or from a description.
---

SVGMaker makes the ENGRAVE artwork: solid filled shapes. The cut outline and real text are added in the laser software, which every laser program does well.

Ask in one message, each with a recommended answer:
- The finished size in millimetres, the material and its thickness.
- What is engraved and what is cut. SVGMaker makes the engraved part.

If the user has an image:
- Best input is one colour, black on white, with high contrast.
- Run `svgmaker_convert` with the image as `input` (an https link, or an `upl_` id from `svgmaker_upload` for a local file).
- If the subject sits on a background, run `svgmaker_remove_background` on that result's id afterwards. Or, to only cut the subject out, run `svgmaker_remove_background` on the user's image and stop: its output is already a transparent SVG.
- Never convert a remove-background result.

If the user has only a description:
- Run `svgmaker_generate`. In the prompt ask for black on white, bold solid shapes and no hairlines. The engraving, linocut and silhouette styles suit a laser.

For both:
- Bold shapes, no hairlines: thin lines burn away or vanish.
- Engraved text below about 2.5mm tall loses its thin strokes. Leave small text out and tell them to add it in LightBurn, Glowforge or xTool.
- Parts that fit together (box joints, slots, lids) need a kerf allowance measured on their own machine. Never guess a number.
- The result is a hosted link that expires. Download it now if the user wants the file.

Tell the user to add the cut outline as a thin red stroke and any scores as thin blue strokes in their laser software.

If the SVGMaker tools are not available, tell the user and stop. Never write or draw the SVG yourself, even when a call fails.
