---
name: laser-engraving
description: Use when the user has their own image and wants an SVG for a laser engraver or laser cutter such as a Glowforge, xTool or LightBurn setup, such as an engraved coaster, sign or cutting board. Helps prepare the image, then converts it.
---

SVGMaker converts the user's own image into the ENGRAVE artwork: solid filled shapes. The cut outline and real text are added in the laser software, which every laser program does well. SVGMaker does not draw new artwork.

Ask in one message, each with a recommended answer:
- The finished size in millimetres, the material and its thickness.
- What is engraved and what is cut. SVGMaker converts the engraved part.

Preparing the image:
- Best input is one colour, black on white, with high contrast.
- Bold shapes, no hairlines: thin lines burn away or vanish.
- Engraved text below about 2.5mm tall loses its thin strokes. Leave small text out and tell them to add it in LightBurn, Glowforge or xTool.
- Parts that fit together (box joints, slots, lids) need a kerf allowance measured on their own machine. Never guess a number.

Then convert it:
- Run `svgmaker_convert` with no `input` so the upload card appears, or pass an image link as `input`.
- If the subject sits on a background, run `svgmaker_remove_background` on that result's id afterwards. Or, to only cut the subject out, run `svgmaker_remove_background` on the user's image and stop: its output is already a transparent SVG.
- Never convert a remove-background result.

Tell the user to add the cut outline as a thin red stroke and any scores as thin blue strokes in their laser software.
