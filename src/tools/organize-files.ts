import { z } from "zod";
import type { FileManager } from "../file-manager.js";

export const organizeFilesInputSchema = z.object({
  sourcePath: z
    .string()
    .describe("Source path relative to download directory"),
  destPath: z
    .string()
    .describe("Destination path relative to download directory"),
});

export type OrganizeFilesInput = z.infer<typeof organizeFilesInputSchema>;

export const organizeFilesTool = {
  name: "organize_files",
  description:
    "Move or rename files within the download directory. Cannot move files outside the download directory.",
  inputSchema: organizeFilesInputSchema,
  handler: async (input: OrganizeFilesInput, fileManager: FileManager) => {
    try {
      const result = await fileManager.moveFile(input.sourcePath, input.destPath);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ success: true, ...result }),
          },
        ],
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ success: false, error: msg }) },
        ],
        isError: true,
      };
    }
  },
};
