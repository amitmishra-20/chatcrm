"use client";
import React from "react";
import { useRouter } from "next/navigation";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatToLocaleTimeString } from "@/utils/timezone";
import { formatCurrency, statusTone, formatLastMessagePreview } from "@/lib/helpers";
import { Button } from "@/components/ui/button";
import ChatHub from "./ChatHub";
import ChatContactPanel from "./ChatContactPanel";
import { ChatProductPicker } from "./ChatProductPicker";
import CreateQuotationDialog from "../quotations/CreateQuotationDialog";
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
  ChatsTeardrop,
  MagnifyingGlass,
  UserPlus,
} from "@/components/hero-icons";
import type {
  Invoice,
  MainTab,
  Order,
  Quotation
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
    handleSendProductCards,
    handleDeleteMessageLocal,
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
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    quotationDownloadUrl,
    setQuoteCreateOpen,
    setQuoteLines,
    setQuoteDiscount,
    setQuoteShipping,
  } = useQuotationsContext();
  const {
    invoiceDownloadUrl,
    handleRedirectToRecord,
    orders,
    invoices,
  } = useOrdersInvoicesContext();
  const { products, peerProducts, requestQuotationForProduct } = useProductsContext();
  const [shopOpen, setShopOpen] = React.useState(false);
  const [chatCardAction, setChatCardAction] = React.useState<"quotation" | "order">("quotation");
  const activeTimezone = useUIStore((s) => s.activeTimezone);
  const showProfilePanel = useUIStore((s) => s.showProfilePanel);
  const setShowProfilePanel = useUIStore((s) => s.setShowProfilePanel);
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
    setShowProfilePanel(false);
  }, [setSelectedConversation, setShowProfilePanel]);

  const onCloseProfilePanel = React.useCallback(() => {
    setShowProfilePanel(false);
  }, [setShowProfilePanel]);

  const onRedirectToRecord = React.useCallback(
    (type: "quotation" | "order" | "invoice") => {
      handleRedirectToRecord(type);
    },
    [handleRedirectToRecord],
  );

  // Old product cards (pre-`id` payloads) only carry the SKU string
  // (product_id); resolve the numeric id from the catalog so quotation/order
  // items stay valid integers.
  const resolveProductId = React.useCallback(
    (it: { id?: number; product_id?: string; sku?: string }) => {
      if (typeof it.id === "number" && it.id > 0) return it.id;
      const match = products.find(
        (p) => p.product_id === it.product_id || p.sku_code === it.product_id || String(p.id) === it.product_id,
      );
      return match?.id ?? 0;
    },
    [products],
  );

  const onCreateQuotationFromCard = React.useCallback(
    (
      items: Array<{ id?: number; product_id?: string; name?: string; unit_price?: number; quantity?: number }>,
    ) => {
      if (!selectedConversation) return;
      setQuoteLines(
        items.map((it) => ({
          productId: String(resolveProductId(it)),
          quantity: it.quantity ?? 1,
        })),
      );
      setQuoteDiscount(0);
      setQuoteShipping(0);
      setChatCardAction("quotation");
      setQuoteCreateOpen(true);
    },
    [selectedConversation, setQuoteLines, setQuoteDiscount, setQuoteShipping, setQuoteCreateOpen, resolveProductId],
  );

  const onCreateOrderFromCard = React.useCallback(
    (
      items: Array<{ id?: number; product_id?: string; name?: string; unit_price?: number; quantity?: number }>,
    ) => {
      if (!selectedConversation) return;
      setQuoteLines(
        items.map((it) => ({
          productId: String(resolveProductId(it)),
          quantity: it.quantity ?? 1,
        })),
      );
      setQuoteDiscount(0);
      setQuoteShipping(0);
      setChatCardAction("order");
      setQuoteCreateOpen(true);
    },
    [selectedConversation, setQuoteLines, setQuoteDiscount, setQuoteShipping, setQuoteCreateOpen, resolveProductId],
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

  const currentConversation = conversations.find((c) => c.conversation_id === selectedConversation);
  const panelPeerName = currentConversation?.peer_business_name || currentConversation?.peer_name || "User";
  const panelPeerOnline = currentConversation
    ? onlineUsers.includes(currentConversation.peer_id)
    : false;

  return (
    <>
      {/* ===== Conversation Panel ===== */}
      <div className={cn(
        "w-[400px] shrink-0 border-r border-border flex flex-col bg-surface min-h-0 min-[822px]:w-[340px] max-[821px]:absolute max-[821px]:inset-0 max-[821px]:w-full max-[821px]:z-2",
        selectedConversation && !conversationsSidebarOpen && "hidden min-[822px]:flex"
      )}>
        <div className="h-[70px] px-[18px] flex items-center gap-[10px] border-b border-border shrink-0">
          <div className="flex-1 min-w-0">
            <h1 className="font-[family-name:var(--font-head)] text-[19px] tracking-[-0.02em]">Live Chat</h1>
            <p className="text-[11.5px] text-muted leading-tight mt-[2px]">{unreadCount > 0 ? `${unreadCount} unread conversation${unreadCount > 1 ? "s" : ""}` : `${conversations.length} conversation${conversations.length !== 1 ? "s" : ""}`}</p>
          </div>
          <button
            className="w-[42px] h-[42px] inline-flex items-center justify-center rounded-[10px] text-muted transition-[background,color] border border-border cursor-pointer hover:bg-primary-soft hover:text-primary"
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

        <div className="flex-1 overflow-y-auto pt-2.5 pb-[16px] max-[821px]:pb-[calc(80px+env(safe-area-inset-bottom))]">
          {/* MagnifyingGlass results */}
          {chatResults.map((user) => {
            const isAlreadyContacted = conversations.some((c) => c.peer_id === user.id);
            return (
              <button
                key={`search-${user.id}`}
                className="w-full flex gap-3.5 py-[15px] px-[18px] cursor-pointer transition-colors hover:bg-surface-2 text-left"
                onClick={() => {
                  connectUser(user);
                  setChatResults([]);
                  setChatQuery("");
                  setChatListQuery("");
                  setConversationsSidebarOpen(false);
                }}
              >
                <div className="relative shrink-0">
                  <div className="w-[42px] h-[42px] rounded-full flex items-center justify-center font-extrabold text-[13px] text-white shrink-0" style={{ background: "var(--primary)", color: "#fff" }}>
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
                  <div className="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis mt-[4px] flex items-center gap-[5px] min-w-0">
                    <span>{user.user_id}</span>
                  </div>
                </div>
                {!isAlreadyContacted && (
                  <div className="flex flex-col items-end gap-1.5 shrink-0 h-[42px] justify-between">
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
                  "w-full flex gap-3.5 py-[15px] px-[18px] cursor-pointer transition-colors hover:bg-surface-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  isSelected && "bg-primary-soft ring-1 ring-primary-border"
                )}
                onClick={() => {
                  setSelectedConversation(c.conversation_id);
                  setShowProfilePanel(false);
                  setConversationsSidebarOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedConversation(c.conversation_id);
                    setShowProfilePanel(false);
                    setConversationsSidebarOpen(false);
                  }
                }}
              >
                <div className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={c.peer_profile_photo_url ? `View ${peerName}'s profile picture` : undefined}
                    tabIndex={-1}
                    className={cn(
                      "w-[42px] h-[42px] rounded-full flex items-center justify-center font-extrabold text-[13px] text-white shrink-0 border-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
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
                    <span className={cn("text-[13.5px] font-bold whitespace-nowrap overflow-hidden text-ellipsis", isSelected && "text-primary")}>{peerName}</span>
                  </div>
                  <div className="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis mt-[4px] flex items-center gap-[5px] min-w-0">
                    {c.last_message_sender_id === currentUser?.id && (
                      <span className="text-muted font-semibold">You: </span>
                    )}
                    <span>{c.last_message_content ? formatLastMessagePreview(c.last_message_content) : "No messages yet"}</span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0 h-[42px] justify-between">
                  {c.last_message_time && (
                    <span className={cn("text-[11.5px] text-muted whitespace-nowrap", isSelected && "text-primary")}>{formatToLocaleTimeString(c.last_message_time, { hour: "2-digit", minute: "2-digit" })}</span>
                  )}
                  {(c.unread_count || 0) > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-[6px] rounded-full bg-primary text-white text-[11px] font-extrabold">{c.unread_count}</span>
                  )}
                </div>
              </div>
            );
          })}

          {/* List loading */}
          {chatLoading && !chatResults.length && !filteredConversations.length && (
            <div className="flex flex-col" role="status" aria-live="polite">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="w-full flex gap-3.5 py-[15px] px-[18px]">
                  <div className="skeleton w-[42px] h-[42px] rounded-full shrink-0" />
                  <div className="flex-1 min-w-0 py-1 flex flex-col gap-2">
                    <div className="skeleton h-3.5 w-2/5 rounded" />
                    <div className="skeleton h-2.5 w-3/5 rounded" />
                  </div>
                  <div className="flex flex-col items-end gap-1.5 mt-1 shrink-0">
                    <div className="skeleton h-2.5 w-11 rounded" />
                  </div>
                </div>
              ))}
              <span className="sr-only">Loading conversations</span>
            </div>
          )}

          {/* Empty state */}
          {!chatLoading && !chatResults.length && filteredConversations.length === 0 && (
            <div className="py-[34px] px-4 text-center text-muted text-xs font-semibold leading-[1.6]">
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
            "relative flex-1 flex min-h-0 overflow-hidden max-[821px]:absolute max-[821px]:inset-0 max-[821px]:z-3 max-[821px]:bg-surface"
          )}>
          <div
            className={cn(
              "flex-1 min-w-0 flex flex-col min-h-0 transition-[filter] duration-300",
              showProfilePanel && "blur-[4px]"
            )}
            onClick={showProfilePanel ? onCloseProfilePanel : undefined}
          >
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
              onCreateQuotation={onCreateQuotationFromCard}
              onCreateOrder={onCreateOrderFromCard}
              formatCurrency={formatCurrency}
              statusTone={statusTone}
              resolveCardCurrency={(p) =>
                [...(peerProducts ?? []), ...(role === "business" ? products : [])].find(
                  (c) => (p.product_id != null && c.product_id === p.product_id) || (p.id != null && c.id === p.id)
                )?.currency
              }
              quotationDownloadUrl={quotationDownloadUrl}
              invoiceDownloadUrl={invoiceDownloadUrl}
              onRedirectToRecord={onRedirectToRecord}
              timezone={activeTimezone}
              onBackToList={onCloseConversation}
              onToggleProfile={() => setShowProfilePanel(!showProfilePanel)}
              onToggleShop={() => setShopOpen(true)}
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

          {/* Contact Profile Panel — popover from right */}
          <div className={cn(
            "absolute inset-y-0 right-0 z-50 flex flex-col w-[400px] max-w-full bg-surface border-l border-border transition-transform duration-200 shadow-[var(--shadow-lg)]",
            showProfilePanel ? "translate-x-0" : "translate-x-full"
          )}>
            <ChatContactPanel
              peerUser={{ id: selectedConversationMeta?.peer_id }}
              peerName={panelPeerName}
              peerPhoto={currentConversation?.peer_profile_photo_url}
              peerRole={currentConversation?.peer_role}
              peerBusinessName={currentConversation?.peer_business_name}
              peerEmail={currentConversation?.peer_email}
              peerMobile={currentConversation?.peer_mobile_number}
              peerUserId={currentConversation?.peer_user_id}
              isPeerOnline={panelPeerOnline}
              messages={messages}
              onClose={onCloseProfilePanel}
              onZoomDp={(url, name) => setZoomedDp({ url, name })}
              quotations={quotations}
              orders={orders}
              invoices={invoices}
              onViewQuotation={onViewQuotation}
              onViewOrder={onViewOrder}
              onViewInvoice={onViewInvoice}
              formatCurrency={formatCurrency}
            />
          </div>

          <div
            className={cn(
              "fixed inset-0 bg-[hsl(var(--overlay)/0.45)] z-40 transition-opacity duration-200 min-[822px]:hidden",
              showProfilePanel ? "opacity-100" : "pointer-events-none opacity-0"
            )}
            onClick={onCloseProfilePanel}
          />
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

      {shopOpen && (
        <ChatProductPicker
          open
          onClose={() => setShopOpen(false)}
          products={role === "business" ? products : []}
          peerProducts={peerProducts}
          showToggle={role === "business" && currentConversation?.peer_role === "business"}
          defaultView="mine"
          peerName={panelPeerName}
          formatCurrency={formatCurrency}
          onSend={handleSendProductCards}
          onRequestQuote={requestQuotationForProduct}
        />
      )}

      <CreateQuotationDialog mode="chat" initialAction={chatCardAction} />
    </>
  );
}
