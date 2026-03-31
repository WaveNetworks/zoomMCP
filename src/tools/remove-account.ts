import { z } from "zod";
import type { AccountManager } from "../account-manager.js";

export const removeAccountInputSchema = z.object({
  name: z.string().describe("Name of the Zoom account to remove"),
});

export type RemoveAccountInput = z.infer<typeof removeAccountInputSchema>;

export const removeAccountTool = {
  name: "remove_account",
  description:
    "Remove a Zoom account from the configuration. Local downloaded files are NOT deleted.",
  inputSchema: removeAccountInputSchema,
  handler: async (input: RemoveAccountInput, accountManager: AccountManager) => {
    try {
      await accountManager.removeAccount(input.name);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ success: false, error: msg }) },
        ],
        isError: true,
      };
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: true,
            message: `Account "${input.name}" removed. Local files were not deleted.`,
          }),
        },
      ],
    };
  },
};
