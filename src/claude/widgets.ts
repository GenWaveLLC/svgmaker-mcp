import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { FILE_ORIGIN } from '../chatgpt/widgets.js';

const WIDGET_MIME_TYPE = 'text/html;profile=mcp-app';

// The API host the cards upload to when SVGMAKER_BASE_URL is unset (same default as http.ts).
const DEFAULT_BASE_URL = 'https://api.svgmaker.io';

// Bump the version in a URI whenever its HTML changes: Claude caches cards by URI.
export const CLAUDE_RESULT_CARD_URI = 'ui://svgmaker/claude-result-card-v1.html';
export const CLAUDE_LIST_CARD_URI = 'ui://svgmaker/claude-list-card-v1.html';

/** Every Claude card: its ui:// URI and the built HTML file in ./widgets. */
const WIDGETS = [
  {
    uri: CLAUDE_RESULT_CARD_URI,
    file: 'claude-result-card.html',
    name: 'SVGMaker result card',
    description: 'Preview of an SVGMaker image, with Edit, Download and Open buttons.',
  },
  {
    uri: CLAUDE_LIST_CARD_URI,
    file: 'claude-list-card.html',
    name: 'SVGMaker list card',
    description: 'Thumbnails of SVGMaker images, each opening its SVGMaker page.',
  },
];

// Saved chats may ask for an older card; the current card still reads their results.
const OLD_RESULT_CARD = /^ui:\/\/svgmaker\/claude-result-card-v\d+\.html$/;
const OLD_LIST_CARD = /^ui:\/\/svgmaker\/claude-list-card-v\d+\.html$/;

/** Tools that show a card, by tool name. */
const TOOL_WIDGETS: Record<string, string> = {
  svgmaker_convert: CLAUDE_RESULT_CARD_URI,
  svgmaker_remove_background: CLAUDE_RESULT_CARD_URI,
  svgmaker_generations_get: CLAUDE_RESULT_CARD_URI,
  svgmaker_generations_preview: CLAUDE_RESULT_CARD_URI,
  svgmaker_generations_list: CLAUDE_LIST_CARD_URI,
};

// The API host the cards post uploads to.
const UPLOAD_ORIGIN = new URL(process.env.SVGMAKER_BASE_URL || DEFAULT_BASE_URL).origin;

/** The sandbox domain Claude gives this server's cards: a hash of the server URL. */
export function claudeWidgetDomain(serverUrl: string): string {
  return `${createHash('sha256').update(serverUrl).digest('hex').slice(0, 32)}.claudemcpcontent.com`;
}

/** Add the card link to a tool definition when the tool has one. */
export function withClaudeWidget<T extends { name: string; _meta?: Record<string, unknown> }>(
  tool: T
): T {
  const resourceUri = TOOL_WIDGETS[tool.name];
  if (!resourceUri) return tool;
  const ui = (tool._meta?.ui ?? {}) as Record<string, unknown>;
  return { ...tool, _meta: { ...tool._meta, ui: { ...ui, resourceUri } } };
}

/** Answer resources/list and resources/read with the Claude card HTML. */
export function registerClaudeWidgetResources(server: Server): void {
  const publicUrl = (process.env.MCP_PUBLIC_URL || 'https://mcp.svgmaker.io').replace(/\/+$/, '');
  const domain = claudeWidgetDomain(`${publicUrl}/claude`);

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: WIDGETS.map(({ uri, name, description }) => ({
      uri,
      name,
      description,
      mimeType: WIDGET_MIME_TYPE,
    })),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    const widget =
      WIDGETS.find((w) => w.uri === uri) ??
      (OLD_RESULT_CARD.test(uri)
        ? WIDGETS.find((w) => w.uri === CLAUDE_RESULT_CARD_URI)
        : undefined) ??
      (OLD_LIST_CARD.test(uri) ? WIDGETS.find((w) => w.uri === CLAUDE_LIST_CARD_URI) : undefined);
    if (!widget) {
      throw new Error(`Unknown resource: ${uri}`);
    }
    const html = await readFile(new URL(`./widgets/${widget.file}`, import.meta.url), 'utf8');
    return {
      contents: [
        {
          uri,
          mimeType: WIDGET_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              domain,
              csp: {
                connectDomains: [FILE_ORIGIN, UPLOAD_ORIGIN],
                resourceDomains: [FILE_ORIGIN],
              },
              prefersBorder: true,
            },
          },
        },
      ],
    };
  });
}
