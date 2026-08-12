"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Bell, Menu, MessageSquare, Search, X } from "@/components/icons";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatToLocaleTimeString } from "@/utils/timezone";
import ChatHub from "./ChatHub";
import ChatDrawer from "./ChatDrawer";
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

export interface ChatFeatureProps {
  token: string;
  role: Role;
  currentUser: User | null;
  selectedConversation: number | null;
  conversations: Conversation[];
  messages: Message[];
  socket: WebSocket | null;
  apiRequest: typeof apiRequest;
  onSendMessage: (content: string) => void;
  onDeleteMessageLocal: (id: number | string) => void;
  onlineUsers: number[];
  quotations: Quotation[];
  offersByQuotation: Record<number, Offer[]>;
  onRespondQuotation: (id: number, action: "accept" | "reject" | "negotiate") => Promise<void>;
  onPlaceCounterOffer: (id: number, amount?: number, comment?: string) => Promise<void>;
  onFinalizeOffer: (quotationId: number, offerId: number) => Promise<void>;
  onConfirmOrder: (quotationId: number, deliveryAddressInput?: string) => Promise<boolean>;
  onRequestQuotation: (product: Product | ChatCardProduct) => Promise<void>;
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  quotationDownloadUrl: (qId: number) => string;
  invoiceDownloadUrl: (invoiceNumber: string) => string;
  onRedirectToRecord: (type: "quotation" | "order" | "invoice") => void;
  activeTimezone: string;
  chatLoading: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  draftsCache: React.MutableRefObject<Record<number, string>>;
  scrollPositionCache: React.MutableRefObject<Record<number, number>>;
  onDraftChange: (conversationId: number, text: string) => void;
  onScrollPositionChange: (conversationId: number, scrollTop: number) => void;
  selectedConversationMeta: { peer_id: number | null } | null;
  conversationsSidebarOpen: boolean;
  setConversationsSidebarOpen: (open: boolean) => void;
  showMobileRecords: boolean;
  setShowMobileRecords: (open: boolean) => void;
  mobileProfileDropdownOpen: boolean;
  setMobileProfileDropdownOpen: (open: boolean) => void;
  unreadNotificationCount: number;
  setMobileMenuOpen: (open: boolean) => void;
  setActiveTab: (tab: MainTab) => void;
  setSelectedConversation: (id: number | null) => void;
  setZoomedDp: (dp: { url: string; name: string } | null) => void;
  signOut: () => void;
  onCloseConversation: () => void;
  onCloseRecordsDrawer: () => void;
  chatListQuery: string;
  setChatListQuery: (query: string) => void;
  chatQuery: string;
  setChatQuery: (query: string) => void;
  chatResults: ChatSearchUser[];
  setChatResults: (results: ChatSearchUser[]) => void;
  searchDebounceRef: React.MutableRefObject<NodeJS.Timeout | null>;
  searchChatUsers: (customQuery?: string, showToast?: boolean) => Promise<void>;
  connectUser: (peer: ChatSearchUser) => Promise<void>;
  visibleConversations: Conversation[];
  formatLastMessagePreview: (content: string) => string;
  handleSendProductCard: (product: Product) => void;
  saveChatQuotation: () => Promise<void>;
  handleCreateDirectOrder: (payload: {
    delivery_address: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    discount: number;
    shipping_charges: number;
  }) => Promise<void>;
  orders: Order[];
  invoices: Invoice[];
  products: Product[];
  peerProducts: Product[];
  chatQuoteValidity: string;
  setChatQuoteValidity: (value: string) => void;
  chatQuoteDiscount: number;
  setChatQuoteDiscount: (value: number) => void;
  chatQuoteShipping: number;
  setChatQuoteShipping: (value: number) => void;
  chatQuoteLines: QuoteLine[];
  setChatQuoteLines: React.Dispatch<React.SetStateAction<QuoteLine[]>>;
  onViewQuotation: (quotation: Quotation) => void;
  onViewOrder: (order: Order) => void;
  onViewInvoice: (invoice: Invoice) => void;
}

export default function ChatFeature({
  token,
  role,
  currentUser,
  selectedConversation,
  conversations,
  messages,
  socket,
  apiRequest,
  onSendMessage,
  onDeleteMessageLocal,
  onlineUsers,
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
  activeTimezone,
  chatLoading,
  isOnline,
  isSyncing,
  draftsCache,
  scrollPositionCache,
  onDraftChange,
  onScrollPositionChange,
  selectedConversationMeta,
  conversationsSidebarOpen,
  setConversationsSidebarOpen,
  showMobileRecords,
  setShowMobileRecords,
  mobileProfileDropdownOpen,
  setMobileProfileDropdownOpen,
  unreadNotificationCount,
  setMobileMenuOpen,
  setActiveTab,
  setSelectedConversation,
  setZoomedDp,
  signOut,
  onCloseConversation,
  onCloseRecordsDrawer,
  chatListQuery,
  setChatListQuery,
  chatQuery,
  setChatQuery,
  chatResults,
  setChatResults,
  searchDebounceRef,
  searchChatUsers,
  connectUser,
  visibleConversations,
  formatLastMessagePreview,
  handleSendProductCard,
  saveChatQuotation,
  handleCreateDirectOrder,
  orders,
  invoices,
  products,
  peerProducts,
  chatQuoteValidity,
  setChatQuoteValidity,
  chatQuoteDiscount,
  setChatQuoteDiscount,
  chatQuoteShipping,
  setChatQuoteShipping,
  chatQuoteLines,
  setChatQuoteLines,
  onViewQuotation,
  onViewOrder,
  onViewInvoice,
}: ChatFeatureProps) {
  return (
    <div className={cn(
      "flex flex-col lg:flex-row w-full flex-1 min-h-0 overflow-hidden relative animate-enter ease-[cubic-bezier(0.32,0.72,0,1)] bg-transparent",
      selectedConversation
        ? "gap-0 lg:gap-4"
        : "gap-4"
    )}>

      {/* Left sidebar: active conversations selector */}
      <div className={cn(
        "bg-card flex flex-col h-full shrink-0 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
        // If no conversation is selected, show it as the main panel
        !selectedConversation
          ? "w-full lg:w-80 rounded-none border-x-0 border-y-0 shadow-none border-r border-[hsl(var(--border))] flex"
          : cn(
            // On desktop the list is always visible; on mobile it slides over
            conversationsSidebarOpen
              ? "absolute inset-y-0 left-0 z-30 w-80 border-r border-[hsl(var(--border))] shadow-[var(--shadow-soft)] flex animate-slide-in-left rounded-none lg:static lg:z-auto lg:w-80 lg:shadow-none lg:translate-x-0 lg:animate-none"
              : "hidden lg:flex lg:w-80 lg:border-r lg:border-[hsl(var(--border))]"
          )
      )}>
        <div className="p-3 lg:py-4 lg:pr-4 lg:pl-7 space-y-0 lg:space-y-3.5 shrink-0 border-b border-[hsl(var(--border))] bg-transparent">
          <div className="hidden lg:flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-8 w-8 text-foreground"
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu className="h-4.5 w-4.5" />
              </Button>
              <h2 className="text-md font-bold text-foreground tracking-tight">Conversations</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-muted cursor-pointer" onClick={() => searchChatUsers()}>
                <Search className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden relative h-8 w-8 text-muted-foreground"
                onClick={() => setActiveTab("notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[hsl(var(--primary))] text-xs font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </Button>
              <div className="lg:hidden relative">
                <button
                  onClick={() => setMobileProfileDropdownOpen(!mobileProfileDropdownOpen)}
                  className="flex h-8 w-8 items-center justify-center rounded-full overflow-hidden border border-border focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer"
                >
                  {currentUser?.profile_photo_url ? (
                    <img
                      src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-primary text-white font-bold text-xs">
                      {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                    </div>
                  )}
                </button>
                {mobileProfileDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setMobileProfileDropdownOpen(false)} />
                    <div className="absolute right-0 mt-2 w-48 rounded-xl border border-border bg-white p-2.5 shadow-[var(--shadow-card)] z-40 animate-fade">
                      <div className="mb-2 px-2 py-1.5 border-b border-border">
                        <p className="text-xs font-bold text-foreground truncate">
                          {currentUser?.first_name} {currentUser?.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {currentUser?.user_id || currentUser?.email}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <button
                          onClick={() => {
                            setActiveTab("profile");
                            setMobileProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-[10px] px-2 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          Settings
                        </button>
                        <button
                          onClick={() => {
                            signOut();
                            setMobileProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-[10px] px-2 py-1.5 text-left text-xs font-semibold text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] transition-colors"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Search & Add partner integrated input */}
          <div className="relative flex items-center gap-1.5 w-full">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search & add new users..."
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
                className="text-xs h-9 pl-9 bg-[hsl(var(--secondary))] border-[hsl(var(--input))] rounded-[10px] focus-visible:ring-[3px] focus-visible:ring-[hsl(var(--primary)/0.09)] w-full"
              />
            </div>
            <Button
              size="sm"
              className="h-9 px-3 rounded-xl bg-primary text-white font-semibold cursor-pointer shadow-xs hover:shadow-md transition-all border-none shrink-0"
              onClick={() => {
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                searchChatUsers(chatListQuery, true);
              }}
            >
              Find Users
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 lg:py-3 lg:pr-3 lg:pl-6 space-y-2.5 bg-transparent">
          {chatResults.map((user) => {
            const isAlreadyContacted = conversations.some((c) => c.peer_id === user.id);
            return (
              <button
                key={`search-${user.id}`}
                className="flex w-full items-center justify-between rounded-xl border border-border bg-muted p-3 text-left text-xs hover:bg-muted/80 transition-all cursor-pointer gap-3"
                onClick={() => {
                  connectUser(user);
                  setChatResults([]);
                  setChatQuery("");
                  setChatListQuery("");
                  setConversationsSidebarOpen(false);
                }}
              >
                {/* Search result avatar */}
                <div className="relative shrink-0">
                  <div className="h-8 w-8 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center font-bold text-xs text-[hsl(var(--primary))]">
                    {user.profile_photo_url ? (
                      <img
                        src={user.profile_photo_url.startsWith("http") ? user.profile_photo_url : apiUrl(user.profile_photo_url)}
                        alt={user.full_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{(user.full_name || "U").charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-bold text-foreground">{user.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.user_id}</p>
                </div>
                {!isAlreadyContacted && (
                  <UiBadge variant="success" className="text-xs shrink-0 font-bold">New</UiBadge>
                )}
              </button>
            );
          })}

          {visibleConversations.map((c) => {
            const isSelected = selectedConversation === c.conversation_id;
            const peerName = c.peer_business_name || c.peer_name || "User";
            const isOnline = onlineUsers.includes(c.peer_id);

            return (
              <button
                key={c.conversation_id}
                onClick={() => {
                  setSelectedConversation(c.conversation_id);
                  setShowMobileRecords(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer relative",
                  isSelected
                    ? "border-[hsl(var(--primary)/0.15)] bg-[hsl(var(--primary)/0.09)] font-semibold border-l-3 border-l-[hsl(var(--primary))]"
                    : "border-transparent bg-transparent hover:bg-muted/60"
                )}
              >
                {/* Initial Avatar / Profile Photo */}
                <div className="relative shrink-0">
                  <div
                    className={cn(
                      "h-9 w-9 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shadow-xs transition-all",
                      c.peer_profile_photo_url ? "cursor-pointer hover:ring-2 hover:ring-[hsl(var(--primary)/0.25)] animate-fade" : "",
                      isSelected
                        ? "bg-primary text-white"
                        : "bg-[hsl(var(--primary)/0.06)] border border-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))]"
                    )}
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
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{peerName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-white" />
                  )}
                </div>

                {/* Content info */}
                <div className="min-w-0 flex-1 flex flex-col justify-center">
                  <div className="flex items-center justify-between">
                    <span className={cn(
                      "text-xs truncate max-w-[130px]",
                      c.unread_count && c.unread_count > 0
                        ? "text-foreground font-extrabold"
                        : isSelected
                          ? "text-[hsl(var(--primary))] font-bold"
                          : "text-foreground font-semibold"
                    )}>
                      {peerName}
                    </span>
                    {c.last_message_time && (
                      <span className={cn(
                        "text-xs shrink-0 font-medium",
                        c.unread_count && c.unread_count > 0 ? "text-[hsl(var(--primary))] font-bold" : "text-muted-foreground"
                      )}>
                        {formatToLocaleTimeString(c.last_message_time, { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <p className={cn(
                      "text-xs truncate pr-2 flex-1",
                      c.unread_count && c.unread_count > 0
                        ? "text-foreground font-bold"
                        : "text-muted-foreground font-normal"
                    )}>
                      {c.last_message_content ? (
                        <>
                          {c.last_message_sender_id === currentUser?.id ? (
                            <span className="text-muted-foreground font-medium mr-0.5">You: </span>
                          ) : null}
                          {formatLastMessagePreview(c.last_message_content)}
                        </>
                      ) : (
                        <span className="italic text-muted-foreground">No messages yet</span>
                      )}
                    </p>
                    {c.unread_count && c.unread_count > 0 ? (
                      <span className="flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-[hsl(var(--primary))] text-xs font-bold text-white shrink-0">
                        {c.unread_count}
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop slide-over backdrop overlay */}
      {selectedConversation && conversationsSidebarOpen && (
        <div
          className="hidden lg:block absolute inset-0 bg-[rgba(26,29,35,0.2)] backdrop-blur-xs z-20 cursor-pointer lg:rounded-[14px] animate-fade-in"
          onClick={() => setConversationsSidebarOpen(false)}
        />
      )}

      {/* Middle & Right: Chat Area + Chat Drawer records side-by-side */}
      {selectedConversation ? (
        <div className={cn(
          "flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-card rounded-none border-0 shadow-none"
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
              onSendMessage={onSendMessage}
              onDeleteMessageLocal={onDeleteMessageLocal}
              onlineUsers={onlineUsers}
              role={role}
              quotations={quotations}
              offersByQuotation={offersByQuotation}
              onRespondQuotation={onRespondQuotation}
              onPlaceCounterOffer={onPlaceCounterOffer}
              onFinalizeOffer={onFinalizeOffer}
              onConfirmOrder={onConfirmOrder}
              onRequestQuotation={onRequestQuotation}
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

          {/* Responsive Chat Records sidebar panel: drawer on mobile, permanent right panel on desktop */}
          <div className={cn("bg-card border-l border-[hsl(var(--border))] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] transform", "fixed inset-y-0 right-0 z-50 w-80 shadow-[var(--shadow-soft)] lg:static lg:z-auto lg:flex lg:w-[300px] lg:translate-x-0 lg:shadow-none lg:h-auto", showMobileRecords ? "translate-x-0" : "translate-x-full lg:translate-x-0")}>
            <div className="flex items-center justify-between p-3.5 border-b bg-muted shrink-0 lg:hidden">
              <span className="text-xs font-bold text-foreground">Record Vault Drawer</span>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground cursor-pointer" onClick={onCloseRecordsDrawer}>
                <X className="h-4 w-4" />
              </Button>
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
                onRequestQuotation={onRequestQuotation}
                onSendDirectOrder={handleCreateDirectOrder}
                onViewQuotation={onViewQuotation}
                onViewOrder={onViewOrder}
                onViewInvoice={onViewInvoice}
                formatCurrency={formatCurrency}
                statusTone={statusTone}
              />
            </div>
          </div>

          {/* Backdrop for records drawer (mobile only) */}
          {showMobileRecords && (
            <div className="fixed inset-0 bg-[rgba(26,29,35,0.42)] backdrop-blur-xs z-40 lg:hidden" onClick={onCloseRecordsDrawer} />
          )}
        </div>
      ) : (
        <div className="hidden lg:flex flex-1 rounded-none border-0 flex-col items-center justify-center p-8 text-center bg-white shadow-none">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-extrabold tracking-tight text-foreground">Open a conversation to begin</h3>
          <p className="text-xs text-muted-foreground max-w-sm mt-2 leading-relaxed">
            Select from recent chats on the left or add a partner username to start chatting.
          </p>
        </div>
      )}
    </div>
  );
}
