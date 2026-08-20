"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { X } from "@/components/icons";
import { useAppContext } from "@/contexts/AppContext";

function ZoomedDpModal() {
  const { zoomedDp, setZoomedDp } = useAppContext();
  if (!zoomedDp) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[hsl(var(--overlay)/0.6)] backdrop-blur-md p-4 animate-fade"
      onClick={() => setZoomedDp(null)}
    >
      <div
        className="relative bg-white/5 border border-white/10 rounded-[14px] p-3 shadow-[var(--shadow-soft)] max-w-sm md:max-w-md w-full overflow-hidden animate-scale-up flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 h-9 w-9 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full cursor-pointer p-0"
          onClick={() => setZoomedDp(null)}
          aria-label="Close zoomed avatar"
        >
          <X className="h-4 w-4" />
        </Button>

        <div className="w-full aspect-square rounded-[14px] overflow-hidden bg-black/40 border border-white/5 shadow-inner">
          <img
            src={zoomedDp.url}
            alt={zoomedDp.name}
            className="w-full h-full object-cover select-none animate-scale-up"
          />
        </div>

        <div className="mt-3 text-center w-full px-2">
          <p className="font-bold text-sm text-white truncate">{zoomedDp.name}</p>
          <p className="text-xs text-white/50 mt-0.5">Profile Photo</p>
        </div>
      </div>
    </div>
  );
}

export default React.memo(ZoomedDpModal);
