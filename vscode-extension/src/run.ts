import * as path from 'path';
import * as vscode from 'vscode';
import type { SVGMakerClient } from '@genwave/svgmaker-sdk';
import type { Account } from './account';
import { describeError } from './errors';
import { LINKS } from './links';
import { freePath } from './naming';

/** The parts of an SDK result the extension uses. */
export interface JobResult {
  svgText?: string;
  svgUrl?: string;
  generationId?: string;
  creditCost?: number;
  metadata?: { creditsRemaining?: number };
}

/** One finished SVGMaker result. */
export interface MadeSvg {
  svg: string;
  /** A short name for the result, used as the file name stem. */
  name: string;
  generationId?: string;
  creditCost?: number;
  /** Where it was saved, when it was. */
  savedTo?: vscode.Uri;
}

/** One SVGMaker call that ends in a new SVG file. */
export interface Job {
  /** Shown in the progress notification, for example "Converting logo.png". */
  title: string;
  /** Where the result should go; a free name next to it is used when it exists. */
  output: vscode.Uri;
  call: (client: SVGMakerClient) => Promise<JobResult>;
}

const results = new vscode.EventEmitter<MadeSvg>();
/** Fires for every result made, from a command or the panel. */
export const onResult = results.event;

/** A signed-in client that passed the free-account notice, or undefined. */
export async function readyClient(account: Account): Promise<SVGMakerClient | undefined> {
  const client = await account.client();
  if (!client) return undefined;
  try {
    return (await account.confirmFreeNotice(client)) ? client : undefined;
  } catch (err) {
    await showFailure(account, err);
    return undefined;
  }
}

/** Runs one call and returns its SVG, updating the credits. Throws what the SDK throws. */
export async function makeSvg(
  account: Account,
  client: SVGMakerClient,
  name: string,
  call: (client: SVGMakerClient) => Promise<JobResult>
): Promise<MadeSvg> {
  const result = await call(client);
  const svg = result.svgText ?? (await fetchSvg(result.svgUrl));
  const remaining = result.metadata?.creditsRemaining;
  if (typeof remaining === 'number') account.setCredits(remaining);
  else void account.refresh();
  return { svg, name, generationId: result.generationId, creditCost: result.creditCost };
}

/** Writes an SVG at `wanted`, or the first free `-1`, `-2`… name next to it. */
export async function saveSvg(wanted: vscode.Uri, svg: string): Promise<vscode.Uri> {
  const target = vscode.Uri.file(await freePath(wanted.fsPath, fileExists));
  await vscode.workspace.fs.writeFile(target, Buffer.from(svg, 'utf8'));
  return target;
}

/** Tells the panel about a result made outside it. */
export function announce(made: MadeSvg): void {
  results.fire(made);
}

/**
 * Signs in if needed, then runs each job in turn: progress, never overwrite, open the result,
 * update the credits. Stops at the first failure.
 */
export async function runJobs(account: Account, jobs: Job[]): Promise<void> {
  if (!jobs.length) return;
  const client = await readyClient(account);
  if (!client) return;

  for (const job of jobs) {
    try {
      const made = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `SVGMaker: ${job.title}…` },
        async () => {
          const name = path.parse(job.output.fsPath).name;
          const made = await makeSvg(account, client, name, job.call);
          return { ...made, savedTo: await saveSvg(job.output, made.svg) };
        }
      );
      announce(made);
      await vscode.commands.executeCommand('svgmaker.preview', made.savedTo);
      vscode.window.showInformationMessage(
        `Saved ${path.basename(made.savedTo.fsPath)}${made.creditCost ? ` (${made.creditCost} credits)` : ''}.`
      );
    } catch (err) {
      await showFailure(account, err);
      return;
    }
  }
}

/** Shows a failure with its Sign In or Get credits button. */
export async function showFailure(account: Account, err: unknown): Promise<void> {
  const failure = describeError(err);
  if (failure.action === 'signIn') {
    const pick = await vscode.window.showErrorMessage(failure.message, 'Sign In');
    if (pick) await account.signIn();
  } else if (failure.action === 'getCredits') {
    const pick = await vscode.window.showErrorMessage(failure.message, 'Get credits');
    if (pick) await vscode.env.openExternal(vscode.Uri.parse(LINKS.pricing));
  } else {
    vscode.window.showErrorMessage(failure.message);
  }
}

async function fetchSvg(url: string | undefined): Promise<string> {
  if (!url) throw new Error('SVGMaker returned no SVG.');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Downloading the SVG failed (${response.status}).`);
  return await response.text();
}

export async function fileExists(fsPath: string): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(vscode.Uri.file(fsPath));
    return true;
  } catch {
    return false;
  }
}
