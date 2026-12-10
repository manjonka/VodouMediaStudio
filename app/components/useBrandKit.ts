"use client";

import { useEffect, useState } from "react";
import type { BrandKitLite } from "@/lib/brandPrompt";

/**
 * Load the saved brand kit once. Returns null until it resolves (and if none is
 * saved, resolves to an empty kit from /api/brand). Used by the "Use brand kit"
 * toggles in the generators.
 */
export function useBrandKit(): BrandKitLite | null {
  const [brand, setBrand] = useState<BrandKitLite | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/brand");
        const b = res.ok ? (await res.json())?.brand : null;
        if (!cancelled && b) setBrand(b);
      } catch {
        /* best effort */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return brand;
}
