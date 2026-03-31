import { readdir, stat, rename, mkdir } from "node:fs/promises";
import { join, resolve, relative, sep } from "node:path";

export interface FileEntry {
  name: string;
  path: string;
  size: number;
  modifiedAt: string;
  isDirectory: boolean;
}

export class FileManager {
  constructor(private baseDir: string) {}

  private ensureWithinBase(targetPath: string): string {
    const resolved = resolve(this.baseDir, targetPath);
    const rel = relative(this.baseDir, resolved);
    if (rel.startsWith("..") || rel.startsWith(sep + sep)) {
      throw new Error("Path is outside the download directory");
    }
    return resolved;
  }

  async listFiles(
    subPath: string = "",
    recursive: boolean = false
  ): Promise<FileEntry[]> {
    const dir = this.ensureWithinBase(subPath);
    return this.scanDir(dir, recursive);
  }

  private async scanDir(
    dir: string,
    recursive: boolean
  ): Promise<FileEntry[]> {
    const entries: FileEntry[] = [];

    let items: string[];
    try {
      items = await readdir(dir);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw err;
    }

    for (const name of items) {
      const fullPath = join(dir, name);
      const st = await stat(fullPath);
      const entry: FileEntry = {
        name,
        path: relative(this.baseDir, fullPath),
        size: st.size,
        modifiedAt: st.mtime.toISOString(),
        isDirectory: st.isDirectory(),
      };
      entries.push(entry);

      if (recursive && st.isDirectory()) {
        const children = await this.scanDir(fullPath, true);
        entries.push(...children);
      }
    }

    return entries;
  }

  async moveFile(sourcePath: string, destPath: string): Promise<{ from: string; to: string }> {
    const src = this.ensureWithinBase(sourcePath);
    const dst = this.ensureWithinBase(destPath);
    await mkdir(join(dst, ".."), { recursive: true });
    await rename(src, dst);
    return {
      from: relative(this.baseDir, src),
      to: relative(this.baseDir, dst),
    };
  }

  async getDirectorySize(subPath: string = ""): Promise<number> {
    const dir = this.ensureWithinBase(subPath);
    return this.calcSize(dir);
  }

  private async calcSize(dir: string): Promise<number> {
    let total = 0;
    let items: string[];
    try {
      items = await readdir(dir);
    } catch {
      return 0;
    }
    for (const name of items) {
      const fullPath = join(dir, name);
      const st = await stat(fullPath);
      if (st.isDirectory()) {
        total += await this.calcSize(fullPath);
      } else {
        total += st.size;
      }
    }
    return total;
  }

  sanitizeFilename(name: string): string {
    return name
      .replace(/[<>:"/\\|?*]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .substring(0, 200);
  }
}
