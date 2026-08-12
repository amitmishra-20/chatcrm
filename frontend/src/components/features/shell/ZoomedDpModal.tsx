"use client";

import { Button } from "@/components/ui/button";
import { X } from "@/components/icons";

interface ZoomedDpModalProps {
  dp: { url: string; name: string } | null;
  onClose: () => void;
}

export default function ZoomedDpModal({ dp, onClose }: ZoomedDpModalProps) {
  if (!dp) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(26,29,35,0.6)] backdrop-blur-md p-4 animate-fade"
      onClick={onClose}
    >
      <div
        className="relative bg-white/5 border border-white/10 rounded-[14px] p-3 shadow-[var(--shadow-soft)] max-w-sm md:max-w-md w-full overflow-hidden animate-scale-up flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 h-8 w-8 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full cursor-pointer p-0"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Zoomed Image */}
        <div className="w-full aspect-square rounded-[14px] overflow-hidden bg-black/40 border border-white/5 shadow-inner">
          <img
            src={dp.url}
            alt={dp.name}
            className="w-full h-full object-cover select-none animate-scale-up"
          />
        </div>

        {/* User Title */}
        <div className="mt-3 text-center w-full px-2">
          <p className="font-bold text-sm text-white truncate">{dp.name}</p>
          <p className="text-xs text-white/50 mt-0.5">Profile Photo</p>
        </div>
      </div>
    </div>
  );
}
