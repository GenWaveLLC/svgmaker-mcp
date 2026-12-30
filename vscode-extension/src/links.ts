/** Website pages the extension opens. */
export const LINKS = {
  account: 'https://svgmaker.io/account',
  pricing: 'https://svgmaker.io/pricing',
  editor: 'https://svgmaker.io/editor',
};

/** The MCP server Copilot talks to; SVGMAKER_MCP_URL overrides it for testing. */
export const MCP_URL = process.env.SVGMAKER_MCP_URL || 'https://mcp.svgmaker.io/mcp';

/** API base for the commands; SVGMAKER_BASE_URL overrides it for testing. */
export const API_BASE_URL = process.env.SVGMAKER_BASE_URL || undefined;
