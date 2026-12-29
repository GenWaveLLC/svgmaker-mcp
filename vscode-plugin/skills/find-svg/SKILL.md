---
name: find-svg
description: Use when the user wants a ready-made SVG, asks to search or browse the SVGMaker gallery, or wants a common icon or illustration that may already exist, before a new one is generated.
---

The public SVGMaker gallery holds SVGs made by other users. Looking is free. Check it first when the user wants something common, such as a simple icon, and has no exact design in mind.

Search:
- Call `svgmaker_gallery_list` with `query` set to a few plain words. It returns ids only, not images.
- Narrow with `hashtags`, `categories` or `type` when the user names them.

Look:
- Call `svgmaker_gallery_preview` on the best few ids to see them. This costs no credits.
- Call `svgmaker_gallery_get` for the details of one item.
- Show the user the ones that fit and let them pick.

Get the file:
- Call `svgmaker_gallery_download` with the id and a `format`. The vector formats (svg, svg-optimized, svgz) cost 1 credit each. png and webp are free.
- The result is a hosted link that expires. Download it into the project now.

If nothing fits:
- Use `svgmaker_generate` to make a new one.
- Or pass a gallery item's id as `input` to `svgmaker_edit` to change it.
