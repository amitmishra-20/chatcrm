"use client";

import React from "react";
import {
  MagnifyingGlass,
  WifiSlash,
  CircleNotch,
  DotsThreeVertical,
  Chats,
  ArrowLeft,
  ChatCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";

export type ChatHeaderProps = {
  peerName: string;
  peerPhoto: string | null | undefined;
  isPeerOnline: boolean;
  hasValidMobile: boolean;
  cleanMobile: string;
  isOnline: boolean;
  isSyncing: boolean;
  onBackToList?: () => void;
  onToggleConversationsSidebar?: () => void;
  onZoomDp?: (url: string, name: string) => void;
  onSearchToggle: () => void;
  onToggleRecords?: () => void;
  searchOpen: boolean;
};

export function ChatHeader({
  peerName,
  peerPhoto,
  isPeerOnline,
  hasValidMobile,
  cleanMobile,
  isOnline,
  isSyncing,
  onBackToList,
  onToggleConversationsSidebar,
  onZoomDp,
  onSearchToggle,
  onToggleRecords,
  searchOpen,
}: ChatHeaderProps) {
  const getImgUrl = (url: string | null | undefined) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return apiUrl(cleanPath);
  };

  return (
    <>
      <div className="h-[70px] shrink-0 border-b border-border px-6 max-[821px]:px-3 flex items-center gap-[13px]">
        {onBackToList && (
          <button
            className="w-[34px] h-[34px] rounded-[10px] hidden max-[821px]:flex items-center justify-center text-muted border border-border bg-surface shrink-0 transition-colors hover:text-primary hover:border-primary-border hover:bg-primary-soft"
            aria-label="Back to conversations"
            onClick={onBackToList}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}

        {onToggleConversationsSidebar && (
          <button
            aria-label="Toggle chats list"
            onClick={onToggleConversationsSidebar}
            title="Toggle Chats List"
            className="w-[38px] h-[38px] rounded-[11px] hidden max-[821px]:flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-2 hover:text-text"
          >
            <Chats size={20} />
          </button>
        )}

        <div className="relative shrink-0">
          <div
            role="button"
            tabIndex={peerPhoto ? 0 : -1}
            aria-label={peerPhoto ? `View ${peerName}'s profile picture` : undefined}
            className={cn(
              "w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 [--tw-ring-color:rgba(194,65,12,.2)]",
              peerPhoto
                ? "cursor-pointer hover:ring-2 animate-fade focus:outline-none focus-visible:ring-2"
                : "bg-[var(--primary)]"
            )}
            onClick={() => {
              if (peerPhoto && onZoomDp) {
                onZoomDp(getImgUrl(peerPhoto), peerName);
              }
            }}
            onKeyDown={(e) => {
              if (peerPhoto && (e.key === "Enter" || e.key === " ") && onZoomDp) {
                e.preventDefault();
                onZoomDp(getImgUrl(peerPhoto), peerName);
              }
            }}
          >
            {peerPhoto ? (
              <img src={getImgUrl(peerPhoto)} alt={peerName} className="h-full w-full object-cover rounded-full" />
            ) : (
              <span>{peerName.charAt(0).toUpperCase()}</span>
            )}
          </div>
          <div
            className={cn(
              "absolute w-[10px] h-[10px] rounded-full border-2 border-surface transition-colors duration-150 right-[-1px] bottom-[-1px]",
              isPeerOnline ? "bg-success" : "bg-muted"
            )}
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col leading-[1.35]">
          <b className="text-[14.5px] font-bold">{peerName}</b>
          <small className="text-[11.5px] text-muted font-semibold flex items-center gap-1.5 mt-0.5">
            {isPeerOnline ? "Online" : "Offline"}
          </small>
        </div>

        <div className="flex min-w-0 items-center gap-1 ml-auto shrink-0">
          <button
            className={cn(
              "w-[38px] h-[38px] rounded-[11px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-2 hover:text-text bg-success-soft text-success border border-[rgba(5,150,105,0.2)] hover:bg-success hover:text-white",
              !hasValidMobile && "opacity-45 pointer-events-none"
            )}
            disabled={!hasValidMobile}
            aria-label={hasValidMobile ? "Continue on WhatsApp" : "WhatsApp number not available"}
            title={hasValidMobile ? "Continue on WhatsApp" : "WhatsApp number not available."}
            onClick={() => {
              if (hasValidMobile) {
                const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(cleanMobile)}`;
                window.open(url, "_blank");
              }
            }}
          >
            <ChatCircle size={20} />
          </button>
          <button
            className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-2 hover:text-text"
            onClick={onSearchToggle}
            aria-label="Search chat history"
            title="Search Chat History"
          >
            <MagnifyingGlass size={20} />
          </button>
          {onToggleRecords && (
            <button
              className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-2 hover:text-text"
              aria-label="More options"
              onClick={onToggleRecords}
              title="Records & actions"
            >
              <DotsThreeVertical size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Offline / Syncing status bar */}
      {!isOnline && (
        <div className="bg-[var(--warning)] text-white text-xs font-semibold py-1 px-3 text-center flex items-center justify-center gap-1.5 shrink-0 select-none animate-fade">
          <WifiSlash size={14} />
          <span>Offline. Showing cached chats.</span>
        </div>
      )}
      {isOnline && isSyncing && (
        <div className="bg-[var(--primary)] text-white text-xs font-semibold py-1 px-3 text-center flex items-center justify-center gap-1.5 shrink-0 select-none animate-fade">
          <CircleNotch size={14} className="animate-spin" />
          <span>Syncing conversations and outbox...</span>
        </div>
      )}
    </>
  );
}
