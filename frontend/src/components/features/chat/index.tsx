"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatToLocaleTimeString } from "@/utils/timezone";
import { formatCurrency, statusTone, formatLastMessagePreview } from "@/lib/helpers";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ChatHub from "./ChatHub";
import ChatDrawer from "./ChatDrawer";
import { useAuthContext } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { useUIStore } from "@/stores/uiStore";
import {
  useChatStore,
  useVisibleConversations,
  useSelectedConversationMeta,
} from "@/stores/chatStore";
import { useNotificationStore } from "@/stores/notificationStore";
import * as db from "@/utils/db";
import {
  UserPlus,
  ChatsTeardrop,
  MagnifyingGlass,
  UsersThree,
  HandWaving,
  WifiSlash,
  X,
  CircleNotch,
} from "@phosphor-icons/react";
import type {
  ChatCardProduct,
  ChatSearchUser,
  Conversation,
  Invoice,
  MainTab,
  Message,
  Offer,
  Order,
  Product,
  QuoteLine,
  Quotation,
  Role,
  User,
} from "@/types";

const filterTabs = ["all", "unread", "business", "customer"] as const;
type FilterType = typeof filterTabs[number];

export default function ChatFeature() {
  const {
    token,
    role,
    currentUser,
    signOut,
  } = useAuthContext();
  const {
    selectedConversation,
    setSelectedConversation,
    onlineUsers,
    isOnline,
    isSyncing,
    chatLoading,
    conversationsSidebarOpen,
    setConversationsSidebarOpen,
    chatResults,
    setChatResults,
    searchDebounceRef,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleDeleteMessageLocal,
    handleSendProductCard,
    draftsCache,
    scrollPositionCache,
    setDraft,
    setScrollPosition,
  } = useChatContext();

  // High-churn chat state comes straight from the store — this component no
  // longer re-renders via the context provider.
  const conversations = useChatStore((st) => st.conversations);
  const messages = useChatStore((st) => st.messages);
  const socket = useChatStore((st) => st.socket);
  const chatListQuery = useChatStore((st) => st.chatListQuery);
  const setChatListQuery = useChatStore((st) => st.setChatListQuery);
  const chatQuery = useChatStore((st) => st.chatQuery);
  const setChatQuery = useChatStore((st) => st.setChatQuery);
  const visibleConversations = useVisibleConversations();
  const selectedConversationMeta = useSelectedConversationMeta();
  const {
    quotations,
    offersByQuotation,
    saveChatQuotation,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    quotationDownloadUrl,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteLines,
    setChatQuoteLines,
  } = useQuotationsContext();
  const {
    handleCreateDirectOrder,
    invoiceDownloadUrl,
    handleRedirectToRecord,
    orders,
    invoices,
  } = useOrdersInvoicesContext();
  const { products, peerProducts, requestQuotationForProduct } = useProductsContext();
  const activeTimezone = useUIStore((s) => s.activeTimezone);
  const showMobileRecords = useUIStore((s) => s.showMobileRecords);
  const setShowMobileRecords = useUIStore((s) => s.setShowMobileRecords);
  const mobileProfileDropdownOpen = useUIStore((s) => s.mobileProfileDropdownOpen);
  const setMobileProfileDropdownOpen = useUIStore((s) => s.setMobileProfileDropdownOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const setZoomedDp = useUIStore((s) => s.setZoomedDp);
  const unreadNotificationCount = useNotificationStore(
    (s) => s.notifications.filter((n) => !n.is_read).length,
  );
  const router = useRouter();
  const [convFilter, setConvFilter] = React.useState<FilterType>("all");
  const listSearchInputRef = React.useRef<HTMLInputElement>(null);

  const focusListSearch = React.useCallback(() => {
    listSearchInputRef.current?.focus();
  }, []);

  const onDraftChange = React.useCallback(
    (convId: number, text: string) => {
      setDraft(convId, text);
      db.saveOfflineMeta(String(convId), { draft: text }).catch(() => {});
    },
    [setDraft],
  );

  const onScrollPositionChange = React.useCallback(
    (convId: number, scrollTop: number) => {
      setScrollPosition(convId, scrollTop);
      db.saveOfflineMeta(String(convId), { scrollTop }).catch(() => {});
    },
    [setScrollPosition],
  );

  const onCloseConversation = React.useCallback(() => {
    setSelectedConversation(null);
    setShowMobileRecords(false);
  }, [setSelectedConversation, setShowMobileRecords]);

  const onCloseRecordsDrawer = React.useCallback(() => {
    setShowMobileRecords(false);
  }, [setShowMobileRecords]);

  const onRedirectToRecord = React.useCallback(
    (type: "quotation" | "order" | "invoice") => {
      handleRedirectToRecord(type);
    },
    [handleRedirectToRecord],
  );

  const onViewQuotation = React.useCallback(
    (_quotation: Quotation) => {
      window.location.href = "/quotations";
    },
    [],
  );

  const onViewOrder = React.useCallback(
    (_order: Order) => {
      window.location.href = "/orders";
    },
    [],
  );

  const onViewInvoice = React.useCallback(
    (_invoice: Invoice) => {
      window.location.href = "/invoices";
    },
    [],
  );

  const setActiveTab = React.useCallback(
    (tab: MainTab) => {
      router.push(`/${tab === "overview" ? "" : tab}`);
    },
    [router],
  );

  const filteredConversations = visibleConversations.filter((c) => {
    if (convFilter === "unread") return (c.unread_count || 0) > 0;
    if (convFilter === "business") return c.peer_role === "business";
    if (convFilter === "customer") return c.peer_role === "customer";
    return true;
  });

  const unreadCount = conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);

  return (
    <>
      {/* ===== Conversation Panel ===== */}
      <div className={cn(
        "w-[336px] shrink-0 border-r border-border flex flex-col bg-surface min-h-0 max-[821px]:absolute max-[821px]:inset-0 max-[821px]:w-full max-[821px]:z-2",
        selectedConversation && !conversationsSidebarOpen && "hidden min-[822px]:flex"
      )}>
        <div className="h-[70px] px-[18px] flex items-center gap-[10px] border-b border-border shrink-0">
          <div className="flex-1 min-w-0">
            <h1 className="font-[family-name:var(--font-head)] text-[19px] tracking-[-0.02em]">Live Chat</h1>
            <p className="text-[11.5px] text-muted leading-tight mt-[2px]">{unreadCount > 0 ? `${unreadCount} unread conversation${unreadCount > 1 ? "s" : ""}` : `${conversations.length} conversation${conversations.length !== 1 ? "s" : ""}`}</p>
          </div>
          <button
            className="w-[34px] h-[34px] inline-flex items-center justify-center rounded-[10px] text-muted transition-[background,color] border border-border cursor-pointer hover:bg-primary-soft hover:text-primary"
            title="Search & add users"
            onClick={focusListSearch}
          >
            <UserPlus weight="regular" size={17} />
          </button>
        </div>

        <div className="relative mx-[18px] mt-3 mb-3">
          <MagnifyingGlass weight="regular" size={18} className="absolute left-[13px] top-1/2 -translate-y-1/2 text-faint pointer-events-none" />
          <input
            ref={listSearchInputRef}
            aria-label="Search conversations or find users"
            className="w-full h-[42px] pl-[38px] pr-[14px] text-[13px] rounded-[var(--radius-ctrl)] border border-border bg-surface-2 text-text placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Search conversations or find users…"
            value={chatListQuery}
            onChange={(e) => {
              const val = e.target.value;
              setChatListQuery(val);
              setChatQuery(val);
              if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
              if (val.trim()) {
                searchDebounceRef.current = setTimeout(() => {
                  searchChatUsers(val, false);
                }, 300);
              } else {
                setChatResults([]);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                searchChatUsers(chatListQuery, true);
              }
            }}
          />
        </div>

        <div className="flex gap-1.5 px-[18px] pb-3 border-b border-border">
          {filterTabs.map((f) => (
            <button
              key={f}
              className={cn(
                "py-[6px] px-[13px] rounded-full text-[12px] font-bold text-muted border border-border bg-surface-2 cursor-pointer transition-[background,color] hover:text-text",
                convFilter === f && "bg-primary-soft text-primary border-primary-border"
              )}
              aria-pressed={convFilter === f}
              onClick={() => setConvFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-[10px] pb-[12px] max-[821px]:pb-[calc(80px+env(safe-area-inset-bottom))]">
          {/* MagnifyingGlass results */}
          {chatResults.map((user) => {
            const isAlreadyContacted = conversations.some((c) => c.peer_id === user.id);
            return (
              <button
                key={`search-${user.id}`}
                className="w-full flex gap-3 py-3 px-2.5 rounded-[14px] cursor-pointer transition-colors hover:bg-surface-2 text-left"
                onClick={() => {
                  connectUser(user);
                  setChatResults([]);
                  setChatQuery("");
                  setChatListQuery("");
                  setConversationsSidebarOpen(false);
                }}
              >
                <div className="relative shrink-0">
                  <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: "var(--primary)", color: "#fff" }}>
                    {user.profile_photo_url ? (
                      <img
                        src={user.profile_photo_url.startsWith("http") ? user.profile_photo_url : apiUrl(user.profile_photo_url)}
                        alt={user.full_name}
                        style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                      />
                    ) : (
                      <span>{(user.full_name || "U").charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                </div>
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-center">
                    <span className="text-[13.5px] font-bold whitespace-nowrap overflow-hidden text-ellipsis">{user.full_name}</span>
                  </div>
                  <div className="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis mt-[3px] flex items-center gap-[5px] min-w-0">
                    <span>{user.user_id}</span>
                  </div>
                </div>
                {!isAlreadyContacted && (
                  <div className="flex flex-col items-end gap-1.5 shrink-0 h-[38px] justify-between">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-success-soft text-success text-[10px] font-bold">New</span>
                  </div>
                )}
              </button>
            );
          })}

          {/* Conversation list */}
          {filteredConversations.map((c) => {
            const isSelected = selectedConversation === c.conversation_id;
            const peerName = c.peer_business_name || c.peer_name || "User";
            const peerOnline = onlineUsers.includes(c.peer_id);

            return (
              <div
                key={c.conversation_id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                className={cn(
                  "w-full flex gap-3 py-3 px-2.5 rounded-[14px] cursor-pointer transition-colors hover:bg-surface-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  isSelected && "bg-primary-soft"
                )}
                onClick={() => {
                  setSelectedConversation(c.conversation_id);
                  setShowMobileRecords(false);
                  setConversationsSidebarOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedConversation(c.conversation_id);
                    setShowMobileRecords(false);
                    setConversationsSidebarOpen(false);
                  }
                }}
              >
                <div className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={c.peer_profile_photo_url ? `View ${peerName}'s profile picture` : undefined}
                    tabIndex={c.peer_profile_photo_url ? 0 : -1}
                    className={cn(
                      "w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 border-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      c.peer_profile_photo_url ? "cursor-pointer" : "cursor-default"
                    )}
                    style={{
                      background: c.peer_profile_photo_url ? "transparent" : "var(--primary)",
                      color: "#fff",
                    }}
                    onClick={(e) => {
                      if (c.peer_profile_photo_url) {
                        e.stopPropagation();
                        const url = c.peer_profile_photo_url.startsWith("http")
                          ? c.peer_profile_photo_url
                          : apiUrl(c.peer_profile_photo_url);
                        setZoomedDp({ url, name: peerName });
                      }
                    }}
                  >
                    {c.peer_profile_photo_url ? (
                      <img
                        src={c.peer_profile_photo_url.startsWith("http") ? c.peer_profile_photo_url : apiUrl(c.peer_profile_photo_url)}
                        alt={peerName}
                        style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                      />
                    ) : (
                      <span>{peerName.charAt(0).toUpperCase()}</span>
                    )}
                  </button>
                  {peerOnline && (
                    <span className="absolute bottom-[-1px] right-[-1px] w-[10px] h-[10px] rounded-full bg-success border-2 border-surface" />
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-center">
                    <span className="text-[13.5px] font-bold whitespace-nowrap overflow-hidden text-ellipsis">{peerName}</span>
                  </div>
                  <div className="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis mt-[3px] flex items-center gap-[5px] min-w-0">
                    {c.last_message_sender_id === currentUser?.id && (
                      <span className="text-muted font-semibold">You: </span>
                    )}
                    <span>{c.last_message_content ? formatLastMessagePreview(c.last_message_content) : "No messages yet"}</span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0 h-[38px] justify-between">
                  {c.last_message_time && (
                    <span className="text-[10.5px] text-faint whitespace-nowrap">{formatToLocaleTimeString(c.last_message_time, { hour: "2-digit", minute: "2-digit" })}</span>
                  )}
                  {(c.unread_count || 0) > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-[6px] rounded-full bg-primary text-white text-[10px] font-extrabold">{c.unread_count}</span>
                  )}
                </div>
              </div>
            );
          })}

          {/* List loading */}
          {chatLoading && !chatResults.length && !filteredConversations.length && (
            <div className="py-8 flex items-center justify-center gap-2 text-faint text-xs font-semibold" role="status">
              <CircleNotch size={16} className="animate-spin" />
              Loading conversations…
            </div>
          )}

          {/* Empty state */}
          {!chatLoading && !chatResults.length && filteredConversations.length === 0 && (
            <div className="py-[34px] px-4 text-center text-faint text-xs font-semibold leading-[1.6]">
              {conversations.length === 0 ? (
                <div className="flex flex-col items-center">
                  <div className="w-14 h-14 rounded-[16px] bg-surface-2 flex items-center justify-center mb-3">
                    <ChatsTeardrop weight="regular" size={26} className="text-faint" />
                  </div>
                  <div className="text-text text-[13px] font-bold">No conversations yet</div>
                  <div className="text-muted text-[11.5px] mt-1 leading-relaxed">
                    Use the search bar above to find users and start chatting
                  </div>
                </div>
              ) : (
                "No conversations match this filter."
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===== Thread Area ===== */}
      {selectedConversation ? (
        <div className={cn(
          "flex-1 flex flex-col min-[822px]:flex-row min-h-0 overflow-hidden max-[821px]:absolute max-[821px]:inset-0 max-[821px]:z-3 max-[821px]:bg-surface",
            showMobileRecords && "min-[822px]:flex"
        )}>
          <div className="flex-1 min-w-0 flex flex-col min-h-0">
            <ChatHub
              token={token}
              currentUser={currentUser}
              selectedConversation={selectedConversation}
              conversations={conversations}
              messages={messages}
              socket={socket}
              apiRequest={apiRequest}
              onSendMessage={handleSendMessage}
              onDeleteMessageLocal={handleDeleteMessageLocal}
              onlineUsers={onlineUsers}
              role={role}
              quotations={quotations}
              offersByQuotation={offersByQuotation}
              onRespondQuotation={respondQuotation}
              onPlaceCounterOffer={placeCounterOffer}
              onFinalizeOffer={finalizeOffer}
              onConfirmOrder={confirmOrderFromQuotation}
              onRequestQuotation={requestQuotationForProduct}
              formatCurrency={formatCurrency}
              statusTone={statusTone}
              quotationDownloadUrl={quotationDownloadUrl}
              invoiceDownloadUrl={invoiceDownloadUrl}
              onRedirectToRecord={onRedirectToRecord}
              timezone={activeTimezone}
              onBackToList={onCloseConversation}
              onToggleRecords={() => setShowMobileRecords(!showMobileRecords)}
              onToggleConversationsSidebar={() => setConversationsSidebarOpen(!conversationsSidebarOpen)}
              onZoomDp={(url, name) => setZoomedDp({ url, name })}
              chatLoading={chatLoading}
              isOnline={isOnline}
              isSyncing={isSyncing}
              initialDraft={draftsCache.current[selectedConversation] || ""}
              onDraftChange={onDraftChange}
              initialScrollPosition={scrollPositionCache.current[selectedConversation] || 0}
              onScrollPositionChange={onScrollPositionChange}
            />
          </div>

          {/* Records Drawer */}
          <div className={cn(
            "absolute inset-0 z-50 flex flex-col w-full bg-surface transition-transform duration-200 min-[822px]:relative min-[822px]:z-auto min-[822px]:w-[300px] min-[822px]:shrink-0 min-[822px]:border-l min-[822px]:border-border",
            showMobileRecords ? "translate-x-0" : "translate-x-full min-[822px]:hidden"
          )}>
            <div className="flex items-center justify-between gap-[10px] px-[18px] pt-[20px] pb-[14px] border-b border-border">
              <div>
                <h3 className="font-[family-name:var(--font-head)] text-[15.5px]">Records & actions</h3>
                <small className="text-muted text-[11.5px]">For this conversation</small>
              </div>
              <button className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text ml-auto" aria-label="Close records drawer" onClick={onCloseRecordsDrawer}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ChatDrawer
                peerUser={{ id: selectedConversationMeta?.peer_id }}
                role={role}
                quotations={quotations}
                orders={orders}
                invoices={invoices}
                products={products}
                peerProducts={peerProducts}
                chatQuoteValidity={chatQuoteValidity}
                setChatQuoteValidity={setChatQuoteValidity}
                chatQuoteDiscount={chatQuoteDiscount}
                setChatQuoteDiscount={setChatQuoteDiscount}
                chatQuoteShipping={chatQuoteShipping}
                setChatQuoteShipping={setChatQuoteShipping}
                chatQuoteLines={chatQuoteLines}
                setChatQuoteLines={setChatQuoteLines}
                onSendProductCard={handleSendProductCard}
                onSendChatQuotation={saveChatQuotation}
                onRequestQuotation={requestQuotationForProduct}
                onSendDirectOrder={handleCreateDirectOrder}
                onViewQuotation={onViewQuotation}
                onViewOrder={onViewOrder}
                onViewInvoice={onViewInvoice}
                formatCurrency={formatCurrency}
                statusTone={statusTone}
              />
            </div>
          </div>

          {showMobileRecords && (
            <div className="fixed inset-0 bg-[hsl(var(--overlay)/0.42)] backdrop-blur-xs z-40 min-[822px]:hidden" onClick={onCloseRecordsDrawer} />
          )}
        </div>
      ) : (
        /* ===== Thread Empty State ===== */
        <div className="flex-1 flex flex-col min-w-0 bg-surface items-center justify-center max-[821px]:absolute max-[821px]:inset-0 max-[821px]:z-1">
          <div className="text-center max-w-[320px] px-6">
            <div className="w-[72px] h-[72px] rounded-[20px] bg-primary-soft flex items-center justify-center mx-auto mb-5">
              <ChatsTeardrop weight="regular" size={32} className="text-primary" />
            </div>
            <h3 className="font-[family-name:var(--font-head)] text-lg font-bold text-text mb-2">
              Select a conversation
            </h3>
            <p className="text-[13px] text-muted leading-relaxed">
              Pick a chat from the left panel to start messaging, or find new users to connect with.
            </p>
            <Button
              variant="default"
              size="sm"
              className="mt-5"
              onClick={focusListSearch}
            >
              <UserPlus weight="regular" size={16} />Find Users
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
