---
name: cut-file
description: Use when the user has their own image and wants an SVG for a cutting machine such as a Cricut or Silhouette Cameo, such as a vinyl decal, iron-on design, monogram or solid silhouette. Helps prepare the image, then converts it.
---

A cut file is cut, not printed: the blade follows the edge of every filled shape. So the image should be bold, closed, filled shapes with no fine lines. SVGMaker converts the user's own image; it does not draw new artwork.

Ask in one message, each with a recommended answer:
- The machine and the material. Vinyl holds detail down to about 1mm; iron-on needs 1-1.5mm, glitter iron-on 1.5-2mm.
- The finished size.
- One colour or layered. Each colour is its own sheet of material, so keep it to what they will cut.

Preparing the image:
- Best input is high contrast and simple: solid shapes, one or a few flat colours, a plain background.
- Thin lines, gradients, shading and texture will not cut cleanly. Suggest a simpler version of the image first.
- Lettering under about 8mm tall rarely weeds. Tell them to add small text in Cricut Design Space or Silhouette Studio instead.
- A stencil loses the middle of every O, A and B unless it is bridged.
- For a silhouette, the pose and angle must read as a shape on its own.

Then convert it:
- Run `svgmaker_convert` with no `input` so the upload card appears, or pass an image link as `input`.
- If the subject sits on a busy background, run `svgmaker_remove_background` on that result's id afterwards. Or, to only cut the subject out, run `svgmaker_remove_background` on the user's image and stop: its output is already a transparent SVG.
- Never convert a remove-background result.

Tell the user:
- For iron-on, switch Mirror on in their cutting software. Do not mirror the file.
- The free Basic Edition of Silhouette Studio cannot open SVG. They need Designer Edition or a DXF from another tool.
