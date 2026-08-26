"use client";

import React, { useRef } from "react";
import {
  PaperPlaneTilt,
  Paperclip,
  Smiley,
  Microphone,
  Camera,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const emojiList = ["😀", "😂", "😍", "👍", "🔥", "🎉", "❤️", "😮", "🙏", "❌"];

export type ChatComposerProps = {
  chatInput: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: (e?: React.FormEvent) => void;
  onFileAttach: () => void;
  onCameraOpen: () => void;
  isRecording: boolean;
  onToggleRecording: () => void;
  showEmojiPicker: boolean;
  onToggleEmojiPicker: () => void;
  onEmojiSelect: (emoji: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
};

export function ChatComposer({
  chatInput,
  onInputChange,
  onSend,
  onFileAttach,
  onCameraOpen,
  isRecording,
  onToggleRecording,
  showEmojiPicker,
  onToggleEmojiPicker,
  onEmojiSelect,
  textareaRef,
  fileInputRef,
  onFileInputChange,
  scrollToBottom,
}: ChatComposerProps) {
  return (
    <form className="shrink-0 border-t border-border py-3.5 px-6 max-[821px]:py-2.5 max-[821px]:px-3 bg-surface flex items-end gap-2.5 max-[821px]:gap-2" onSubmit={onSend}>
      <div className="flex-1 flex items-center gap-1 border border-border-strong rounded-[14px] bg-surface-2 px-1.5 py-1 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-soft)] focus-within:bg-surface">
        <input type="file" ref={fileInputRef} className="hidden" onChange={onFileInputChange} />
        <button type="button" className="h-[40px] w-[40px] max-[821px]:h-[44px] max-[821px]:w-[44px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" onClick={onFileAttach} title="Attach file">
          <Paperclip size={18} />
        </button>
        <button type="button" className="h-[40px] w-[40px] max-[821px]:h-[44px] max-[821px]:w-[44px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" onClick={onCameraOpen} title="Take photo">
          <Camera size={18} />
        </button>
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder="Type your message…"
          aria-label="Message text"
          value={chatInput}
          onChange={(e) => {
            onInputChange(e);
            const ta = e.target;
            ta.style.height = "auto";
            ta.style.height = Math.min(ta.scrollHeight, 110) + "px";
          }}
          onFocus={() => scrollToBottom("smooth")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend(e as unknown as React.FormEvent);
            }
          }}
          className="flex-1 border-none bg-transparent resize-none py-2 px-1.5 text-[13.5px] leading-[1.4] max-h-[110px] outline-none"
        />
        <div className="relative">
          <button type="button" className="h-[40px] w-[40px] max-[821px]:h-[44px] max-[821px]:w-[44px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" aria-label="Insert emoji" onClick={onToggleEmojiPicker}>
            <Smiley size={18} />
          </button>
          {showEmojiPicker && (
            <div data-emoji-picker className="absolute bottom-[calc(100%+8px)] left-1.5 bg-surface border border-border rounded-[14px] shadow-md p-2 flex gap-1 flex-wrap w-[min(220px,calc(100vw-40px))] z-30">
              {emojiList.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onEmojiSelect(emoji)}
                  className="w-[34px] h-[34px] rounded-[8px] flex items-center justify-center text-[15px] transition-transform hover:bg-surface-2 hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className={cn("h-[40px] w-[40px] max-[821px]:h-[44px] max-[821px]:w-[44px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text", isRecording && "text-danger bg-danger-soft animate-[pulse_1s_infinite]")}
          aria-label={isRecording ? "Stop recording" : "Start voice message recording"}
          onClick={onToggleRecording}
        >
          <Microphone size={18} />
        </button>
      </div>
      <button type="submit" className="w-[44px] h-[44px] rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 border-none cursor-pointer shadow-[0_2px_10px_rgba(194,65,12,.35)] transition-[background,transform] hover:bg-primary-hover hover:-translate-y-px disabled:opacity-50 disabled:pointer-events-none" title="Send">
        <PaperPlaneTilt size={16} />
      </button>
    </form>
  );
}
