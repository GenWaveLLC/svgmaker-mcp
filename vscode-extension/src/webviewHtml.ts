import { randomBytes } from 'crypto';
import * as vscode from 'vscode';

/**
 * The page of a webview: `media/<page>.js` and `media/webview.css`, under a CSP that allows only
 * those files and data: images. SVGs are drawn as <img>, so their scripts never run.
 */
export function webviewHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  page: 'panel' | 'preview',
  title: string
): string {
  const nonce = randomBytes(16).toString('base64');
  const media = (file: string) =>
    webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', file));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${media('webview.css')}" rel="stylesheet">
<title>${title}</title>
</head>
<body class="${page}">
<script nonce="${nonce}" src="${media(`${page}.js`)}"></script>
</body>
</html>`;
}
