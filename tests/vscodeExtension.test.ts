import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { freePath, outputPathFor, slugFromPrompt } from '../vscode-extension/src/naming.js';
import { describeError } from '../vscode-extension/src/errors.js';

const ROOT = join(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'vscode-extension', 'package.json'), 'utf8'));

describe('vscode-extension naming', () => {
  it('saves next to the input with the suffix and an .svg extension', () => {
    expect(outputPathFor('/a/b/logo.png')).toBe('/a/b/logo.svg');
    expect(outputPathFor('/a/b/logo.svg', '-edited')).toBe('/a/b/logo-edited.svg');
    expect(outputPathFor('/a/photo.final.JPG', '-nobg')).toBe('/a/photo.final-nobg.svg');
  });

  it('never overwrites: adds -1, -2… until the name is free', async () => {
    const taken = new Set(['/a/logo.svg', '/a/logo-1.svg']);
    const exists = async (p: string) => taken.has(p);
    expect(await freePath('/a/logo.svg', exists)).toBe('/a/logo-2.svg');
    expect(await freePath('/a/new.svg', exists)).toBe('/a/new.svg');
  });

  it('names a generated file after the first words of the prompt', () => {
    expect(slugFromPrompt('A minimal Rocket icon, flat colours!')).toBe(
      'a-minimal-rocket-icon-flat-colours'
    );
    expect(slugFromPrompt('one two three four five six seven')).toBe('one-two-three-four-five-six');
    expect(slugFromPrompt('🚀🚀')).toBe('svgmaker');
  });
});

describe('vscode-extension errors', () => {
  const named = (name: string, extra: object = {}) =>
    Object.assign(new Error('raw'), { name }, extra);

  it('offers Get credits when out of credits', () => {
    expect(describeError(named('InsufficientCreditsError'))).toEqual({
      message: "Your SVGMaker account doesn't have enough credits.",
      action: 'getCredits',
    });
    expect(describeError(named('APIError', { statusCode: 402 })).action).toBe('getCredits');
  });

  it('offers Sign In when the key is refused', () => {
    expect(describeError(named('AuthError')).action).toBe('signIn');
    expect(describeError(named('APIError', { statusCode: 401 })).action).toBe('signIn');
  });

  it('warns that a timeout may still have charged', () => {
    expect(describeError(named('TimeoutError')).message).toMatch(
      /may still have finished and charged/
    );
  });

  it('reads the message of the AbortError the SDK retry wrapper throws', () => {
    const abort = (message: string) => named('AbortError', { message });
    expect(describeError(abort('Invalid or expired credentials.')).action).toBe('signIn');
    expect(describeError(abort('Insufficient credits')).action).toBe('getCredits');
    expect(describeError(abort('Content policy violation')).message).toMatch(/its content/);
  });

  it('passes other API messages through', () => {
    expect(describeError(new Error('Bad prompt')).message).toBe('SVGMaker: Bad prompt');
    expect(describeError(undefined).message).toBe('Something went wrong with SVGMaker.');
  });
});

describe('vscode-extension manifest', () => {
  it('ships every skill folder as a chat skill, named after its folder', () => {
    const skillsDir = join(ROOT, 'vscode-extension', 'skills');
    const skills = readdirSync(skillsDir).sort();
    const paths = manifest.contributes.chatSkills.map((s: { path: string }) => s.path).sort();
    expect(paths).toEqual(skills.map((name) => `./skills/${name}/SKILL.md`));
    for (const name of skills) {
      const text = readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8');
      expect(text, name).toMatch(new RegExp(`^---\\nname: ${name}\\n`));
    }
  });

  it('registers the MCP provider id the code uses', () => {
    const code = readFileSync(join(ROOT, 'vscode-extension', 'src', 'extension.ts'), 'utf8');
    expect(manifest.contributes.mcpServerDefinitionProviders).toEqual([
      { id: 'svgmaker', label: 'SVGMaker' },
    ]);
    expect(code).toContain("registerMcpServerDefinitionProvider('svgmaker'");
  });

  it('declares every command its menus use, and the code registers each one', () => {
    const code = readFileSync(join(ROOT, 'vscode-extension', 'src', 'extension.ts'), 'utf8');
    const declared = manifest.contributes.commands.map((c: { command: string }) => c.command);
    const used = Object.values(manifest.contributes.menus)
      .flat()
      .map((m: any) => m.command)
      .filter(Boolean);
    for (const id of used) expect(declared, id).toContain(id);
    for (const id of declared) expect(code, id).toContain(`'${id}'`);
  });
});
