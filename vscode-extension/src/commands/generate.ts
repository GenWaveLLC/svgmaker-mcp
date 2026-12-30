import * as path from 'path';
import * as vscode from 'vscode';
import type { Account } from '../account';
import { slugFromPrompt } from '../naming';
import { runJobs } from '../run';

const QUALITIES = [
  { label: 'Medium', description: 'Balanced detail and speed', value: 'medium' as const },
  { label: 'Low', description: 'Fastest, fewest credits', value: 'low' as const },
  { label: 'High', description: 'Most detail, square', value: 'high' as const },
];

/** Asks for a prompt and a quality, then saves a new SVG in the clicked folder or the workspace. */
export async function generate(account: Account, clicked?: vscode.Uri) {
  const folder = await targetFolder(clicked);
  if (!folder) return;
  const prompt = await vscode.window.showInputBox({
    title: 'Generate SVG',
    prompt: 'Describe the SVG',
    placeHolder: 'A minimal rocket icon, flat colours',
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() ? undefined : 'Describe the SVG.'),
  });
  if (!prompt) return;
  const quality = await vscode.window.showQuickPick(QUALITIES, {
    title: 'Quality',
    placeHolder: 'Higher quality uses more credits',
  });
  if (!quality) return;
  await runJobs(account, [
    {
      title: `Generating "${prompt.trim()}"`,
      output: vscode.Uri.file(path.join(folder.fsPath, `${slugFromPrompt(prompt)}.svg`)),
      call: (client) =>
        client.generate
          .configure({
            prompt: prompt.trim(),
            quality: quality.value,
            svgText: true,
            storage: true,
          })
          .execute(),
    },
  ]);
}

/** The clicked folder, the only workspace folder, a picked workspace folder, or a chosen one. */
async function targetFolder(clicked?: vscode.Uri): Promise<vscode.Uri | undefined> {
  if (clicked?.scheme === 'file') {
    const stat = await vscode.workspace.fs.stat(clicked);
    return stat.type & vscode.FileType.Directory ? clicked : vscode.Uri.joinPath(clicked, '..');
  }
  const folders = (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === 'file');
  if (folders.length === 1) return folders[0].uri;
  if (folders.length > 1) {
    const picked = await vscode.window.showWorkspaceFolderPick({ placeHolder: 'Save the SVG in' });
    return picked?.uri;
  }
  const chosen = await vscode.window.showOpenDialog({
    canSelectFiles: false,
    canSelectFolders: true,
    openLabel: 'Save SVG here',
  });
  return chosen?.[0];
}
