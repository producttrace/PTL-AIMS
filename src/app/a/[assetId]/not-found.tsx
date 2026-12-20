import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PtlMark } from "@/components/ptl-mark";
import { Button } from "@/components/ui/button";

export default function AssetScanNotFound() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 space-y-6 px-4 py-6 md:py-10">
      <PtlMark withName />
      <EmptyState
        icon={SearchX}
        action={
          <Button asChild variant="outline" size="lg" className="h-11">
            <Link href="/">Go to PTL AIMS</Link>
          </Button>
        }
      >
        We couldn&apos;t find an asset with that ID. Check the code on the label and try again.
      </EmptyState>
    </main>
  );
}
