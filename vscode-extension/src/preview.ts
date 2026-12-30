import * as path from 'path';
import * as vscode from 'vscode';
import { webviewHtml } from './webviewHtml';

/** One preview tab per SVG file, redrawn when the file changes on disk. */
export class SvgPreviews {
  private readonly open = new Map<string, vscode.WebviewPanel>();

  constructor(private readonly extensionUri: vscode.Uri) {}

  /** Opens or focuses the preview of `file`. */
  async show(file: vscode.Uri): Promise<void> {
    const key = file.toString();
    const existing = this.open.get(key);
    if (existing) {
      existing.reveal();
      await this.draw(existing, file);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'svgmaker.preview',
      `Preview ${path.basename(file.fsPath)}`,
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')] }
    );
    panel.iconPath = vscode.Uri.joinPath(this.extensionUri, 'icon.png');
    panel.webview.html = webviewHtml(panel.webview, this.extensionUri, 'preview', 'SVG preview');
    this.open.set(key, panel);

    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(vscode.Uri.joinPath(file, '..'), path.basename(file.fsPath))
    );
    const redraw = () => void this.draw(panel, file);
    watcher.onDidChange(redraw);
    watcher.onDidCreate(redraw);

    panel.webview.onDidReceiveMessage(async (message) => {
      if (message?.type === 'ready') await this.draw(panel, file);
      if (message?.type === 'code') await vscode.commands.executeCommand('vscode.open', file);
      if (message?.type === 'copy') {
        const bytes = await vscode.workspace.fs.readFile(file);
        await vscode.env.clipboard.writeText(Buffer.from(bytes).toString('utf8'));
        await panel.webview.postMessage({ type: 'copied' });
      }
    });
    panel.onDidDispose(() => {
      watcher.dispose();
      this.open.delete(key);
    });
  }

  private async draw(panel: vscode.WebviewPanel, file: vscode.Uri): Promise<void> {
    try {
      const bytes = await vscode.workspace.fs.readFile(file);
      await panel.webview.postMessage({
        type: 'svg',
        svg: Buffer.from(bytes).toString('utf8'),
        name: path.basename(file.fsPath),
        size: bytes.byteLength,
      });
    } catch {
      await panel.webview.postMessage({ type: 'missing', name: path.basename(file.fsPath) });
    }
  }
}
