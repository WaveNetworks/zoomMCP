import { z } from "zod";
import type { AccountManager } from "../account-manager.js";

export const listAccountsTool = {
  name: "list_accounts",
  description: "List all configured Zoom accounts (names and account IDs only, no secrets)",
  inputSchema: z.object({}),
  handler: async (_input: Record<string, never>, accountManager: AccountManager) => {
    const accounts = accountManager.listAccounts();
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ accounts, count: accounts.length }, null, 2),
        },
      ],
    };
  },
};
