import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export interface ZoomAccount {
  name: string;
  accountId: string;
  clientId: string;
  clientSecret: string;
}

export interface Config {
  accounts: ZoomAccount[];
  downloadDir: string;
  defaultPageSize: number;
}

const DEFAULT_CONFIG: Config = {
  accounts: [],
  downloadDir: "/data/recordings",
  defaultPageSize: 30,
};

export class AccountManager {
  private config: Config = { ...DEFAULT_CONFIG };
  private configPath: string;

  constructor() {
    this.configPath =
      process.env.ZOOM_CONFIG_PATH || "/config/accounts.json";
  }

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.configPath, "utf-8");
      const parsed = JSON.parse(raw);
      this.config = {
        accounts: parsed.accounts ?? [],
        downloadDir:
          process.env.DOWNLOAD_DIR ?? parsed.downloadDir ?? DEFAULT_CONFIG.downloadDir,
        defaultPageSize: parsed.defaultPageSize ?? DEFAULT_CONFIG.defaultPageSize,
      };
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") {
        this.config = {
          ...DEFAULT_CONFIG,
          downloadDir: process.env.DOWNLOAD_DIR ?? DEFAULT_CONFIG.downloadDir,
        };
        await this.save();
      } else {
        throw err;
      }
    }
  }

  private async save(): Promise<void> {
    await mkdir(dirname(this.configPath), { recursive: true });
    await writeFile(this.configPath, JSON.stringify(this.config, null, 2), "utf-8");
  }

  getConfig(): Config {
    return this.config;
  }

  getDownloadDir(): string {
    return this.config.downloadDir;
  }

  getDefaultPageSize(): number {
    return this.config.defaultPageSize;
  }

  listAccounts(): Array<{ name: string; accountId: string }> {
    return this.config.accounts.map((a) => ({
      name: a.name,
      accountId: a.accountId,
    }));
  }

  getAccount(name: string): ZoomAccount | undefined {
    return this.config.accounts.find((a) => a.name === name);
  }

  async addAccount(account: ZoomAccount): Promise<void> {
    if (this.config.accounts.some((a) => a.name === account.name)) {
      throw new Error(`Account with name "${account.name}" already exists`);
    }
    this.config.accounts.push(account);
    await this.save();
  }

  async removeAccount(name: string): Promise<void> {
    const idx = this.config.accounts.findIndex((a) => a.name === name);
    if (idx === -1) {
      throw new Error(`Account "${name}" not found`);
    }
    this.config.accounts.splice(idx, 1);
    await this.save();
  }
}
