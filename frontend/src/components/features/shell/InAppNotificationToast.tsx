"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useChatContext } from "@/contexts/ChatContext";
import { useNotificationStore, handleCloseToast } from "@/stores/notificationStore";

export interface ToastNotificationItem {
  id: string;
  conversation_id: number;
  sender_name: string;
  sender_avatar?: string | null;
  message_preview: string;
  timestamp: string;
  unread_count?: number;
}

export const playNotificationChime = () => {
  try {
    if (typeof window === "undefined") return;
    const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (err) {
    // Ignore audio context autoplay restriction errors
  }
};

export const InAppNotificationToast: React.FC = () => {
  const activeToast = useNotificationStore((s) => s.activeToast);
  const { setSelectedConversation } = useChatContext();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const playedNotificationIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (activeToast) {
      setVisible(true);

      if (!playedNotificationIdsRef.current.has(activeToast.id)) {
        playedNotificationIdsRef.current.add(activeToast.id);
        playNotificationChime();

        if ("vibrate" in navigator) {
          try {
            navigator.vibrate([100, 50, 100]);
          } catch (e) {}
        }
      }

      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(handleCloseToast, 300);
      }, 6000);

      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [activeToast, handleCloseToast]);

  if (!activeToast) return null;

  return (
    <div
      className={`fixed top-4 right-4 z-50 max-w-sm w-full transition-all duration-300 transform ${
        visible ? "translate-y-0 opacity-100 scale-100" : "-translate-y-4 opacity-0 scale-95"
      }`}
    >
      <div
        onClick={() => {
          setSelectedConversation(activeToast.conversation_id);
          router.push("/chat");
          handleCloseToast();
        }}
        className="bg-card border border-border text-foreground rounded-[14px] p-3.5 shadow-[var(--shadow-soft)] hover:border-primary/40 hover:shadow-card transition-all cursor-pointer group flex items-start space-x-3.5"
      >
        <div className="relative flex-shrink-0">
          {activeToast.sender_avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeToast.sender_avatar}
              alt={activeToast.sender_name}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-primary/40 group-hover:ring-primary"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center font-bold text-white shadow-inner text-sm">
              {activeToast.sender_name ? activeToast.sender_name.charAt(0).toUpperCase() : "U"}
            </div>
          )}
          {activeToast.unread_count && activeToast.unread_count > 1 ? (
            <span className="absolute -top-1 -right-1 bg-[hsl(var(--primary))] text-white text-xs font-extrabold rounded-full h-5 min-w-[20px] px-1 flex items-center justify-center border-2 border-card shadow">
              {activeToast.unread_count}
            </span>
          ) : null}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <h4 className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
              {activeToast.sender_name}
            </h4>
            <span className="text-xs text-muted-foreground flex-shrink-0">Just now</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed font-normal">
            {activeToast.message_preview}
          </p>
          <div className="mt-1.5 flex items-center text-xs text-primary font-medium space-x-1">
            <span>Tap to open chat</span>
            <svg className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setVisible(false);
            setTimeout(handleCloseToast, 300);
          }}
          className="text-muted-foreground hover:text-foreground p-1 rounded-[10px] hover:bg-muted transition-colors flex-shrink-0"
          aria-label="Dismiss notification"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};
