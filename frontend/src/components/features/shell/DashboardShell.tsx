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
  DotsThree,
  CaretDown,
  Bell,
  Moon,
  Sun,
  SidebarSimple,
  UserCircle,
  Plus,
  Download,
  Checks,
  SignOut,
  WarningCircle
} from "@phosphor-icons/react";
import type { IconProps } from "@phosphor-icons/react";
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

const mobileTabs: MainTab[] = ["overview", "chat", "orders"];
const moreSheetItems: MainTab[] = ["products", "quotations", "invoices", "profile"];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { tabs } = useUIContext();
  const { currentUser, role, signOut } = useAuthContext();
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadNotificationCount = useNotificationStore(
    (s) => s.notifications.filter((n) => !n.is_read).length,
  );
  const profileOpen = useUIStore((s) => s.profileDropdownOpen);
  const setProfileDropdownOpen = useUIStore((s) => s.setProfileDropdownOpen);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOnOutside = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest("[data-account-chip]") && !t.closest("[data-account-menu]")) {
        setProfileDropdownOpen(false);
      }
    };
    const closeOnEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileDropdownOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEsc);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEsc);
    };
  }, [profileOpen, setProfileDropdownOpen]);
  const conversations = useChatStore((s) => s.conversations);
  const unreadMessagesCount = conversations.reduce((n, c) => n + (c.unread_count || 0), 0);
  const { quotations } = useQuotationsContext();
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

  const toggleDark = () => setThemeMode(darkMode ? "light" : "dark");

  const isChat = activeTab === "chat";
  const title = shellTitleFromPath(pathname);
  const subtitle = shellSubtitle(activeTab);

  const navSections = [
    { group: "Core", items: ["overview", "chat"] as MainTab[] },
    { group: "Sales", items: ["products", "quotations", "orders", "invoices"] as MainTab[] },
    { group: "Customers", items: ["customers"] as MainTab[] },
    { group: "Account", items: ["profile", "notifications"] as MainTab[] },
  ];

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

      <div
        data-account-chip
        role="button"
        tabIndex={0}
        aria-expanded={profileOpen}
        aria-haspopup="menu"
        onClick={() => setProfileDropdownOpen(!profileOpen)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setProfileDropdownOpen(!profileOpen);
          }
        }}
        className={cn(
          "relative mt-auto border-t border-border flex items-center gap-2.5 pt-3 px-2 pb-0.5 cursor-pointer select-none hover:bg-surface-2/60 transition-colors",
          collapsed && "justify-center pt-3 pb-0.5"
        )}
      >
        {profileOpen && (
          <div
            data-account-menu
            role="menu"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "absolute bottom-[calc(100%+10px)] z-50 bg-surface border border-border rounded-[var(--radius-card)] shadow-lg py-1.5 w-max min-w-[210px]",
              collapsed ? "left-1" : "left-2 right-2"
            )}
          >
            <div className="py-1">
              <AppearanceControls />
            </div>
            <div className="my-1.5 border-t border-border" />
            <button
              role="menuitem"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[12.5px] font-semibold text-red-500 hover:bg-red-500/10 transition-colors"
              onClick={() => { setProfileDropdownOpen(false); setSignOutOpen(true); }}
            >
              <SignOut weight="regular" size={17} />
              Sign out
            </button>
          </div>
        )}
        <div
          className={cn(
            "w-[30px] h-[30px] rounded-full flex items-center justify-center font-extrabold text-[10.5px] text-white shrink-0",
            currentUser?.profile_photo_url ? "bg-transparent" : "bg-[var(--primary)]"
          )}
        >
          {currentUser?.profile_photo_url ? (
            <img
              src={
                currentUser.profile_photo_url.startsWith("http")
                  ? currentUser.profile_photo_url
                  : apiUrl(currentUser.profile_photo_url)
              }
              alt=""
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            ((currentUser?.first_name?.[0] || "") + (currentUser?.last_name?.[0] || "")).toUpperCase() || "U"
          )}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex flex-col leading-[1.35]">
            <b className="text-[12.5px] block whitespace-nowrap overflow-hidden text-ellipsis">
              {currentUser?.first_name} {currentUser?.last_name}
            </b>
            <small className="text-muted text-[11px] font-semibold">
              {role === "business" ? "Business" : role === "customer" ? "Customer" : "Admin"}
            </small>
          </div>
        )}
        {!collapsed && (
          <CaretDown
            weight="regular"
            className={cn("text-faint ml-auto transition-transform", profileOpen && "rotate-180")}
            size={14}
          />
        )}
      </div>
    </aside>
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      {sidebar}

      <div
        className={cn(
          isChat
            ? "flex flex-row flex-1 min-h-0 bg-surface max-[821px]:relative max-[821px]:overflow-hidden"
            : "flex flex-col flex-1 min-w-0 bg-bg"
        )}
      >
        {!isChat && (
          <header className="h-[66px] shrink-0 flex items-center justify-between px-[34px] max-[821px]:px-4 max-sm:px-3">
            <div>
              <h1 className="font-[family-name:var(--font-head)] text-[21px] tracking-[-0.02em] font-bold max-sm:text-[17px]">
                {title}
              </h1>
              {subtitle && (
                <div className="text-[12.5px] text-muted mt-0.5 max-sm:hidden">
                  {subtitle}
                </div>
              )}
            </div>
            <div className="flex gap-2.5 items-center max-[821px]:gap-1 max-[480px]:max-w-[58%] max-[480px]:overflow-x-auto max-[480px]:[scrollbar-width:none]">
              <button
                className="inline-flex items-center justify-center h-9 w-9 rounded-md text-muted hover:text-text hover:bg-surface-2 transition-colors"
                title="Search"
                onClick={() => navigateToTab("search")}
              >
                <MagnifyingGlass weight="regular" size={20} />
              </button>
              <button
                className="inline-flex items-center justify-center h-9 w-9 rounded-md text-muted hover:text-text hover:bg-surface-2 transition-colors"
                title="Notifications"
                onClick={() => navigateToTab("notifications")}
              >
                <Bell weight="regular" size={20} />
              </button>
              <div className="flex items-center gap-0 bg-surface-2 border border-border rounded-[99px] p-[3px]">
                <button
                  className={cn(
                    "flex items-center justify-center w-[30px] h-[26px] rounded-[99px] text-[14px] text-muted transition-colors",
                    !darkMode && "bg-surface text-text shadow-sm"
                  )}
                  onClick={() => darkMode && toggleDark()}
                >
                  <Sun weight="regular" size={14} />
                </button>
                <button
                  className={cn(
                    "flex items-center justify-center w-[30px] h-[26px] rounded-[99px] text-[14px] text-muted transition-colors",
                    darkMode && "bg-surface text-text shadow-sm"
                  )}
                  onClick={() => !darkMode && toggleDark()}
                >
                  <Moon weight="regular" size={14} />
                </button>
              </div>
              {activeTab === "overview" && (
                <Button variant="default" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]">
                  <Download weight="regular" size={16} />Export report
                </Button>
              )}
              {activeTab === "products" && (
                <Button variant="default" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]" onClick={toggleAddProductForm}>
                  <Plus weight="regular" size={16} />Add product
                </Button>
              )}
              {activeTab === "quotations" && (
                <Button variant="default" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]">
                  <Plus weight="regular" size={16} />New quotation
                </Button>
              )}
              {activeTab === "orders" && (
                <Button variant="default" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]">
                  <Plus weight="regular" size={16} />New order
                </Button>
              )}
              {activeTab === "invoices" && (
                <Button variant="default" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]">
                  <Plus weight="regular" size={16} />Create invoice
                </Button>
              )}
              {activeTab === "notifications" && (
                <Button variant="ghost" size="sm" className="h-9 max-[480px]:w-9 max-[480px]:px-0 max-[480px]:text-[0px]">
                  <Checks weight="regular" size={16} />Mark all read
                </Button>
              )}
            </div>
          </header>
        )}

        {isChat ? (
          children
        ) : (
          <div className="flex-1 overflow-y-auto pt-5 px-[34px] pb-9 max-[821px]:px-4 max-sm:px-3 max-[821px]:pb-[70px]">
            {children}
          </div>
        )}
      </div>

      <nav className="hidden fixed bottom-0 left-0 right-0 h-[68px] bg-surface/95 border-t border-border z-[60] px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(26,29,35,0.08)] backdrop-blur-sm max-[821px]:flex">
        <div className="flex w-full min-w-0 items-stretch justify-around h-full">
          {mobileTabs.map((tab) => (
            <button
              key={tab}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 h-full rounded-[12px] text-muted text-[10px] font-semibold tracking-[0.01em] leading-none cursor-pointer border-none bg-transparent transition-[color,background,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-[-2px]",
                activeTab === tab && "bg-primary-soft text-primary"
              )}
              onClick={() => navigateToTab(tab)}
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
              moreSheetItems.includes(activeTab) && "bg-primary-soft text-primary"
            )}
            onClick={() => setMoreSheetOpen(!moreSheetOpen)}
            aria-expanded={moreSheetOpen}
            aria-haspopup="dialog"
          >
            <span className="text-[22px] leading-none flex items-center justify-center w-[22px] h-[22px] rounded-[8px] transition-colors active:bg-surface-2">
              <DotsThree weight="regular" size={22} />
            </span>
            <span>More</span>
            {moreSheetItems.includes(activeTab) && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {moreSheetOpen && (
        <div
          className="fixed inset-0 bg-black/45 z-[61] opacity-100 transition-opacity max-[821px]:block"
          onClick={() => setMoreSheetOpen(false)}
        />
      )}

      <div
        className={cn(
          "hidden fixed bottom-0 left-0 right-0 max-h-[50vh] bg-surface rounded-t-[18px] z-[62] transition-transform max-[821px]:block",
          moreSheetOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="w-9 h-1 rounded-full bg-border-strong mx-auto mt-2.5 mb-1" />
        <div className="grid grid-cols-4 gap-1 p-3 pb-5">
          {moreSheetItems.map((tab) => (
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
</div>
  );
}
