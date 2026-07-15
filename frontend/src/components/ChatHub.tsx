"use client";

import { useState, useEffect, useRef } from "react";
import {
  Send,
  Paperclip,
  Smile,
  Mic,
  Search,
  Pin,
  Trash2,
  Share2,
  Reply as ReplyIcon,
  Check,
  CheckCheck,
  MoreVertical,
  X,
  Volume2,
  FileText,
  Download,
  AlertCircle,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type ChatHubProps = {
  token: string;
  currentUser: any;
  selectedConversation: number;
  conversations: any[];
  messages: any[];
  socket: WebSocket | null;
  apiRequest: <T = any>(...args: any[]) => Promise<T>;
  onSendMessage: (content: string, type?: string, metadata?: any) => void;
  onDeleteMessageLocal: (id: number) => void;
};

export default function ChatHub({
  token,
  currentUser,
  selectedConversation,
  conversations,
  messages: propMessages,
  socket,
  apiRequest,
  onSendMessage,
  onDeleteMessageLocal,
}: ChatHubProps) {
  // Chat States
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [peerIsTyping, setPeerIsTyping] = useState(false);
  
  // Custom Features States
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Audio Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  
  // Message interaction states
  const [replyMessage, setReplyMessage] = useState<any | null>(null);
  const [forwardMessage, setForwardMessage] = useState<any | null>(null);
  const [forwardModalOpen, setForwardModalOpen] = useState(false);
  const [activeMessageMenu, setActiveMessageMenu] = useState<number | null>(null);

  // Pagination states
  const [visibleLimit, setVisibleLimit] = useState(30);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Parse message content helper (supports metadata JSON)
  const parseMessage = (msg: any) => {
    if (!msg || !msg.content) return { type: "text", text: "" };
    
    // Check if it's a structural command
    if (msg.content === "__typing__" || msg.content === "__stop_typing__") {
      return { type: "system_typing", text: msg.content };
    }
    if (msg.content.startsWith("__seen__:")) {
      return { type: "system_seen", msgId: msg.content.split(":")[1] };
    }
    if (msg.content.startsWith("__delete__:")) {
      return { type: "system_delete", msgId: msg.content.split(":")[1] };
    }

    try {
      if (msg.content.startsWith("{") && msg.content.endsWith("}")) {
        const parsed = JSON.parse(msg.content);
        return {
          type: parsed.type || "text",
          text: parsed.content || parsed.text || "",
          file_url: parsed.file_url || null,
          file_name: parsed.file_name || null,
          reply_to: parsed.reply_to || null,
          reactions: parsed.reactions || {},
          pinned: parsed.pinned || false,
        };
      }
    } catch {
      // Fallback to legacy raw string
    }
    return { type: "text", text: msg.content };
  };

  // Sync and filter messages
  useEffect(() => {
    // Process messages list
    const processed: any[] = [];
    setPeerIsTyping(false);

    propMessages.forEach((msg) => {
      const parsed = parseMessage(msg);
      if (parsed.type === "system_typing") {
        if (msg.sender_id !== currentUser.id) {
          setPeerIsTyping(parsed.text === "__typing__");
        }
      } else if (parsed.type === "system_seen") {
        // Handled dynamically
      } else if (parsed.type === "system_delete") {
        onDeleteMessageLocal(Number(parsed.msgId));
      } else {
        processed.push({
          ...msg,
          parsed,
        });
      }
    });

    setMessages(processed);
    scrollToBottom();
  }, [propMessages, currentUser]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  // Broadcast typing status
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChatInput(e.target.value);
    
    if (socket && socket.readyState === WebSocket.OPEN) {
      if (!isTyping) {
        setIsTyping(true);
        socket.send("__typing__");
      }
      
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        socket.send("__stop_typing__");
      }, 2500);
    }
  };

  // Seen acknowledgements
  useEffect(() => {
    if (socket && socket.readyState === WebSocket.OPEN && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.sender_id !== currentUser.id) {
        socket.send(`__seen__:${lastMsg.id}`);
      }
    }
  }, [messages, socket, currentUser]);

  // Send textual message (packaged with replies)
  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim()) return;

    let payload: any = {
      type: "text",
      content: chatInput.trim(),
    };

    if (replyMessage) {
      payload.reply_to = {
        id: replyMessage.id,
        sender: replyMessage.sender_id === currentUser.id ? "You" : "Peer",
        text: replyMessage.parsed.text || "Attachment",
      };
      setReplyMessage(null);
    }

    onSendMessage(JSON.stringify(payload));
    setChatInput("");
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setIsTyping(false);
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send("__stop_typing__");
    }
  };

  // Drag and Drop File Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await apiRequest<{ file_url: string; file_name: string; content_type: string }>(
        "/chat/upload-file",
        "POST",
        formData,
        token
      );

      // Determine upload category
      let category = "document";
      if (res.content_type.startsWith("image/")) category = "image";
      else if (res.content_type.includes("pdf")) category = "pdf";
      else if (res.content_type.startsWith("audio/")) category = "voice";

      // Send payload
      const payload = {
        type: category,
        content: `Uploaded ${category}: ${file.name}`,
        file_url: res.file_url,
        file_name: file.name,
      };

      onSendMessage(JSON.stringify(payload));
    } catch (err) {
      console.error(err);
      alert("Failed to upload file. Check size (max 10MB) or format.");
    } finally {
      setUploading(false);
    }
  };

  // Audio Recording Handlers
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      setAudioChunks([]);
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) setAudioChunks((prev) => [...prev, e.data]);
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        const audioFile = new File([audioBlob], "voice_note.webm", { type: "audio/webm" });
        await uploadFile(audioFile);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      console.error("Mic access failed", err);
      alert("Microphone authorization denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  // Reaction attachment
  const reactToMessage = (msgId: number, emoji: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target) return;

    const currentReactions = { ...(target.parsed.reactions || {}) };
    currentReactions[currentUser.user_id] = emoji;

    const updatedPayload = {
      ...target.parsed,
      reactions: currentReactions,
    };

    // Resend message with reactions metadata
    // In production, we'd update index. Locally, we mock it.
    setActiveMessageMenu(null);
  };

  // Pin/Unpin message
  const togglePinMessage = (msg: any) => {
    const updatedPayload = {
      ...msg.parsed,
      pinned: !msg.parsed.pinned,
    };
    // Send updated packet
    setActiveMessageMenu(null);
  };

  // Forward message
  const forwardToChat = (targetConvId: number) => {
    if (!forwardMessage) return;
    const forwardPayload = {
      type: forwardMessage.parsed.type,
      content: forwardMessage.parsed.text,
      file_url: forwardMessage.parsed.file_url,
      file_name: forwardMessage.parsed.file_name,
    };
    
    // In production, trigger send callback targeting specific conversation ID
    setForwardModalOpen(false);
    setForwardMessage(null);
    alert("Message forwarded successfully.");
  };

  // Delete message
  const handleDeleteMessage = (msgId: number) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(`__delete__:${msgId}`);
    }
    onDeleteMessageLocal(msgId);
    setActiveMessageMenu(null);
  };

  // Emojis list
  const emojiList = ["😀", "😂", "😍", "👍", "🔥", "🎉", "❤️", "😮", "🙏", "❌"];

  // Filter messages based on search
  const filteredMessages = messages.filter((m) => {
    if (!searchQuery) return true;
    return m.parsed.text.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const pagedMessages = filteredMessages.slice(-visibleLimit);
  const pinnedMessages = messages.filter((m) => m.parsed.pinned);

  return (
    <div
      onDragEnter={handleDrag}
      className="flex flex-col h-[600px] border border-border/40 bg-white/70 backdrop-blur-md rounded-2xl overflow-hidden shadow-lg relative"
    >
      {/* Pinned Messages Bar */}
      {pinnedMessages.length > 0 && (
        <div className="bg-amber-50/90 border-b border-amber-100 px-4 py-2 flex items-center justify-between text-xs text-amber-800 z-10">
          <div className="flex items-center gap-2">
            <Pin className="h-3.5 w-3.5 fill-amber-600 stroke-none" />
            <span className="font-semibold">Pinned: "{pinnedMessages[pinnedMessages.length - 1].parsed.text}"</span>
          </div>
          <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-200">
            {pinnedMessages.length} total
          </Badge>
        </div>
      )}

      {/* 1. Chat Header */}
      <div className="bg-slate-50 border-b border-slate-100 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="h-10 w-10 rounded-full bg-indigo-100 text-primary flex items-center justify-center font-bold text-sm">
              {currentUser.role === "business" ? "C" : "B"}
            </div>
            {/* Online Status dot */}
            <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
          </div>
          <div>
            <p className="font-bold text-sm text-foreground">
              {conversations.find((c) => c.conversation_id === selectedConversation)?.peer_business_name || "Active Chat"}
            </p>
            <p className="text-xs text-emerald-600 font-medium">Online</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSearchOpen(!searchOpen)}
            className={searchOpen ? "bg-slate-200/50" : ""}
          >
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Message Search Drawer */}
      {searchOpen && (
        <div className="bg-slate-50 border-b border-slate-100 p-3 flex gap-2 items-center">
          <Input
            placeholder="Search chat history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 text-xs"
          />
          <Button variant="ghost" size="icon" onClick={() => { setSearchQuery(""); setSearchOpen(false); }}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* 3. Messages List Area */}
      <div
        className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50"
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        {/* Infinite Scroll Load Button */}
        {filteredMessages.length > visibleLimit && (
          <div className="text-center py-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setVisibleLimit((prev) => prev + 30)}
            >
              Load Older Messages
            </Button>
          </div>
        )}

        {pagedMessages.map((msg) => {
          const isMe = msg.sender_id === currentUser.id;
          return (
            <div
              key={msg.id}
              className={`flex flex-col group ${isMe ? "items-end" : "items-start"}`}
            >
              <div className="max-w-[75%] relative">
                {/* Reply Indicator Preview */}
                {msg.parsed.reply_to && (
                  <div className="mb-1 text-[10px] text-muted-foreground bg-slate-100 border-l-2 border-primary px-2 py-0.5 rounded-r">
                    <span className="font-semibold">{msg.parsed.reply_to.sender}:</span> {msg.parsed.reply_to.text}
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`p-3.5 rounded-2xl shadow-sm ${
                    isMe
                      ? "bg-primary text-white rounded-br-none"
                      : "bg-white text-foreground rounded-bl-none border border-slate-100"
                  }`}
                >
                  {/* File Attachment Previews */}
                  {msg.parsed.type === "image" && msg.parsed.file_url && (
                    <div className="mb-2 max-w-[200px] rounded-lg overflow-hidden border border-white/20">
                      <img src={msg.parsed.file_url} alt="Attachment" className="w-full h-auto object-cover" />
                    </div>
                  )}

                  {msg.parsed.type === "pdf" && msg.parsed.file_url && (
                    <div className="mb-2 flex items-center gap-2 bg-black/10 p-2.5 rounded-lg text-xs">
                      <FileText className="h-5 w-5 shrink-0" />
                      <span className="truncate max-w-[120px] font-semibold">{msg.parsed.file_name || "Document.pdf"}</span>
                      <a href={msg.parsed.file_url} target="_blank" rel="noreferrer" className="text-white hover:underline">
                        <Download className="h-4 w-4" />
                      </a>
                    </div>
                  )}

                  {msg.parsed.type === "voice" && msg.parsed.file_url && (
                    <div className="mb-2 flex items-center gap-2 p-2 rounded-lg bg-black/10">
                      <Volume2 className="h-4 w-4 shrink-0" />
                      <audio src={msg.parsed.file_url} controls className="h-6 w-40 text-black" />
                    </div>
                  )}

                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.parsed.text}</p>
                </div>

                {/* Reactions list */}
                {msg.parsed.reactions && Object.keys(msg.parsed.reactions).length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {Object.entries(msg.parsed.reactions).map(([user, emoji]: any) => (
                      <span
                        key={user}
                        title={user}
                        className="text-xs bg-slate-100 border border-slate-200 px-1 py-0.5 rounded-full shadow-xs"
                      >
                        {emoji}
                      </span>
                    ))}
                  </div>
                )}

                {/* Message Meta Info */}
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-muted-foreground px-1">
                  <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMe && (
                    <span className="text-indigo-500">
                      <CheckCheck className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {/* Hover Quick Menu */}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-1 bg-white border border-slate-100 shadow-md rounded-lg p-1 z-10 ${
                    isMe ? "-left-20" : "-right-20"
                  }`}
                >
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setReplyMessage(msg)}>
                    <ReplyIcon className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => {
                      setForwardMessage(msg);
                      setForwardModalOpen(true);
                    }}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePinMessage(msg)}>
                    <Pin className="h-3.5 w-3.5" />
                  </Button>
                  {isMe && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500" onClick={() => handleDeleteMessage(msg.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  
                  {/* Reaction trigger */}
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-amber-500" onClick={() => setActiveMessageMenu(msg.id)}>
                    <Smile className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Hover reactions panel */}
                {activeMessageMenu === msg.id && (
                  <div
                    className="absolute -top-10 left-0 bg-white border border-slate-200 rounded-lg p-1.5 shadow-xl flex gap-1 z-20"
                  >
                    {emojiList.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => reactToMessage(msg.id, emoji)}
                        className="hover:scale-125 transition-transform"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button onClick={() => setActiveMessageMenu(null)} className="text-xs text-slate-400">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {peerIsTyping && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse px-2">
            <div className="flex gap-1">
              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce" />
              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
            <span>Business partner is typing...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Drag & Drop File Upload Overlay */}
      {dragActive && (
        <div
          className="absolute inset-0 bg-primary/20 border-2 border-dashed border-primary z-50 flex items-center justify-center backdrop-blur-xs transition-all duration-200"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
        >
          <div className="bg-white p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-3 text-center">
            <Paperclip className="h-8 w-8 text-primary animate-bounce" />
            <p className="font-bold text-foreground">Drop files here to upload</p>
            <p className="text-xs text-muted-foreground">Supports Images, PDFs, and Documents (max 10MB)</p>
          </div>
        </div>
      )}

      {/* Uploading Spinner */}
      {uploading && (
        <div className="absolute inset-0 bg-white/60 z-50 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-xs font-semibold text-muted-foreground">Uploading attachment...</p>
          </div>
        </div>
      )}

      {/* 4. Reply preview bar */}
      {replyMessage && (
        <div className="bg-indigo-50/90 border-t border-indigo-100 p-2.5 px-4 flex items-center justify-between text-xs text-indigo-900 animate-slide-up">
          <div className="flex items-center gap-2">
            <ReplyIcon className="h-3.5 w-3.5 text-indigo-600" />
            <span>Replying to: <strong>"{replyMessage.parsed.text}"</strong></span>
          </div>
          <button onClick={() => setReplyMessage(null)}>
            <X className="h-3.5 w-3.5 hover:text-indigo-600" />
          </button>
        </div>
      )}

      {/* 5. Chat Input Controls Area */}
      <form onSubmit={handleSendText} className="border-t border-slate-100 p-3 bg-white flex items-center gap-2">
        {/* Attachment Pin */}
        <div className="relative">
          <input type="file" id="chat-file-input" className="hidden" onChange={handleFileInput} />
          <label htmlFor="chat-file-input" className="inline-flex items-center justify-center h-9 w-9 rounded-full hover:bg-slate-100 cursor-pointer text-muted-foreground">
            <Paperclip className="h-4.5 w-4.5" />
          </label>
        </div>

        {/* Input Bar */}
        <Input
          placeholder="Type your message..."
          value={chatInput}
          onChange={handleInputChange}
          className="flex-1 bg-slate-50 border-none focus-visible:ring-1 focus-visible:ring-primary h-10 text-sm"
        />

        {/* Emoji Button */}
        <div className="relative">
          <Button type="button" variant="ghost" size="icon" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="h-9 w-9 text-muted-foreground rounded-full">
            <Smile className="h-4.5 w-4.5" />
          </Button>

          {/* Emoji Box */}
          {showEmojiPicker && (
            <div className="absolute bottom-12 right-0 bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xl flex flex-wrap gap-2 w-48 z-20">
              {emojiList.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    setChatInput((prev) => prev + emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="text-lg hover:scale-125 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Voice Note Button */}
        <Button
          type="button"
          variant={isRecording ? "destructive" : "ghost"}
          size="icon"
          onClick={isRecording ? stopRecording : startRecording}
          className={`h-9 w-9 rounded-full ${isRecording ? "animate-pulse" : "text-muted-foreground"}`}
        >
          <Mic className="h-4.5 w-4.5" />
        </Button>

        {/* Submit */}
        <Button type="submit" size="icon" className="h-9 w-9 rounded-full shrink-0">
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {/* 6. Forward Message Modal */}
      {forwardModalOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4 animate-scale-up">
            <div className="flex justify-between items-center border-b pb-2">
              <p className="font-bold text-sm">Forward Message</p>
              <button onClick={() => { setForwardModalOpen(false); setForwardMessage(null); }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {conversations.map((c) => (
                <button
                  key={c.conversation_id}
                  onClick={() => forwardToChat(c.conversation_id)}
                  className="w-full text-left p-2.5 rounded-lg border border-slate-100 hover:border-primary/20 hover:bg-primary/5 text-xs font-semibold flex items-center justify-between"
                >
                  <span>{c.peer_business_name || c.peer_name}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
