/** The model-facing tools on the /claude endpoint, in list order. */
export const CLAUDE_TOOL_NAMES: readonly string[] = [
  'svgmaker_convert',
  'svgmaker_remove_background',
  'svgmaker_generations_list',
  'svgmaker_generations_get',
  'svgmaker_generations_preview',
  'svgmaker_generations_share',
  'svgmaker_generations_delete',
  'svgmaker_account_info',
  'svgmaker_account_usage',
];

/** The title and description Claude sees for each tool; plain statements of what the tool does. */
const CLAUDE_TOOL_COPY: Record<
  string,
  { title: string; description: string; params?: Record<string, string> }
> = {
  svgmaker_convert: {
    title: 'Convert image to SVG',
    description:
      'Convert a PNG, JPG or WebP image into an editable SVG by tracing it. Takes `input`, an https image link or an upl_ upload id. With no `input` it shows an upload card where the user picks the image. Spends credits. On a free account the result and its file name are public; paid-account results stay private unless shared. Shows the result in a card with Download and Open buttons on SVGMaker.',
    params: {
      input: 'An https image link or an upl_ upload id of the PNG, JPG or WebP image to convert.',
    },
  },
  svgmaker_remove_background: {
    title: 'Remove image background',
    description:
      'Removes the background from a logo, icon or graphic and returns it as a transparent SVG for use as a design asset. Takes `input`, an https image link, an upl_ upload id or the id of an earlier result. With no `input` it shows an upload card where the user picks the image. Spends credits. On a free account the result and its file name are public; paid-account results stay private unless shared. Shows the result in a card with Download and Open buttons on SVGMaker.',
    params: {
      input: 'An https image link, an upl_ upload id, or the id of an earlier result.',
      generation_id: 'The id of an earlier result to cut out. Same as `input` with a result id.',
    },
  },
  svgmaker_generations_list: {
    title: 'List my SVGs',
    description:
      "Lists the ids of the user's own SVGMaker converts and background removals, with optional filters and pagination. Returns ids and page counts only, not images.",
    params: {
      type: 'Keep only results of this type: "convert" for converted images, "edit" for background removals.',
      query: 'Free-text search over the results.',
    },
  },
  svgmaker_generations_get: {
    title: 'Get SVG details',
    description:
      "Returns the type, quality, public or private state, hashtags and categories of one of the user's SVGMaker results by id, and shows it in a card.",
    params: {
      generation_id: "Id of one of the user's results, as returned by svgmaker_generations_list.",
    },
  },
  svgmaker_generations_preview: {
    title: 'Show SVG preview',
    description: "Shows a preview image of one of the user's SVGMaker results by id.",
    params: {
      generation_id: "Id of one of the user's results, as returned by svgmaker_generations_list.",
    },
  },
  svgmaker_generations_share: {
    title: 'Share SVG',
    description: "Makes one of the user's SVGMaker results public and returns its share link.",
    params: {
      generation_id: 'Id of the result to make public.',
    },
  },
  svgmaker_generations_delete: {
    title: 'Delete SVG',
    description: "Permanently deletes one of the user's SVGMaker results by id.",
    params: {
      generation_id: 'Id of the result to delete permanently.',
    },
  },
  svgmaker_account_info: {
    title: 'Get account info',
    description: "Returns the user's SVGMaker account details and credit balance.",
  },
  svgmaker_account_usage: {
    title: 'Get account usage',
    description: "Returns the user's SVGMaker credit usage over a period.",
  },
};

/** Server instructions for /claude: what the SVGMaker cards show and how the tools behave. */
export const CLAUDE_INSTRUCTIONS =
  "SVGMaker results are shown in the SVGMaker card, which is the actual result. A list card already shows its images; svgmaker_generations_preview shows one image the user names. Sharing makes a result public, and deleting is permanent. Files are downloaded on svgmaker.io from the card's Download button. A convert or remove-background call that failed or timed out may still have made and charged an image; svgmaker_generations_list shows whether it did. The card shows the preview, the credits used and its buttons; generation ids are for later tool calls.";

/** The tools whose no-input call answers with the upload card. */
const UPLOAD_CARD_TOOLS = ['svgmaker_convert', 'svgmaker_remove_background'];

/** Replace the description of each listed property in a JSON schema; other properties stay as built. */
function withParamDescriptions(schema: unknown, params: Record<string, string> = {}): unknown {
  const { properties = {}, ...rest } = schema as { properties?: Record<string, object> };
  const described = Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      key in params ? { ...value, description: params[key] } : value,
    ])
  );
  return { ...rest, properties: described };
}

/** Keep only the Claude tools, with their Claude title and description; schemas and hints stay as built. */
export function toClaudeTools<
  T extends {
    name: string;
    description: string;
    annotations?: object;
    inputSchema?: unknown;
    outputSchema?: unknown;
  },
>(tools: T[]): (T & { title: string })[] {
  return tools
    .filter((tool) => CLAUDE_TOOL_NAMES.includes(tool.name))
    .map((tool) => {
      const { params, ...copy } = CLAUDE_TOOL_COPY[tool.name];
      const described = {
        ...tool,
        ...copy,
        inputSchema: withParamDescriptions(tool.inputSchema, params),
      };
      // The upload card's result has no file fields, so these two list no output schema.
      if (UPLOAD_CARD_TOOLS.includes(tool.name)) delete described.outputSchema;
      return described;
    });
}
