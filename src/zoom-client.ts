import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { ZoomAccount } from "./account-manager.js";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

export interface ZoomRecordingFile {
  id: string;
  meeting_id: string;
  recording_start: string;
  recording_end: string;
  file_type: string;
  file_extension: string;
  file_size: number;
  download_url: string;
  status: string;
  recording_type: string;
}

export interface ZoomRecordingMeeting {
  uuid: string;
  id: number;
  account_id: string;
  host_id: string;
  topic: string;
  type: number;
  start_time: string;
  timezone: string;
  duration: number;
  total_size: number;
  recording_count: number;
  recording_files: ZoomRecordingFile[];
}

export interface ZoomListRecordingsResponse {
  from: string;
  to: string;
  page_size: number;
  total_records: number;
  next_page_token: string;
  meetings: ZoomRecordingMeeting[];
}

const BASE_URL = "https://api.zoom.us/v2";
const TOKEN_URL = "https://zoom.us/oauth/token";
const TOKEN_BUFFER_MS = 60_000; // refresh 1 minute before expiry

export class ZoomClient {
  private tokenCache = new Map<string, CachedToken>();

  async getAccessToken(account: ZoomAccount): Promise<string> {
    const cached = this.tokenCache.get(account.name);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.accessToken;
    }

    const credentials = Buffer.from(
      `${account.clientId}:${account.clientSecret}`
    ).toString("base64");

    const url = `${TOKEN_URL}?grant_type=account_credentials&account_id=${encodeURIComponent(account.accountId)}`;

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(
        `Failed to get access token for "${account.name}": ${resp.status} ${body}`
      );
    }

    const data = (await resp.json()) as {
      access_token: string;
      expires_in: number;
    };

    const token: CachedToken = {
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000 - TOKEN_BUFFER_MS,
    };
    this.tokenCache.set(account.name, token);
    return token.accessToken;
  }

  private async apiRequest<T>(
    account: ZoomAccount,
    path: string,
    method: string = "GET"
  ): Promise<T> {
    const token = await this.getAccessToken(account);
    const url = `${BASE_URL}${path}`;

    let retries = 0;
    const maxRetries = 3;

    while (true) {
      const resp = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (resp.status === 429 && retries < maxRetries) {
        retries++;
        const retryAfter = parseInt(resp.headers.get("Retry-After") ?? "2", 10);
        await new Promise((r) => setTimeout(r, retryAfter * 1000));
        continue;
      }

      if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Zoom API error ${resp.status}: ${body}`);
      }

      if (resp.status === 204) {
        return undefined as T;
      }

      return (await resp.json()) as T;
    }
  }

  async listRecordings(
    account: ZoomAccount,
    userId: string = "me",
    from?: string,
    to?: string,
    pageSize?: number,
    nextPageToken?: string
  ): Promise<ZoomListRecordingsResponse> {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (pageSize) params.set("page_size", pageSize.toString());
    if (nextPageToken) params.set("next_page_token", nextPageToken);

    const qs = params.toString();
    const path = `/users/${encodeURIComponent(userId)}/recordings${qs ? `?${qs}` : ""}`;
    return this.apiRequest<ZoomListRecordingsResponse>(account, path);
  }

  async getRecordingDetails(
    account: ZoomAccount,
    meetingId: string
  ): Promise<ZoomRecordingMeeting> {
    const path = `/meetings/${encodeURIComponent(meetingId)}/recordings`;
    return this.apiRequest<ZoomRecordingMeeting>(account, path);
  }

  async downloadFile(
    account: ZoomAccount,
    downloadUrl: string,
    destPath: string
  ): Promise<number> {
    const token = await this.getAccessToken(account);
    const url = `${downloadUrl}?access_token=${token}`;

    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`Download failed: ${resp.status} ${resp.statusText}`);
    }

    const buffer = Buffer.from(await resp.arrayBuffer());
    await mkdir(dirname(destPath), { recursive: true });
    await writeFile(destPath, buffer);
    return buffer.length;
  }

  async deleteRecording(
    account: ZoomAccount,
    meetingId: string,
    action: "trash" | "delete" = "trash"
  ): Promise<void> {
    const path = `/meetings/${encodeURIComponent(meetingId)}/recordings?action=${action}`;
    await this.apiRequest<void>(account, path, "DELETE");
  }

  async deleteRecordingFile(
    account: ZoomAccount,
    meetingId: string,
    recordingId: string,
    action: "trash" | "delete" = "trash"
  ): Promise<void> {
    const path = `/meetings/${encodeURIComponent(meetingId)}/recordings/${encodeURIComponent(recordingId)}?action=${action}`;
    await this.apiRequest<void>(account, path, "DELETE");
  }
}
