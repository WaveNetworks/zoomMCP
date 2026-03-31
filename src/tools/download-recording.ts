import { stat } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient } from "../zoom-client.js";
import type { FileManager } from "../file-manager.js";

export const downloadRecordingInputSchema = z.object({
  account: z.string().describe("Name of the Zoom account"),
  meetingId: z.string().describe("Meeting UUID or numeric ID"),
  fileTypes: z
    .array(z.string())
    .optional()
    .describe('Filter by file types, e.g. ["MP4","M4A","CHAT","TRANSCRIPT"]'),
});

export type DownloadRecordingInput = z.infer<typeof downloadRecordingInputSchema>;

export const downloadRecordingTool = {
  name: "download_recording",
  description:
    "Download recording files from Zoom cloud to local storage. Files are organized by account/date/topic. Skips files that already exist locally with matching size.",
  inputSchema: downloadRecordingInputSchema,
  handler: async (
    input: DownloadRecordingInput,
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

    const recording = await zoomClient.getRecordingDetails(account, input.meetingId);
    const date = recording.start_time
      ? recording.start_time.substring(0, 10)
      : "unknown-date";
    const topicDir = fileManager.sanitizeFilename(recording.topic || "untitled");
    const baseDir = accountManager.getDownloadDir();
    const meetingDir = join(baseDir, account.name, date, topicDir);

    let files = recording.recording_files ?? [];
    if (input.fileTypes && input.fileTypes.length > 0) {
      const types = new Set(input.fileTypes.map((t) => t.toUpperCase()));
      files = files.filter((f) => types.has(f.file_type?.toUpperCase()));
    }

    const downloaded: Array<{
      fileName: string;
      path: string;
      size: number;
      skipped: boolean;
    }> = [];

    for (const file of files) {
      const ext = (file.file_extension || file.file_type || "bin").toLowerCase();
      const fileName = `${file.recording_type || file.file_type}_${file.id}.${ext}`;
      const destPath = join(meetingDir, fileName);

      // Check if already downloaded
      try {
        const existing = await stat(destPath);
        if (existing.size === file.file_size) {
          downloaded.push({
            fileName,
            path: destPath,
            size: existing.size,
            skipped: true,
          });
          continue;
        }
      } catch {
        // File doesn't exist, proceed with download
      }

      const size = await zoomClient.downloadFile(
        account,
        file.download_url,
        destPath
      );
      downloaded.push({ fileName, path: destPath, size, skipped: false });
    }

    const totalDownloaded = downloaded.filter((d) => !d.skipped).length;
    const totalSkipped = downloaded.filter((d) => d.skipped).length;

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              meetingTopic: recording.topic,
              directory: meetingDir,
              totalFiles: downloaded.length,
              downloaded: totalDownloaded,
              skipped: totalSkipped,
              files: downloaded,
            },
            null,
            2
          ),
        },
      ],
    };
  },
};
