import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient } from "../zoom-client.js";

export const deleteCloudRecordingInputSchema = z.object({
  account: z.string().describe("Name of the Zoom account"),
  meetingId: z.string().describe("Meeting UUID or numeric ID"),
  action: z
    .enum(["trash", "delete"])
    .describe('"trash" moves to 30-day trash bin. "delete" permanently removes.'),
  recordingId: z
    .string()
    .optional()
    .describe(
      "Specific recording file ID to delete. If omitted, deletes all recording files for the meeting."
    ),
});

export type DeleteCloudRecordingInput = z.infer<typeof deleteCloudRecordingInputSchema>;

export const deleteCloudRecordingTool = {
  name: "delete_cloud_recording",
  description:
    "Delete a recording from Zoom cloud. Can move to trash (recoverable for 30 days) or permanently delete.",
  inputSchema: deleteCloudRecordingInputSchema,
  handler: async (
    input: DeleteCloudRecordingInput,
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

    if (input.recordingId) {
      await zoomClient.deleteRecordingFile(
        account,
        input.meetingId,
        input.recordingId,
        input.action
      );
    } else {
      await zoomClient.deleteRecording(account, input.meetingId, input.action);
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: true,
            action: input.action,
            meetingId: input.meetingId,
            recordingId: input.recordingId ?? "all",
            message:
              input.action === "trash"
                ? "Recording moved to trash (recoverable for 30 days)"
                : "Recording permanently deleted",
          }),
        },
      ],
    };
  },
};
