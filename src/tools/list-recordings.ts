import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient } from "../zoom-client.js";

export const listRecordingsInputSchema = z.object({
  account: z.string().describe("Name of the Zoom account to query"),
  from: z
    .string()
    .optional()
    .describe("Start date (YYYY-MM-DD). Defaults to 30 days ago."),
  to: z.string().optional().describe("End date (YYYY-MM-DD). Defaults to today."),
  userId: z
    .string()
    .optional()
    .describe('Zoom user ID or email. Defaults to "me".'),
  pageSize: z.number().optional().describe("Number of results per page (max 300)"),
});

export type ListRecordingsInput = z.infer<typeof listRecordingsInputSchema>;

export const listRecordingsTool = {
  name: "list_recordings",
  description:
    "List cloud recordings for a Zoom account. Returns meeting summaries with recording counts and sizes.",
  inputSchema: listRecordingsInputSchema,
  handler: async (
    input: ListRecordingsInput,
    accountManager: AccountManager,
    zoomClient: ZoomClient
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

    const pageSize = input.pageSize ?? accountManager.getDefaultPageSize();
    const result = await zoomClient.listRecordings(
      account,
      input.userId ?? "me",
      input.from,
      input.to,
      pageSize
    );

    const meetings = (result.meetings ?? []).map((m) => ({
      meetingId: m.uuid,
      numericId: m.id,
      topic: m.topic,
      startTime: m.start_time,
      duration: m.duration,
      totalSize: m.total_size,
      fileCount: m.recording_count,
    }));

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              from: result.from,
              to: result.to,
              totalRecords: result.total_records,
              meetings,
              nextPageToken: result.next_page_token || undefined,
            },
            null,
            2
          ),
        },
      ],
    };
  },
};
