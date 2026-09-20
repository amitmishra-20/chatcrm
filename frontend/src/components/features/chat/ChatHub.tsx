"use client";

import React from "react";
import { useState, useEffect, useRef } from "react";
import {
  PaperPlaneTilt,
  Paperclip,
  Smiley,
  Microphone,
  X,
  CircleNotch,
  CaretRight,
  ArrowBendUpLeft,
  Camera,
  PushPin,
  MagnifyingGlass,
} from "@/components/hero-icons";
import { ChatHeader } from "./ChatHeader";
import { MessageBubble } from "./MessageBubble";
import { ChatComposer } from "./ChatComposer";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { isChatHeartbeatContent } from "@/lib/helpers";
import { formatToLocaleDateString } from "@/utils/timezone";
import type {
  Conversation,
  Message,
  Quotation,
  Offer,
  User,
  ChatCardProduct,
} from "@/types";
import type { ProductCardItem } from "./MessageBubble";

type ParsedMessage = {
  text: string;
  type: string;
  reactions: Record<string, string>;
  quotation_id: number;
  quotation_number: string;
  status?: string;
  total_value?: number;
  validity_date?: string;
  note?: string;
  invoice_number: string;
  product_id?: string;
  name?: string;
  sku?: string;
  unit_price?: number;
  image_url?: string;
  id?: number;
  products?: Array<{ product_id?: string; id?: number; name?: string; sku_code?: string; unit_price?: number; image_url?: string }>;
  file_url?: string;
  file_name?: string;
  reply_to?: { sender?: string; text?: string };
  pinned?: boolean;
};

type MessageView = Message & { parsed: ParsedMessage };

type ChatHubProps = {
  token: string;
  currentUser: User | null;
  selectedConversation: number;
  conversations: Conversation[];
  messages: Message[];
  socket: WebSocket | null;
  apiRequest: typeof apiRequest;
  onSendMessage: (content: string) => void;
  onDeleteMessageLocal: (id: number | string) => void;
  onlineUsers?: number[];
  role: string;
  quotations: Quotation[];
  offersByQuotation: Record<number, Offer[]>;
  onRespondQuotation: (id: number, action: "accept" | "reject" | "negotiate", amount?: number, comment?: string) => Promise<void>;
  onPlaceCounterOffer: (id: number, amount: number, comment: string) => Promise<void>;
  onFinalizeOffer: (quotationId: number, offerId: number) => Promise<void>;
  onConfirmOrder: (quotationId: number, address: string) => Promise<boolean | void>;
  onRequestQuotation: (product: ChatCardProduct | ChatCardProduct[]) => Promise<void>;
  onCreateQuotation?: (items: ProductCardItem[]) => void;
  onCreateOrder?: (items: ProductCardItem[]) => void;
  resolveCardCurrency?: (p: { product_id?: string; id?: number }) => string | undefined;
  formatCurrency: (val: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  quotationDownloadUrl?: (qId: number) => string;
  invoiceDownloadUrl?: (invoiceNumber: string) => string;
  onRedirectToRecord?: (type: "quotation" | "order" | "invoice") => void;
  onBackToList?: () => void;
  onToggleProfile?: () => void;
  onToggleShop?: () => void;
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
  onCreateQuotation,
  onCreateOrder,
  resolveCardCurrency,
  formatCurrency,
  statusTone,
  quotationDownloadUrl,
  invoiceDownloadUrl,
  onRedirectToRecord,
  onBackToList,
  onToggleProfile,
  onToggleShop,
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
  // Chat States
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [chatInput, setChatInput] = useState(initialDraft);

  useEffect(() => {
    setChatInput(initialDraft);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [selectedConversation, initialDraft]);
  const [isTyping, setIsTyping] = useState(false);
  const [peerIsTyping, setPeerIsTyping] = useState(false);

  // Custom Features States
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightId, setHighlightId] = useState<number | string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Audio Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);

  // Message interaction states
  const [replyMessage, setReplyMessage] = useState<MessageView | null>(null);
  const [forwardMessage, setForwardMessage] = useState<MessageView | null>(null);
  const [forwardModalOpen, setForwardModalOpen] = useState(false);
  const [activeMessageMenu, setActiveMessageMenu] = useState<number | string | null>(null);

  // Pagination states
  const [visibleLimit, setVisibleLimit] = useState(30);

  // Emoji picker closes on Esc or outside press
  useEffect(() => {
    if (!showEmojiPicker) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowEmojiPicker(false);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest("[data-emoji-picker]") && !t.closest("[aria-label='Insert emoji']")) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [showEmojiPicker]);

  // Scroll and camera states
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevConvIdRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const getImgUrl = (url: string | null | undefined) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return apiUrl(cleanPath);
  };

  // Inline Negotiation state trackers (keyed by quotation ID)
  const [counterAmount, setCounterAmount] = useState<Record<number | string, string>>({});
  const [counterComment, setCounterComment] = useState<Record<number | string, string>>({});
  const [deliveryAddr, setDeliveryAddr] = useState<Record<number | string, string>>({});
  const [showCounterBox, setShowCounterBox] = useState<Record<number | string, boolean>>({});
  const [showAddrBox, setShowAddrBox] = useState<Record<number | string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesRef = useRef<MessageView[]>([]);

  // Sync and filter messages
  useEffect(() => {
    const processed: MessageView[] = [];
    const quotationIndexMap = new Map<number, number>();

    propMessages.forEach((msg) => {
      let parsed: ParsedMessage = { text: msg.content, type: msg.message_type || "text", reactions: {}, quotation_id: 0, quotation_number: "", invoice_number: "" };
      if (msg.message_type === "quotation" || msg.message_type === "quotation_update") {
        parsed.type = "quotation";
      }
      const trimmed = msg.content ? msg.content.trim() : "";
      try {
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          const jsonParsed = JSON.parse(trimmed);
          const isQuotationContent =
            msg.message_type === "quotation" ||
            msg.message_type === "quotation_update" ||
            jsonParsed.type === "quotation" ||
            jsonParsed.type === "quotation_update" ||
            !!jsonParsed.quotation_id ||
            !!jsonParsed.quotation_number;
          parsed = {
            ...parsed,
            ...jsonParsed,
            type: isQuotationContent ? "quotation" : (jsonParsed.type || parsed.type),
            text: jsonParsed.text || (jsonParsed.type === "text" ? jsonParsed.content : "") || "",
          };
        }
      } catch {}
      if (
        msg.content !== "__typing__" &&
        msg.content !== "__stop_typing__" &&
        !msg.content.startsWith("__seen__:") &&
        !msg.content.startsWith("__delete__:") &&
        !msg.content.startsWith("__reaction__:") &&
        !isChatHeartbeatContent(msg.content)
      ) {
        const qId = parsed.quotation_id ? Number(parsed.quotation_id) : 0;
        if (parsed.type === "quotation" && qId > 0) {
          if (quotationIndexMap.has(qId)) {
            const existingIdx = quotationIndexMap.get(qId)!;
            // Update existing quotation entry in place so quotation card is never duplicated
            processed[existingIdx] = {
              ...processed[existingIdx],
              ...msg,
              id: processed[existingIdx].id,
              content: msg.content,
              parsed: {
                ...processed[existingIdx].parsed,
                ...parsed,
              },
            };
            return;
          }
          quotationIndexMap.set(qId, processed.length);
        }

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
        setTimeout(() => {
          if (scrollContainerRef.current) {
            if (typeof initialScrollPosition === "number" && initialScrollPosition > 0) {
              scrollContainerRef.current.scrollTop = initialScrollPosition;
            } else {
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
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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

    const payload: {
      type: string;
      content: string;
      reply_to?: { id: number | string; sender: string; text: string };
    } = {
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
      toast.error("Failed to upload file.");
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
      toast.error("Microphone access denied.");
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
      toast.error("Could not access camera. Please check permissions.");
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
        toast.error("Failed to capture and process image");
      }
    }
  };

  const reactToMessage = (msgId: number | string, emoji: string) => {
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
      .catch((err) => {
        console.error(err);
        toast.error("Failed to forward message.");
      });
  };

  const handleDeleteMessage = (msgId: number | string) => {
    toast.warning("Delete this message?", {
      description: "This action cannot be undone.",
      action: {
        label: "Delete",
        onClick: () => {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(`__delete__:${msgId}`);
          }
          onDeleteMessageLocal(msgId);
          setActiveMessageMenu(null);
        },
      },
      cancel: "Cancel",
    });
  };

  const filteredMessages = messages.filter((m) => {
    if (!searchQuery) return true;
    return m.parsed.text.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const [matchIdx, setMatchIdx] = useState(0);

  const gotoMatch = (idx: number) => {
    const target = filteredMessages[idx];
    if (!target) return;
    setHighlightId(target.id);
    window.setTimeout(() => setHighlightId(null), 2000);
    requestAnimationFrame(() => {
      let el = document.getElementById(`msg-${target.id}`);
      if (!el && visibleLimit < messages.length) {
        // ponytail: match older than loaded page — expand and retry after paint
        setVisibleLimit(messages.length);
        window.setTimeout(() => document.getElementById(`msg-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
        return;
      }
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  // live: each keystroke jumps to the latest matching message
  useEffect(() => {
    if (!searchOpen || !searchQuery.trim() || !filteredMessages.length) return;
    const idx = filteredMessages.length - 1;
    setMatchIdx(idx);
    gotoMatch(idx);
  }, [searchQuery, searchOpen]);

  // ponytail: keep full thread rendered while searching — matches only drive jump/highlight
  const pagedMessages = messages.slice(-visibleLimit);
  const pinnedMessages = messages.filter((m) => m.parsed.pinned);

  const submitCounterOffer = async (qId: number) => {
    const amount = Number(counterAmount[qId]);
    const comment = counterComment[qId] || "Counter offer from chat";
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid counter amount.");
      return;
    }
    await onPlaceCounterOffer(qId, amount, comment);
    setShowCounterBox((prev) => ({ ...prev, [qId]: false }));
    setCounterAmount((prev) => ({ ...prev, [qId]: "" }));
    setCounterComment((prev) => ({ ...prev, [qId]: "" }));
  };

  const submitConfirmOrder = async (qId: number, overrideAddress?: string) => {
    const address = (overrideAddress || deliveryAddr[qId] || "").trim();
    if (!address) {
      toast.error("Please enter a shipping address.");
      return;
    }
    const success = await onConfirmOrder(qId, address);
    if (success !== false) {
      setShowAddrBox((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const conv = conversations.find((c) => c.conversation_id === selectedConversation);
  const peerName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email || "U") : "U";
  const peerPhoto = conv ? conv.peer_profile_photo_url : null;
  const isPeerOnline = conv ? onlineUsers.includes(conv.peer_id) : false;
  const rawMobile = conv ? (conv.peer_mobile_number || "") : "";
  const cleanMobile = rawMobile ? String(rawMobile).replace(/\D/g, "") : "";
  const hasValidMobile = cleanMobile.length >= 7;

  if (!currentUser) {
    return (
      <div className="flex-1 flex flex-col min-w-0 bg-surface max-[821px]:absolute max-[821px]:inset-0 max-[821px]:z-3 max-[821px]:items-center max-[821px]:justify-center p-8">
        <CircleNotch className="h-8 w-8 animate-spin text-[var(--primary)]" />
        <p className="text-xs font-semibold text-[var(--muted)] mt-2">Loading chat...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-surface max-[821px]:absolute max-[821px]:inset-0 max-[821px]:z-3" onDragEnter={handleDrag}>
      {/* Pinned Messages Bar */}
      {pinnedMessages.length > 0 && (
        <div className="shrink-0 flex items-center gap-2.5 bg-[rgba(180,83,9,.08)] border border-[rgba(180,83,9,.22)] rounded-xl py-[9px] px-3.5 mb-[22px] text-xs text-warning">
          <PushPin size={14} weight="fill" className="text-[var(--warning)] shrink-0" />
          <span className="font-bold whitespace-nowrap overflow-hidden text-ellipsis">&quot;{pinnedMessages[pinnedMessages.length - 1].parsed.text}&quot;</span>
          <Badge variant="outline" className="ml-auto bg-[rgba(180,83,9,.14)] border border-[rgba(180,83,9,.25)] rounded-full py-0.5 px-2 text-[10.5px] font-extrabold whitespace-nowrap">
            {pinnedMessages.length} total
          </Badge>
        </div>
      )}

      {/* Thread Header */}
      <ChatHeader
        peerName={peerName}
        peerPhoto={peerPhoto}
        isPeerOnline={isPeerOnline}
        hasValidMobile={hasValidMobile}
        cleanMobile={cleanMobile}
        isOnline={isOnline}
        isSyncing={isSyncing}
        onBackToList={onBackToList}
        onToggleConversationsSidebar={onToggleConversationsSidebar}
        onZoomDp={onZoomDp}
        onSearchToggle={() => setSearchOpen(!searchOpen)}
        onToggleProfile={onToggleProfile}
        onToggleShop={onToggleShop}
        showShop={true}
        searchOpen={searchOpen}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onCloseSearch={() => { setSearchQuery(""); setSearchOpen(false); }}
        matchCount={filteredMessages.length}
        matchIndex={Math.min(matchIdx, Math.max(filteredMessages.length - 1, 0))}
        onMatchPrev={() => { const n = (matchIdx - 1 + filteredMessages.length) % filteredMessages.length; setMatchIdx(n); gotoMatch(n); }}
        onMatchNext={() => { const n = (matchIdx + 1) % filteredMessages.length; setMatchIdx(n); gotoMatch(n); }}
      />

      {/* Thread Body / Message Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto pt-5 px-7 pb-2.5 bg-gradient-to-b from-bg to-surface-2"
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onScroll={handleScroll}
      >
        <div className="max-w-[760px] mx-auto">
          <MessageBubble
            messages={pagedMessages}
            visibleLimit={visibleLimit}
            onLoadMore={() => setVisibleLimit((prev) => prev + 30)}
            filteredCount={messages.length}
            highlightId={highlightId}
            currentUser={currentUser}
            chatLoading={chatLoading}
            quotations={quotations}
            offersByQuotation={offersByQuotation}
            formatCurrency={formatCurrency}
            statusTone={statusTone}
            quotationDownloadUrl={quotationDownloadUrl}
            invoiceDownloadUrl={invoiceDownloadUrl}
            onRedirectToRecord={onRedirectToRecord}
            onZoomDp={onZoomDp}
            onRequestQuotation={onRequestQuotation}
            onCreateQuotation={onCreateQuotation}
            onCreateOrder={onCreateOrder}
            resolveCardCurrency={resolveCardCurrency}
            role={role}
            onReplyMessage={setReplyMessage}
            onForwardMessage={setForwardMessage}
            onOpenForwardModal={() => setForwardModalOpen(true)}
            onDeleteMessage={handleDeleteMessage}
            activeMessageMenu={activeMessageMenu}
            onSetActiveMessageMenu={setActiveMessageMenu}
            onReactToMessage={reactToMessage}
            counterAmount={counterAmount}
            onSetCounterAmount={(id, val) => setCounterAmount((prev) => ({ ...prev, [id]: val }))}
            counterComment={counterComment}
            onSetCounterComment={(id, val) => setCounterComment((prev) => ({ ...prev, [id]: val }))}
            showCounterBox={showCounterBox}
            onToggleCounterBox={(id) => setShowCounterBox((prev) => ({ ...prev, [id]: !prev[id] }))}
            onSubmitCounterOffer={submitCounterOffer}
            deliveryAddr={deliveryAddr}
            onSetDeliveryAddr={(id, val) => setDeliveryAddr((prev) => ({ ...prev, [id]: val }))}
            showAddrBox={showAddrBox}
            onToggleAddrBox={(id) => setShowAddrBox((prev) => ({ ...prev, [id]: !prev[id] }))}
            onSubmitConfirmOrder={submitConfirmOrder}
            onRespondQuotation={onRespondQuotation}
            onFinalizeOffer={onFinalizeOffer}
            token={token}
            selectedConversation={selectedConversation}
            conversations={conversations}
          />

          {peerIsTyping && (
            <div className="flex items-center gap-2 py-2 px-4">
              <div className="inline-flex items-center gap-1 bg-surface-2 rounded-full px-3 py-2">
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-[bounce_1.2s_infinite_0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-[bounce_1.2s_infinite_200ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-[bounce_1.2s_infinite_400ms]" />
              </div>
              <span className="text-muted text-[12.5px]">Business partner is typing...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Drag & Drop File Upload Overlay */}
      {dragActive && (
        <div
          className="absolute inset-0 bg-[rgba(194,65,12,.2)] border-2 border-dashed border-[var(--primary)] z-50 flex items-center justify-center backdrop-blur-sm animate-fade"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
        >
          <div className="bg-[var(--surface)] p-6 rounded-[14px] shadow-[var(--shadow-sm)] flex flex-col items-center gap-3 text-center">
            <Paperclip size={32} className="text-[var(--primary)] animate-[blink_1.2s_infinite]" />
            <p className="font-bold text-[var(--text)]">Drop files here to upload</p>
            <p className="text-xs text-[var(--muted)]">Supports Images, PDFs, and Documents (max 10MB)</p>
          </div>
        </div>
      )}

      {/* Uploading Spinner */}
      {uploading && (
        <div className="absolute inset-0 bg-white/60 z-50 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <CircleNotch size={32} className="animate-spin text-[var(--primary)]" />
            <p className="text-xs font-semibold text-[var(--muted)]">Uploading attachment...</p>
          </div>
        </div>
      )}

      {/* Reply preview bar */}
      {replyMessage && (
        <div className="shrink-0 bg-primary-soft border-t border-primary-border py-2.5 px-6 flex items-center gap-3 text-xs text-text-2 animate-[slideUp_0.35s_var(--ease-premium)_both]">
          <ArrowBendUpLeft size={15} className="text-[var(--primary)] shrink-0" />
          <div className="flex-1 min-w-0">
            <b className="block text-[11px] mb-px text-primary">Replying to:</b>
            <span className="text-xs overflow-hidden text-ellipsis whitespace-nowrap">&quot;{replyMessage.parsed.text}&quot;</span>
          </div>
          <button className="ml-auto w-7 h-7 flex items-center justify-center rounded-[8px] text-muted shrink-0 hover:bg-surface-2" onClick={() => setReplyMessage(null)} title="Cancel reply">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Composer */}
      <ChatComposer
        chatInput={chatInput}
        onInputChange={handleInputChange}
        onSend={handleSendText}
        onFileAttach={() => fileInputRef.current?.click()}
        onCameraOpen={startCamera}
        isRecording={isRecording}
        onToggleRecording={isRecording ? stopRecording : startRecording}
        showEmojiPicker={showEmojiPicker}
        onToggleEmojiPicker={() => setShowEmojiPicker(!showEmojiPicker)}
        onEmojiSelect={(emoji) => {
          const newVal = chatInput + emoji;
          setChatInput(newVal);
          if (onDraftChange) onDraftChange(selectedConversation, newVal);
          setShowEmojiPicker(false);
        }}
        textareaRef={textareaRef}
        fileInputRef={fileInputRef}
        onFileInputChange={handleFileInput}
        scrollToBottom={scrollToBottom}
      />

      {/* Forward Message Modal */}
      {forwardModalOpen && (
        <Dialog open onOpenChange={(open) => { if (!open) { setForwardModalOpen(false); setForwardMessage(null); } }}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-[14.5px] font-bold">Forward Message</DialogTitle>
            </DialogHeader>
            <div className="max-h-60 overflow-y-auto flex flex-col gap-2">
              {conversations.map((c) => (
                <button
                  key={c.conversation_id}
                  onClick={() => forwardToChat(c.conversation_id)}
                  className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold h-10 justify-between w-full"
                >
                  <span>{c.peer_business_name || c.peer_name}</span>
                  <CaretRight size={16} />
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Camera Capture Modal overlay */}
      {cameraActive && (
        <Dialog open onOpenChange={(open) => { if (!open) stopCamera(); }}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-[14.5px] font-bold">Camera Capture</DialogTitle>
            </DialogHeader>
            <div className="px-[22px] py-[14px] pb-5 flex flex-col items-center gap-4">
              <div className="relative w-full aspect-video bg-black rounded-[14px] overflow-hidden border border-border">
                <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              </div>
              <div className="flex justify-center gap-2.5 w-full">
                <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold" onClick={stopCamera}>
                  Cancel
                </button>
                <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary px-4 py-2 text-xs font-semibold" onClick={capturePhoto}>
                  Capture & Send
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
