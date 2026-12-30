import * as vscode from 'vscode';
import { SVGMakerClient } from '@genwave/svgmaker-sdk';
import { describeError } from './errors';
import { API_BASE_URL, LINKS } from './links';

const KEY_SECRET = 'svgmaker.apiKey';
const FREE_NOTICE_SEEN = 'svgmaker.freeNoticeSeen';

/** What the panel shows about the account. */
export interface AccountState {
  signedIn: boolean;
  email?: string;
  credits?: number;
  accountType?: string;
}

/** Sign-in state, the status bar item and the free-account notice. */
export class Account {
  private readonly status: vscode.StatusBarItem;
  private readonly changed = new vscode.EventEmitter<AccountState>();
  /** Fires when the user signs in or out, or the credit balance changes. */
  readonly onDidChange = this.changed.event;
  private current: AccountState = { signedIn: false };

  constructor(private readonly context: vscode.ExtensionContext) {
    this.status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.status.command = { title: 'Open SVGMaker account', command: 'svgmaker.openAccount' };
    this.status.tooltip = 'SVGMaker credits. Click to open your account.';
    context.subscriptions.push(this.status, this.changed);
  }

  get state(): AccountState {
    return this.current;
  }

  /** A client for the stored key, or undefined when there is none. */
  async storedClient(): Promise<SVGMakerClient | undefined> {
    const key = await this.context.secrets.get(KEY_SECRET);
    return key ? makeClient(key) : undefined;
  }

  /** A client for the stored key, asking the user to sign in first when there is none. */
  async client(): Promise<SVGMakerClient | undefined> {
    return (await this.storedClient()) ?? (await this.signIn());
  }

  /** Asks for an API key, checks it with the account call and stores it. */
  async signIn(): Promise<SVGMakerClient | undefined> {
    const key = await vscode.window.showInputBox({
      title: 'Sign in to SVGMaker',
      prompt: `Paste your SVGMaker API key. Create one at ${LINKS.account}`,
      password: true,
      ignoreFocusOut: true,
      validateInput: (value) => (value.trim() ? undefined : 'Paste an API key.'),
    });
    if (!key) {
      const pick = await vscode.window.showInformationMessage(
        'You need an SVGMaker API key to use these commands.',
        'Get an API key'
      );
      if (pick) await vscode.env.openExternal(vscode.Uri.parse(LINKS.account));
      return undefined;
    }
    const client = makeClient(key.trim());
    try {
      const info = await client.account.getInfo();
      await this.context.secrets.store(KEY_SECRET, key.trim());
      this.update({ signedIn: true, ...info });
      vscode.window.showInformationMessage(`Signed in to SVGMaker as ${info.email}.`);
      return client;
    } catch (err) {
      vscode.window.showErrorMessage(describeError(err).message);
      return undefined;
    }
  }

  async signOut(): Promise<void> {
    await this.context.secrets.delete(KEY_SECRET);
    this.update({ signedIn: false });
    vscode.window.showInformationMessage('Signed out of SVGMaker.');
  }

  /** Reads the account into the status bar and panel; signed out when there is no valid key. */
  async refresh(): Promise<void> {
    const client = await this.storedClient();
    if (!client) {
      this.update({ signedIn: false });
      return;
    }
    try {
      const info = await client.account.getInfo();
      this.update({ signedIn: true, ...info });
    } catch (err) {
      // A refused key is shown as signed out; any other failure keeps the last state.
      if (describeError(err).action === 'signIn') this.update({ signedIn: false });
    }
  }

  /** Sets a new credit balance after a call. */
  setCredits(credits: number): void {
    this.update({ ...this.current, credits });
  }

  /**
   * On a free account, tells the user once that results are public. Returns false when they
   * do not go on.
   */
  async confirmFreeNotice(client: SVGMakerClient): Promise<boolean> {
    if (this.context.globalState.get<boolean>(FREE_NOTICE_SEEN)) return true;
    if (!this.current.accountType) {
      const info = await client.account.getInfo();
      this.update({ signedIn: true, ...info });
    }
    if (this.current.accountType !== 'free') return true;
    const pick = await vscode.window.showWarningMessage(
      'On a free SVGMaker account, your results and prompts are public and can appear in the SVGMaker gallery.',
      { modal: true },
      'Continue',
      'See plans'
    );
    if (pick === 'See plans') await vscode.env.openExternal(vscode.Uri.parse(LINKS.pricing));
    if (pick !== 'Continue') return false;
    await this.context.globalState.update(FREE_NOTICE_SEEN, true);
    return true;
  }

  private update(next: AccountState): void {
    this.current = {
      signedIn: next.signedIn,
      email: next.email,
      credits: next.credits,
      accountType: next.accountType,
    };
    if (next.signedIn && typeof next.credits === 'number') {
      this.status.text = `$(svgmaker-logo) SVGMaker: ${next.credits} credits`;
      this.status.show();
    } else {
      this.status.hide();
    }
    this.changed.fire(this.current);
  }
}

function makeClient(apiKey: string): SVGMakerClient {
  return new SVGMakerClient(apiKey, {
    ...(API_BASE_URL ? { baseUrl: API_BASE_URL } : {}),
    logging: false,
    timeout: 300000,
    maxRetries: 0,
  });
}
