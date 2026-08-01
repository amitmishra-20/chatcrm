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
  X,
  Volume2,
  FileText,
  Download,
  Loader2,
  ChevronRight,
  ChevronLeft,
  ShoppingBag,
  TrendingUp,
  Camera,
  MoreVertical,
  MessageSquare,
  WifiOff,
  Mail,
  Link,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatToLocaleTimeString } from "@/utils/timezone";

const WhatsAppIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg
    className={className}
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="M12.031 0C5.385 0 0 5.385 0 12.031c0 2.124.553 4.197 1.603 6.018L.069 23.931l6.046-1.585a11.97 11.97 0 005.916 1.547h.005c6.645 0 12.03-5.385 12.03-12.03C24.062 5.385 18.676 0 12.031 0zM12.03 21.895a9.92 9.92 0 01-5.06-1.393l-.363-.216-3.76.986.999-3.667-.237-.378A9.9 9.9 0 012.03 12.03c0-5.513 4.487-10 10.001-10 5.514 0 10 4.487 10 10.001 0 5.513-4.486 10-10.001 10zm5.485-7.495c-.301-.15-1.782-.879-2.057-.979-.275-.1-.475-.15-.675.15-.2.301-.776.979-.951 1.18-.175.201-.351.226-.652.076-.301-.15-1.272-.469-2.423-1.496-.895-.798-1.5-1.784-1.675-2.084-.175-.301-.019-.464.131-.613.136-.135.301-.351.451-.526.15-.175.201-.301.301-.501.1-.201.05-.376-.025-.526-.075-.15-.675-1.628-.925-2.229-.244-.585-.494-.506-.675-.515-.175-.009-.376-.009-.576-.009s-.526.075-.802.376c-.275.301-1.052 1.028-1.052 2.508 0 1.48 1.077 2.909 1.227 3.109.15.201 2.119 3.235 5.134 4.538.717.31 1.277.495 1.713.634.72.229 1.376.197 1.895.12.578-.086 1.782-.727 2.033-1.428.251-.701.251-1.302.175-1.428-.075-.125-.275-.225-.576-.375z" />
  </svg>
);

type ChatHubProps = {
  token: string;
  currentUser: any;
  selectedConversation: number;
  conversations: any[];
  messages: any[];
  socket: WebSocket | null;
  apiRequest: <T = any>(url: string, method: any, body?: any, customToken?: string) => Promise<T>;
  onSendMessage: (content: string) => void;
  onDeleteMessageLocal: (id: number) => void;
  onlineUsers?: number[];
  
  // Negotiation & record manager props
  role: string;
  quotations: any[];
  offersByQuotation: Record<number, any[]>;
  onRespondQuotation: (id: number, action: "accept" | "reject" | "negotiate", amount?: number, comment?: string) => Promise<void>;
  onPlaceCounterOffer: (id: number, amount: number, comment: string) => Promise<void>;
  onFinalizeOffer: (quotationId: number, offerId: number) => Promise<void>;
  onConfirmOrder: (quotationId: number, address: string) => Promise<boolean | void>;
  onRequestQuotation: (product: any) => Promise<void>;
  formatCurrency: (val: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  quotationDownloadUrl?: (qId: number) => string;
  invoiceDownloadUrl?: (invoiceNumber: string) => string;
  onRedirectToRecord?: (type: "quotation" | "order" | "invoice") => void;
  onBackToList?: () => void;
  onToggleRecords?: () => void;
  chatLoading?: boolean;
  timezone?: string;
  initialScrollPosition?: number;
  onScrollPositionChange?: (conversationId: number, scrollTop: number) => void;
  onToggleConversationsSidebar?: () => void;
  onZoomDp?: (url: string, name: string) => void;
  isOnline?: boolean;
  isSyncing?: boolean;
  initialDraft?: string;
  onDraftChange?: (conversationId: number, text: string) => void;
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
  onlineUsers = [],
  role,
  quotations,
  offersByQuotation,
  onRespondQuotation,
  onPlaceCounterOffer,
  onFinalizeOffer,
  onConfirmOrder,
  onRequestQuotation,
  formatCurrency,
  statusTone,
  quotationDownloadUrl,
  invoiceDownloadUrl,
  onRedirectToRecord,
  onBackToList,
  onToggleRecords,
  chatLoading = false,
  initialScrollPosition = 0,
  onScrollPositionChange,
  onToggleConversationsSidebar,
  onZoomDp,
  isOnline = true,
  isSyncing = false,
  initialDraft = "",
  onDraftChange,
}: ChatHubProps) {
  // Share States
  const [emailInputOpen, setEmailInputOpen] = useState<Record<number, boolean>>({});
  const [shareEmail, setShareEmail] = useState<Record<number, string>>({});
  const [emailSending, setEmailSending] = useState<Record<number, boolean>>({});
  const [shareOptionsOpen, setShareOptionsOpen] = useState<Record<number, boolean>>({});

  const copyShareableLink = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success("Public shareable link copied to clipboard!");
  };

  const handleShareEmailSubmit = async (msgId: number, type: "quotation" | "invoice", documentId: string | number) => {
    const email = shareEmail[msgId]?.trim() || "";
    if (!email) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setEmailSending((prev) => ({ ...prev, [msgId]: true }));
    try {
      if (type === "quotation") {
        await apiRequest(`/quotations/${documentId}/share-email`, "POST", { email }, token);
      } else {
        await apiRequest(`/invoices/${documentId}/share-email`, "POST", { email }, token);
      }
      toast.success("Document shared via email successfully!");
      setEmailInputOpen((prev) => ({ ...prev, [msgId]: false }));
      setShareOptionsOpen((prev) => ({ ...prev, [msgId]: false }));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.detail || err?.message || "Failed to share document.");
    } finally {
      setEmailSending((prev) => ({ ...prev, [msgId]: false }));
    }
  };

  const handleWhatsAppShare = (type: "quotation" | "invoice", docNumberOrId: string | number, url: string) => {
    const text = type === "quotation" 
      ? `Hi,\n\nWe have generated Quotation #${docNumberOrId} for you.\n\nDownload/View PDF: ${url}`
      : `Hi,\n\nPlease find your Invoice #${docNumberOrId} here:\n${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
  };

  // Chat States
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState(initialDraft);

  useEffect(() => {
    setChatInput(initialDraft);
  }, [selectedConversation, initialDraft]);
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

  // Scroll and camera states
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevConvIdRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const getImgUrl = (url: string | null | undefined) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return apiUrl(cleanPath);
  };

  // Inline Negotiation state trackers (keyed by quotation ID)
  const [counterAmount, setCounterAmount] = useState<Record<number, string>>({});
  const [counterComment, setCounterComment] = useState<Record<number, string>>({});
  const [deliveryAddr, setDeliveryAddr] = useState<Record<number, string>>({});
  const [showCounterBox, setShowCounterBox] = useState<Record<number, boolean>>({});
  const [showAddrBox, setShowAddrBox] = useState<Record<number, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesRef = useRef<any[]>([]);

  // Sync and filter messages
  useEffect(() => {
    const processed: any[] = [];
    propMessages.forEach((msg) => {
      let parsed = { text: msg.content, type: msg.message_type || "text", reactions: {} };
      if (msg.message_type === "quotation" || msg.message_type === "quotation_update") {
        parsed.type = "quotation";
      }
      const trimmed = msg.content ? msg.content.trim() : "";
      try {
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          const jsonParsed = JSON.parse(trimmed);
          parsed = {
            ...parsed,
            ...jsonParsed,
            type: (msg.message_type === "quotation" || msg.message_type === "quotation_update") ? "quotation" : (jsonParsed.type || parsed.type),
            text: jsonParsed.text || (jsonParsed.type === "text" ? jsonParsed.content : "") || "",
          };
        }
      } catch {}
      // Skip typings in the persistent storage listing
      if (
        msg.content !== "__typing__" &&
        msg.content !== "__stop_typing__" &&
        !msg.content.startsWith("__seen__:") &&
        !msg.content.startsWith("__delete__:") &&
        !msg.content.startsWith("__reaction__:")
      ) {
        processed.push({
          ...msg,
          parsed,
        });
      }
    });

    const isNewConv = prevConvIdRef.current !== selectedConversation;
    const isInitialLoad = messagesRef.current.length === 0 && processed.length > 0;
    prevConvIdRef.current = selectedConversation;

    const lastMsg = processed[processed.length - 1];
    const lastMsgByMe = lastMsg ? lastMsg.sender_id === currentUser?.id : false;

    // Compare with previous list to avoid redundant re-renders and scroll jumps
    const isSame =
      messagesRef.current.length === processed.length &&
      messagesRef.current.every(
        (m, idx) => m.id === processed[idx].id && m.content === processed[idx].content
      );

    if (!isSame || isNewConv) {
      messagesRef.current = processed;
      setMessages(processed);

      const container = scrollContainerRef.current;
      let isNearBottom = false;
      if (container) {
        isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
      }

      if (isNewConv) {
        // Restore scroll position
        setTimeout(() => {
          if (scrollContainerRef.current) {
            if (typeof initialScrollPosition === "number" && initialScrollPosition > 0) {
              scrollContainerRef.current.scrollTop = initialScrollPosition;
            } else {
              // Scroll to bottom by default
              scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
            }
          }
        }, 0);
      } else if (lastMsgByMe || isNearBottom) {
        scrollToBottom(isNewConv || isInitialLoad ? "auto" : "smooth");
      }
    }
  }, [propMessages, currentUser, selectedConversation, initialScrollPosition]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (onScrollPositionChange) {
      onScrollPositionChange(selectedConversation, e.currentTarget.scrollTop);
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    }, 100);
  };

  // Broadcast typing status
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setChatInput(val);
    if (onDraftChange) {
      onDraftChange(selectedConversation, val);
    }
    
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
      if (lastMsg.sender_id !== currentUser?.id) {
        socket.send(`__seen__:${lastMsg.id}`);
      }
    }
  }, [messages, socket, currentUser]);

  // Send textual message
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
        sender: replyMessage.sender_id === currentUser?.id ? "You" : "Peer",
        text: replyMessage.parsed.text || "Attachment",
      };
      setReplyMessage(null);
    }

    onSendMessage(JSON.stringify(payload));
    setChatInput("");
    if (onDraftChange) onDraftChange(selectedConversation, "");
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

      let category = "document";
      if (res.content_type.startsWith("image/")) category = "image";
      else if (res.content_type.includes("pdf")) category = "pdf";
      else if (res.content_type.startsWith("audio/")) category = "voice";

      const payload = {
        type: category,
        content: `Uploaded ${category}: ${file.name}`,
        file_url: res.file_url,
        file_name: file.name,
      };

      onSendMessage(JSON.stringify(payload));
    } catch (err) {
      console.error(err);
      alert("Failed to upload file.");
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
      console.error(err);
      alert("Microphone authorization denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 100);
    } catch (err) {
      alert("Could not access camera: " + err);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
    }
    setCameraStream(null);
    setCameraActive(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      try {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], `camera_capture_${Date.now()}.png`, { type: "image/png" });
        stopCamera();
        await uploadFile(file);
      } catch (e) {
        alert("Failed to capture and process image");
      }
    }
  };

  const emojiList = ["😀", "😂", "😍", "👍", "🔥", "🎉", "❤️", "😮", "🙏", "❌"];

  const reactToMessage = (msgId: number, emoji: string) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(`__reaction__:${msgId}:${emoji}`);
    }
    setActiveMessageMenu(null);
  };

  const forwardToChat = (targetConvId: number) => {
    if (!forwardMessage) return;
    apiRequest(`/chat/messages/${targetConvId}`, "POST", {
      content: forwardMessage.content,
      message_type: forwardMessage.message_type || "text",
    }, token)
      .then(() => {
        setForwardModalOpen(false);
        setForwardMessage(null);
      })
      .catch((err: any) => {
        console.error(err);
        alert("Failed to forward message.");
      });
  };

  // Delete message
  const handleDeleteMessage = (msgId: number) => {
    if (!window.confirm("Are you sure you want to delete this message? This action cannot be undone.")) {
      return;
    }
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(`__delete__:${msgId}`);
    }
    onDeleteMessageLocal(msgId);
    setActiveMessageMenu(null);
  };

  // Filter messages based on search
  const filteredMessages = messages.filter((m) => {
    if (!searchQuery) return true;
    return m.parsed.text.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const pagedMessages = filteredMessages.slice(-visibleLimit);
  const pinnedMessages = messages.filter((m) => m.parsed.pinned);

  // Inline submit counter offer on quotation card
  const submitCounterOffer = async (qId: number) => {
    const amount = Number(counterAmount[qId]);
    const comment = counterComment[qId] || "Counter offer from chat";
    if (!amount || amount <= 0) {
      alert("Please enter a valid counter amount.");
      return;
    }
    await onPlaceCounterOffer(qId, amount, comment);
    setShowCounterBox((prev) => ({ ...prev, [qId]: false }));
    setCounterAmount((prev) => ({ ...prev, [qId]: "" }));
    setCounterComment((prev) => ({ ...prev, [qId]: "" }));
  };

  // Inline accept & confirm order on quotation card
  const submitConfirmOrder = async (qId: number, overrideAddress?: string) => {
    const address = (overrideAddress || deliveryAddr[qId] || "").trim();
    if (!address) {
      alert("Please enter a shipping address.");
      return;
    }
    const success = await onConfirmOrder(qId, address);
    if (success !== false) {
      setShowAddrBox((prev) => ({ ...prev, [qId]: false }));
    }
  };

  if (!currentUser) {
    return (
      <div className="flex flex-col flex-1 min-h-0 bg-white items-center justify-center p-8 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500 mb-2" />
        <p className="text-xs font-semibold">Loading chat...</p>
      </div>
    );
  }

  return (
    <div
      onDragEnter={handleDrag}
      className="flex flex-col flex-1 min-h-0 bg-white relative w-full overflow-hidden"
    >
      {/* Pinned Messages Bar */}
      {pinnedMessages.length > 0 && (
        <div className="bg-amber-50/90 border-b border-amber-100 px-4 py-2 flex items-center justify-between text-xs text-amber-800 z-10 shrink-0">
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
      <div className="bg-slate-50 border-b border-slate-100 p-3 md:p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {onBackToList && (
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-8 w-8 text-slate-600 p-0"
              onClick={onBackToList}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          {onToggleConversationsSidebar && (
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:flex h-8 w-8 text-indigo-600 hover:bg-slate-100 rounded-lg mr-1 cursor-pointer p-0 items-center justify-center"
              onClick={onToggleConversationsSidebar}
              title="Toggle Chats List"
            >
              <MessageSquare className="h-5 w-5" />
            </Button>
          )}
          <div className="relative shrink-0">
            {(() => {
              const conv = conversations.find((c) => c.conversation_id === selectedConversation);
              const peerName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email || "U") : "U";
              const peerPhoto = conv ? conv.peer_profile_photo_url : null;
              return (
                <div 
                  className={cn(
                    "h-10 w-10 rounded-full overflow-hidden bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-indigo-500/10 border border-slate-100 transition-all",
                    peerPhoto ? "cursor-pointer hover:ring-2 hover:ring-indigo-500/20 animate-in duration-200" : ""
                  )}
                  onClick={() => {
                    if (peerPhoto && onZoomDp) {
                      onZoomDp(getImgUrl(peerPhoto), peerName);
                    }
                  }}
                >
                  {peerPhoto ? (
                    <img
                      src={getImgUrl(peerPhoto)}
                      alt={peerName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{peerName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              );
            })()}
            {(() => {
              const conv = conversations.find((c) => c.conversation_id === selectedConversation);
              const isPeerOnline = conv ? onlineUsers.includes(conv.peer_id) : false;
              return (
                <div className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white transition-colors ${
                  isPeerOnline ? "bg-emerald-500" : "bg-slate-300"
                }`} />
              );
            })()}
          </div>
          <div>
            <p className="font-bold text-sm text-slate-800">
              {(() => {
                const conv = conversations.find((c) => c.conversation_id === selectedConversation);
                if (!conv) return "Active Chat";
                return conv.peer_business_name || conv.peer_name || conv.peer_email || "Active Chat";
              })()}
            </p>
            {(() => {
              const conv = conversations.find((c) => c.conversation_id === selectedConversation);
              const isPeerOnline = conv ? onlineUsers.includes(conv.peer_id) : false;
              return (
                <p className={`text-[10px] font-semibold flex items-center gap-1.5 mt-0.5 ${isPeerOnline ? "text-emerald-600" : "text-slate-400"}`}>
                  <span className={cn("h-1.5 w-1.5 rounded-full inline-block", isPeerOnline ? "bg-emerald-500 animate-pulse" : "bg-slate-300")} />
                  {isPeerOnline ? "Online" : "Offline"}
                </p>
              );
            })()}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* WhatsApp Action Button */}
          {(() => {
            const conv = conversations.find((c) => c.conversation_id === selectedConversation);
            const rawMobile = conv ? (conv.peer_mobile_number || conv.peer_mobile || conv.peer_phone || conv.mobile_number || "") : "";
            const cleanMobile = rawMobile ? String(rawMobile).replace(/\D/g, "") : "";
            const hasValidMobile = cleanMobile.length >= 7;

            return (
              <Button
                variant="ghost"
                size="icon"
                disabled={!hasValidMobile}
                title={hasValidMobile ? "Continue on WhatsApp" : "WhatsApp number not available."}
                onClick={() => {
                  if (hasValidMobile) {
                    const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(cleanMobile)}`;
                    window.open(url, "_blank");
                  }
                }}
                className={cn(
                  "h-8.5 w-8.5 rounded-xl transition-all cursor-pointer",
                  hasValidMobile
                    ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white shadow-xs border border-emerald-200/70"
                    : "bg-slate-100 text-slate-300 opacity-60 cursor-not-allowed border border-slate-200/50"
                )}
              >
                <WhatsAppIcon className="h-4 w-4" />
              </Button>
            );
          })()}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSearchOpen(!searchOpen)}
            className={searchOpen ? "bg-slate-200/50" : ""}
            title="Search Chat History"
          >
            <Search className="h-4 w-4" />
          </Button>
          {onToggleRecords && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleRecords}
              className="text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <MoreVertical className="h-4.5 w-4.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Offline / Syncing status bar */}
      {!isOnline && (
        <div className="bg-amber-500 text-white text-[11px] font-semibold py-1 px-3 text-center flex items-center justify-center gap-1.5 shrink-0 select-none animate-in fade-in slide-in-from-top duration-150">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline. Showing cached chats.</span>
        </div>
      )}
      {isOnline && isSyncing && (
        <div className="bg-indigo-500 text-white text-[11px] font-semibold py-1 px-3 text-center flex items-center justify-center gap-1.5 shrink-0 select-none animate-in fade-in duration-150">
          <Loader2 className="animate-spin h-3.5 w-3.5" />
          <span>Syncing conversations and outbox...</span>
        </div>
      )}

      {/* 2. Message Search Drawer */}
      {searchOpen && (
        <div className="bg-slate-50 border-b border-slate-100 p-2.5 md:p-3 flex gap-2 items-center shrink-0">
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

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-3.5 md:p-5 space-y-3.5 md:space-y-5 bg-[#F8FAFC] min-h-0 relative shadow-inner"
        style={{
          backgroundImage: "radial-gradient(rgba(99, 102, 241, 0.05) 1.2px, transparent 1.2px)",
          backgroundSize: "24px 24px"
        }}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onScroll={handleScroll}
      >
        {chatLoading ? (
          <div className="space-y-6 animate-pulse">
            <div className="flex flex-col items-start max-w-[60%] space-y-1">
              <div className="h-3 w-20 bg-slate-200 rounded-sm" />
              <div className="h-10 w-44 bg-slate-200 rounded-2xl rounded-bl-none" />
            </div>
            <div className="flex flex-col items-end max-w-[60%] ml-auto space-y-1">
              <div className="h-3 w-16 bg-slate-200 rounded-sm" />
              <div className="h-10 w-32 bg-slate-200 rounded-2xl rounded-br-none" />
            </div>
            <div className="flex flex-col items-start max-w-[60%] space-y-1">
              <div className="h-3 w-24 bg-slate-200 rounded-sm" />
              <div className="h-10 w-60 bg-slate-200 rounded-2xl rounded-bl-none" />
            </div>
            <div className="flex flex-col items-end max-w-[60%] ml-auto space-y-1">
              <div className="h-3 w-20 bg-slate-200 rounded-sm" />
              <div className="h-10 w-48 bg-slate-200 rounded-2xl rounded-br-none" />
            </div>
          </div>
        ) : (
          <>
            {filteredMessages.length > visibleLimit && (
              <div className="text-center py-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold"
                  onClick={() => setVisibleLimit((prev) => prev + 30)}
                >
                  Load Older Messages
                </Button>
              </div>
            )}

        {pagedMessages.map((msg) => {
          const isMe = msg.sender_id === currentUser?.id;
          const isQuotation = msg.parsed.type === "quotation";
          const isProduct = msg.parsed.type === "product";
          const isInvoice = msg.parsed.type === "invoice";
          
          return (
            <div
              key={msg.id}
              className={`flex flex-col group ${isMe ? "items-end" : "items-start"}`}
            >
              <div className="max-w-[85%] sm:max-w-[70%] relative">
                {/* Reply Indicator Preview */}
                {msg.parsed.reply_to && (
                  <div className="mb-1 text-[10px] text-muted-foreground bg-slate-100 border-l-2 border-primary px-2 py-0.5 rounded-r">
                    <span className="font-semibold">{msg.parsed.reply_to.sender}:</span> {msg.parsed.reply_to.text}
                  </div>
                )}

                {/* 3.1 RENDERING: Standard Text or Custom structural types */}
                {!isQuotation && !isProduct && !isInvoice && (
                  <div
                    className={`p-2.5 md:p-3.5 rounded-xl md:rounded-2xl shadow-xs text-sm leading-relaxed whitespace-pre-wrap ${
                      isMe
                        ? "bg-linear-to-br from-[#6366F1] to-[#4F46E5] text-white rounded-br-none shadow-[0_4px_15px_rgba(99,102,241,0.15)]"
                        : "bg-white text-foreground rounded-bl-none border border-slate-100 shadow-[0_4px_15px_rgba(0,0,0,0.02)]"
                    }`}
                  >
                    {/* Image Attachment Preview */}
                    {msg.parsed.type === "image" && msg.parsed.file_url && (
                      <div 
                        className="mb-2 max-w-[220px] rounded-lg overflow-hidden border border-white/20 cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => {
                          if (onZoomDp) {
                            onZoomDp(getImgUrl(msg.parsed.file_url), "Image Attachment");
                          }
                        }}
                      >
                        <img src={getImgUrl(msg.parsed.file_url)} alt="Attachment" className="w-full h-auto object-cover animate-fade-in" />
                      </div>
                    )}

                    {/* PDF Attachment Preview */}
                    {msg.parsed.type === "pdf" && msg.parsed.file_url && (
                      <div className="mb-2 flex items-center gap-2 bg-black/10 p-2.5 rounded-lg text-xs">
                        <FileText className="h-5 w-5 shrink-0" />
                        <span className="truncate max-w-[120px] font-semibold">{msg.parsed.file_name || "Document.pdf"}</span>
                        <a href={getImgUrl(msg.parsed.file_url)} target="_blank" rel="noreferrer" className="text-white hover:underline">
                          <Download className="h-4 w-4" />
                        </a>
                      </div>
                    )}

                    {/* Voice audio note message */}
                    {msg.parsed.type === "voice" && msg.parsed.file_url && (
                      <div className="mb-2 flex items-center gap-2 p-2 rounded-lg bg-black/10">
                        <Volume2 className="h-4 w-4 shrink-0" />
                        <audio src={getImgUrl(msg.parsed.file_url)} controls className="h-6 w-40 text-black" />
                      </div>
                    )}

                    <p>{msg.parsed.text}</p>
                  </div>
                )}

                {/* 3.2 RENDERING: Custom Product Card */}
                {isProduct && (
                  <div className="border border-slate-100 bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] overflow-hidden max-w-[280px] hover:shadow-[0_12px_45px_rgba(0,0,0,0.08)] transition-all duration-300 transform hover:-translate-y-0.5">
                    <div className="h-36 bg-[#F8FAFC] relative flex items-center justify-center border-b overflow-hidden">
                      {msg.parsed.image_url ? (
                        <img src={getImgUrl(msg.parsed.image_url)} alt={msg.parsed.name} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                      ) : (
                        <ShoppingBag className="h-10 w-10 text-slate-300" />
                      )}
                    </div>
                    <div className="p-4 space-y-3">
                      <div>
                        <h4 className="font-bold text-sm text-slate-800 truncate">{msg.parsed.name}</h4>
                        <p className="text-[10px] mt-1 bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md font-medium inline-block">SKU: {msg.parsed.sku || "N/A"}</p>
                      </div>
                      <div className="flex items-center justify-between border-t pt-2.5">
                        <span className="font-bold text-sm text-indigo-600">{formatCurrency(msg.parsed.unit_price)}</span>
                        {(msg.sender_id !== currentUser?.id) && (
                          <Button
                            size="sm"
                            className="h-8 text-[11px] font-semibold bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border-none px-3 rounded-lg shadow-none"
                            onClick={() => onRequestQuotation({
                              id: msg.parsed.product_id,
                              name: msg.parsed.name,
                              product_id: msg.parsed.sku
                            })}
                          >
                            Request Quote
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3.3 RENDERING: Custom Invoice Card */}
                {isInvoice && (
                  <div className="border border-slate-100 bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] overflow-hidden max-w-[280px] hover:shadow-[0_12px_45px_rgba(0,0,0,0.08)] transition-all duration-300 transform hover:-translate-y-0.5">
                    <div className="p-4 bg-emerald-50/40 border-b border-emerald-100/50 flex items-center gap-3 text-emerald-700">
                      <FileText className="h-5 w-5 shrink-0" />
                      <div>
                        <h4 className="font-bold text-xs text-slate-900 truncate">Invoice {msg.parsed.invoice_number}</h4>
                        <p className="text-[10px] text-emerald-600">Shared Invoice Document</p>
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {invoiceDownloadUrl && (
                          <a
                            href={invoiceDownloadUrl(msg.parsed.invoice_number)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 min-w-[60px] inline-flex items-center justify-center text-xs h-9.5 font-bold bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 rounded-xl text-emerald-700 transition-colors shadow-none"
                          >
                            <Download className="h-3.5 w-3.5 mr-1" /> PDF
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 min-w-[60px] text-xs h-9.5 font-bold border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-colors shadow-none gap-1"
                          onClick={() => setShareOptionsOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                        >
                          <Share2 className="h-3.5 w-3.5" /> Share
                        </Button>
                        {onRedirectToRecord && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 min-w-[60px] text-xs h-9.5 font-bold border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-colors shadow-none"
                            onClick={() => onRedirectToRecord("invoice")}
                          >
                            View
                          </Button>
                        )}
                      </div>

                      {/* Invoice Share Options Box */}
                      {shareOptionsOpen[msg.id] && (
                        <div className="border-t pt-2 space-y-2 animate-slide-down">
                          <div className="flex justify-between items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-[10px] h-7 border-slate-200 hover:bg-slate-50 gap-1 rounded-lg"
                              onClick={() => handleWhatsAppShare("invoice", msg.parsed.invoice_number, invoiceDownloadUrl ? invoiceDownloadUrl(msg.parsed.invoice_number) : "")}
                            >
                              <Share2 className="h-3 w-3 text-emerald-600" /> WhatsApp
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-[10px] h-7 border-slate-200 hover:bg-slate-50 gap-1 rounded-lg"
                              onClick={() => {
                                setEmailInputOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }));
                                if (!shareEmail[msg.id]) {
                                  const conv = conversations.find((c) => c.conversation_id === selectedConversation);
                                  if (conv && conv.peer_email) {
                                    setShareEmail((prev) => ({ ...prev, [msg.id]: conv.peer_email }));
                                  }
                                }
                              }}
                            >
                              <Mail className="h-3 w-3 text-indigo-500" /> Email
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="p-1 h-7 border-slate-200 hover:bg-slate-50 rounded-lg w-8"
                              title="Copy Link"
                              onClick={() => copyShareableLink(invoiceDownloadUrl ? invoiceDownloadUrl(msg.parsed.invoice_number) : "")}
                            >
                              <Link className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          {emailInputOpen[msg.id] && (
                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 space-y-1.5">
                              <p className="text-[9px] font-bold text-slate-500">Email Invoice PDF</p>
                              <div className="flex gap-1.5 items-center">
                                <Input
                                  placeholder="Recipient email"
                                  type="email"
                                  className="text-[10px] h-6 flex-1 bg-white"
                                  value={shareEmail[msg.id] || ""}
                                  onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })}
                                />
                                <Button
                                  size="sm"
                                  className="h-6 text-[10px] px-2.5 bg-indigo-600 hover:bg-indigo-700"
                                  onClick={() => handleShareEmailSubmit(msg.id, "invoice", msg.parsed.invoice_number)}
                                  disabled={emailSending[msg.id]}
                                >
                                  {emailSending[msg.id] ? "..." : "Send"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 3.3 RENDERING: Premium Interactive Quotation Card */}
                {isQuotation && (() => {
                  const qObj = quotations?.find((q) => q.id === msg.parsed.quotation_id);
                  const currentStatus = qObj ? qObj.status : msg.parsed.status;
                  const currentValue = qObj ? qObj.total_value : msg.parsed.total_value;
                  const hasNegotiated = qObj ? qObj.has_negotiation : (offersByQuotation[msg.parsed.quotation_id]?.length > 0);

                  return (
                    <div className="border-2 border-indigo-100/80 bg-white rounded-2xl shadow-[0_12px_35px_rgba(0,0,0,0.06)] p-5 max-w-[320px] space-y-4 hover:shadow-[0_16px_45px_rgba(0,0,0,0.1)] transition-all duration-300 border-t-4 border-t-indigo-600">
                      <div className="flex items-center justify-between border-b pb-3">
                        <div>
                          <p className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                            <FileText className="h-4 w-4 text-indigo-500" />
                            {msg.parsed.quotation_number}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Expires: {msg.parsed.validity_date}</p>
                        </div>
                        <Badge variant={statusTone(currentStatus)} className="text-[9px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                          {currentStatus}
                        </Badge>
                      </div>

                      <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-100 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500 font-medium">Total Value:</span>
                          <span className="text-indigo-600 font-extrabold text-sm">{formatCurrency(currentValue)}</span>
                        </div>
                        {msg.parsed.note && <p className="text-[10px] text-slate-500 bg-white border border-slate-150 p-2 rounded-lg mt-1.5">{msg.parsed.note}</p>}
                      </div>

                      {/* Inline Counter Offers Details */}
                      {offersByQuotation[msg.parsed.quotation_id]?.length > 0 && (
                        <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl text-[10px] space-y-2">
                          <p className="font-bold text-slate-700 uppercase tracking-wider text-[9px] border-b pb-1">Negotiation History</p>
                          {offersByQuotation[msg.parsed.quotation_id].map((off: any) => (
                            <div key={off.id} className="flex justify-between pb-1 border-b border-dashed border-slate-200 last:border-0 last:pb-0">
                              <span className="text-slate-500">{off.sender_name} ({off.sender_role}):</span>
                              <span className="font-semibold text-slate-900">{formatCurrency(off.proposed_amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        {quotationDownloadUrl && (
                          <a
                            href={quotationDownloadUrl(msg.parsed.quotation_id)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 min-w-[60px] inline-flex items-center justify-center text-xs h-9.5 font-bold bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 rounded-xl text-indigo-700 transition-colors shadow-none"
                          >
                            <FileText className="h-3.5 w-3.5 mr-1" /> PDF
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 min-w-[60px] text-xs h-9.5 font-bold border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-colors shadow-none gap-1"
                          onClick={() => setShareOptionsOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                        >
                          <Share2 className="h-3.5 w-3.5" /> Share
                        </Button>
                        {onRedirectToRecord && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 min-w-[60px] text-xs h-9.5 font-bold border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-colors shadow-none"
                            onClick={() => onRedirectToRecord(currentStatus === "converted_to_order" ? "order" : "quotation")}
                          >
                            {currentStatus === "converted_to_order" ? "Order" : "View"}
                          </Button>
                        )}
                      </div>

                      {/* Quotation Share Options Box */}
                      {shareOptionsOpen[msg.id] && (
                        <div className="border-t pt-2 space-y-2 animate-slide-down">
                          <div className="flex justify-between items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-[10px] h-7 border-slate-200 hover:bg-slate-50 gap-1 rounded-lg"
                              onClick={() => handleWhatsAppShare("quotation", msg.parsed.quotation_number, quotationDownloadUrl ? quotationDownloadUrl(msg.parsed.quotation_id) : "")}
                            >
                              <Share2 className="h-3 w-3 text-emerald-600" /> WhatsApp
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-[10px] h-7 border-slate-200 hover:bg-slate-50 gap-1 rounded-lg"
                              onClick={() => {
                                setEmailInputOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }));
                                if (!shareEmail[msg.id]) {
                                  const conv = conversations.find((c) => c.conversation_id === selectedConversation);
                                  if (conv && conv.peer_email) {
                                    setShareEmail((prev) => ({ ...prev, [msg.id]: conv.peer_email }));
                                  }
                                }
                              }}
                            >
                              <Mail className="h-3 w-3 text-indigo-500" /> Email
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="p-1 h-7 border-slate-200 hover:bg-slate-50 rounded-lg w-8"
                              title="Copy Link"
                              onClick={() => copyShareableLink(quotationDownloadUrl ? quotationDownloadUrl(msg.parsed.quotation_id) : "")}
                            >
                              <Link className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          {emailInputOpen[msg.id] && (
                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 space-y-1.5">
                              <p className="text-[9px] font-bold text-slate-500">Email Quotation PDF</p>
                              <div className="flex gap-1.5 items-center">
                                <Input
                                  placeholder="Recipient email"
                                  type="email"
                                  className="text-[10px] h-6 flex-1 bg-white"
                                  value={shareEmail[msg.id] || ""}
                                  onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })}
                                />
                                <Button
                                  size="sm"
                                  className="h-6 text-[10px] px-2.5 bg-indigo-600 hover:bg-indigo-700"
                                  onClick={() => handleShareEmailSubmit(msg.id, "quotation", msg.parsed.quotation_id)}
                                  disabled={emailSending[msg.id]}
                                >
                                  {emailSending[msg.id] ? "..." : "Send"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Interactive workflow buttons */}
                      {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(currentStatus) && (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          {currentStatus === "counter_offer" && (
                            <p className="text-[10px] text-amber-700 font-semibold flex items-center gap-1.5 bg-amber-50 p-2.5 rounded-xl border border-amber-100/50">
                              <TrendingUp className="h-3.5 w-3.5" /> Counter-offer / Negotiation in progress.
                            </p>
                          )}
                          <div className="flex flex-col gap-2">
                            {currentStatus !== "accepted" ? (
                              <>
                                <div className="flex flex-wrap gap-2">
                                  {/* Finalize offer if the last offer came from the other participant */}
                                  {(() => {
                                    const list = offersByQuotation[msg.parsed.quotation_id] || [];
                                    const latest = list[list.length - 1];
                                    if (latest && latest.sender_id !== currentUser?.id) {
                                      return (
                                        <Button
                                          size="sm"
                                          className="flex-1 min-w-[120px] text-xs h-9.5 bg-emerald-600 hover:bg-emerald-700 text-white border-none font-bold rounded-xl shadow-[0_4px_12px_rgba(16,185,129,0.15)] transition-all"
                                          onClick={() => onFinalizeOffer(msg.parsed.quotation_id, latest.id)}
                                        >
                                          Finalize Offer ({formatCurrency(latest.proposed_amount)})
                                        </Button>
                                      );
                                    }
                                    return null;
                                  })()}

                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="flex-1 min-w-[120px] text-xs h-9.5 font-bold border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-all shadow-none"
                                    onClick={() => setShowCounterBox((prev) => ({ ...prev, [msg.parsed.quotation_id]: !prev[msg.parsed.quotation_id] }))}
                                  >
                                    {showCounterBox[msg.parsed.quotation_id] ? "Hide Counter Form" : "Propose Counter Offer"}
                                  </Button>

                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="flex-1 min-w-[80px] text-xs h-9.5 px-3 font-bold border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 rounded-xl shadow-none transition-all"
                                    onClick={() => onRespondQuotation(msg.parsed.quotation_id, "reject")}
                                  >
                                    Reject
                                  </Button>
                                </div>
                                {currentUser?.role === "customer" && (
                                  <Button
                                    size="sm"
                                    className="w-full bg-linear-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-xs h-9.5 rounded-xl shadow-[0_4px_12px_rgba(99,102,241,0.2)] transition-all"
                                    onClick={() => setShowAddrBox((prev) => ({ ...prev, [msg.parsed.quotation_id]: !prev[msg.parsed.quotation_id] }))}
                                  >
                                    {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                  </Button>
                                )}
                              </>
                            ) : (
                              <>
                                {currentUser?.role === "customer" ? (
                                  <Button
                                    size="sm"
                                    className="w-full bg-linear-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-xs h-9.5 rounded-xl shadow-[0_4px_12px_rgba(99,102,241,0.2)] transition-all"
                                    onClick={() => setShowAddrBox((prev) => ({ ...prev, [msg.parsed.quotation_id]: !prev[msg.parsed.quotation_id] }))}
                                  >
                                    {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                  </Button>
                                ) : (
                                  /* Business role */
                                  !hasNegotiated ? (
                                    <Button
                                      size="sm"
                                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9.5 rounded-xl shadow-[0_4px_12px_rgba(16,185,129,0.15)] transition-all"
                                      onClick={() => setShowAddrBox((prev) => ({ ...prev, [msg.parsed.quotation_id]: !prev[msg.parsed.quotation_id] }))}
                                    >
                                      {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                    </Button>
                                  ) : (
                                    <p className="text-center text-xs text-indigo-600 font-semibold bg-indigo-50/50 p-2 rounded-xl border border-indigo-100/50">
                                      Awaiting customer order confirmation (negotiation occurred).
                                    </p>
                                  )
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Inline Input Boxes for Counter Offers */}
                      {showCounterBox[msg.parsed.quotation_id] && (
                        <div className="space-y-1.5 p-2 bg-slate-50 border rounded-lg animate-slide-down">
                          <Input
                            placeholder="Proposed amount (INR)"
                            type="number"
                            value={counterAmount[msg.parsed.quotation_id] || ""}
                            onChange={(e) => setCounterAmount((prev) => ({ ...prev, [msg.parsed.quotation_id]: e.target.value }))}
                            className="h-10 text-xs"
                          />
                          <Input
                            placeholder="Brief comment (optional)"
                            value={counterComment[msg.parsed.quotation_id] || ""}
                            onChange={(e) => setCounterComment((prev) => ({ ...prev, [msg.parsed.quotation_id]: e.target.value }))}
                            className="h-10 text-xs"
                          />
                          <Button size="sm" className="h-10 text-xs w-full font-semibold" onClick={() => submitCounterOffer(msg.parsed.quotation_id)}>
                            Submit Offer
                          </Button>
                        </div>
                      )}

                      {/* Inline Input Boxes for Shipping Address */}
                      {showAddrBox[msg.parsed.quotation_id] && (() => {
                        const customerAddressString = role === "customer"
                          ? (currentUser?.address || "")
                          : (qObj?.customer_details?.address || "");
                        const savedAddresses = customerAddressString
                          .split("\n")
                          .map((a: any) => a.trim())
                          .filter((a: any) => a.length > 0);

                        return (
                          <div className="space-y-1.5 p-2 bg-slate-50 border rounded-lg animate-slide-down">
                            {savedAddresses.length > 0 && (
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Select Saved Address</label>
                                <select
                                  className="soft-input-sm w-full text-xs h-10"
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val !== "new") {
                                      setDeliveryAddr((prev) => ({ ...prev, [msg.parsed.quotation_id]: val }));
                                    } else {
                                      setDeliveryAddr((prev) => ({ ...prev, [msg.parsed.quotation_id]: "" }));
                                    }
                                  }}
                                  value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                >
                                  <option value="">-- Select Saved Address --</option>
                                  {savedAddresses.map((addr: string, idx: number) => (
                                    <option key={idx} value={addr}>{addr}</option>
                                  ))}
                                  <option value="new">+ Enter New Address</option>
                                </select>
                              </div>
                            )}
                            
                            {(!savedAddresses.length || !savedAddresses.includes(deliveryAddr[msg.parsed.quotation_id])) && (
                              <Input
                                placeholder="Enter delivery shipping address"
                                value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                onChange={(e) => setDeliveryAddr((prev) => ({ ...prev, [msg.parsed.quotation_id]: e.target.value }))}
                                className="h-10 text-xs"
                              />
                            )}

                            <Button
                              size="sm"
                              className="h-10 text-xs w-full bg-emerald-600 hover:bg-emerald-700 text-white border-none font-semibold"
                              onClick={() => {
                                const finalAddr = (deliveryAddr[msg.parsed.quotation_id] || "").trim();
                                if (!finalAddr) {
                                  alert("Delivery address is required");
                                  return;
                                }
                                submitConfirmOrder(msg.parsed.quotation_id, finalAddr);
                              }}
                            >
                              Confirm & Convert to Order
                            </Button>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {/* Message Reactions */}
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
                  <span>{formatToLocaleTimeString(msg.created_at, { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMe && (
                    msg.isSending ? (
                      <span className="text-slate-400 animate-pulse" title="Sending...">
                        <svg className="h-3 w-3 stroke-current fill-none inline-block" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10" strokeWidth="2.5" />
                          <path d="M12 6v6l4 2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    ) : (msg.status === "read" || msg.read_at) ? (
                      <span className="text-[#53bdeb]" title="Read (Blue double tick)">
                        <CheckCheck className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    ) : msg.status === "delivered" ? (
                      <span className="text-slate-400" title="Delivered (Double tick)">
                        <CheckCheck className="h-3.5 w-3.5 stroke-[2]" />
                      </span>
                    ) : (
                      <span className="text-slate-400" title="Sent (Single tick)">
                        <Check className="h-3.5 w-3.5 stroke-[2]" />
                      </span>
                    )
                  )}
                </div>

                {/* Hover Quick Menu */}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-1 bg-white border border-slate-100 shadow-md rounded-lg p-1 z-10 ${
                    isMe ? "-left-24" : "-right-24"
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
                  {isMe && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500" onClick={() => handleDeleteMessage(msg.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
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
                        type="button"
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
          </>
        )}

        {peerIsTyping && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse px-2 shrink-0">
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
          className="absolute inset-0 bg-primary/20 border-2 border-dashed border-primary z-50 flex items-center justify-center backdrop-blur-xs transition-all"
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
        <div className="bg-indigo-50/90 border-t border-indigo-100 p-2.5 px-4 flex items-center justify-between text-xs text-indigo-900 animate-slide-up shrink-0">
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
      <form onSubmit={handleSendText} className="border-t border-slate-100 p-2 md:p-3 pb-[calc(8px+env(safe-area-inset-bottom,0px))] bg-white flex items-center gap-1.5 md:gap-2 shrink-0">
        <div className="flex items-center gap-0.5 md:gap-1">
          <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileInput} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center h-8 w-8 md:h-9 md:w-9 rounded-full hover:bg-slate-100 text-muted-foreground transition-colors"
            title="Attach file"
          >
            <Paperclip className="h-4 w-4 md:h-4.5 md:w-4.5" />
          </Button>
          <button type="button" onClick={startCamera} className="inline-flex items-center justify-center h-8 w-8 md:h-9 md:w-9 rounded-full hover:bg-slate-100 text-muted-foreground transition-colors" title="Take photo">
            <Camera className="h-4 w-4 md:h-4.5 md:w-4.5" />
          </button>
        </div>

        <Input
          placeholder="Type your message..."
          value={chatInput}
          onChange={handleInputChange}
          onFocus={() => scrollToBottom("smooth")}
          className="flex-1 bg-slate-50 border-none focus-visible:ring-1 focus-visible:ring-indigo-500/20 h-9.5 md:h-10 text-sm px-4 rounded-full"
        />

        <div className="relative">
          <Button type="button" variant="ghost" size="icon" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="h-8 w-8 md:h-9 md:w-9 text-muted-foreground rounded-full">
            <Smile className="h-4 w-4 md:h-4.5 md:w-4.5" />
          </Button>

          {showEmojiPicker && (
            <div className="absolute bottom-11 right-0 bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap gap-1.5 w-40 md:w-48 z-20">
              {emojiList.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    const newVal = chatInput + emoji;
                    setChatInput(newVal);
                    if (onDraftChange) onDraftChange(selectedConversation, newVal);
                    setShowEmojiPicker(false);
                  }}
                  className="text-base md:text-lg hover:scale-125 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <Button
          type="button"
          variant={isRecording ? "destructive" : "ghost"}
          size="icon"
          onClick={isRecording ? stopRecording : startRecording}
          className={`h-8 w-8 md:h-9 md:w-9 rounded-full ${isRecording ? "animate-pulse" : "text-muted-foreground"}`}
        >
          <Mic className="h-4 w-4 md:h-4.5 md:w-4.5" />
        </Button>

        <button type="submit" className="h-8.5 w-8.5 md:h-9.5 md:w-9.5 rounded-full shrink-0 bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white hover:shadow-md transition-all flex items-center justify-center cursor-pointer border-none">
          <Send className="h-3.5 w-3.5 md:h-4 md:w-4" />
        </button>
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

      {/* 6. Camera Capture Modal overlay */}
      {cameraActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-slate-950 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-800 flex flex-col items-center">
            <div className="flex justify-between items-center w-full pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Camera Capture</h3>
              <button type="button" onClick={stopCamera} className="text-slate-400 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-slate-800">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            </div>
            
            <div className="flex justify-center gap-4 w-full pt-2">
              <Button type="button" variant="outline" onClick={stopCamera} className="border-slate-800 text-slate-300 hover:bg-slate-900 hover:text-white">
                Cancel
              </Button>
              <Button type="button" onClick={capturePhoto} className="bg-primary hover:bg-primary/95 text-white font-bold">
                Capture & Send
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
