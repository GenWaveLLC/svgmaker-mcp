import * as path from 'path';
import * as vscode from 'vscode';
import type { Account } from '../account';
import { outputPathFor } from '../naming';
import { runJobs } from '../run';
import { IMAGE_EXTENSIONS, pickFiles } from './pickFiles';

/** Removes the background of images, saved as `name-nobg.svg`. */
export async function removeBackground(
  account: Account,
  clicked?: vscode.Uri,
  selected?: vscode.Uri[]
) {
  const files = await pickFiles(clicked, selected, IMAGE_EXTENSIONS);
  await runJobs(
    account,
    files.map((file) => ({
      title: `Removing the background of ${path.basename(file.fsPath)}`,
      output: vscode.Uri.file(outputPathFor(file.fsPath, '-nobg')),
      call: (client) =>
        client.removeBackground
          .configure({ file: file.fsPath, svgText: true, storage: true })
          .execute(),
    }))
  );
}
