import { z } from "zod";
import type { AccountManager } from "../account-manager.js";
import type { ZoomClient } from "../zoom-client.js";

export const addAccountInputSchema = z.object({
  name: z.string().describe("Friendly name for this Zoom account"),
  accountId: z.string().describe("Zoom Account ID"),
  clientId: z.string().describe("S2S OAuth Client ID"),
  clientSecret: z.string().describe("S2S OAuth Client Secret"),
});

export type AddAccountInput = z.infer<typeof addAccountInputSchema>;

export const addAccountTool = {
  name: "add_account",
  description:
    "Add a new Zoom account. Validates credentials by attempting authentication before saving.",
  inputSchema: addAccountInputSchema,
  handler: async (
    input: AddAccountInput,
    accountManager: AccountManager,
    zoomClient: ZoomClient
  ) => {
    const account = {
      name: input.name,
      accountId: input.accountId,
      clientId: input.clientId,
      clientSecret: input.clientSecret,
    };

    // Validate credentials by attempting token fetch
    try {
      await zoomClient.getAccessToken(account);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `Credential validation failed: ${msg}`,
            }),
          },
        ],
        isError: true,
      };
    }

    try {
      await accountManager.addAccount(account);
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
            message: `Account "${input.name}" added successfully`,
            accountId: input.accountId,
          }),
        },
      ],
    };
  },
};
