"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2, Paperclip, MessageSquare } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatToLocaleTimeString } from "@/utils/timezone";
import { API_URL } from "@/app/admin/lib/admin-types";
import type { AdminRequest, ConversationRecord, MessageRecord } from "@/app/admin/lib/admin-types";

export function ConversationsTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);

  const loadConversations = useCallback(async () => {
    try {
      const res = await adminRequest<{ conversations: ConversationRecord[] }>("/admin/conversations");
      setConversations(res.conversations);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadConversations();
    };
    void initialize();
  }, [loadConversations]);

  const selectConversation = async (cId: number) => {
    setActiveChatId(cId);
    try {
      const res = await adminRequest<{ messages: MessageRecord[] }>(`/admin/conversations/${cId}/messages`);
      setMessages(res.messages);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteMessage = async (msgId: number) => {
    const run = async () => {
      try {
        await adminRequest(`/admin/conversations/message/${msgId}`, "DELETE");
        toast.success("Message deleted successfully");
        selectConversation(activeChatId!);
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Flag and delete this message?", {
      description: "The message will be hidden from the conversation.",
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  const recoverMessage = async (msgId: number) => {
    try {
      await adminRequest(`/admin/conversations/message/${msgId}/recover`, "POST");
      toast.success("Message recovered successfully");
      selectConversation(activeChatId!);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteConversation = async (cId: number) => {
    const run = async () => {
      try {
        await adminRequest(`/admin/conversations/${cId}`, "DELETE");
        toast.success("Conversation deleted successfully");
        if (activeChatId === cId) {
          setActiveChatId(null);
          setMessages([]);
        }
        loadConversations();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete this conversation?", {
      description: "The entire conversation and all its messages will be permanently deleted.",
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  return (
    <div className="space-y-5 animate-enter">
      <div>
        <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Audit log</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Conversation & Message Auditer</h2>
        <p className="text-xs text-muted-foreground mt-1">Audit chat history, flag illegal content, and recover deleted messages</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* Left Side: Conversations */}
        <Card className="lg:col-span-1 rounded-[14px] border-border shadow-sm p-4 bg-surface h-[65vh] flex flex-col min-h-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 px-1">Chats</h3>
          <div className="space-y-2 flex-1 overflow-y-auto pr-1">
            {conversations.map(c => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={`p-3 rounded-[14px] border text-xs font-medium cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                  activeChatId === c.id
                    ? "bg-primary/[0.09] border-primary/[0.25] text-primary font-bold"
                    : "border-border hover:bg-muted text-foreground"
                }`}
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate block font-semibold">{c.participant_1}</span>
                  <span className="text-xs text-muted-foreground shrink-0">vs</span>
                </div>
                <div className="truncate font-semibold">{c.participant_2}</div>
                <div className="flex justify-between items-center pt-1.5 border-t border-border mt-1">
                  <Badge variant="secondary" className="text-xs bg-muted font-bold tracking-wide">{c.message_count} messages</Badge>
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-[10px] cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" aria-label="Delete conversation" onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }} title="Delete Conversation">
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right Side: Message Logs */}
        <Card className="lg:col-span-2 rounded-[14px] border-border shadow-sm p-5 bg-surface h-[65vh] flex flex-col min-h-0">
          {activeChatId ? (
            <>
              <div className="flex justify-between items-center border-b border-border pb-3 mb-4">
                <h3 className="text-sm font-bold text-foreground">Message Logs Auditer</h3>
                <Button variant="outline" size="sm" className="rounded-[10px] bg-surface cursor-pointer" onClick={() => selectConversation(activeChatId)}>
                  <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-[14px] border text-xs leading-relaxed max-w-[85%] ${
                      msg.is_deleted
                        ? "border-[hsl(var(--destructive)/0.2)] bg-[hsl(var(--destructive)/0.06)] text-[hsl(var(--destructive)/0.85)] italic"
                        : "border-border bg-muted/30 text-foreground"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-4 text-xs text-muted-foreground font-bold mb-1 uppercase tracking-wide">
                      <span>Sender ID: {msg.sender_id}</span>
                      <span>{formatToLocaleTimeString(msg.created_at)}</span>
                    </div>
                    <p className="text-xs whitespace-pre-wrap">{msg.content}</p>
                    
                    {msg.file_url && (
                      <div className="mt-2 p-1.5 rounded-[10px] bg-surface border border-border flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <a href={`${API_URL}${msg.file_url}`} target="_blank" className="text-xs text-primary font-bold hover:underline truncate">{msg.file_url.split("/").pop()}</a>
                      </div>
                    )}

                    {msg.is_deleted ? (
                      <div className="mt-2.5 pt-2 border-t border-[hsl(var(--destructive)/0.15)] flex justify-between items-center gap-2">
                        <span className="text-xs text-[hsl(var(--destructive))] font-semibold truncate max-w-[200px]" title={msg.deleted_content}>Original: {msg.deleted_content}</span>
                        <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-success border-success/[0.3] hover:bg-success/[0.1] h-9 px-2.5 bg-surface cursor-pointer" onClick={() => recoverMessage(msg.id)}>
                          Recover
                        </Button>
                      </div>
                    ) : (
                      <div className="mt-2 pt-2 border-t border-border/50 flex justify-end">
                        <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-[hsl(var(--destructive))] border-[hsl(var(--destructive)/0.25)] hover:bg-[hsl(var(--destructive)/0.08)] h-9 px-2.5 bg-surface cursor-pointer" onClick={() => deleteMessage(msg.id)}>
                          Flag & Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center text-muted-foreground py-36 my-auto text-xs">
              <MessageSquare className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              Select a conversation to load the message audit logs
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}
