import * as path from 'path';
import * as vscode from 'vscode';
import type { Account } from '../account';
import { outputPathFor } from '../naming';
import { runJobs } from '../run';
import { IMAGE_EXTENSIONS, pickFiles } from './pickFiles';

/** Asks what to change, then edits each image with AI into `name-edited.svg`. */
export async function edit(account: Account, clicked?: vscode.Uri, selected?: vscode.Uri[]) {
  const files = await pickFiles(clicked, selected, IMAGE_EXTENSIONS);
  if (!files.length) return;
  const prompt = await vscode.window.showInputBox({
    title: `Edit ${files.length === 1 ? path.basename(files[0].fsPath) : `${files.length} images`} with AI`,
    prompt: 'What should change?',
    placeHolder: 'Make the background transparent and the lines thicker',
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() ? undefined : 'Say what should change.'),
  });
  if (!prompt) return;
  await runJobs(
    account,
    files.map((file) => ({
      title: `Editing ${path.basename(file.fsPath)}`,
      output: vscode.Uri.file(outputPathFor(file.fsPath, '-edited')),
      call: (client) =>
        client.edit
          .configure({ image: file.fsPath, prompt: prompt.trim(), svgText: true, storage: true })
          .execute(),
    }))
  );
}
