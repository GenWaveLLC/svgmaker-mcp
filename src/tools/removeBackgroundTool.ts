import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { TextContent, RequestMeta } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { SVGMakerClient } from '@genwave/svgmaker-sdk';
import { DEFAULT_TOOL_CONTEXT, type ToolContext } from '../types/toolContext.js';
import * as svgmakerService from '../services/svgmakerService.js';
import * as fileUtils from '../utils/fileUtils.js';
import { logToFile } from '../utils/logUtils.js';
import { ProgressManager } from '../utils/progressUtils.js';
import {
  buildErrorResult,
  buildFileResult,
  buildUploadCardResult,
  fileResultOutputSchema,
  rejectOutputPathOverHttp,
} from '../utils/outputUtils.js';
import {
  applyImageInput,
  INPUT_PARAM_DESCRIPTION,
  INPUT_PARAM_DESCRIPTION_HTTP,
  resolveImageInput,
  selectImageSource,
} from '../utils/inputResolver.js';

const RemoveBackgroundToolInputSchema = z.object({
  input: z.string().min(1, 'Input cannot be empty.').optional().describe(INPUT_PARAM_DESCRIPTION),
  input_path: z
    .string()
    .min(1, 'Input path cannot be empty.')
    .optional()
    .describe(
      'Deprecated alias for `input`, restricted to a local absolute file path. Prefer `input`.'
    ),
  generation_id: z
    .string()
    .min(1, 'Generation ID cannot be empty.')
    .optional()
    .describe(
      'Deprecated alias for `input`, restricted to an SVGMaker generation or gallery id. Prefer `input`.'
    ),
  output_path: z
    .string()
    .min(1, 'Output path cannot be empty.')
    .optional()
    .describe(
      'Optional absolute file path to save the cutout SVG locally. Must include the .svg extension. Example: "/Users/username/Documents/cutout.svg". Omit it to get a hosted SVGMaker URL instead of a file.'
    ),
  storage: z
    .boolean()
    .optional()
    .describe(
      'When true, stores the resulting SVG permanently in cloud storage (it appears in your SVGMaker generations). When false, a temporary hosted URL is returned. Defaults to true.'
    ),
});

// input_path is local-path-only, so over HTTP it is dropped alongside output_path.
const RemoveBackgroundToolHttpSchema = RemoveBackgroundToolInputSchema.omit({
  output_path: true,
  input_path: true,
}).extend({
  input: z
    .string()
    .min(1, 'Input cannot be empty.')
    .optional()
    .describe(INPUT_PARAM_DESCRIPTION_HTTP),
});

// ChatGPT saves every result to the account: no unsaved result.
const RemoveBackgroundToolChatgptSchema = RemoveBackgroundToolHttpSchema.omit({ storage: true });

const REMOVE_BACKGROUND_DESCRIPTION_STDIO =
  'Remove the background from an image and return the subject as a transparent SVG. Use this to cut out a subject; use svgmaker_edit for any other change. The image comes from `input`, which accepts a local absolute file path, an https:// URL, an upl_ upload id, or a generation id. Returns the saved file path when output_path is given, otherwise a hosted SVGMaker URL.';

const REMOVE_BACKGROUND_DESCRIPTION_HTTP =
  'Remove the background from an image and return the subject as a transparent SVG. Use this to cut out a subject; use svgmaker_edit for any other change. The image comes from `input`, which accepts an https:// URL, an upl_ upload id from svgmaker_upload, or a generation id. Returns a hosted SVGMaker URL for the cutout, plus its expiry. To save it locally, download that URL yourself before it expires.';

export function buildRemoveBackgroundToolDefinition(ctx: ToolContext) {
  const isHttp = ctx.transport === 'http';
  return {
    name: 'svgmaker_remove_background',
    // Spending credits can't be undone, so ChatGPT and Claude ask first; stdio may also overwrite a local file.
    annotations: {
      readOnlyHint: false,
      destructiveHint: ctx.chatgpt || ctx.claude || !isHttp,
      openWorldHint: true,
    },
    description: ctx.chatgpt
      ? "Remove the background from an image from an attachment, a URL, or the generationId of an earlier SVGMaker result, passed as `input`, and return the subject as a transparent SVG. Use this, not svgmaker_edit, whenever the user asks to remove, cut out or make transparent a background. Spends account credits and saves every result to the user's SVGMaker account. Free-account outputs and prompts are public; paid-account outputs remain private unless shared. Returns an image card with credits used and a Download button that downloads it on SVGMaker, and an Open button that shows the image on SVGMaker. If a call fails or times out, the image may still have been made and charged: call svgmaker_generations_list and tell the user what it shows before trying again."
      : isHttp
        ? REMOVE_BACKGROUND_DESCRIPTION_HTTP
        : REMOVE_BACKGROUND_DESCRIPTION_STDIO,
    ...(isHttp ? { outputSchema: fileResultOutputSchema } : {}),
    inputSchema: z.toJSONSchema(
      isHttp
        ? ctx.chatgpt || ctx.claude
          ? RemoveBackgroundToolChatgptSchema
          : RemoveBackgroundToolHttpSchema
        : RemoveBackgroundToolInputSchema,
      { io: 'input' }
    ),
  };
}

export async function handleRemoveBackgroundTool(
  server: Server,
  request: { params: { name: string; _meta?: RequestMeta; arguments?: any } },
  client?: SVGMakerClient,
  ctx: ToolContext = DEFAULT_TOOL_CONTEXT
) {
  const { arguments: args } = request.params;

  // Log that the tool is being called
  logToFile('========== SVG REMOVE BACKGROUND TOOL CALLED ==========');

  try {
    // ChatGPT's and Claude's schemas have no storage option; drop it if the model sends it anyway.
    const validatedArgs = RemoveBackgroundToolInputSchema.parse(
      ctx.chatgpt || ctx.claude ? { ...args, storage: undefined } : args
    );

    const outputPathRejection = rejectOutputPathOverHttp(validatedArgs.output_path, ctx);
    if (outputPathRejection) return outputPathRejection;

    // The card runs the tool itself once the user picks an image.
    if (
      ctx.claude &&
      !validatedArgs.input &&
      !validatedArgs.input_path &&
      !validatedArgs.generation_id
    ) {
      return buildUploadCardResult('remove_background');
    }

    const imageSource = selectImageSource(validatedArgs);

    const validatedOutputPath = validatedArgs.output_path
      ? await fileUtils.resolveAndValidatePath(validatedArgs.output_path, 'write')
      : undefined;

    const resolvedInput = await resolveImageInput(imageSource, ctx);

    const progressManager = new ProgressManager({
      server,
      progressToken: request.params._meta?.progressToken,
      totalSteps: 4,
      messages: {
        initial: 'Initializing background removal...',
        preparing: 'Preparing image for background removal...',
        processing: 'Removing background and vectorizing...',
        saving: 'Saving SVG file...',
        complete: 'Background removal complete!',
      },
    });

    // Send initial progress
    await progressManager.sendInitialProgress();

    try {
      const sdkParams: Record<string, any> = {
        svgText: true,
      };

      applyImageInput(sdkParams, resolvedInput, 'file');

      if (validatedArgs.storage !== undefined) {
        sdkParams.storage = validatedArgs.storage;
      }

      // Update progress: preparing request
      await progressManager.sendPreparingProgress();

      // Update progress: making API call with periodic updates
      await progressManager.startProcessingProgress();

      let result;
      try {
        // The actual API call
        result = await svgmakerService.removeBackground(sdkParams as any, client);
      } finally {
        // Clean up the progress interval
        progressManager.stopProcessingProgress();
      }

      // Update progress: processing complete
      await progressManager.sendSavingProgress();

      if (validatedOutputPath) {
        // Local/stdio mode: save SVG to disk.
        if (result.svgText) {
          await fileUtils.writeFile(validatedOutputPath, result.svgText);

          // Send final progress
          await progressManager.sendFinalProgress();

          return {
            content: [
              {
                type: 'text',
                text: `Background removed successfully: ${validatedOutputPath}`,
              } as TextContent,
            ],
          };
        } else {
          throw new Error('SVGMaker API did not return SVG content.');
        }
      } else {
        // Cloud mode: return the SVGMaker-hosted URL, no disk writes.
        if (!result.svgUrl) {
          throw new Error('SVGMaker API did not return a hosted URL.');
        }

        // Send final progress
        await progressManager.sendFinalProgress();

        return await buildFileResult(
          'Background removed successfully.',
          result.svgUrl,
          'svg',
          result.svgUrlExpiresIn,
          result,
          client,
          ctx,
          validatedArgs.storage !== false
        );
      }
    } catch (error: any) {
      // Ensure cleanup on error
      progressManager.cleanup();
      throw error;
    }
  } catch (error: any) {
    return buildErrorResult(`Error removing background: ${error.message}`, error, ctx);
  }
}
