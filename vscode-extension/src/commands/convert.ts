import * as path from 'path';
import * as vscode from 'vscode';
import type { Account } from '../account';
import { outputPathFor } from '../naming';
import { runJobs } from '../run';
import { pickFiles, RASTER_EXTENSIONS } from './pickFiles';

/** Converts PNG, JPG or WebP files to `name.svg` with AI vectorize. */
export async function convert(account: Account, clicked?: vscode.Uri, selected?: vscode.Uri[]) {
  const files = await pickFiles(clicked, selected, RASTER_EXTENSIONS);
  await runJobs(
    account,
    files.map((file) => ({
      title: `Converting ${path.basename(file.fsPath)}`,
      output: vscode.Uri.file(outputPathFor(file.fsPath)),
      call: (client) =>
        client.convert.aiVectorize
          .configure({ file: file.fsPath, svgText: true, storage: true })
          .execute(),
    }))
  );
}
