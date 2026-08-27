"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUIStore } from "@/stores/uiStore";

function ZoomedDpModal() {
  const zoomedDp = useUIStore((s) => s.zoomedDp);
  const setZoomedDp = useUIStore((s) => s.setZoomedDp);
  return (
    <Dialog
      open={!!zoomedDp}
      onOpenChange={(open) => {
        if (!open) setZoomedDp(null);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-w-sm md:max-w-md p-3 bg-white/5 border-white/10 rounded-[14px] shadow-[var(--shadow-soft)] flex flex-col items-center gap-0"
      >
        <DialogTitle className="sr-only">{zoomedDp?.name || "Profile Photo"}</DialogTitle>
        {zoomedDp && (
          <>
            <div className="w-full aspect-square rounded-[14px] overflow-hidden bg-black/40 border border-white/5 shadow-inner">
              <img
                src={zoomedDp.url}
                alt={zoomedDp.name}
                className="w-full h-full object-cover select-none"
              />
            </div>
            <div className="mt-3 text-center w-full px-2">
              <p className="font-bold text-sm text-white truncate">{zoomedDp.name}</p>
              <p className="text-xs text-white/50 mt-0.5">Profile Photo</p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default React.memo(ZoomedDpModal);
