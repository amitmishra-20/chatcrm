"use client";

import {
  Bell,
  Boxes,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShoppingCart,
  UserCircle,
  Users,
  X,
  User as UserIcon,
} from "@/components/icons";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { shellTitle } from "@/lib/helpers";
import { LegalFooter } from "./LegalFooter";
import type { MainTab, Role, User } from "@/types";

interface DashboardShellProps {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  tabs: MainTab[];
  currentUser: User | null;
  role: Role;
  unreadNotificationCount: number;
  unreadNotifications: number;
  conversationsCount: number;
  quotationsCount: number;
  ordersCount: number;
  mobileMenuOpen: boolean;
  onOpenMobileMenu: () => void;
  onCloseMobileMenu: () => void;
  mobileProfileDropdownOpen: boolean;
  setMobileProfileDropdownOpen: (open: boolean) => void;
  profileDropdownOpen: boolean;
  setProfileDropdownOpen: (open: boolean) => void;
  signOut: () => void;
  children: React.ReactNode;
}

const navConfig: Array<{ section: string; items: MainTab[] }> = [
  { section: "Core", items: ["overview"] },
  { section: "Communication", items: ["chat"] },
  { section: "Identity", items: ["profile"] },
  { section: "Sales", items: ["products", "quotations", "orders", "invoices"] },
  { section: "Workspace", items: ["search", "admin"] },
];

const tabIcon: Record<MainTab, React.ReactNode> = {
  overview: <LayoutDashboard className="h-4 w-4" />,
  chat: <MessageSquare className="h-4 w-4" />,
  profile: <UserCircle className="h-4 w-4" />,
  quotations: <FileText className="h-4 w-4" />,
  orders: <ShoppingCart className="h-4 w-4" />,
  invoices: <CreditCard className="h-4 w-4" />,
  notifications: <Bell className="h-4 w-4" />,
  search: <Search className="h-4 w-4" />,
  products: <Boxes className="h-4 w-4" />,
  admin: <Users className="h-4 w-4" />,
};

export default function DashboardShell({
  activeTab,
  setActiveTab,
  tabs,
  currentUser,
  role,
  unreadNotificationCount,
  unreadNotifications,
  conversationsCount,
  quotationsCount,
  ordersCount,
  mobileMenuOpen,
  onOpenMobileMenu,
  onCloseMobileMenu,
  mobileProfileDropdownOpen,
  setMobileProfileDropdownOpen,
  profileDropdownOpen,
  setProfileDropdownOpen,
  signOut,
  children,
}: DashboardShellProps) {
  const navSections = navConfig
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => tabs.includes(item)),
    }))
    .filter((group) => group.items.length > 0);

  const tabBadge: Record<MainTab, { count: number; className: string } | undefined> = {
    overview: undefined,
    chat: { count: conversationsCount, className: "bg-[hsl(var(--primary))] text-white border-none" },
    profile: undefined,
    quotations: { count: quotationsCount, className: "bg-[hsl(var(--warning))] text-white border-none" },
    orders: { count: ordersCount, className: "bg-[hsl(var(--success))] text-white border-none" },
    invoices: undefined,
    notifications:
      unreadNotificationCount > 0
        ? { count: unreadNotificationCount, className: "bg-[hsl(var(--primary))] text-white border-none" }
        : undefined,
    search: undefined,
    products: undefined,
    admin: undefined,
  };

  return (
    <main
      id="main-content"
      className={cn(
        "mx-auto flex w-full max-w-[1400px] flex-col bg-background",
        activeTab === "chat"
          ? "h-dvh max-h-dvh overflow-hidden gap-0 p-0 lg:gap-3.5 lg:p-4"
          : "min-h-screen gap-4 p-3 lg:p-6 overflow-x-hidden"
      )}
      style={activeTab === "chat" ? { height: "var(--visual-height, 100dvh)" } : undefined}
    >
      {/* Mobile Top Header Bar */}
      <header className={cn(
        "lg:hidden flex items-center justify-between bg-card border-border p-3 shadow-xs border",
        activeTab === "chat" ? "rounded-none border-t-0 border-x-0" : "rounded-[var(--radius-card)]"
      )}>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-foreground"
            onClick={onOpenMobileMenu}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <img src="/icon.png" alt="ChatCRM Logo" className="h-8 w-8 object-contain rounded-lg shrink-0" />
          <span className="font-bold text-sm text-foreground">ChatCRM</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="relative h-9 w-9 bg-white"
            onClick={() => setActiveTab("notifications")}
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex min-h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[hsl(var(--primary))] px-1 text-xs font-bold text-white">
                {unreadNotificationCount}
              </span>
            )}
          </Button>
          <div className="relative">
            <button
              onClick={() => setMobileProfileDropdownOpen(!mobileProfileDropdownOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-full overflow-hidden border border-border focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer"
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
      </header>

      {/* Mobile Sidebar Overlay Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-[rgba(26,29,35,0.6)] backdrop-blur-xs">
          <div className="relative w-64 max-w-[80vw] h-full bg-white p-4 flex flex-col justify-between shadow-[var(--shadow-soft)] animate-slide-in-left">
            <div>
              <div className="flex items-center justify-between mb-5 pb-2 border-b">
                <div className="flex items-center gap-2">
                  <img src="/icon.png" alt="ChatCRM Logo" className="h-8 w-8 object-contain rounded-lg shrink-0" />
                  <span className="font-bold text-foreground">ChatCRM</span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={onCloseMobileMenu}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* User badge */}
              <div className="mb-5 bg-muted p-2.5 rounded-xl border border-border/70 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs uppercase">
                  {currentUser?.first_name?.charAt(0)}{currentUser?.last_name?.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-foreground truncate">
                    {currentUser?.first_name} {currentUser?.last_name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {currentUser?.user_id || currentUser?.email}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {navSections.map((group) => (
                  <div key={group.section}>
                    <p className="mb-1.5 px-2 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      {group.section}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((tab) => (
                        <button
                          key={tab}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 h-10 text-left text-xs font-medium capitalize transition-colors",
                            activeTab === tab
                              ? "bg-[hsl(var(--primary)/0.09)] text-[hsl(var(--primary))]"
                              : "text-muted-foreground hover:bg-[hsl(var(--muted))]",
                          )}
                          onClick={() => {
                            setActiveTab(tab);
                            onCloseMobileMenu();
                          }}
                        >
                          <span className="flex items-center gap-2">
                            {tabIcon[tab]}
                            {tab}
                          </span>
                          {tab === "notifications" && unreadNotifications > 0 && (
                            <UiBadge
                              variant="secondary"
                              className="bg-white/30 text-current"
                            >
                              {unreadNotifications}
                            </UiBadge>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* Click outside backdrop to close */}
          <div className="flex-1" onClick={onCloseMobileMenu} />
        </div>
      )}

      <div className={cn(
        "flex flex-col lg:flex-row w-full flex-1 min-h-0",
        activeTab === "chat"
          ? "overflow-hidden gap-4"
          : "min-h-[calc(100dvh-2rem)] overflow-hidden rounded-[var(--radius-card)] border border-border bg-white shadow-sm"
      )}>
        {/* Navigation Sidebar */}
        <aside className={cn(
          "hidden lg:flex flex-col bg-white transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0 relative w-[250px]",
          activeTab === "chat" ? "rounded-[var(--radius-card)] border border-border shadow-sm" : "border-r border-border"
        )}>
          {/* Inner content wrapper with padding and overflow protection */}
          <div className="w-full h-full p-4 flex flex-col overflow-hidden">
            {/* Sidebar Header */}
            <div className="mb-6 flex items-center gap-2.5 w-full">
              {/* Logo */}
              <img src="/icon.png" alt="ChatCRM Logo" className="h-9 w-9 object-contain rounded-xl shrink-0" />

              {/* Title & subtitle */}
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-foreground truncate">ChatCRM</p>
                <p className="text-xs text-muted-foreground truncate">Operations</p>
              </div>
            </div>

            {/* Account badge */}
            <div className="w-full mb-6">
              <UiBadge
                  variant={
                    role === "business"
                      ? "success"
                      : role === "customer"
                        ? "warning"
                        : "secondary"
                  }
                  className="text-xs font-semibold w-full block text-center"
                >
                  {role === "business"
                    ? "Business Account"
                    : role === "customer"
                      ? "Customer Account"
                      : "Admin Account"}
                </UiBadge>
              </div>

            {/* Navigation links */}
            <div className="space-y-4 w-full">
              {navSections.map((group) => (
                <div key={group.section} className="space-y-1.5 w-full">
                  <p className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground truncate">
                    {group.section}
                  </p>
                  <div className="space-y-1 w-full">
                    {group.items.map((tab) => {
                      const isActive = activeTab === tab;
                      const icon = tabIcon[tab];
                      const badge = tabBadge[tab];

                      return (
                        <button
                          key={tab}
                          className={cn(
                            "flex w-full items-center justify-between px-3 h-10 text-sm font-medium rounded-[10px] transition-colors cursor-pointer relative",
                            isActive
                              ? "bg-[hsl(var(--primary)/0.09)] text-[hsl(var(--primary))] font-semibold"
                              : "text-muted-foreground hover:bg-[hsl(var(--muted))]"
                          )}
                          onClick={() => setActiveTab(tab)}
                        >
                          {isActive && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[hsl(var(--primary))]" aria-hidden="true" />
                          )}
                          <span className="flex items-center gap-2">
                            {icon}
                            <span className="capitalize">{tab}</span>
                          </span>

                          {/* Badge */}
                          {badge && (
                            <UiBadge className={badge.className}>
                              {badge.count}
                            </UiBadge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Spacer to push profile to bottom */}
            <div className="flex-1" />

            {/* Profile & Action Section */}
            <div className="relative mt-4 pt-3 border-t border-border/70 w-full shrink-0">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-3 w-full rounded-xl hover:bg-muted transition-all cursor-pointer p-2"
                >
                  <div className="relative shrink-0">
                    <div className="h-9 w-9 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center">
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
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-xs font-bold text-foreground truncate">
                      {currentUser?.first_name} {currentUser?.last_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {currentUser?.email}
                    </p>
                  </div>
                </button>

              {/* Sidebar Profile Dropdown Menu */}
              {profileDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileDropdownOpen(false)} />
                  <div className={cn(
                    "absolute bg-white border border-border/70 rounded-[14px] p-2.5 shadow-[var(--shadow-card)] z-40 animate-fade w-52 left-0 bottom-12",
                  )}>
                    <div className="mb-2 px-2 py-1.5 border-b border-border">
                      <p className="text-xs font-bold text-foreground truncate">
                        {currentUser?.first_name} {currentUser?.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {currentUser?.email}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <button
                        onClick={() => {
                          setActiveTab("profile");
                          setProfileDropdownOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                      >
                        <UserIcon className="h-4 w-4 text-muted-foreground" />
                        Settings & Profile
                      </button>
                      <button
                        onClick={() => {
                          signOut();
                          setProfileDropdownOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] transition-colors cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-[hsl(var(--destructive))]" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>

        {/* Action Panel Content Section */}
        <section className={cn(
          "min-w-0 flex-1 overflow-hidden",
          activeTab === "chat"
            ? "flex flex-col flex-1 min-h-0 w-full p-0 border-none rounded-none bg-transparent shadow-none"
            : "bg-background p-4 md:p-6 lg:p-8"
        )}>
          <header className={cn(
            "mb-5 flex flex-wrap items-center justify-between gap-3",
            activeTab === "chat" ? "hidden" : "flex"
          )}>
            <div>
              <span className="eyebrow">{shellTitle(activeTab)}</span>
              <h1 className="mt-1.5 text-[28px] font-extrabold tracking-tight text-foreground text-balance">
                Welcome back, {currentUser?.first_name}
              </h1>
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="relative h-10 bg-white"
                onClick={() => setActiveTab("notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[hsl(var(--primary))] px-1 text-xs font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </Button>


              <div className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex h-10 w-10 items-center justify-center rounded-full overflow-hidden border border-border focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer bg-white"
                >
                  {currentUser?.profile_photo_url ? (
                    <img
                      src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-primary text-white font-bold text-sm">
                      {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                    </div>
                  )}
                </button>

                {profileDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setProfileDropdownOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 rounded-[14px] border border-border bg-white p-3 shadow-[var(--shadow-card)] z-40 animate-fade">
                      <div className="mb-2 px-2 py-1.5 border-b border-border">
                        <p className="text-xs font-bold text-foreground truncate">
                          {currentUser?.first_name} {currentUser?.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {currentUser?.email}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <button
                          onClick={() => {
                            setActiveTab("profile");
                            setProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          Settings
                        </button>
                        <button
                          onClick={() => {
                            signOut();
                            setProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] transition-colors"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </header>

          {children}
        </section>
      </div>

      {activeTab !== "chat" && <LegalFooter />}
    </main>
  );
}
