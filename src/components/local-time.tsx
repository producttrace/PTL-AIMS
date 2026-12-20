"use client";

import { useSyncExternalStore } from "react";

type Props = {
  /** ISO timestamp (UTC). */
  value: string;
  /** "date" for 20 Dec 2026, "datetime" to add the time. */
  format?: "date" | "datetime";
  className?: string;
};

const subscribe = () => () => {};

/**
 * Shows a UTC timestamp in the viewer's own timezone (CLAUDE.md, Conventions).
 * The server cannot know that timezone, so it renders UTC and the browser
 * swaps in local time on hydration.
 */
export function LocalTime({ value, format = "datetime", className }: Props) {
  const date = new Date(value);
  const options: Intl.DateTimeFormatOptions =
    format === "date"
      ? { day: "numeric", month: "short", year: "numeric" }
      : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" };

  const text = useSyncExternalStore(
    subscribe,
    () => new Intl.DateTimeFormat(undefined, options).format(date),
    () => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(date) + (format === "datetime" ? " UTC" : ""),
  );

  return (
    <time dateTime={value} className={className} title={date.toISOString()}>
      {text}
    </time>
  );
}
