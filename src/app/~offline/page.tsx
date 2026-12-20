import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { PtlMark } from "@/components/ptl-mark";

export const metadata: Metadata = { title: "Offline" };

/** Shown by the service worker when a page is requested without a connection. */
export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <PtlMark />
      <WifiOff className="size-8 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">You&apos;re offline</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Asset profiles need a connection so you always see the latest, verified record. Reconnect
        and try again.
      </p>
    </main>
  );
}
