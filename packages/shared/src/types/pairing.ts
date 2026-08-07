export type PairingStatus = "pending" | "approved" | "rejected" | "expired" | "timeout";

export interface PairRequest {
  id: string;
  ownerId: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  status: PairingStatus;
  method: "qr" | "code";
  code: string | null;
  createdAt: number;
  expiresAt: number;
  respondedAt: number | null;
  approvedBy: string | null;
}

export interface PairResponse {
  approved: boolean;
  requestId: string;
}
