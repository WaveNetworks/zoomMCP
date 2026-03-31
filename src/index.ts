import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { zodToJsonSchema } from "zod-to-json-schema";

import { AccountManager } from "./account-manager.js";
import { ZoomClient } from "./zoom-client.js";
import { FileManager } from "./file-manager.js";

import { listAccountsTool } from "./tools/list-accounts.js";
import { addAccountTool, addAccountInputSchema } from "./tools/add-account.js";
import {
  removeAccountTool,
  removeAccountInputSchema,
} from "./tools/remove-account.js";
import {
  listRecordingsTool,
  listRecordingsInputSchema,
} from "./tools/list-recordings.js";
import {
  getRecordingDetailsTool,
  getRecordingDetailsInputSchema,
} from "./tools/get-recording-details.js";
import {
  downloadRecordingTool,
  downloadRecordingInputSchema,
} from "./tools/download-recording.js";
import {
  listLocalFilesTool,
  listLocalFilesInputSchema,
} from "./tools/list-local-files.js";
import {
  organizeFilesTool,
  organizeFilesInputSchema,
} from "./tools/organize-files.js";
import {
  deleteCloudRecordingTool,
  deleteCloudRecordingInputSchema,
} from "./tools/delete-cloud-recording.js";
import {
  getStorageUsageTool,
  getStorageUsageInputSchema,
} from "./tools/get-storage-usage.js";

import { z } from "zod";

const toolDefs = [
  {
    name: listAccountsTool.name,
    description: listAccountsTool.description,
    inputSchema: zodToJsonSchema(z.object({})),
  },
  {
    name: addAccountTool.name,
    description: addAccountTool.description,
    inputSchema: zodToJsonSchema(addAccountInputSchema),
  },
  {
    name: removeAccountTool.name,
    description: removeAccountTool.description,
    inputSchema: zodToJsonSchema(removeAccountInputSchema),
  },
  {
    name: listRecordingsTool.name,
    description: listRecordingsTool.description,
    inputSchema: zodToJsonSchema(listRecordingsInputSchema),
  },
  {
    name: getRecordingDetailsTool.name,
    description: getRecordingDetailsTool.description,
    inputSchema: zodToJsonSchema(getRecordingDetailsInputSchema),
  },
  {
    name: downloadRecordingTool.name,
    description: downloadRecordingTool.description,
    inputSchema: zodToJsonSchema(downloadRecordingInputSchema),
  },
  {
    name: listLocalFilesTool.name,
    description: listLocalFilesTool.description,
    inputSchema: zodToJsonSchema(listLocalFilesInputSchema),
  },
  {
    name: organizeFilesTool.name,
    description: organizeFilesTool.description,
    inputSchema: zodToJsonSchema(organizeFilesInputSchema),
  },
  {
    name: deleteCloudRecordingTool.name,
    description: deleteCloudRecordingTool.description,
    inputSchema: zodToJsonSchema(deleteCloudRecordingInputSchema),
  },
  {
    name: getStorageUsageTool.name,
    description: getStorageUsageTool.description,
    inputSchema: zodToJsonSchema(getStorageUsageInputSchema),
  },
];

async function main() {
  const accountManager = new AccountManager();
  await accountManager.load();

  const zoomClient = new ZoomClient();
  const fileManager = new FileManager(accountManager.getDownloadDir());

  const server = new Server(
    { name: "zoom-recordings-mcp", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: toolDefs,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const input = args ?? {};

    try {
      switch (name) {
        case "list_accounts":
          return await listAccountsTool.handler(
            input as Record<string, never>,
            accountManager
          );
        case "add_account":
          return await addAccountTool.handler(
            addAccountInputSchema.parse(input),
            accountManager,
            zoomClient
          );
        case "remove_account":
          return await removeAccountTool.handler(
            removeAccountInputSchema.parse(input),
            accountManager
          );
        case "list_recordings":
          return await listRecordingsTool.handler(
            listRecordingsInputSchema.parse(input),
            accountManager,
            zoomClient
          );
        case "get_recording_details":
          return await getRecordingDetailsTool.handler(
            getRecordingDetailsInputSchema.parse(input),
            accountManager,
            zoomClient
          );
        case "download_recording":
          return await downloadRecordingTool.handler(
            downloadRecordingInputSchema.parse(input),
            accountManager,
            zoomClient,
            fileManager
          );
        case "list_local_files":
          return await listLocalFilesTool.handler(
            listLocalFilesInputSchema.parse(input),
            fileManager
          );
        case "organize_files":
          return await organizeFilesTool.handler(
            organizeFilesInputSchema.parse(input),
            fileManager
          );
        case "delete_cloud_recording":
          return await deleteCloudRecordingTool.handler(
            deleteCloudRecordingInputSchema.parse(input),
            accountManager,
            zoomClient
          );
        case "get_storage_usage":
          return await getStorageUsageTool.handler(
            getStorageUsageInputSchema.parse(input),
            accountManager,
            zoomClient,
            fileManager
          );
        default:
          return {
            content: [
              { type: "text" as const, text: `Unknown tool: ${name}` },
            ],
            isError: true,
          };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text" as const, text: `Error: ${msg}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
