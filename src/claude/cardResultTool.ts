import { z } from 'zod';
import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import type { SVGMakerClient } from '@genwave/svgmaker-sdk';
import type { ToolContext } from '../types/toolContext.js';
import * as svgmakerService from '../services/svgmakerService.js';
import { handleGenerationsGetTool } from '../tools/generationsTool.js';
import { FILE_CARD_META_KEY } from '../utils/outputUtils.js';

export const CARD_SAVE_TOOL_NAME = 'svgmaker_card_save';
export const CARD_RESULT_TOOL_NAME = 'svgmaker_card_result';

const CardId = z
  .string()
  .uuid('Invalid card id.')
  .describe('The upload card id from the card result.');

const CardSaveInputSchema = z.object({
  card_id: CardId,
  generation_id: z.string().min(1).describe('The id of the result the card made.'),
});

const CardResultInputSchema = z.object({ card_id: CardId });

const APP_ONLY = { ui: { visibility: ['app'] } };

/** The app-only tool the upload card calls after its job, to link the result to the card. */
export function buildCardSaveToolDefinition() {
  return {
    name: CARD_SAVE_TOOL_NAME,
    title: 'Save card result',
    description: 'Links the result an upload card made to that card.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: z.toJSONSchema(CardSaveInputSchema, { io: 'input' }),
    _meta: APP_ONLY,
  };
}

/** The app-only tool the upload card calls when it loads, to show the result it made before. */
export function buildCardResultToolDefinition() {
  return {
    name: CARD_RESULT_TOOL_NAME,
    title: 'Card result',
    description: 'Returns the result an upload card made, if any.',
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: z.toJSONSchema(CardResultInputSchema, { io: 'input' }),
    _meta: APP_ONLY,
  };
}

/** Link the generation to the card; an error result when that fails. */
export async function handleCardSaveTool(
  request: { params: { arguments?: unknown } },
  client?: SVGMakerClient
) {
  try {
    const { card_id, generation_id } = CardSaveInputSchema.parse(request.params.arguments);
    await svgmakerService.linkCardResult(card_id, generation_id, client);
    return { content: [{ type: 'text' as const, text: 'Saved.' }] };
  } catch (error: any) {
    return {
      isError: true,
      content: [
        { type: 'text' as const, text: `Could not save the card result: ${error.message}` },
      ],
    };
  }
}

/** The card's earlier result as a generations_get card, or a plain result with `found: false`. */
export async function handleCardResultTool(
  server: Server,
  request: { params: { arguments?: unknown } },
  client: SVGMakerClient | undefined,
  ctx: ToolContext
) {
  try {
    const { card_id } = CardResultInputSchema.parse(request.params.arguments);
    const found = await svgmakerService.findCardResult(card_id, client);
    if (found) {
      const result = await handleGenerationsGetTool(
        server,
        {
          params: {
            name: 'svgmaker_generations_get',
            arguments: { generation_id: found.generationId },
          },
        },
        client,
        ctx
      );
      // The card shows the credits the job used, which generations_get doesn't return.
      const card = '_meta' in result ? result._meta?.[FILE_CARD_META_KEY] : undefined;
      if (card && found.creditsUsed !== undefined) card.creditsUsed = found.creditsUsed;
      return result;
    }
  } catch {
    // A failed lookup only means the card offers the upload again.
  }
  return {
    content: [{ type: 'text' as const, text: 'No result yet.' }],
    structuredContent: { found: false },
  };
}
