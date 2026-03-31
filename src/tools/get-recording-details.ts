import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient } from "../zoom-client.js";

export const getRecordingDetailsInputSchema = z.object({
  account: z.string().describe("Name of the Zoom account"),
  meetingId: z.string().describe("Meeting UUID or numeric ID"),
});

export type GetRecordingDetailsInput = z.infer<typeof getRecordingDetailsInputSchema>;

export const getRecordingDetailsTool = {
  name: "get_recording_details",
  description:
    "Get detailed information about a specific meeting's recordings, including all file types and sizes.",
  inputSchema: getRecordingDetailsInputSchema,
  handler: async (
    input: GetRecordingDetailsInput,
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

    const recording = await zoomClient.getRecordingDetails(account, input.meetingId);

    const files = (recording.recording_files ?? []).map((f) => ({
      id: f.id,
      fileType: f.file_type,
      fileExtension: f.file_extension,
      fileSize: f.file_size,
      recordingType: f.recording_type,
      recordingStart: f.recording_start,
      recordingEnd: f.recording_end,
      status: f.status,
    }));

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              meetingId: recording.uuid,
              numericId: recording.id,
              topic: recording.topic,
              startTime: recording.start_time,
              duration: recording.duration,
              totalSize: recording.total_size,
              files,
            },
            null,
            2
          ),
        },
      ],
    };
  },
};
