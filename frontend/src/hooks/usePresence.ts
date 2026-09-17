"use client";

import { useEffect, useState } from "react";

/**
 * Keeps an overlay mounted while its exit animation plays.
 * Use `mounted` to gate rendering and `closing` to pick the exit class.
 */
export function usePresence(open: boolean, duration = 200) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [closing, setClosing] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    setClosing(!open);
  }

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), duration);
    return () => clearTimeout(timer);
  }, [closing, duration]);

  return { mounted: open || closing, closing };
}
