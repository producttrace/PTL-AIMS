"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CameraOff, CircleAlert, QrCode, ScanLine } from "lucide-react";
import type { Html5Qrcode } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { assetIdFromScan, assetScanPath } from "@/lib/scan-url";

type Status =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "scanning"; notice?: string }
  | { kind: "found"; assetId: string }
  | { kind: "error"; reason: "insecure" | "denied" | "no-camera" | "other"; detail?: string };

const ERROR_TEXT: Record<Extract<Status, { kind: "error" }>["reason"], string> = {
  insecure:
    "The camera only works over a secure connection (https, or localhost on this computer). Open the app over https, or look the asset up by ID below.",
  denied: "Camera access was blocked. Allow the camera for this site in your browser settings, then try again.",
  "no-camera": "No camera was found on this device. Look the asset up by ID below.",
  other: "The camera could not start.",
};

/**
 * Camera scanner for asset labels (DESIGN.md, Scanner screen: Button,
 * Skeleton and plain Tailwind only). The camera starts only when asked, after
 * we have said why we need it. A decoded label is read with assetIdFromScan
 * and opened in-app; the scanned URL itself is never followed.
 */
export function QrScanner() {
  const regionId = `qr-region-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  useEffect(() => () => void stopScanner(scannerRef.current), []);

  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus({ kind: "error", reason: "insecure" });
      return;
    }
    setStatus({ kind: "starting" });
    handledRef.current = false;
    try {
      // Loaded on demand so the decoder stays out of every other page's bundle.
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      await stopScanner(scannerRef.current);
      const scanner = new Html5Qrcode(regionId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          aspectRatio: 1,
          qrbox: (w, h) => {
            const side = Math.max(160, Math.floor(Math.min(w, h) * 0.7));
            return { width: side, height: side };
          },
        },
        (decoded) => {
          if (handledRef.current) return;
          const assetId = assetIdFromScan(decoded);
          if (!assetId) {
            setStatus({ kind: "scanning", notice: "That QR code is not a PTL asset label." });
            return;
          }
          handledRef.current = true;
          setStatus({ kind: "found", assetId });
          navigator.vibrate?.(60);
          void stopScanner(scanner).finally(() => router.push(assetScanPath(assetId)));
        },
        () => {
          // Called for every frame without a code: nothing to do.
        },
      );
      setStatus({ kind: "scanning" });
    } catch (error) {
      const text = String(error instanceof Error ? `${error.name} ${error.message}` : error);
      const reason = /NotAllowed|Permission/i.test(text) ? "denied" : /NotFound|Requested device not found|OverconstrainedError/i.test(text) ? "no-camera" : "other";
      setStatus({ kind: "error", reason, detail: reason === "other" ? text.slice(0, 160) : undefined });
    }
  }

  async function stop() {
    await stopScanner(scannerRef.current);
    scannerRef.current = null;
    setStatus({ kind: "idle" });
  }

  const live = status.kind === "starting" || status.kind === "scanning" || status.kind === "found";

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-muted">
        {/* html5-qrcode draws its video into this element. */}
        <div id={regionId} className="size-full [&_video]:size-full! [&_video]:object-cover" />
        {!live ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-background">
              {status.kind === "error" ? (
                <CameraOff className="size-6 text-muted-foreground" aria-hidden />
              ) : (
                <QrCode className="size-6 text-muted-foreground" aria-hidden />
              )}
            </span>
            {status.kind === "error" ? (
              <p role="alert" className="max-w-xs text-sm">
                {ERROR_TEXT[status.reason]}
                {status.detail ? <span className="mt-1 block font-mono text-xs text-muted-foreground">{status.detail}</span> : null}
              </p>
            ) : (
              <p className="max-w-xs text-sm text-muted-foreground">
                We use the camera only to read the QR label. Nothing is recorded or uploaded. Your browser will ask for permission.
              </p>
            )}
          </div>
        ) : null}
        {status.kind === "found" ? (
          <div className="absolute inset-x-3 bottom-3 rounded-md bg-background/95 px-3 py-2 text-center text-sm font-medium shadow-sm" role="status">
            Found <span className="font-mono">{status.assetId}</span>, opening…
          </div>
        ) : null}
        {status.kind === "scanning" && status.notice ? (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-2 rounded-md bg-background/95 px-3 py-2 text-sm shadow-sm" role="status">
            <CircleAlert className="size-4 shrink-0 text-state-caution" aria-hidden /> {status.notice}
          </div>
        ) : null}
      </div>

      {live ? (
        <Button type="button" variant="outline" size="lg" className="h-12 w-full" onClick={stop} disabled={status.kind === "found"}>
          <CameraOff /> Stop camera
        </Button>
      ) : (
        <Button type="button" size="lg" className="h-12 w-full" onClick={start}>
          {status.kind === "error" ? <Camera /> : <ScanLine />} {status.kind === "error" ? "Try the camera again" : "Start camera"}
        </Button>
      )}
    </div>
  );
}

async function stopScanner(scanner: Html5Qrcode | null) {
  if (!scanner) return;
  try {
    if (scanner.isScanning) await scanner.stop();
    scanner.clear();
  } catch {
    // Already stopped.
  }
}
