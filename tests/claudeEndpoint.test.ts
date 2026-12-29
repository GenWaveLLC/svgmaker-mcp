import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { createMcpServer } from '../src/server.js';
import { CLAUDE_INSTRUCTIONS, CLAUDE_TOOL_NAMES } from '../src/claude/tools.js';
import {
  CLAUDE_LIST_CARD_URI,
  CLAUDE_RESULT_CARD_URI,
  claudeWidgetDomain,
} from '../src/claude/widgets.js';
import * as svgmakerService from '../src/services/svgmakerService.js';
import { buildErrorResult, buildFileResult } from '../src/utils/outputUtils.js';

vi.mock('../src/services/svgmakerService.js', () => ({
  generateSVG: vi.fn(),
  editSVG: vi.fn(),
  convertImageToSVG: vi.fn(),
  removeBackground: vi.fn(),
  getAccountInfo: vi.fn(),
  getGeneration: vi.fn(),
  downloadGeneration: vi.fn(),
  prepareUpload: vi.fn(),
  linkCardResult: vi.fn(),
  findCardResult: vi.fn(),
}));

vi.mock('../src/utils/previewUtils.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/utils/previewUtils.js')>()),
  fetchCardPreview: vi.fn().mockResolvedValue('data:image/webp;base64,UFJFVklFVw=='),
}));

const CHATGPT_TOOL_NAMES = [
  'svgmaker_account_info',
  'svgmaker_account_usage',
  'svgmaker_convert',
  'svgmaker_edit',
  'svgmaker_gallery_get',
  'svgmaker_gallery_list',
  'svgmaker_gallery_preview',
  'svgmaker_generate',
  'svgmaker_generations_delete',
  'svgmaker_generations_get',
  'svgmaker_generations_list',
  'svgmaker_generations_preview',
  'svgmaker_generations_share',
  'svgmaker_remove_background',
];

async function connect(ctx: { transport: 'http'; chatgpt?: boolean; claude?: boolean }) {
  const server = createMcpServer(undefined, ctx);
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

async function claudeTools(): Promise<Tool[]> {
  const client = await connect({ transport: 'http', claude: true });
  const { tools } = await client.listTools();
  return (tools as Tool[]).filter(
    (tool) =>
      !(tool._meta?.ui as { visibility?: string[] } | undefined)?.visibility?.includes('app')
  );
}

describe('/claude endpoint', () => {
  it('lists exactly the Claude tools', async () => {
    const names = (await claudeTools()).map((tool) => tool.name).sort();
    expect(names).toEqual([...CLAUDE_TOOL_NAMES].sort());
  });

  it('gives every Claude tool a title and three boolean hints', async () => {
    for (const tool of await claudeTools()) {
      expect(typeof (tool as { title?: unknown }).title, tool.name).toBe('string');
      expect(tool.name.length).toBeLessThanOrEqual(64);
      const hints = tool.annotations ?? {};
      expect(typeof hints.readOnlyHint, tool.name).toBe('boolean');
      expect(typeof hints.destructiveHint, tool.name).toBe('boolean');
      expect(typeof hints.openWorldHint, tool.name).toBe('boolean');
    }
  });

  it('keeps the destructive hints /chatgpt uses', async () => {
    const tools = await claudeTools();
    const hint = (name: string) => tools.find((tool) => tool.name === name)?.annotations;
    expect(hint('svgmaker_convert')?.destructiveHint).toBe(true);
    expect(hint('svgmaker_remove_background')?.destructiveHint).toBe(true);
    expect(hint('svgmaker_generations_delete')?.destructiveHint).toBe(true);
    expect(hint('svgmaker_account_info')?.destructiveHint).toBe(false);
  });

  it('uses no generation wording', async () => {
    for (const tool of await claudeTools()) {
      expect(tool.description, tool.name).not.toMatch(/generat|text-to|from a prompt|ai image/i);
    }
  });

  it('parameter descriptions use no banned wording', async () => {
    const banned =
      /\bgenerat(e|es|ing)\b|text-to|from a prompt|ai image|svgmaker_upload|svgmaker_generate|svgmaker_edit/i;
    for (const tool of await claudeTools()) {
      const properties = (tool.inputSchema.properties ?? {}) as Record<
        string,
        { title?: string; description?: string }
      >;
      for (const [key, value] of Object.entries(properties)) {
        expect(value.description ?? '', `${tool.name}.${key}`).not.toMatch(banned);
        expect(value.title ?? '', `${tool.name}.${key}`).not.toMatch(banned);
      }
    }
  });

  it('drops storage from the remove-background schema', async () => {
    const tool = (await claudeTools()).find((t) => t.name === 'svgmaker_remove_background');
    expect(tool?.inputSchema.properties).not.toHaveProperty('storage');
  });

  it('names no price, upgrade or purchase link', async () => {
    for (const tool of await claudeTools()) {
      expect(tool.description, tool.name).not.toMatch(/\$|upgrade|purchase|pricing/i);
    }
    expect(CLAUDE_INSTRUCTIONS).not.toMatch(/\$|upgrade|purchase|pricing/i);
  });

  it('refuses svgmaker_generate on /claude', async () => {
    const client = await connect({ transport: 'http', claude: true });
    const result = await client.callTool({
      name: 'svgmaker_generate',
      arguments: { prompt: 'x' },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('Unknown tool: svgmaker_generate');
    expect(svgmakerService.generateSVG).not.toHaveBeenCalled();
  });

  it('leaves the chatgpt tool list unchanged', async () => {
    const client = await connect({ transport: 'http', chatgpt: true });
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(CHATGPT_TOOL_NAMES);
    for (const tool of tools) expect(tool).not.toHaveProperty('title');
  });

  it('sends Claude instructions only on /claude', async () => {
    const claude = await connect({ transport: 'http', claude: true });
    expect(claude.getInstructions()).toBe(CLAUDE_INSTRUCTIONS);
    const mcp = await connect({ transport: 'http' });
    expect(mcp.getInstructions()).not.toBe(CLAUDE_INSTRUCTIONS);
  });
});

describe('svgmaker_upload_url on /claude', () => {
  it('lists svgmaker_upload_url on /claude as app-only', async () => {
    const client = await connect({ transport: 'http', claude: true });
    const { tools } = await client.listTools();
    const tool = (tools as Tool[]).find((t) => t.name === 'svgmaker_upload_url');
    expect((tool?._meta?.ui as { visibility?: string[] } | undefined)?.visibility).toEqual(['app']);
  });

  it('does not list it on /mcp or /chatgpt', async () => {
    for (const ctx of [
      { transport: 'http' as const },
      { transport: 'http' as const, chatgpt: true },
    ]) {
      const client = await connect(ctx);
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).not.toContain('svgmaker_upload_url');
      const result = await client
        .callTool({ name: 'svgmaker_upload_url', arguments: { filename: 'a.png' } })
        .catch((e) => e);
      expect(String((result as Error).message)).toContain('Unknown tool');
    }
  });

  it('returns the prepared link', async () => {
    vi.mocked(svgmakerService.prepareUpload).mockResolvedValue({
      uploadUrl: 'https://api.svgmaker.io/v1/upload/t.k',
      expiresIn: 300,
    } as never);
    const client = await connect({ transport: 'http', claude: true });
    const result = await client.callTool({
      name: 'svgmaker_upload_url',
      arguments: { filename: 'logo.png' },
    });
    expect(result.structuredContent).toEqual({
      uploadUrl: 'https://api.svgmaker.io/v1/upload/t.k',
      expiresIn: 300,
    });
    expect(svgmakerService.prepareUpload).toHaveBeenCalledWith({ filename: 'logo.png' }, undefined);
  });

  it('fails cleanly', async () => {
    vi.mocked(svgmakerService.prepareUpload).mockRejectedValue(new Error('boom'));
    const client = await connect({ transport: 'http', claude: true });
    const result = await client.callTool({
      name: 'svgmaker_upload_url',
      arguments: { filename: 'logo.png' },
    });
    expect(result.isError).toBe(true);
    expect((result.content as { text: string }[])[0].text).toMatch(
      /^Could not prepare the upload:/
    );
  });
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const CARD = '3f2b8c1e-9a4d-4e7f-8b2a-1c5d6e7f8a9b';

describe('upload card result tools on /claude', () => {
  const CLAUDE = { transport: 'http', claude: true } as const;

  it('lists svgmaker_card_save and svgmaker_card_result as app-only on /claude only', async () => {
    const { tools } = await (await connect(CLAUDE)).listTools();
    for (const name of ['svgmaker_card_save', 'svgmaker_card_result']) {
      const tool = (tools as Tool[]).find((t) => t.name === name);
      expect((tool?._meta?.ui as { visibility?: string[] } | undefined)?.visibility, name).toEqual([
        'app',
      ]);
    }
    const mcp = await (await connect({ transport: 'http' })).listTools();
    expect(mcp.tools.map((t) => t.name)).not.toContain('svgmaker_card_result');
  });

  it('svgmaker_card_save links the result to the card', async () => {
    vi.mocked(svgmakerService.linkCardResult).mockResolvedValue();
    const result = await (
      await connect(CLAUDE)
    ).callTool({
      name: 'svgmaker_card_save',
      arguments: { card_id: CARD, generation_id: 'gen1' },
    });
    expect(result.isError).toBeFalsy();
    expect(svgmakerService.linkCardResult).toHaveBeenCalledWith(CARD, 'gen1', undefined);
  });

  it('svgmaker_card_save rejects a card id that is not a UUID', async () => {
    vi.mocked(svgmakerService.linkCardResult).mockClear();
    const result = await (
      await connect(CLAUDE)
    ).callTool({
      name: 'svgmaker_card_save',
      arguments: { card_id: 'nope', generation_id: 'gen1' },
    });
    expect(result.isError).toBe(true);
    expect(svgmakerService.linkCardResult).not.toHaveBeenCalled();
  });

  it('svgmaker_card_result shows the linked result in the card', async () => {
    vi.mocked(svgmakerService.findCardResult).mockResolvedValue({
      generationId: 'gen1',
      creditsUsed: 1,
    });
    vi.mocked(svgmakerService.getGeneration).mockResolvedValue({
      id: 'gen1',
      isPublic: false,
    } as never);
    const result = await (
      await connect(CLAUDE)
    ).callTool({
      name: 'svgmaker_card_result',
      arguments: { card_id: CARD },
    });
    expect(result.structuredContent).toMatchObject({ generationId: 'gen1' });
    expect(result._meta?.['svgmaker/file']).toMatchObject({
      downloadUrl: 'https://svgmaker.io/generations?open=gen1&download=1',
      creditsUsed: 1,
    });
  });

  it('svgmaker_card_result says not found when nothing is linked or the lookup fails', async () => {
    const client = await connect(CLAUDE);
    vi.mocked(svgmakerService.findCardResult).mockResolvedValueOnce(undefined);
    vi.mocked(svgmakerService.findCardResult).mockRejectedValueOnce(new Error('boom'));
    for (let i = 0; i < 2; i++) {
      const result = await client.callTool({
        name: 'svgmaker_card_result',
        arguments: { card_id: CARD },
      });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual({ found: false });
    }
  });
});

describe('/claude result cards', () => {
  const CLAUDE = { transport: 'http', claude: true } as const;

  it('buildFileResult on /claude gives the card Download and no Edit', async () => {
    vi.mocked(svgmakerService.getAccountInfo).mockResolvedValue({ credits: 5 } as never);
    vi.mocked(svgmakerService.getGeneration).mockResolvedValue({ isPublic: false } as never);
    const result = await buildFileResult(
      'SVG converted successfully.',
      'https://svgmaker.io/api/files/t',
      'svg',
      '12h',
      { generationId: 'gen1', creditCost: 2 },
      undefined,
      CLAUDE
    );
    const card = result._meta?.['svgmaker/file'];
    expect(card?.downloadUrl).toBe('https://svgmaker.io/generations?open=gen1&download=1');
    expect(card?.editUrl).toBeUndefined();
    expect(result.content[0].text).toContain('Download and Open');
    expect(result.content[0].text).toContain('for later tool calls');
    expect(result.content[0].text).not.toMatch(/\b(never|do not|reply)\b/i);
  });

  it('preview on /claude reads the public preview, so free accounts need no download', async () => {
    vi.mocked(svgmakerService.getGeneration).mockResolvedValue({
      id: 'gen1',
      isPublic: true,
    } as never);
    vi.mocked(svgmakerService.downloadGeneration).mockClear();
    const result = await (
      await connect(CLAUDE)
    ).callTool({
      name: 'svgmaker_generations_preview',
      arguments: { generation_id: 'gen1' },
    });
    expect(result.isError).toBeFalsy();
    expect((result.content as { type: string; mimeType?: string }[])[0]).toMatchObject({
      type: 'image',
      mimeType: 'image/webp',
    });
    expect(svgmakerService.downloadGeneration).not.toHaveBeenCalled();
  });

  it('preview on /mcp reads the public preview, so free accounts need no download', async () => {
    vi.mocked(svgmakerService.downloadGeneration).mockClear();
    const result = await (
      await connect({ transport: 'http' })
    ).callTool({
      name: 'svgmaker_generations_preview',
      arguments: { generation_id: 'gen1' },
    });
    expect(result.isError).toBeFalsy();
    expect((result.content as { type: string; mimeType?: string }[])[0]).toMatchObject({
      type: 'image',
      mimeType: 'image/webp',
    });
    expect(svgmakerService.downloadGeneration).not.toHaveBeenCalled();
  });

  it('convert with no input on /claude shows the upload card', async () => {
    const client = await connect(CLAUDE);
    const result = await client.callTool({ name: 'svgmaker_convert', arguments: {} });
    expect(result.structuredContent).toEqual({ uploadNeeded: true, tool: 'convert' });
    expect(result._meta?.['svgmaker/card']).toMatch(UUID);
    expect(svgmakerService.convertImageToSVG).not.toHaveBeenCalled();
  });

  it('remove background with no input on /claude shows the upload card', async () => {
    const client = await connect(CLAUDE);
    const result = await client.callTool({ name: 'svgmaker_remove_background', arguments: {} });
    expect(result.structuredContent).toEqual({ uploadNeeded: true, tool: 'remove_background' });
    expect(svgmakerService.removeBackground).not.toHaveBeenCalled();
  });

  it('upload card calls pass after listTools on /claude, with no output schema listed', async () => {
    const client = await connect(CLAUDE);
    const { tools } = await client.listTools();
    for (const [name, tool] of [
      ['svgmaker_convert', 'convert'],
      ['svgmaker_remove_background', 'remove_background'],
    ]) {
      expect(tools.find((t) => t.name === name)?.outputSchema).toBeUndefined();
      const result = await client.callTool({ name, arguments: {} });
      expect(result.structuredContent).toEqual({ uploadNeeded: true, tool });
    }
  });

  it('convert and remove background still list an output schema on /chatgpt', async () => {
    const client = await connect({ transport: 'http', chatgpt: true });
    const { tools } = await client.listTools();
    for (const name of ['svgmaker_convert', 'svgmaker_remove_background']) {
      expect(tools.find((t) => t.name === name)?.outputSchema).toBeDefined();
    }
  });

  it('convert with no input on /mcp still errors', async () => {
    const client = await connect({ transport: 'http' });
    const result = await client.callTool({ name: 'svgmaker_convert', arguments: {} });
    expect(result.isError).toBe(true);
  });

  it('convert keeps refusing generation ids on /claude', async () => {
    const client = await connect(CLAUDE);
    const result = await client.callTool({
      name: 'svgmaker_convert',
      arguments: { input: 'gen_abc' },
    });
    expect(result.isError).toBe(true);
    expect((result.content as { text: string }[])[0].text).toMatch(
      /Generation ids are not supported/
    );
  });

  it('buildErrorResult on /claude gives the out-of-credits note and no link', () => {
    const result = buildErrorResult(
      'Error',
      Object.assign(new Error('x'), { name: 'InsufficientCreditsError' }),
      CLAUDE
    );
    expect(result.content[0].text).toContain("doesn't have enough credits");
    expect(result.content[0].text).not.toContain('http');
    expect(result.content[0].text).not.toMatch(/promote/i);
  });

  it('buildErrorResult flags out of credits for the card on /claude only', () => {
    const error = Object.assign(new Error('x'), { name: 'InsufficientCreditsError' });
    expect(buildErrorResult('Error', error, CLAUDE)._meta).toEqual({
      'svgmaker/error': 'out_of_credits',
    });
    const chatgpt = buildErrorResult('Error', error, { transport: 'http', chatgpt: true });
    expect(chatgpt).not.toHaveProperty('_meta');
    expect(buildErrorResult('Error', new Error('boom'), CLAUDE)).not.toHaveProperty('_meta');
  });

  it('buildErrorResult flags a timeout for the card on /claude only', () => {
    const error = Object.assign(new Error('Request timed out after 180000ms'), {
      name: 'TimeoutError',
    });
    expect(buildErrorResult('Error', error, CLAUDE)._meta).toEqual({
      'svgmaker/error': 'timeout',
    });
    expect(buildErrorResult('Error', new Error('Request timed out'), CLAUDE)._meta).toEqual({
      'svgmaker/error': 'timeout',
    });
    const chatgpt = buildErrorResult('Error', error, { transport: 'http', chatgpt: true });
    expect(chatgpt).not.toHaveProperty('_meta');
  });
});

describe('/claude card resources', () => {
  const CLAUDE = { transport: 'http', claude: true } as const;
  const widgetsDir = new URL('../src/claude/widgets/', import.meta.url);
  const stubs = ['claude-result-card.html', 'claude-list-card.html'].filter(
    (file) => !existsSync(new URL(file, widgetsDir))
  );

  // Stub HTML for cards that are not built yet; removed again so none ship.
  beforeAll(async () => {
    await mkdir(widgetsDir, { recursive: true });
    await Promise.all(stubs.map((f) => writeFile(new URL(f, widgetsDir), '<html>stub</html>')));
  });
  afterAll(async () => {
    await Promise.all(stubs.map((f) => rm(new URL(f, widgetsDir), { force: true })));
  });

  it('links Claude tools to Claude cards', async () => {
    const client = await connect(CLAUDE);
    const { tools } = await client.listTools();
    const uri = (name: string) =>
      (tools.find((t) => t.name === name)?._meta?.ui as { resourceUri?: string } | undefined)
        ?.resourceUri;
    expect(uri('svgmaker_convert')).toBe(CLAUDE_RESULT_CARD_URI);
    expect(uri('svgmaker_generations_list')).toBe(CLAUDE_LIST_CARD_URI);
    expect(uri('svgmaker_upload_url')).toBeUndefined();
  });

  it('serves Claude card resources with Claude metadata', async () => {
    const client = await connect(CLAUDE);
    const { contents } = await client.readResource({ uri: CLAUDE_RESULT_CARD_URI });
    expect(contents[0].mimeType).toBe('text/html;profile=mcp-app');
    const ui = (contents[0]._meta as { ui: { domain: string; csp: { connectDomains: string[] } } })
      .ui;
    expect(ui.domain).toMatch(/^[0-9a-f]{32}\.claudemcpcontent\.com$/);
    expect(ui.csp.connectDomains).toContain('https://api.svgmaker.io');
    expect(Object.keys(contents[0]._meta ?? {}).some((k) => k.startsWith('openai/'))).toBe(false);
  });

  it('claudeWidgetDomain hashes the server URL', () => {
    expect(claudeWidgetDomain('https://endurable-pending-blast.ngrok-free.dev/mcp')).toBe(
      '174f4f473b4517ebff09abedd465e787.claudemcpcontent.com'
    );
  });

  it('answers an old Claude card URI with the current card', async () => {
    const client = await connect(CLAUDE);
    const { contents } = await client.readResource({
      uri: 'ui://svgmaker/claude-list-card-v0.html',
    });
    expect(contents[0].mimeType).toBe('text/html;profile=mcp-app');
  });

  it('chatgpt resources are unchanged', async () => {
    const client = await connect({ transport: 'http', chatgpt: true });
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri).sort()).toEqual([
      'ui://svgmaker/list-card-v11.html',
      'ui://svgmaker/result-card-v30.html',
    ]);
  });
});
