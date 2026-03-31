import { z } from "zod";
import type { FileManager } from "../file-manager.js";

export const listLocalFilesInputSchema = z.object({
  path: z
    .string()
    .optional()
    .describe("Subdirectory to list (relative to download dir). Defaults to root."),
  recursive: z
    .boolean()
    .optional()
    .describe("List files recursively. Defaults to false."),
});

export type ListLocalFilesInput = z.infer<typeof listLocalFilesInputSchema>;

export const listLocalFilesTool = {
  name: "list_local_files",
  description:
    "List downloaded recording files on local storage. Shows file names, sizes, and modification dates.",
  inputSchema: listLocalFilesInputSchema,
  handler: async (input: ListLocalFilesInput, fileManager: FileManager) => {
    const files = await fileManager.listFiles(input.path ?? "", input.recursive ?? false);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ files, count: files.length }, null, 2),
        },
      ],
    };
  },
};
