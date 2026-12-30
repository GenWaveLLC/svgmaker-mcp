import * as vscode from 'vscode';
import { Account } from './account';
import { convert } from './commands/convert';
import { edit } from './commands/edit';
import { addToClaudeCode } from './commands/claudeCode';
import { generate } from './commands/generate';
import { openEditor } from './commands/openEditor';
import { pickFiles } from './commands/pickFiles';
import { removeBackground } from './commands/removeBackground';
import { LINKS, MCP_URL } from './links';
import { SvgMakerPanel } from './panel';
import { SvgPreviews } from './preview';

export function activate(context: vscode.ExtensionContext) {
  const account = new Account(context);
  const previews = new SvgPreviews(context.extensionUri);
  const panel = new SvgMakerPanel(context.extensionUri, account);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('svgmaker.panel', panel, {
      webviewOptions: { retainContextWhenHidden: true },
    })
  );
  const register = (id: string, run: (...args: any[]) => unknown) =>
    context.subscriptions.push(vscode.commands.registerCommand(id, run));

  register('svgmaker.generate', (uri?: vscode.Uri) => generate(account, uri));
  register('svgmaker.convert', (uri?: vscode.Uri, uris?: vscode.Uri[]) =>
    convert(account, uri, uris)
  );
  register('svgmaker.removeBackground', (uri?: vscode.Uri, uris?: vscode.Uri[]) =>
    removeBackground(account, uri, uris)
  );
  register('svgmaker.edit', (uri?: vscode.Uri, uris?: vscode.Uri[]) => edit(account, uri, uris));
  register('svgmaker.openEditor', (uri?: vscode.Uri, uris?: vscode.Uri[]) => openEditor(uri, uris));
  register('svgmaker.preview', async (uri?: vscode.Uri, uris?: vscode.Uri[]) => {
    for (const file of await pickFiles(uri, uris, ['svg'])) await previews.show(file);
  });
  register('svgmaker.openInPanel', async (uri?: vscode.Uri, uris?: vscode.Uri[]) => {
    const [file] = await pickFiles(uri, uris, ['svg', 'png', 'jpg', 'jpeg', 'webp']);
    if (file) await panel.useFile(file);
  });
  register('svgmaker.openPanel', () => vscode.commands.executeCommand('svgmaker.panel.focus'));
  register('svgmaker.addToClaudeCode', () => addToClaudeCode());
  register('svgmaker.signIn', () => account.signIn());
  register('svgmaker.signOut', () => account.signOut());
  register('svgmaker.openAccount', () => vscode.env.openExternal(vscode.Uri.parse(LINKS.account)));

  registerMcpServer(context);
  void account.refresh();
}

/**
 * Adds the SVGMaker MCP server for Copilot agent mode. VS Code runs its OAuth sign-in. Skipped in
 * editors without the MCP API, so the commands still work there.
 */
function registerMcpServer(context: vscode.ExtensionContext) {
  if (typeof vscode.lm?.registerMcpServerDefinitionProvider !== 'function') return;
  const version = context.extension.packageJSON.version as string;
  context.subscriptions.push(
    vscode.lm.registerMcpServerDefinitionProvider('svgmaker', {
      provideMcpServerDefinitions: () => [
        new vscode.McpHttpServerDefinition('SVGMaker', vscode.Uri.parse(MCP_URL), {}, version),
      ],
    })
  );
}

export function deactivate() {}
