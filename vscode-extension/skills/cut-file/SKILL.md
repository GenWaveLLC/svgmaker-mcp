---
name: cut-file
description: Use when the user wants an SVG for a cutting machine such as a Cricut or Silhouette Cameo, such as a vinyl decal, iron-on design, monogram or solid silhouette, from their own image or from a description.
---

A cut file is cut, not printed: the blade follows the edge of every filled shape. So the artwork should be bold, closed, filled shapes with no fine lines.

Ask in one message, each with a recommended answer:
- The machine and the material. Vinyl holds detail down to about 1mm; iron-on needs 1-1.5mm, glitter iron-on 1.5-2mm.
- The finished size.
- One colour or layered. Each colour is its own sheet of material, so keep it to what they will cut.

If the user has an image:
- Best input is high contrast and simple: solid shapes, one or a few flat colours, a plain background.
- Thin lines, gradients, shading and texture will not cut cleanly. Suggest a simpler version of the image first.
- Run `svgmaker_convert` with the image as `input` (an https link, or an `upl_` id from `svgmaker_upload` for a local file).
- If the subject sits on a busy background, run `svgmaker_remove_background` on that result's id afterwards. Or, to only cut the subject out, run `svgmaker_remove_background` on the user's image and stop: its output is already a transparent SVG.
- Never convert a remove-background result.

If the user has only a description:
- Run `svgmaker_generate`. In the prompt ask for bold solid shapes, no thin lines, no gradients, a plain background. Use the silhouette style for a one-colour cut.

For both:
- Lettering under about 8mm tall rarely weeds. Tell them to add small text in Cricut Design Space or Silhouette Studio instead.
- A stencil loses the middle of every O, A and B unless it is bridged.
- For a silhouette, the pose and angle must read as a shape on its own.
- The result is a hosted link that expires. Download it now if the user wants the file.

Tell the user:
- For iron-on, switch Mirror on in their cutting software. Do not mirror the file.
- The free Basic Edition of Silhouette Studio cannot open SVG. They need Designer Edition or a DXF from another tool.

If the SVGMaker tools are not available, tell the user and stop. Never write or draw the SVG yourself, even when a call fails.
