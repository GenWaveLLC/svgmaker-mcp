import * as path from 'path';
import * as vscode from 'vscode';
import type { SVGMakerClient } from '@genwave/svgmaker-sdk';
import type { Account } from './account';
import { IMAGE_EXTENSIONS } from './commands/pickFiles';
import { describeError } from './errors';
import { LINKS } from './links';
import { freePath, slugFromPrompt } from './naming';
import { fileExists, JobResult, MadeSvg, makeSvg, onResult, readyClient } from './run';
import { webviewHtml } from './webviewHtml';

const MAX_RESULTS = 20;
const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

type Mode = 'generate' | 'edit' | 'convert' | 'removeBackground';

/** An image to work on: a local file, or an earlier result by its generation id. */
type Source = { path: string } | { generationId: string; name: string };

interface RunMessage {
  type: 'run';
  mode: Mode;
  prompt?: string;
  quality?: 'low' | 'medium' | 'high';
  aspectRatio?: 'auto' | 'square' | 'portrait' | 'landscape';
  background?: 'auto' | 'transparent' | 'opaque';
  source?: Source;
}

interface PanelResult extends MadeSvg {
  id: number;
  /** The folder a save defaults to. */
  folder?: vscode.Uri;
}

/** The SVGMaker sidebar: account, the four actions, and this session's results. */
export class SvgMakerPanel implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private readonly results: PanelResult[] = [];
  private nextId = 1;
  private busy = false;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly account: Account
  ) {
    account.onDidChange((state) => this.post({ type: 'account', state }));
    onResult((made) =>
      this.add({ ...made, folder: made.savedTo && vscode.Uri.joinPath(made.savedTo, '..') })
    );
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')],
    };
    view.webview.html = webviewHtml(view.webview, this.extensionUri, 'panel', 'SVGMaker');
    view.webview.onDidReceiveMessage((message) => this.receive(message));
    view.onDidDispose(() => (this.view = undefined));
  }

  /** Opens the panel with `file` picked as the image to work on. */
  async useFile(file: vscode.Uri): Promise<void> {
    await vscode.commands.executeCommand('svgmaker.panel.focus');
    await this.pickFile(file);
  }

  private async receive(message: any): Promise<void> {
    switch (message?.type) {
      case 'ready':
        this.post({ type: 'account', state: this.account.state });
        this.post({ type: 'results', results: this.results.map(toView) });
        if (this.busy) this.post({ type: 'busy', title: 'Working…' });
        return;
      case 'signIn':
        await this.account.signIn();
        return;
      case 'signOut':
        await this.account.signOut();
        return;
      case 'openAccount':
        await vscode.env.openExternal(vscode.Uri.parse(LINKS.account));
        return;
      case 'getCredits':
        await vscode.env.openExternal(vscode.Uri.parse(LINKS.pricing));
        return;
      case 'pickImage':
        await this.pickFile();
        return;
      case 'run':
        await this.run(message as RunMessage);
        return;
      case 'save':
        await this.save(message.id);
        return;
      case 'copy':
        await this.copy(message.id);
        return;
      case 'openFile':
        await this.openSaved(message.id);
        return;
    }
  }

  /** Picks an image, from `file` or a file dialog, and sends it to the panel with a thumbnail. */
  private async pickFile(file?: vscode.Uri): Promise<void> {
    const uri =
      file ??
      (
        await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: { Images: IMAGE_EXTENSIONS },
          openLabel: 'Use this image',
          defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri,
        })
      )?.[0];
    if (!uri) return;
    const ext = path.extname(uri.fsPath).slice(1).toLowerCase();
    if (uri.scheme !== 'file' || !MIME[ext]) {
      this.post({ type: 'error', message: 'Pick a local PNG, JPG, WebP or SVG file.' });
      return;
    }
    const bytes = await vscode.workspace.fs.readFile(uri);
    this.post({
      type: 'picked',
      source: { path: uri.fsPath },
      name: path.basename(uri.fsPath),
      thumbnail: `data:${MIME[ext]};base64,${Buffer.from(bytes).toString('base64')}`,
      isSvg: ext === 'svg',
    });
  }

  private async run(message: RunMessage): Promise<void> {
    if (this.busy) return;
    const job = this.jobFor(message);
    if (!job) return;
    const client = await readyClient(this.account);
    if (!client) {
      this.post({ type: 'idle' });
      return;
    }
    this.busy = true;
    this.post({ type: 'busy', title: job.title });
    try {
      const made = await makeSvg(this.account, client, job.name, job.call);
      this.add({ ...made, folder: job.folder });
    } catch (err) {
      const failure = describeError(err);
      this.post({ type: 'error', message: failure.message, action: failure.action });
    } finally {
      this.busy = false;
      this.post({ type: 'idle' });
    }
  }

  /** The SDK call, title, file name and save folder for one panel request; undefined if incomplete. */
  private jobFor(message: RunMessage):
    | {
        title: string;
        name: string;
        folder?: vscode.Uri;
        call: (client: SVGMakerClient) => Promise<JobResult>;
      }
    | undefined {
    const prompt = message.prompt?.trim();
    const style = {
      ...(message.aspectRatio && message.aspectRatio !== 'auto'
        ? { aspectRatio: message.aspectRatio }
        : {}),
      ...(message.background && message.background !== 'auto'
        ? { background: message.background }
        : {}),
    };

    if (message.mode === 'generate') {
      if (!prompt) return this.missing('Describe the SVG first.');
      return {
        title: 'Generating',
        name: slugFromPrompt(prompt),
        folder: vscode.workspace.workspaceFolders?.[0]?.uri,
        call: (client) =>
          client.generate
            .configure({
              prompt,
              quality: message.quality ?? 'medium',
              ...style,
              svgText: true,
              storage: true,
            })
            .execute(),
      };
    }

    const source = message.source;
    if (!source) return this.missing('Pick an image first.');
    const fromFile = 'path' in source;
    const stem = fromFile ? path.parse(source.path).name : source.name;
    const folder = fromFile
      ? vscode.Uri.file(path.dirname(source.path))
      : vscode.workspace.workspaceFolders?.[0]?.uri;
    /** The SDK image field for edit (`image`) or remove background (`file`). */
    const image = (field: 'image' | 'file') =>
      'path' in source ? { [field]: source.path } : { generationId: source.generationId };

    if (message.mode === 'edit') {
      if (!prompt) return this.missing('Say what should change first.');
      return {
        title: 'Editing',
        name: `${stem}-edited`,
        folder,
        call: (client) =>
          client.edit
            .configure({
              ...image('image'),
              prompt,
              ...(message.quality ? { quality: message.quality } : {}),
              ...style,
              svgText: true,
              storage: true,
            })
            .execute(),
      };
    }

    if (message.mode === 'removeBackground') {
      return {
        title: 'Removing the background',
        name: `${stem}-nobg`,
        folder,
        call: (client) =>
          client.removeBackground
            .configure({
              ...image('file'),
              svgText: true,
              storage: true,
            })
            .execute(),
      };
    }

    if (!('path' in source)) {
      return this.missing('Convert works on an image file. Pick one first.');
    }
    const file = source.path;
    if (file.toLowerCase().endsWith('.svg')) {
      return this.missing('This file is already an SVG. Pick a PNG, JPG or WebP.');
    }
    return {
      title: 'Converting',
      name: stem,
      folder,
      call: (client) =>
        client.convert.aiVectorize.configure({ file, svgText: true, storage: true }).execute(),
    };
  }

  private missing(message: string): undefined {
    this.post({ type: 'error', message });
    return undefined;
  }

  private add(made: Omit<PanelResult, 'id'>): void {
    const result = { ...made, id: this.nextId++ };
    this.results.unshift(result);
    this.results.splice(MAX_RESULTS);
    this.post({ type: 'result', result: toView(result) });
  }

  /** Saves a result where the user picks, starting at a free name in its folder. */
  private async save(id: number): Promise<void> {
    const result = this.results.find((r) => r.id === id);
    if (!result) return;
    const folder = result.folder ?? vscode.workspace.workspaceFolders?.[0]?.uri;
    const wanted = folder ? path.join(folder.fsPath, `${result.name}.svg`) : `${result.name}.svg`;
    const target = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(await freePath(wanted, fileExists)),
      filters: { SVG: ['svg'] },
      saveLabel: 'Save SVG',
    });
    if (!target) return;
    await vscode.workspace.fs.writeFile(target, Buffer.from(result.svg, 'utf8'));
    result.savedTo = target;
    this.post({ type: 'saved', id, path: vscode.workspace.asRelativePath(target) });
    await vscode.commands.executeCommand('svgmaker.preview', target);
  }

  private async copy(id: number): Promise<void> {
    const result = this.results.find((r) => r.id === id);
    if (!result) return;
    await vscode.env.clipboard.writeText(result.svg);
    vscode.window.setStatusBarMessage('SVG code copied', 3000);
  }

  private async openSaved(id: number): Promise<void> {
    const result = this.results.find((r) => r.id === id);
    if (result?.savedTo) await vscode.commands.executeCommand('svgmaker.preview', result.savedTo);
  }

  private post(message: unknown): void {
    void this.view?.webview.postMessage(message);
  }
}

/** What the webview gets for one result. */
function toView(result: PanelResult) {
  return {
    id: result.id,
    name: result.name,
    svg: result.svg,
    generationId: result.generationId,
    creditCost: result.creditCost,
    savedTo: result.savedTo && vscode.workspace.asRelativePath(result.savedTo),
  };
}
