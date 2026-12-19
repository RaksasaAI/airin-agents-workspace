import type { VaultNoteTypeContract } from "@airin/core/contract";
import type { MessageKey } from "@/lib/i18n";

export const NOTE_TYPE_COLORS: Record<VaultNoteTypeContract, string> = {
  doc: "#34d399",
  meeting: "#f472b6",
  mom: "#fbbf24",
  note: "#60a5fa",
  sop: "#a78bfa",
};

export const NOTE_TYPES: {
  label: MessageKey;
  value: VaultNoteTypeContract;
}[] = [
  { label: "soul.vault.type.note", value: "note" },
  { label: "soul.vault.type.mom", value: "mom" },
  { label: "soul.vault.type.meeting", value: "meeting" },
  { label: "soul.vault.type.doc", value: "doc" },
  { label: "soul.vault.type.sop", value: "sop" },
];

export type VaultViewMode = "split" | "preview" | "edit" | "graph";
