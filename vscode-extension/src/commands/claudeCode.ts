import * as vscode from 'vscode';
import { MCP_URL } from '../links';

/** Adds the SVGMaker server to Claude Code for this user, in a terminal the user can see. */
export async function addToClaudeCode() {
  const pick = await vscode.window.showInformationMessage(
    'Add the SVGMaker server to Claude Code? This runs "claude mcp add" in a terminal. Claude Code must be installed.',
    { modal: true },
    'Add'
  );
  if (pick !== 'Add') return;
  const terminal = vscode.window.createTerminal({ name: 'SVGMaker: Claude Code' });
  terminal.show();
  terminal.sendText(`claude mcp add --transport http --scope user svgmaker ${MCP_URL}`);
  vscode.window.showInformationMessage(
    'When it finishes, open Claude Code, run /mcp and sign in to SVGMaker.'
  );
}
