import { useCallback, useEffect, useRef } from "react";
import type { ControlCommand, SentCommand } from "@nexus/shared";
import { api } from "../lib/api";
import { emitSocketEvent, onSocketEvent } from "../lib/socket";
import { useDeviceStore } from "../stores/deviceStore";

export interface CommandStatusEvent {
  commandId: string;
  deviceId: string;
  status: SentCommand["status"];
  result?: unknown;
  error?: string;
}

/**
 * Sends control commands to a device and subscribes to live command status.
 */
export function useCommands(deviceId: string | null) {
  const listeners = useRef(new Set<(status: CommandStatusEvent) => void>());

  useEffect(() => {
    if (!deviceId) return;
    const off = onSocketEvent("client:command_status", (raw) => {
      const event = raw as CommandStatusEvent;
      if (event.deviceId !== deviceId) return;
      for (const fn of listeners.current) fn(event);
    });
    return off;
  }, [deviceId]);

  const onCommandStatus = useCallback((fn: (status: CommandStatusEvent) => void) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const dispatch = useCallback(
    async (command: ControlCommand): Promise<SentCommand> => {
      if (!deviceId) throw new Error("No device selected");
      return api.post<SentCommand>("/commands/dispatch", {
        deviceId,
        command,
      });
    },
    [deviceId]
  );

  return { dispatch, onCommandStatus };
}

export function useQuickActions(deviceId: string | null) {
  const { dispatch } = useCommands(deviceId);

  const run = useCallback(
    async (action: "shutdown" | "restart" | "sleep" | "hibernate" | "lock" | "logout") => {
      await dispatch({ kind: "quick_action", action });
    },
    [dispatch]
  );

  return { run };
}

export function useLiveStatus(deviceId: string | null) {
  useEffect(() => {
    if (!deviceId) return;
    const off = onSocketEvent("client:device_status", (raw) => {
      const payload = raw as { deviceId: string; stats?: unknown };
      if (payload.deviceId === deviceId && payload.stats) {
        useDeviceStore.getState().applyStatus(payload as never);
      }
    });
    return off;
  }, [deviceId]);

  const status = useDeviceStore((s) => s.devices.find((d) => d.id === deviceId));
  return status?.stats ?? null;
}

export { useDeviceStore };
export const socketEmit = emitSocketEvent;
