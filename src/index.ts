#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import dotenv from 'dotenv';
import { initializeSvgmakerService } from './services/svgmakerService.js';
import { logSessionStart, logSessionEnd, logFatalError } from './utils/logUtils.js';
import { createMcpServer } from './server.js';

// Load environment variables
dotenv.config();

async function main() {
  // Log session start
  logSessionStart();

  // Without a key the server still starts and lists its tools; tool calls fail with a clear error.
  const apiKey = process.env.SVGMAKER_API_KEY;
  if (apiKey) {
    // Initialize SVGMaker Service (sets the global singleton used by stdio handlers)
    initializeSvgmakerService(
      apiKey,
      process.env.SVGMAKER_RATE_LIMIT_RPM,
      process.env.SVGMAKER_BASE_URL || 'https://api.svgmaker.io'
    );
  } else {
    console.error('SVGMaker MCP: SVGMAKER_API_KEY is not set. Tools will fail until it is.');
  }

  // Create the MCP server. No client is passed, so handlers use the global singleton.
  const server = createMcpServer(undefined, { transport: 'stdio' });

  // Connect to stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    logSessionEnd();
    await server.close();
    process.exit(0);
  });
}

main().catch((error) => {
  // stderr is safe with the stdio transport (only stdout carries MCP protocol),
  // so surface fatal errors unconditionally for Claude Code's MCP logs.
  console.error('SVGMaker MCP: fatal error during startup:', error);
  logFatalError(error);
  process.exit(1);
});
