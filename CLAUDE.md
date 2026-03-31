# Zoom Cloud Recordings MCP Server

## Overview
MCP server for managing Zoom cloud recordings across multiple Zoom accounts.
Uses Server-to-Server OAuth for authentication. Agents can add/remove accounts at runtime.

## Tech Stack
- TypeScript, Node.js 20+, ES modules
- @modelcontextprotocol/sdk with stdio transport
- Docker: node:20-alpine multi-stage build

## Build & Run
```bash
npm install
npm run build
npm start
```

## Configuration
- `ZOOM_CONFIG_PATH` - path to accounts.json (default: /config/accounts.json)
- `DOWNLOAD_DIR` - override download directory (default: from config or /data/recordings)

## Project Structure
- `src/index.ts` - MCP server entry point, tool registration
- `src/zoom-client.ts` - Zoom API client with token caching
- `src/account-manager.ts` - Multi-account config management (load/save/add/remove)
- `src/file-manager.ts` - Local file operations
- `src/tools/` - Individual MCP tool implementations
