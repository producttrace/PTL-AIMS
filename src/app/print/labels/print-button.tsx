"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ count }: { count: number }) {
  return (
    <Button type="button" size="lg" className="h-11" onClick={() => window.print()} disabled={!count}>
      <Printer /> {count === 1 ? "Print label" : `Print ${count} labels`}
    </Button>
  );
}
