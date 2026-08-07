export interface DriveEntry {
  letter: string;
  label: string;
  type: "fixed" | "removable" | "network" | "optical" | "ram";
  totalBytes: number;
  freeBytes: number;
}

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  sizeBytes: number | null;
  modifiedAt: number | null;
  extension: string | null;
}

export interface FileListResult {
  drives: DriveEntry[];
  path: string | null;
  entries: FileEntry[];
  parent: string | null;
}

export interface FileOperationResult {
  success: boolean;
  error?: string;
  path?: string;
}

export interface FileTransferItem {
  id: string;
  deviceId: string;
  ownerId: string;
  direction: "upload" | "download";
  name: string;
  remotePath: string;
  localPath: string | null;
  sizeBytes: number;
  transferredBytes: number;
  status: "queued" | "transferring" | "completed" | "failed" | "cancelled";
  error: string | null;
  createdAt: number;
  updatedAt: number;
}
