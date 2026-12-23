# Changelog

All notable changes to the svgmaker-mcp project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.4.0] - 2026-12-14

### Added
- Claude endpoint at `/claude` on the HTTP transport, with a shorter tool list for converting images, removing backgrounds and managing your results. `/mcp` and `/chatgpt` stay available
- Claude plugin bundle in `claude-plugin/`, with setup, image-to-svg, cut-file and laser-engraving skills
- On `/claude`, an upload card for picking an image, and result cards with Download and Open buttons. A reopened chat shows the card's result again

### Security
- Upgrade `cross-spawn` to 7.1.2 to fix security advisories

## [2.3.0] - 2026-11-25

### Added
- Download button on the ChatGPT result card for the user's saved SVGs. It opens the image's download dialog on svgmaker.io (`/generations?open=<id>&download=1`)
- OpenAI Apps domain verification token, served at `/.well-known/openai-apps-challenge`

### Changed
- On `/chatgpt`, `svgmaker_generate` and `svgmaker_edit` no longer offer `raster`, and these two plus `svgmaker_remove_background` no longer offer `storage`: every result is an SVG saved to the account. A `raster` or `storage` sent anyway is ignored, and a PNG request gets a note pointing to the card's Download button for PNG, JPG, WebP or BMP
- On `/chatgpt`, tool descriptions point downloads to the card's Download button and no longer say downloading depends on the user's plan
- Result card is `result-card-v30.html` and list card `list-card-v11.html`, so ChatGPT loads the new cards

## [2.2.1] - 2026-11-16

### Security
- Upgrade `zod` from v3 to v4 (4.6.7), fixing GHSA-mrhx-c7xc-m3w5: validating oversized constrained collections could exhaust memory. Tool input schemas are now built with zod's own `z.toJSONSchema` instead of `zod-to-json-schema`; tool names, parameters and defaults are unchanged
- Upgrade `@genwave/svgmaker-sdk` to 1.3.1, which also moves to zod v4
- Upgrade `vitest` to v4 to fix dev dependency security advisories

### Fixed
- On `/chatgpt`, requests to remove or make a background transparent went to `svgmaker_edit`. The tool descriptions now send them to `svgmaker_remove_background`

## [2.2.0] - 2026-11-12

### Added
- ChatGPT endpoint at `/chatgpt` on the HTTP transport, with its own protected-resource metadata at `/.well-known/oauth-protected-resource/chatgpt`. `/mcp` is unchanged
- Result card for generate, edit, convert, remove-background and the preview tools: the image, credits used, and Open / Edit buttons that open the image on svgmaker.io. Tapping the image opens it in ChatGPT's pop-up
- List card for `svgmaker_generations_list` and `svgmaker_gallery_list`: up to 12 thumbnails and a `+N` tile that opens the rest on svgmaker.io
- Attached ChatGPT files are accepted as a `file` field on `svgmaker_edit`, `svgmaker_convert` and `svgmaker_remove_background`

### Changed
- On `/chatgpt`, the user's access token is swapped for an API token with `OAUTH_TOKEN_EXCHANGE_SECRET` instead of being forwarded to the API, and tokens without the `svgmaker` scope are rejected
- On `/chatgpt`, tools that spend credits are marked destructive so ChatGPT asks before running them
- On `/chatgpt`, `svgmaker_upload` and the download tools are not offered; files are downloaded on svgmaker.io, and the tool descriptions say downloading depends on the user's plan
- ChatGPT tool descriptions disclose credit use and that free-account images and prompts are public

## [2.1.0] - 2026-08-13

### Added
- HTTP transport (`build/http.js`) for remote/hosted use, served at `https://mcp.svgmaker.io` — the stdio entry point (`build/index.js`) is unchanged and still uses an API key
- OAuth 2.0 protected-resource support for the HTTP transport: browser login via bearer tokens, verified locally against the auth server's JWKS
- `svgmaker_remove_background` tool
- Generate and edit return a hosted URL when `output_path` is omitted
- Unified `input` parameter on `svgmaker_edit`, `svgmaker_convert` and `svgmaker_remove_background`, accepting a local file path (stdio), an `https://` URL or an `upl_` upload id, plus a generation/gallery id on edit and remove-background. `input_path` remains an accepted alias everywhere, `generation_id` on edit and remove-background
- `svgmaker_convert` now accepts URLs, and `svgmaker_remove_background` accepts URLs and generation ids, which they never supported before
- `svgmaker_preview` accepts `input` alongside the existing `file_path`
- `svgmaker_upload` tool, registered only over the HTTPS transport. It takes a filename and returns a five-minute upload URL; the client agent POSTs the file there and gets back an `upl_` id to pass as `input`. Image bytes never pass through the MCP server
- Dockerfile, Cloud Run deploy script (`deploy.sh`), and `docs/RELEASE.md`

### Changed
- **Minimum Node.js is now 20.9.0** (was 18.0.0), required by `sharp` 0.35
- Upgraded `@genwave/svgmaker-sdk` to 1.3.0 and `@modelcontextprotocol/sdk` to 1.30.0
- URL inputs are handed to the SVGMaker API as `imageUrl` rather than downloaded, so the server no longer buffers image bytes
- Generation ids on `svgmaker_edit` and `svgmaker_remove_background` are passed straight through as `generationId` instead of being resolved to a download URL first. The API resolves them internally, which removes a redundant round trip, works for free accounts (the download endpoint is paid-only), and no longer depends on the proxy URL being https
- `svgmaker_convert` no longer accepts a generation id and its `generation_id` parameter is gone. The API resolves a generation to a downscaled raster preview, so vectorizing one produced a strictly worse copy of an SVG the user already owned. A generation id passed as `input` is now rejected by the MCP server with an actionable message
- `output_path` is rejected over the HTTPS transport instead of silently writing into the container and reporting success

### Fixed
- `sharp` 0.35.3 picks up the libvips CVE fixes (CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591)
- Removed dependency overrides that pinned `hono`, `fast-uri`, `ip-address` and others to versions that later became vulnerable, blocking `npm audit fix`
- Generation ids no longer fail against a locally hosted API: the old resolver went through `/v1/generations/{id}/download`, whose proxy URL is `http://` in development and was rejected by the API's https-only SSRF guard
- `svgmaker_generate` docs no longer mark `output_path` as required
- `SVGMAKER_API_KEY` environment variable name typo
- Fatal startup errors and a missing API key are now logged to stderr

## [2.0.0] - 2026-06-12

### Changed
- Version jumped from 1.0.0 to 2.0.0 because 1.0.0 was permanently taken on npm by a stale 2025 publish — no breaking changes, the 1.0.0 feature set below is what shipped as 2.0.0
- Documented raster mode, storage params, and the full style parameter reference (`style`, `color_mode`, `image_complexity`, `composition`, `text_style`, `quality`, `aspectRatio`, `background`)

## [1.0.0] - 2026-05-22

### Added
- Account management tools: `svgmaker_account_info` and `svgmaker_account_usage`
- Generations management tools: `svgmaker_generations_list`, `svgmaker_generations_get`, `svgmaker_generations_delete`, `svgmaker_generations_share`, `svgmaker_generations_download`, `svgmaker_generations_preview`
- Gallery browsing tools: `svgmaker_gallery_list`, `svgmaker_gallery_get`, `svgmaker_gallery_download`, `svgmaker_gallery_preview`
- Local file preview tool: `svgmaker_preview` for previewing PNG, SVG, WebP, and SVGZ files directly in chat
- Cloud-based editing via `generation_id` parameter in the edit tool (works for both generations and gallery items)
- Cloud storage enabled by default for all edits
- `sharp` dependency for image format conversion

### Changed
- Edit tool `input_path` is now optional — provide either `input_path` or `generation_id`

## [0.4.0] - 2026-02-20

### Added
- Style parameters for generate and edit tools: `style`, `color_mode`, `image_complexity`, `composition`, `text_style`
- Automated release pipeline with AI-generated release notes
- `/prepare-release` Claude Code slash command

### Changed
- Upgraded SDK dependency to `@genwave/svgmaker-sdk@^1.0.0`
- Migrated API base URL from `svgmaker.io/api` to `api.svgmaker.io`
- Release workflow now uses version-change detection instead of tag-based triggers

### Removed
- Unused documentation files and images
- Manual release scripts (replaced by automated pipeline)

## [0.1.1] - 2025-06-04

### Added
- Initial release of the svgmaker-mcp tool
- Support for generating SVGs from text descriptions
- Support for editing existing SVGs with text prompts
- Support for converting images to SVG format
- Progress reporting during operations
- Path validation and security features

### Changed
- Enhanced tool descriptions for better LLM interactions

### Fixed
- Path validation and security improvements
