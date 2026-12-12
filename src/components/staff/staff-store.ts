"use client";

import type { StaffMember } from "@/lib/staff-types";

// "Siz kimsiniz?" seçimi bu cihazda hatırlanır.
const KEY = "canliraf:calisan";
const listeners = new Set<() => void>();
let cache: StaffMember | null | undefined;

function read(): StaffMember | null {
  if (cache !== undefined) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as StaffMember | null;
    cache = v && typeof v.id === "string" && typeof v.branch_id === "string" ? v : null;
  } catch {
    cache = null;
  }
  return cache;
}

export const staffStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: read,
  serverSnapshot: () => undefined as StaffMember | null | undefined,
  set(member: StaffMember | null) {
    cache = member;
    try {
      if (member) localStorage.setItem(KEY, JSON.stringify(member));
      else localStorage.removeItem(KEY);
    } catch {
      // yoksay
    }
    listeners.forEach((l) => l());
  },
};
