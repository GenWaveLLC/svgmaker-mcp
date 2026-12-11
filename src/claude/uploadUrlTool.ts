import { z } from 'zod';
import type { SVGMakerClient } from '@genwave/svgmaker-sdk';
import * as svgmakerService from '../services/svgmakerService.js';

export const UPLOAD_URL_TOOL_NAME = 'svgmaker_upload_url';

const UploadUrlInputSchema = z.object({
  filename: z
    .string()
    .min(1, 'Filename cannot be empty.')
    .max(200, 'Filename is too long.')
    .describe('Name of the file being uploaded, with its extension, e.g. "logo.png".'),
});

/** The app-only tool a card calls to get a one-time upload URL; hidden from the model. */
export function buildUploadUrlToolDefinition() {
  return {
    name: UPLOAD_URL_TOOL_NAME,
    title: 'Upload link',
    description: 'Creates a short-lived upload URL for one file.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: z.toJSONSchema(UploadUrlInputSchema, { io: 'input' }),
    _meta: { ui: { visibility: ['app'] } },
  };
}

/** Prepare an upload and return its URL and lifetime as structured content. */
export async function handleUploadUrlTool(
  request: { params: { arguments?: unknown } },
  client?: SVGMakerClient
) {
  try {
    const { filename } = UploadUrlInputSchema.parse(request.params.arguments);
    const { uploadUrl, expiresIn } = await svgmakerService.prepareUpload({ filename }, client);
    return {
      content: [{ type: 'text' as const, text: 'Upload link ready.' }],
      structuredContent: { uploadUrl, expiresIn },
    };
  } catch (error: any) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: `Could not prepare the upload: ${error.message}` }],
    };
  }
}
