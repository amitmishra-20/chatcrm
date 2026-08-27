"use client";

import React from "react";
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
    <form className="shrink-0 border-t border-border py-3.5 px-6 max-[821px]:py-2.5 max-[821px]:px-3 max-[821px]:pb-[calc(env(safe-area-inset-bottom)+10px)] bg-surface flex items-end gap-2.5 max-[821px]:gap-2" onSubmit={onSend}>
      <div className="flex-1 flex items-center gap-1 border border-border-strong rounded-[14px] bg-surface-2 px-1.5 py-1 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-soft)] focus-within:bg-surface">
        <input type="file" ref={fileInputRef} className="hidden" onChange={onFileInputChange} />
        <button type="button" className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" onClick={onFileAttach} title="Attach file">
          <Paperclip size={18} />
        </button>
        <button type="button" className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" onClick={onCameraOpen} title="Take photo">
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
          <button type="button" className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center text-muted shrink-0 transition-[background,color] hover:bg-surface-3 hover:text-text" aria-label="Insert emoji" onClick={onToggleEmojiPicker}>
            <Smiley size={18} />
          </button>
          {showEmojiPicker && (
            <div className="absolute top-[calc(100%+8px)] left-1.5 bg-surface border border-border rounded-[14px] shadow-md p-2 flex gap-1 flex-wrap w-[min(220px,calc(100vw-40px))] z-30">
              {emojiList.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onEmojiSelect(emoji)}
                  className="w-[30px] h-[30px] rounded-[8px] flex items-center justify-center text-[15px] transition-colors hover:bg-surface-2"
                  onMouseEnter={(e) => { (e.target as HTMLElement).style.transform = "scale(1.25)"; }}
                  onMouseLeave={(e) => { (e.target as HTMLElement).style.transform = "scale(1)"; }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {chatInput.trim() ? (
        <button type="submit" className="w-[50px] h-[50px] max-[821px]:w-[54px] max-[821px]:h-[54px] rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 border-none cursor-pointer shadow-[0_2px_10px_rgba(194,65,12,.35)] transition-[background,transform] hover:bg-primary-hover hover:-translate-y-px" title="Send Message" aria-label="Send message">
          <PaperPlaneTilt size={18} />
        </button>
      ) : (
        <button
          type="button"
          className={cn(
            "w-[50px] h-[50px] max-[821px]:w-[54px] max-[821px]:h-[54px] rounded-full flex items-center justify-center shrink-0 border-none cursor-pointer transition-[background,color,transform]",
            isRecording
              ? "bg-danger text-white shadow-[0_2px_10px_rgba(220,38,38,.3)] animate-[pulse_1s_infinite]"
              : "bg-surface-2 border border-border text-muted hover:bg-surface-3 hover:text-text"
          )}
          onClick={onToggleRecording}
          aria-label={isRecording ? "Stop recording" : "Start voice message recording"}
        >
          <Microphone size={20} />
        </button>
      )}
    </form>
  );
}
