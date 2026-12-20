/** Kinds of event in an asset's history (CLAUDE.md, History). Client-safe. */
export const EVENT_TYPES = ["register", "assign", "move", "verify", "maintain"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
