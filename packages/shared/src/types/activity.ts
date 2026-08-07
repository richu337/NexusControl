export type ActivityCategory =
  | "system"
  | "control"
  | "files"
  | "screen"
  | "clipboard"
  | "auth"
  | "pairing"
  | "settings";

export type ActivitySeverity = "info" | "success" | "warning" | "danger";

export interface ActivityEntry {
  id: string;
  userId: string;
  deviceId: string | null;
  deviceName: string | null;
  category: ActivityCategory;
  action: string;
  description: string;
  severity: ActivitySeverity;
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface ActivityQuery {
  deviceId?: string;
  category?: ActivityCategory;
  search?: string;
  from?: number;
  to?: number;
  limit?: number;
  cursor?: string;
}
