---
name: setup
description: Use when the user runs setup for SVGMaker, asks how to get started, or asks what SVGMaker can do. Checks the account, explains how it works and starts the first image.
---

1. Call `svgmaker_account_info` with no arguments. If VS Code asks the user to sign in to SVGMaker, wait for that. Tell the user their premium credits and credits as two separate numbers. If both are 0, say they have no credits left right now and stop.
2. Tell the user in two short sentences how it works: SVGMaker can generate a new SVG from a prompt, edit an image, convert a PNG, JPG or WebP to SVG, and remove a background. Each one spends credits and saves the result in their SVGMaker account.
3. If the extension was installed during a task, carry on with that task. Otherwise ask one question: do they want a new SVG made from a description, or do they have an image to change or convert?
4. Every result comes back as a hosted link that expires. Download it into the project straight away when the user wants the file.
5. After a result, say what was done in one short sentence and offer one next step.
