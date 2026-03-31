import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient, ZoomListRecordingsResponse } from "../zoom-client.js";
import type { FileManager } from "../file-manager.js";

export const getStorageUsageInputSchema = z.object({
  account: z.string().describe("Name of the Zoom account"),
});

export type GetStorageUsageInput = z.infer<typeof getStorageUsageInputSchema>;

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

export const getStorageUsageTool = {
  name: "get_storage_usage",
  description:
    "Get cloud storage usage summary for a Zoom account and local download directory size.",
  inputSchema: getStorageUsageInputSchema,
  handler: async (
    input: GetStorageUsageInput,
    accountManager: AccountManager,
    zoomClient: ZoomClient,
    fileManager: FileManager
  ) => {
    const account = accountManager.getAccount(input.account);
    if (!account) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ error: `Account "${input.account}" not found` }),
          },
        ],
        isError: true,
      };
    }

    // Get cloud recordings to compute total size
    let cloudTotalSize = 0;
    let cloudRecordingCount = 0;
    let nextPageToken: string | undefined;

    do {
      const result: ZoomListRecordingsResponse = await zoomClient.listRecordings(
        account,
        "me",
        undefined,
        undefined,
        300,
        nextPageToken
      );
      for (const meeting of result.meetings ?? []) {
        cloudTotalSize += meeting.total_size ?? 0;
        cloudRecordingCount += meeting.recording_count ?? 0;
      }
      nextPageToken = result.next_page_token || undefined;
    } while (nextPageToken);

    // Get local directory size for this account
    const localSize = await fileManager.getDirectorySize(account.name);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              account: input.account,
              cloud: {
                totalSize: cloudTotalSize,
                totalSizeFormatted: formatBytes(cloudTotalSize),
                recordingFileCount: cloudRecordingCount,
              },
              local: {
                totalSize: localSize,
                totalSizeFormatted: formatBytes(localSize),
                directory: `${accountManager.getDownloadDir()}/${account.name}`,
              },
            },
            null,
            2
          ),
        },
      ],
    };
  },
};
