"use client";
import { usePathname, useRouter } from "next/navigation";
import {
  ChatsTeardrop,
  SquaresFour,
  ShoppingBag,
  Users,
  Tag,
  FileText,
  Receipt,
  MagnifyingGlass,
  CaretDown,
  Bell,
  SidebarSimple,
  UserCircle,
  Plus,
  Download,
  SignOut,
  WarningCircle,
  ArrowRight,
  Sun,
  Moon,
  Checks
} from "@/components/hero-icons";
import type { IconProps } from "@/components/hero-icons";
import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { shellTitleFromPath, shellSubtitle } from "@/lib/helpers";
import type { MainTab } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { useState, useEffect } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { useNotificationStore } from "@/stores/notificationStore";
import { useChatStore } from "@/stores/chatStore";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { useUIContext } from "@/contexts/UIContext";
import { useUIStore } from "@/stores/uiStore";
import { AppearanceControls } from "@/components/features/shell/AppearanceControls";
import { CurrencyControls } from "@/components/features/shell/CurrencyControls";
import { SearchModal } from "@/components/features/shell/SearchModal";
import { pathToTab } from "@/lib/helpers";

const tabIconMap: Record<MainTab, React.ComponentType<IconProps>> = {
  overview: SquaresFour,
  chat: ChatsTeardrop,
  profile: UserCircle,
  quotations: FileText,
  orders: ShoppingBag,
  invoices: Receipt,
  notifications: Bell,
  search: MagnifyingGlass,
  products: Tag,
  customers: Users,
  admin: Users,
};

const tabLabel: Record<MainTab, string> = {
  overview: "Overview",
  chat: "Chat",
  profile: "Profile",
  quotations: "Quotations",
  orders: "Orders",
  invoices: "Invoices",
  notifications: "Notifications",
  search: "Search",
  products: "Products",
  customers: "Customers",
  admin: "Admin",
};

const mobileTabs: MainTab[] = ["overview", "chat", "orders", "search"];
const moreSheetItems: MainTab[] = ["products", "quotations", "invoices", "customers"];

const sectionLabel: Record<MainTab, string> = {
  overview: "Core",
  chat: "Core",
  profile: "Account",
  quotations: "Sales",
  orders: "Sales",
  invoices: "Sales",
  notifications: "Account",
  search: "Search",
  products: "Sales",
  customers: "Customers",
  admin: "Admin",
};

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { tabs } = useUIContext();
  const { currentUser, role, signOut } = useAuthContext();
  const unreadNotificationCount = useNotificationStore(
    (s) => s.notifications.filter((n) => !n.is_read).length,
  );
  const profileOpen = useUIStore((s) => s.profileDropdownOpen);
  const setProfileDropdownOpen = useUIStore((s) => s.setProfileDropdownOpen);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOnEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileDropdownOpen(false);
    };
    document.addEventListener("keydown", closeOnEsc);
    return () => document.removeEventListener("keydown", closeOnEsc);
  }, [profileOpen, setProfileDropdownOpen]);
  const conversations = useChatStore((s) => s.conversations);
  const selectedConversation = useChatStore((s) => s.selectedConversation);
  const unreadMessagesCount = conversations.reduce((n, c) => n + (c.unread_count || 0), 0);
  const { quotations, setQuoteCreateOpen } = useQuotationsContext();
  const { orders } = useOrdersInvoicesContext();
  const { toggleAddProductForm } = useProductsContext();

  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  // ── Appearance state lives in uiStore; effects here apply it to <html> ──
  const themeMode = useUIStore((st) => st.themeMode);
  const setThemeMode = useUIStore((st) => st.setThemeMode);
  const accent = useUIStore((st) => st.accent);
  const setAccentState = useUIStore((st) => st.setAccent);

  const darkMode = themeMode === "dark";

  const toggleDark = () => setThemeMode(darkMode ? "light" : "dark");

  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    localStorage.setItem("ccrm-theme-mode", themeMode);
  }, [themeMode, darkMode]);

  useEffect(() => {
    if (accent) {
      document.documentElement.setAttribute("data-accent", accent);
    } else {
      document.documentElement.removeAttribute("data-accent");
    }
    localStorage.setItem("ccrm-accent", accent);
  }, [accent]);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const signOutOpen = useUIStore((st) => st.signOutOpen);
  const setSignOutOpen = useUIStore((st) => st.setSignOutOpen);

  const activeTab = pathToTab[pathname] || (pathname === "/admin" ? ("admin" as MainTab) : "chat");

  const navigateToTab = (tab: MainTab) => {
    if (tab === "admin") {
      window.location.href = "/admin";
      return;
    }
    const path = tab === "overview" ? "/dashboard" : `/${tab}`;
    router.push(path);
  };

  const isChat = activeTab === "chat";
  const title = shellTitleFromPath(pathname);
  const subtitle = shellSubtitle(activeTab);
  const pageSection = sectionLabel[activeTab];

  const isSeller = role === "business" || role === "admin" || role === "super_admin";
  const sellerOnlyTabs: MainTab[] = ["products", "customers"];
  const navSections = [
    { group: "Core", items: ["overview", "chat"] as MainTab[] },
    { group: "Sales", items: ["products", "quotations", "orders", "invoices"] as MainTab[] },
    { group: "Customers", items: ["customers"] as MainTab[] },
    { group: "Account", items: ["profile", "notifications"] as MainTab[] },
  ]
    .map((section) => ({ ...section, items: section.items.filter((tab) => isSeller || !sellerOnlyTabs.includes(tab)) }))
    .filter((section) => section.items.length > 0);
  const sheetItems = moreSheetItems.filter((tab) => isSeller || !sellerOnlyTabs.includes(tab));

  function renderNavIcon(tab: MainTab, iconClassName?: string) {
    const Icon = tabIconMap[tab];
    return <Icon weight="regular" className={iconClassName} />;
  }

  const sidebar = (
    <aside
      className={cn(
        "w-[262px] shrink-0 bg-surface border-r border-border flex flex-col p-3.5 pb-4 overflow-y-auto transition-[width] duration-200 max-[821px]:hidden",
        collapsed && "w-[64px] px-2.5"
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2.5 px-2 pb-1.5",
          collapsed && "justify-center px-2 pb-1.5"
        )}
      >
        <div
          className={cn(
            "w-9 h-9 rounded-[11px] bg-gradient-to-br from-primary to-primary-hover text-white flex items-center justify-center shrink-0 shadow-md",
            collapsed && "hidden"
          )}
        >
          <ChatsTeardrop weight="regular" size={17} />
        </div>
        <div className={cn(collapsed && "hidden")}>
          <b className="block font-[family-name:var(--font-head)] text-[15.5px] font-bold tracking-[-0.01em]">
            ChatCRM
          </b>
          <small className="block text-muted text-[11px] font-semibold">
            Operations Console
          </small>
        </div>
        <button
          className="w-[30px] h-[30px] rounded-[8px] flex items-center justify-center bg-transparent border-none text-faint ml-auto shrink-0 transition-colors cursor-pointer hover:bg-surface-2 hover:text-text"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <SidebarSimple
            weight="regular"
            size={16}
            className="w-4 h-4 text-faint"
          />
        </button>
      </div>

      {navSections.map((section) => (
        <div key={section.group}>
          <div
            className={cn(
              "text-[10px] font-extrabold tracking-[0.15em] uppercase text-faint pt-[18px] px-2.5 pb-[7px]",
              collapsed && "hidden"
            )}
          >
            {section.group}
          </div>
          {section.items.map((tab) => (
            <button
              key={tab}
              className={cn(
                "group flex items-center gap-[11px] w-full py-[9px] px-2.5 rounded-[var(--radius-ctrl)] bg-transparent border-none text-[13px] font-semibold text-text-2 transition-[background,color] cursor-pointer relative text-left hover:bg-surface-2 hover:text-text",
                activeTab === tab && "bg-primary-soft text-primary font-bold",
                collapsed && "justify-center py-[9px] px-0"
              )}
              onClick={() => navigateToTab(tab)}
              title={tabLabel[tab]}
            >
              {renderNavIcon(
                tab,
                cn(
                  "w-[18px] h-[18px] shrink-0 text-faint transition-colors group-hover:text-text group-active:text-text",
                  activeTab === tab && "text-primary"
                )
              )}
              <span className={cn(collapsed && "hidden")}>{tabLabel[tab]}</span>
              {tab === "chat" && unreadMessagesCount > 0 && (
                <span
                  className={cn(
                    "bg-primary text-on-primary text-[10.5px] font-extrabold rounded-full px-2.5 py-1.25 ml-auto",
                    collapsed && "hidden"
                  )}
                >
                  {unreadMessagesCount}
                </span>
              )}
              {tab === "notifications" && unreadNotificationCount > 0 && (
                <span
                  className={cn(
                    "bg-primary text-on-primary text-[10.5px] font-extrabold rounded-full px-2.5 py-1.25  ml-auto",
                    collapsed && "hidden"
                  )}
                >
                  {unreadNotificationCount}
                </span>
              )}
            </button>
          ))}
        </div>
      ))}

      <div className="mt-auto pt-3 border-t border-border">
        <button
          type="button"
          aria-label="Open account menu"
          aria-expanded={profileOpen}
          onClick={() => setProfileDropdownOpen(!profileOpen)}
          className={cn(
            "flex items-center gap-2.5 w-full px-2.5 py-2 rounded-[var(--radius-ctrl)] transition-colors cursor-pointer hover:bg-surface-2",
            collapsed && "justify-center px-0"
          )}
        >
          {currentUser?.profile_photo_url ? (
            <img
              src={currentUser.profile_photo_url}
              alt=""
              className="w-9 h-9 rounded-[10px] object-cover ring-1 ring-border shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-[10px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <UserCircle weight="fill" size={20} />
            </div>
          )}
          <span className={cn("flex-1 min-w-0 text-left", collapsed && "hidden")}>
            <span className="block text-[12.5px] font-bold text-text truncate">
              {currentUser
                ? [currentUser.first_name, currentUser.last_name].filter(Boolean).join(" ").trim()
                : "Account"}
            </span>
            <span className="block text-[10.5px] font-semibold text-muted truncate capitalize">
              {role}
            </span>
          </span>
          <CaretDown
            weight="regular"
            size={13}
            className={cn(
              "text-faint shrink-0 transition-transform",
              profileOpen && "rotate-180",
              collapsed && "hidden"
            )}
          />
        </button>

        {profileOpen && (
          <div className="pt-1.5">
            <CurrencyControls />
            <AppearanceControls />
            <Button
              variant="destructive"
              size="sm"
              className="w-full justify-center shadow-none mt-1.5"
              onClick={() => {
                setProfileDropdownOpen(false);
                setSignOutOpen(true);
              }}
            >
              <SignOut weight="bold" size={16} />
              Sign out
            </Button>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <div className="app-shell flex h-dvh overflow-clip">
      {sidebar}

      <div
        className={cn(
          isChat
            ? "flex flex-row flex-1 min-h-0 bg-surface max-[821px]:relative max-[821px]:overflow-hidden"
            : "flex flex-col flex-1 min-w-0 bg-bg"
        )}
      >
        {!isChat && (
          <header className="h-[66px] shrink-0 flex items-center justify-between px-[34px] border-b border-border max-[821px]:px-4 max-sm:px-3 max-sm:h-[58px]">
            <div className="min-w-0 flex flex-1 items-center gap-3">
              <span className="hidden sm:block text-[10px] font-extrabold uppercase tracking-[0.18em] text-faint shrink-0">
                {pageSection}
              </span>
              <span className="hidden sm:block w-px h-4 bg-border shrink-0" aria-hidden />
              <h1 className="font-[family-name:var(--font-head)] text-[22px] tracking-[-0.02em] font-bold whitespace-nowrap truncate min-w-0 max-sm:text-[18px]">
                {title}
              </h1>
              {subtitle && (
                <span className="hidden xl:block text-[12px] text-muted font-medium truncate min-w-0 max-w-[360px]">
                  {subtitle}
                </span>
              )}
            </div>
            <div className="flex gap-2.5 items-center shrink-0 max-[821px]:gap-1.5 max-sm:gap-2">
              <button
                className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-md text-muted hover:text-text hover:bg-surface-2 transition-colors"
                title="Search"
                onClick={() => setSearchModalOpen(true)}
              >
                <MagnifyingGlass weight="regular" size={20} />
              </button>
              <button
                type="button"
                className="relative inline-flex items-center justify-center h-9 w-9 rounded-md text-muted hover:text-text hover:bg-surface-2 transition-colors"
                title="Notifications"
                onClick={() => navigateToTab("notifications")}
              >
                <Bell weight="regular" size={20} />
                {unreadNotificationCount > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-[7px] h-[7px] rounded-full bg-danger ring-2 ring-bg"
                    aria-label={`${unreadNotificationCount} unread notifications`}
                  />
                )}
              </button>
              <div className="hidden sm:flex items-center gap-0 bg-surface-2 border border-border rounded-[99px] p-[5px]">
                <button
                  type="button"
                  className={cn(
                    "flex items-center justify-center w-[30px] h-[26px] rounded-[99px] text-[14px] text-muted transition-colors",
                    !darkMode && "bg-surface text-text shadow-sm"
                  )}
                  onClick={() => darkMode && toggleDark()}
                  aria-label="Light theme"
                >
                  <Sun weight="regular" size={14} />
                </button>
                <button
                  type="button"
                  className={cn(
                    "flex items-center justify-center w-[30px] h-[26px] rounded-[99px] text-[14px] text-muted transition-colors",
                    darkMode && "bg-surface text-text shadow-sm"
                  )}
                  onClick={() => !darkMode && toggleDark()}
                  aria-label="Dark theme"
                >
                  <Moon weight="regular" size={14} />
                </button>
              </div>
              <span className="hidden sm:block w-px h-[22px] bg-border shrink-0" aria-hidden />
              {activeTab === "overview" && (
                <Button variant="default" size="sm" className="shadow-none h-9">
                  <Download weight="regular" size={16} />Export report
                </Button>
              )}
              {activeTab === "products" && isSeller && (
                <Button variant="default" size="sm" className="shadow-none h-9" onClick={toggleAddProductForm}>
                  <Plus weight="regular" size={16} />Add product
                </Button>
              )}
              {activeTab === "quotations" && isSeller && (
                <Button variant="default" size="sm" className="shadow-none h-9" onClick={() => setQuoteCreateOpen(true)}>
                  <Plus weight="regular" size={16} />New quotation
                </Button>
              )}
              {activeTab === "orders" && isSeller && (
                <Button variant="default" size="sm" className="shadow-none h-9" onClick={() => setQuoteCreateOpen(true)}>
                  <Plus weight="regular" size={16} />New order
                </Button>
              )}
              {activeTab === "notifications" && (
                <Button variant="ghost" size="sm" className="h-9">
                  <Checks weight="regular" size={16} />Mark all read
                </Button>
              )}
            </div>
          </header>
        )}

        {isChat ? (
          children
        ) : (
          <div className="flex-1 overflow-y-auto pt-5 px-[34px] pb-9 max-[821px]:px-4 max-sm:px-3 max-[821px]:pb-[calc(68px+env(safe-area-inset-bottom)+24px)]">
            {children}
          </div>
        )}
      </div>

      <nav className={cn(
        "hidden fixed bottom-0 left-0 right-0 h-[68px] bg-surface/95 border-t border-border z-[60] px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(26,29,35,0.08)] backdrop-blur-sm",
        isChat && selectedConversation ? "max-[821px]:hidden" : "max-[821px]:flex"
      )}>
        <div className="flex w-full min-w-0 items-stretch justify-around h-full">
          {mobileTabs.map((tab) => (
            <button
              key={tab}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 h-full rounded-[12px] text-muted text-[10px] font-semibold tracking-[0.01em] leading-none cursor-pointer border-none bg-transparent transition-[color,background,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-[-2px]",
                activeTab === tab && "bg-primary-soft text-primary"
              )}
              onClick={() => (tab === "search" ? setSearchModalOpen(true) : navigateToTab(tab))}
              aria-current={activeTab === tab ? "page" : undefined}
            >
              {renderNavIcon(tab, "text-[22px] transition-colors")}
              <span>{tabLabel[tab]}</span>
              {activeTab === tab && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" aria-hidden="true" />}
              {tab === "chat" && unreadMessagesCount > 0 && (
                <span className="absolute top-2 left-1/2 ml-2 min-w-[15px] h-[15px] rounded-full bg-danger text-white text-[8px] font-extrabold flex items-center justify-center px-1 leading-none">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          ))}
          <button
            className={cn(
              "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 h-full rounded-[12px] text-muted text-[10px] font-semibold tracking-[0.01em] leading-none cursor-pointer border-none bg-transparent transition-[color,background,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-[-2px]",
              (moreSheetItems.includes(activeTab) || activeTab === "profile") && "bg-primary-soft text-primary"
            )}
            onClick={() => setMoreSheetOpen(!moreSheetOpen)}
            aria-expanded={moreSheetOpen}
            aria-haspopup="dialog"
            title="Account"
          >
            <span className="flex items-center justify-center w-[22px] h-[22px] rounded-full overflow-hidden bg-[var(--primary)] text-white text-[9px] font-extrabold leading-none shrink-0">
              {currentUser?.profile_photo_url ? (
                <img
                  src={
                    currentUser.profile_photo_url.startsWith("http")
                      ? currentUser.profile_photo_url
                      : apiUrl(currentUser.profile_photo_url)
                  }
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                ((currentUser?.first_name?.[0] || "") + (currentUser?.last_name?.[0] || "")).toUpperCase() || "U"
              )}
            </span>
            <span>Account</span>
            {(moreSheetItems.includes(activeTab) || activeTab === "profile") && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <div
        className={cn(
          "fixed inset-0 bg-black/45 z-[61] transition-opacity duration-200 max-[821px]:block",
          moreSheetOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setMoreSheetOpen(false)}
      />

      <div
        className={cn(
          "hidden fixed bottom-0 left-0 right-0 max-h-[50vh] overflow-y-auto bg-surface rounded-t-[18px] z-[62] transition-transform max-[821px]:block",
          moreSheetOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="w-9 h-1 rounded-full bg-border-strong mx-auto mt-2.5 mb-1" />
        <div className="px-4 pt-2">
          <button
            className="w-full flex items-center gap-3 text-left rounded-[14px] p-2 active:bg-surface-2 transition-colors"
            onClick={() => {
              navigateToTab("profile");
              setMoreSheetOpen(false);
            }}
          >
            <span className="flex items-center justify-center w-11 h-11 rounded-full shrink-0 overflow-hidden bg-[var(--primary)] text-white text-[13px] font-extrabold">
              {currentUser?.profile_photo_url ? (
                <img
                  src={
                    currentUser.profile_photo_url.startsWith("http")
                      ? currentUser.profile_photo_url
                      : apiUrl(currentUser.profile_photo_url)
                  }
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                ((currentUser?.first_name?.[0] || "") + (currentUser?.last_name?.[0] || "")).toUpperCase() || "U"
              )}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[14px] leading-tight truncate">{currentUser?.first_name} {currentUser?.last_name}</b>
              <small className="text-muted text-[11px] font-semibold">
                {role === "business" ? "Business" : role === "customer" ? "Customer" : "Admin"}
              </small>
            </span>
            <ArrowRight className="text-faint shrink-0" weight="regular" size={16} />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 p-3 pb-2">
          {sheetItems.map((tab) => (
            <button
              key={tab}
              className={cn(
                "flex flex-col items-center justify-center gap-1.5 p-3.5 px-1 rounded-[14px] cursor-pointer transition-colors active:bg-surface-2",
                activeTab === tab && "bg-primary-soft"
              )}
              onClick={() => {
                navigateToTab(tab);
                setMoreSheetOpen(false);
              }}
            >
              {renderNavIcon(tab, "text-[22px] leading-none text-primary")}
              <span className="text-[11px] font-semibold text-text-2 whitespace-nowrap">
                {tabLabel[tab]}
              </span>
            </button>
          ))}
        </div>
        <div className="mx-4 h-px bg-border" />
        <div className="px-2 py-2">
          <AppearanceControls />
          <Button
            variant="destructive"
            size="sm"
            className="w-full justify-center shadow-none mt-1.5"
            onClick={() => { setMoreSheetOpen(false); setSignOutOpen(true); }}
          >
            <SignOut weight="bold" size={16} />
            Sign out
          </Button>
        </div>
      </div>
    
      <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[400px] gap-0 rounded-xl p-6 ring-border shadow-none"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-danger/10">
              <WarningCircle weight="duotone" className="h-5 w-5 text-danger" />
            </div>
            <DialogHeader className="gap-1.5 pt-0.5">
              <DialogTitle className="font-[family-name:var(--font-head)] text-[15px] font-extrabold tracking-[-0.01em] text-text">
                Sign out?
              </DialogTitle>
              <DialogDescription className="text-[13px] leading-relaxed text-muted">
                You&rsquo;ll be returned to the login screen. Messages sent while
                offline stay queued and sync next time you log in.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setSignOutOpen(false)}>
              Stay logged in
            </Button>
            <Button
              variant="destructive"
              onClick={() => { setSignOutOpen(false); signOut(); }}
            >
              <SignOut weight="bold" size={18} />
              Sign out
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <SearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onOpenFull={() => {
          setSearchModalOpen(false);
          navigateToTab("search");
        }}
      />
</div>
  );
}
