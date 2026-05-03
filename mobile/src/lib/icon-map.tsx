"use client";

import { Activity, RotateCw, TerminalSquare, type LucideIcon } from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  activity: Activity,
  "rotate-cw": RotateCw,
};

export function resolveIcon(name: string): LucideIcon {
  return iconMap[name] ?? TerminalSquare;
}
