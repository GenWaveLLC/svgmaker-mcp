---
name: setup
description: Use when the user runs setup for SVGMaker, asks how to get started, or asks what SVGMaker can do. Checks the account, explains how it works and starts the first image.
---

1. Call `svgmaker_account_info` with no arguments. Tell the user their premium credits and credits as two separate numbers. If both are 0, say they have no credits left right now and stop.
2. Tell the user in two short sentences how it works: SVGMaker converts their image in their SVGMaker account, and every result shows as a card with a preview, a Download button that downloads it on svgmaker.io, and an Open button that shows it there.
3. If the plugin was installed during a task, carry on with that task. Otherwise ask one question: do they have an image to turn into an SVG, or one to remove the background from?
4. To start, call `svgmaker_convert` or `svgmaker_remove_background` with no `input`. An upload card appears where the user picks the image. If they have an image link instead, pass it as `input`.
5. Every SVGMaker result is shown in the SVGMaker card. Do not show a picture from the web as the SVGMaker result.
6. After the card, say what was done in one short sentence and offer one next step (remove the background from the converted result, or convert another image).
