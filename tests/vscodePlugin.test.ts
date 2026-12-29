import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/server.js';

const ROOT = join(import.meta.dirname, '..');
const PLUGIN = join(ROOT, 'vscode-plugin');
const CURSOR = join(ROOT, 'cursor-plugin');

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const skillNames = (dir: string) => readdirSync(join(dir, 'skills')).sort();
const skillText = (dir: string, name: string) =>
  readFileSync(join(dir, 'skills', name, 'SKILL.md'), 'utf8');

/** Tool names the hosted server advertises over http. */
async function httpToolNames(): Promise<string[]> {
  const server = createMcpServer(undefined, { transport: 'http' });
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const { tools } = await client.listTools();
  await client.close();
  return tools.map((tool) => tool.name);
}

describe('vscode-plugin manifests', () => {
  it('declares an Agent Plugins 1.0 manifest that matches the Cursor plugin', () => {
    const manifest = readJson(join(PLUGIN, 'plugin.json'));
    const cursor = readJson(join(CURSOR, '.cursor-plugin', 'plugin.json'));
    expect(manifest.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
    for (const key of ['name', 'version', 'description', 'license', 'repository', 'keywords']) {
      expect(manifest[key], key).toEqual(cursor[key]);
    }
  });

  it('points at the same hosted server as Cursor, over streamable http', () => {
    const mcp = readJson(join(PLUGIN, 'mcp.json'));
    const cursor = readJson(join(CURSOR, 'mcp.json'));
    expect(mcp.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/mcp.schema.json');
    expect(mcp.mcpServers.svgmaker).toEqual({
      type: 'streamable-http',
      url: cursor.mcpServers.svgmaker.url,
    });
  });

  it('ships the icon at the fixed path the spec reads', () => {
    expect(existsSync(join(PLUGIN, 'assets', 'icon.png'))).toBe(true);
  });

  it('is listed in the VS Code catalog under its folder and version', () => {
    const catalog = readJson(join(ROOT, '.github', 'plugin', 'marketplace.json'));
    const manifest = readJson(join(PLUGIN, 'plugin.json'));
    const entry = catalog.plugins.find((plugin: { name: string }) => plugin.name === manifest.name);
    expect(entry).toBeDefined();
    expect(existsSync(join(ROOT, entry.source, 'plugin.json'))).toBe(true);
    expect(entry.version).toBe(manifest.version);
  });
});

describe('vscode-plugin skills', () => {
  it('names each skill after its folder', () => {
    for (const name of skillNames(PLUGIN)) {
      expect(skillText(PLUGIN, name)).toMatch(new RegExp(`^---\\nname: ${name}\\n`));
    }
  });

  it('matches the Cursor skills, with only the host name changed', () => {
    expect(skillNames(PLUGIN)).toEqual(skillNames(CURSOR));
    for (const name of skillNames(PLUGIN)) {
      const fromCursor = skillText(CURSOR, name).replaceAll('Cursor', 'VS Code');
      expect(skillText(PLUGIN, name), name).toBe(fromCursor);
    }
  });

  it('names only tools the hosted server advertises', async () => {
    const tools = await httpToolNames();
    for (const name of skillNames(PLUGIN)) {
      for (const [tool] of skillText(PLUGIN, name).matchAll(/svgmaker_[a-z_]+/g)) {
        expect(tools, `${name} names ${tool}`).toContain(tool);
      }
    }
  });
});
