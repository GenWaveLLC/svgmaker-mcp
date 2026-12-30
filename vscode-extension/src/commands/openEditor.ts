import * as path from 'path';
import * as vscode from 'vscode';
import { LINKS } from '../links';
import { pickFiles } from './pickFiles';

/** Opens the SVGMaker editor in the browser and offers to show the file to drop into it. */
export async function openEditor(clicked?: vscode.Uri, selected?: vscode.Uri[]) {
  const [file] = await pickFiles(clicked, selected, ['svg']);
  await vscode.env.openExternal(vscode.Uri.parse(LINKS.editor));
  if (!file) return;
  const pick = await vscode.window.showInformationMessage(
    `Drop ${path.basename(file.fsPath)} onto the SVGMaker editor to open it.`,
    'Show file'
  );
  if (pick) await vscode.commands.executeCommand('revealFileInOS', file);
}
