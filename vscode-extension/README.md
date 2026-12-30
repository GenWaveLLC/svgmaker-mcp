# SVGMaker: AI SVG Generator & Converter

Make and change SVG images without leaving VS Code. Generate icons, logos and illustrations from a prompt, edit an image with a short instruction, turn a PNG, JPG or WebP into a clean, editable SVG, or remove a background. Use the SVGMaker panel, right-click in the Explorer, or ask GitHub Copilot or Claude Code.

## What it does

**The SVGMaker panel** (the SVGMaker icon in the Activity Bar):

- **Generate**, **Edit**, **Convert** and **Remove BG** in one place, with quality, shape and background choices.
- Each result shows as a picture. **Save** puts it in your project, **Copy code** copies the SVG, **Edit this** changes it again.
- Your account and credits at the top.

**SVG preview:** VS Code opens SVGs as code. **SVGMaker: Preview SVG** (the preview button in an SVG's title bar) shows the picture, with zoom, pan, and a light, dark or checkered background. It redraws when the file changes.

**Right-click in the Explorer** (open the **SVGMaker** menu):

| Command | On | Saves |
|---|---|---|
| **Convert to SVG** | PNG, JPG, WebP | `name.svg` |
| **Remove Background** | PNG, JPG, WebP, SVG | `name-nobg.svg` |
| **Edit with AI…** | PNG, JPG, WebP, SVG | `name-edited.svg` |
| **Generate SVG…** | a folder | `your-prompt.svg` in that folder |
| **Open in SVGMaker Editor** | SVG | opens the editor on svgmaker.io |
| **Preview SVG** | SVG | opens the preview |
| **Open in SVGMaker Panel** | PNG, JPG, WebP, SVG | picks it in the panel |

- Select several images to run a command on all of them.
- **Edit with AI…** is also in the title bar of an open SVG.
- Every command is in the Command Palette under **SVGMaker**.
- Your files are never overwritten. When a name is taken, the new file gets `-1`, `-2` and so on.
- The status bar shows your SVGMaker credits. Click it to open your account.

**In Copilot chat (agent mode)** the extension adds the SVGMaker tools and seven skills:

- **setup:** checks your credits and explains how to start.
- **generate-svg:** makes a new SVG from a prompt and saves it in the project.
- **edit-svg:** changes an existing image or an earlier result.
- **find-svg:** searches the public gallery for a ready-made SVG.
- **image-to-svg:** picks between converting and removing the background.
- **cut-file:** makes an SVG for Cricut or Silhouette.
- **laser-engraving:** makes an SVG for Glowforge, xTool or LightBurn.

Try "make an SVG icon of a rocket and save it to public/icons".

**In Claude Code:** run **SVGMaker: Add to Claude Code**. It runs `claude mcp add` in a terminal. Then run `/mcp` in Claude Code and sign in to SVGMaker.

## What you need

- VS Code 1.109 or later. Copilot chat is needed only for the chat part; the panel and the Explorer commands work without it.
- An SVGMaker account, free or paid. Generating, editing, converting and removing backgrounds use your SVGMaker credits. Credits are bought on [svgmaker.io](https://svgmaker.io/pricing).

## Get started

1. **Panel and Explorer commands:** click **Sign in** in the SVGMaker panel, or run **SVGMaker: Sign In**, and paste an API key from [svgmaker.io/account](https://svgmaker.io/account). The key is kept in VS Code's secret storage. **SVGMaker: Sign Out** removes it.
2. **Copilot chat and Claude Code:** the first time Copilot uses an SVGMaker tool, VS Code opens a sign-in page for SVGMaker in the browser. Sign in and approve. No API key is needed for chat.

The two sign-ins are separate. You can use either one alone.

## What it sends and stores

- Your prompt, and the image you pick, go to SVGMaker and to the processing providers named in our privacy policy.
- A local file is sent only when you run a command on it, or ask Copilot to edit, convert or remove the background of it.
- Results are saved in your SVGMaker account. **On a free account, results, prompts and file names are public and can appear in the SVGMaker gallery.** On a paid account they stay private unless you share them. The extension tells you this once before your first command on a free account.
- The panel and the Explorer commands connect only to the SVGMaker API. Copilot chat and Claude Code connect only to https://mcp.svgmaker.io/mcp.
- The extension collects no telemetry.

## Privacy and support

- Privacy policy: https://svgmaker.io/privacy
- Support: https://svgmaker.io/contact
- Source: https://github.com/GenWaveLLC/svgmaker-mcp

Works with GitHub Copilot. SVGMaker is made by GenWave LLC and is not affiliated with GitHub or Microsoft.
