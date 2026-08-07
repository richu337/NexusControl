import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DeviceSummary } from "@nexus/shared";
import { api } from "../lib/api";
import { useDeviceStore } from "../stores/deviceStore";

export function useDevicesQuery() {
  return useQuery({
    queryKey: ["devices"],
    queryFn: async () => {
      const data = await api.get<{ devices: DeviceSummary[] }>("/devices");
      useDeviceStore.getState().setDevices(data.devices);
      return data.devices;
    },
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

export function useDevice(deviceId: string | null) {
  return useDeviceStore((s) => (deviceId ? s.devices.find((d) => d.id === deviceId) : undefined));
}

export function useUpdateDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ deviceId, patch }: { deviceId: string; patch: Record<string, unknown> }) =>
      api.patch(`/devices/${deviceId}`, patch),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["devices"] }),
  });
}

export function useUnpairDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string) => api.delete(`/devices/${deviceId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["devices"] });
    },
  });
}
