"use client";

import { create } from "zustand";

export interface ServerTarget {
  id: string;
  name: string;
  baseUrl: string;
  token: string;
}

interface MandatCLIState {
  targets: ServerTarget[];
  activeTargetId: string;
  setActiveTarget: (id: string) => void;
}

const defaultTarget: ServerTarget = {
  id: "local",
  name: "Local Agent",
  baseUrl: process.env.NEXT_PUBLIC_MANDATCLI_BASE_URL ?? "http://localhost:8787",
  token: process.env.NEXT_PUBLIC_MANDATCLI_AUTH_TOKEN ?? "",
};

export const useMandatCLIStore = create<MandatCLIState>((set) => ({
  targets: [defaultTarget],
  activeTargetId: defaultTarget.id,
  setActiveTarget: (id) => set({ activeTargetId: id }),
}));

export function getActiveTarget(state: MandatCLIState): ServerTarget {
  return state.targets.find((item) => item.id === state.activeTargetId) ?? state.targets[0];
}
