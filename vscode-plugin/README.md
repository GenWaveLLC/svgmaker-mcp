# SVGMaker for VS Code

Make and change SVG images without leaving VS Code. Generate icons, logos and illustrations from a prompt, edit an image with a short instruction, or turn a PNG, JPG or WebP into a clean, editable SVG.

## What it does
- **Generate:** makes a new SVG from a text prompt.
- **Edit:** changes an existing image from an instruction, and returns an SVG.
- **Convert to SVG:** traces a PNG, JPG or WebP into a vector SVG.
- **Remove background:** returns the subject of an image as a transparent SVG.
- **Your results:** list, preview, download, share or delete your images, and check your credits.
- **Gallery:** search and download public SVGs from the SVGMaker gallery.

Each result comes back as a hosted SVGMaker link. The agent can download it into your project.

## What you need
- VS Code with GitHub Copilot chat in agent mode, and agent plugins turned on (`chat.plugins.enabled`).
- An SVGMaker account, free or paid. Generating, editing, converting and removing backgrounds use your SVGMaker credits.

## Install
Open this link in your browser, or paste it into VS Code's address prompt:

```
vscode://chat-plugin/install?source=GenWaveLLC%2Fsvgmaker-mcp&plugin=svgmaker
```

Or run **Chat: Install Plugin from Source** in VS Code and enter `GenWaveLLC/svgmaker-mcp`.

## Setup
1. Install the plugin.
2. The first time a tool runs, VS Code opens a sign-in page for SVGMaker. Sign in and approve.
3. Ask for what you need, for example "make an SVG icon of a rocket and save it to public/icons".

There is no API key to set.

## What it sends and stores
- Your prompt, and the image or image link you give, go to SVGMaker and to the processing providers named in our privacy policy.
- A local image is sent only when you ask to edit, convert or remove the background of that file.
- Results are saved in your SVGMaker account. On a free account, results, prompts and file names are public and can appear in the SVGMaker gallery. On a paid account they stay private unless you share them.
- The plugin connects only to https://mcp.svgmaker.io/mcp. It has no hooks and no scripts.

## Skills
- **setup:** checks your credits and explains how to start.
- **generate-svg:** makes a new SVG from a prompt and saves it in the project.
- **edit-svg:** changes an existing image or an earlier result.
- **find-svg:** searches the public gallery for a ready-made SVG.
- **image-to-svg:** picks between converting and removing the background.
- **cut-file:** makes an SVG for Cricut or Silhouette.
- **laser-engraving:** makes an SVG for Glowforge, xTool or LightBurn.

## Privacy and support
Privacy policy: https://svgmaker.io/privacy
Support: https://svgmaker.io/contact
