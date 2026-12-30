import * as path from 'path';
import * as vscode from 'vscode';

export const RASTER_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
export const IMAGE_EXTENSIONS = [...RASTER_EXTENSIONS, 'svg'];

/**
 * The files a command runs on: the Explorer selection, else the active editor's file, else a
 * file picker. Only local files with one of `extensions`.
 */
export async function pickFiles(
  clicked: vscode.Uri | undefined,
  selected: vscode.Uri[] | undefined,
  extensions: string[]
): Promise<vscode.Uri[]> {
  let uris = selected?.length ? selected : clicked ? [clicked] : [];
  if (!uris.length) {
    const active = vscode.window.activeTextEditor?.document.uri ?? activeTabUri();
    if (active && hasExtension(active, extensions)) uris = [active];
  }
  if (!uris.length) {
    uris =
      (await vscode.window.showOpenDialog({
        canSelectMany: true,
        filters: { Images: extensions },
        openLabel: 'Use with SVGMaker',
      })) ?? [];
  }
  const usable = uris.filter((uri) => uri.scheme === 'file' && hasExtension(uri, extensions));
  if (uris.length && !usable.length) {
    vscode.window.showWarningMessage(
      `SVGMaker works on local ${extensions.map((e) => `.${e}`).join(', ')} files.`
    );
  }
  return usable;
}

function hasExtension(uri: vscode.Uri, extensions: string[]): boolean {
  return extensions.includes(path.extname(uri.path).slice(1).toLowerCase());
}

/** The file of the active tab when it is not a text editor, such as an image preview. */
function activeTabUri(): vscode.Uri | undefined {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  return input && typeof input === 'object' && 'uri' in input && input.uri instanceof vscode.Uri
    ? input.uri
    : undefined;
}
