import { randomUUID } from "node:crypto";
import type { ControlCommand, SentCommand } from "@nexus/shared";
import { AGENT_TO_SERVER, CLIENT_EVENTS, FIREBASE_COLLECTIONS, SERVER_TO_AGENT } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { deviceManager } from "./deviceManager.js";
import { logActivity } from "./activityService.js";
import { logger } from "./logger.js";

const PENDING_COMMAND_TTL_MS = 30_000;

export class CommandService {
  /**
   * Validates ownership, persists the command, and forwards it to the agent.
   * Returns the command id or throws if the device is not reachable.
   */
  async dispatch(input: {
    ownerId: string;
    deviceId: string;
    command: ControlCommand;
    description: string;
    activityCategory: "system" | "control" | "files" | "screen" | "clipboard";
    requireOnline?: boolean;
  }): Promise<SentCommand> {
    const { ownerId, deviceId, command } = input;

    const deviceDoc = await db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(deviceId).get();
    if (!deviceDoc.exists) {
      throw new Error("Device not found");
    }
    const deviceData = deviceDoc.data()!;
    if (deviceData.ownerId !== ownerId) {
      throw new Error("You do not own this device");
    }

    const id = randomUUID();
    const sent: SentCommand = {
      id,
      deviceId,
      ownerId,
      command,
      status: "queued",
      requestedAt: Date.now(),
      completedAt: null,
    };

    const delivered = deviceManager.sendToDevice(deviceId, SERVER_TO_AGENT.COMMAND, {
      commandId: id,
      command,
    });

    sent.status = delivered ? "sent" : "failed";
    if (!delivered) {
      if (input.requireOnline) throw new Error("Device is offline");
    }

    await db().collection(FIREBASE_COLLECTIONS.COMMANDS).doc(id).set(sent);

    if (delivered) {
      // Auto-expire commands that never return.
      setTimeout(() => {
        void this.expireIfStale(id, deviceId);
      }, PENDING_COMMAND_TTL_MS);
    }

    await logActivity({
      userId: ownerId,
      deviceId,
      deviceName: (deviceData.name as string | undefined) ?? null,
      category: input.activityCategory,
      action: command.kind,
      description: input.description,
      severity: delivered ? "info" : "warning",
      metadata: { commandId: id },
    });

    deviceManager.pushToOwner(ownerId, CLIENT_EVENTS.COMMAND_STATUS, {
      commandId: id,
      deviceId,
      status: sent.status,
    });

    return sent;
  }

  /** Resolves a command result delivered by the agent. */
  async resolveResult(payload: {
    deviceId: string;
    commandId: string;
    success: boolean;
    error?: string;
    data?: unknown;
  }): Promise<void> {
    const { deviceId, commandId } = payload;
    const ref = db().collection(FIREBASE_COLLECTIONS.COMMANDS).doc(commandId);
    const doc = await ref.get();
    if (!doc.exists) return;
    const sent = doc.data() as SentCommand;

    const status = payload.success ? "completed" : "failed";
    await ref.update({
      status,
      completedAt: Date.now(),
      result: { success: payload.success, error: payload.error, data: payload.data },
    });

    deviceManager.pushToOwner(sent.ownerId, CLIENT_EVENTS.COMMAND_STATUS, {
      commandId,
      deviceId,
      status,
      result: payload.data,
      error: payload.error,
    });
  }

  private async expireIfStale(commandId: string, deviceId: string): Promise<void> {
    const ref = db().collection(FIREBASE_COLLECTIONS.COMMANDS).doc(commandId);
    const doc = await ref.get();
    if (!doc.exists) return;
    const sent = doc.data() as SentCommand;
    if (sent.status === "sent") {
      await ref.update({ status: "cancelled", completedAt: Date.now() });
      deviceManager.pushToOwner(sent.ownerId, CLIENT_EVENTS.COMMAND_STATUS, {
        commandId,
        deviceId,
        status: "cancelled",
        result: null,
      });
      logger.info("Command timed out", { commandId });
    }
  }
}

export const commandService = new CommandService();
