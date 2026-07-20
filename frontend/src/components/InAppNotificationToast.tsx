"use client";

import React, { useEffect, useState } from "react";

export interface ToastNotificationItem {
  id: string;
  conversation_id: number;
  sender_name: string;
  sender_avatar?: string | null;
  message_preview: string;
  timestamp: string;
  unread_count?: number;
}

interface Props {
  notification: ToastNotificationItem | null;
  onOpenConversation: (conversationId: number) => void;
  onClose: () => void;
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
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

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

export const InAppNotificationToast: React.FC<Props> = ({
  notification,
  onOpenConversation,
  onClose,
}) => {
  const [visible, setVisible] = useState(false);
  const playedNotificationIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (notification) {
      setVisible(true);

      if (!playedNotificationIdsRef.current.has(notification.id)) {
        playedNotificationIdsRef.current.add(notification.id);
        playNotificationChime();

        if ("vibrate" in navigator) {
          try {
            navigator.vibrate([100, 50, 100]);
          } catch (e) {}
        }
      }

      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(onClose, 300);
      }, 6000);

      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [notification, onClose]);

  if (!notification) return null;

  return (
    <div
      className={`fixed top-4 right-4 z-50 max-w-sm w-full transition-all duration-300 transform ${
        visible ? "translate-y-0 opacity-100 scale-100" : "-translate-y-4 opacity-0 scale-95"
      }`}
    >
      <div
        onClick={() => {
          onOpenConversation(notification.conversation_id);
          onClose();
        }}
        className="bg-slate-900/95 backdrop-blur-md border border-indigo-500/30 text-white rounded-2xl p-3.5 shadow-2xl hover:shadow-indigo-500/20 hover:border-indigo-500/50 transition-all cursor-pointer group flex items-start space-x-3.5"
      >
        {/* Sender Avatar */}
        <div className="relative flex-shrink-0">
          {notification.sender_avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={notification.sender_avatar}
              alt={notification.sender_name}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-500/40 group-hover:ring-indigo-400"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white shadow-inner text-sm">
              {notification.sender_name ? notification.sender_name.charAt(0).toUpperCase() : "U"}
            </div>
          )}
          {notification.unread_count && notification.unread_count > 1 ? (
            <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-extrabold rounded-full h-5 min-w-[20px] px-1 flex items-center justify-center border-2 border-slate-900 shadow">
              {notification.unread_count}
            </span>
          ) : null}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between space-x-2">
            <h4 className="text-sm font-semibold text-slate-100 truncate group-hover:text-indigo-300 transition-colors">
              {notification.sender_name}
            </h4>
            <span className="text-[11px] text-slate-400 flex-shrink-0">Just now</span>
          </div>
          <p className="text-xs text-slate-300 mt-0.5 line-clamp-2 leading-relaxed font-normal">
            {notification.message_preview}
          </p>
          <div className="mt-1.5 flex items-center text-[11px] text-indigo-400 font-medium space-x-1">
            <span>Tap to open chat</span>
            <svg className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </div>

        {/* Close Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setVisible(false);
            setTimeout(onClose, 300);
          }}
          className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800 transition-colors flex-shrink-0"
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
