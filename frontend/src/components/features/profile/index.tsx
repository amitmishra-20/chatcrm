"use client";
import { useState, useEffect } from "react";
import {
  User,
  Storefront,
  ChatCircleText,
  Bell,
  Palette,
  Camera,
  ArrowSquareOut,
  Warning,
} from "@phosphor-icons/react";
import { getActiveTimezone, setActiveTimezone, getAllTimezones } from "@/utils/timezone";
import type { ProfileDraft } from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/contexts/AppContext";
import { apiUrl } from "@/lib/api";

type SettingsTab = "account" | "business" | "whatsapp" | "notifications" | "appearance";

const NAV_ITEMS: { id: SettingsTab; icon: typeof User; label: string; businessOnly?: boolean }[] = [
  { id: "account", icon: User, label: "Account" },
  { id: "business", icon: Storefront, label: "Business", businessOnly: true },
  { id: "whatsapp", icon: ChatCircleText, label: "WhatsApp" },
  { id: "notifications", icon: Bell, label: "Notifications" },
  { id: "appearance", icon: Palette, label: "Appearance" },
];

export default function ProfileTab() {
  const ctx = useAppContext();
  const [activeTab, setActiveTab] = useState<SettingsTab>("account");
  const [timezone, setTimezone] = useState("");
  const [allTimezones, setAllTimezones] = useState<string[]>([]);

  useEffect(() => {
    setTimezone(getActiveTimezone());
    setAllTimezones(getAllTimezones());
  }, []);

  const handleTimezoneChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tz = e.target.value;
    setTimezone(tz);
    setActiveTimezone(tz);
  };

  const updateField = (field: keyof ProfileDraft, value: string) => {
    ctx.setProfileForm({ ...ctx.profileForm, [field]: value });
  };

  const initials =
    (ctx.profileForm.first_name?.[0] || "") + (ctx.profileForm.last_name?.[0] || "");
  const avatarSrc = ctx.profileForm.profile_photo_url
    ? ctx.profileForm.profile_photo_url.startsWith("http")
      ? ctx.profileForm.profile_photo_url
      : apiUrl(ctx.profileForm.profile_photo_url)
    : null;

  const navVisible = NAV_ITEMS.filter(
    (item) => !item.businessOnly || ctx.role === "business"
  );

  return (
    <div className="animate-enter">
      <div className="grid grid-cols-[240px_1fr] gap-5 max-xl:grid-cols-1">
        <div className="p-2.5 max-xl:grid max-xl:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] max-xl:gap-1 max-xl:p-2.5">
          {navVisible.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={cn(
                  "flex items-center gap-2.5 py-2.5 px-3 text-[13px] font-semibold text-text-2 rounded-[var(--radius-ctrl)] transition-[background,color] w-full hover:bg-surface-2",
                  activeTab === item.id && "bg-primary-soft text-primary font-bold"
                )}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={18} weight="regular" className={cn("text-faint transition-colors", activeTab === item.id ? "text-primary" : "hover:text-text-2")} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {/* ─── ACCOUNT TAB ─── */}
          {activeTab === "account" && (
            <>
              <div className="flex items-center gap-[18px]">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="Avatar"
                    className="w-[64px] h-[64px] rounded-full object-cover"
                  />
                ) : (
                  <span className="w-[64px] h-[64px] rounded-full flex items-center justify-center font-extrabold text-white bg-primary">
                    {initials.toUpperCase() || "U"}
                  </span>
                )}
                <div>
                  <Label className="cursor-pointer">
                    <Button variant="outline" size="sm" asChild>
                      <span>
                        <Camera size={16} weight="regular" className="mr-2" />
                        {ctx.uploadingPhoto ? "Uploading…" : "Change photo"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            ctx.setProfilePhotoFile(e.target.files?.[0] || null)
                          }
                        />
                      </span>
                    </Button>
                  </Label>
                  {ctx.profilePhotoFile && (
                    <Button
                      variant="default"
                      size="sm"
                      className="ml-2"
                      type="button"
                      disabled={ctx.uploadingPhoto}
                      onClick={ctx.uploadProfilePhoto}
                    >
                      {ctx.uploadingPhoto ? "…" : "Upload"}
                    </Button>
                  )}
                  <p className="text-faint text-[11.5px] mt-2">
                    PNG or JPG, at least 256×256
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 max-[821px]:grid-cols-1 mt-[26px]">
                <div className="mb-[18px] last:mb-0">
                  <Label>First name</Label>
                  <Input
                    value={ctx.profileForm.first_name || ""}
                    onChange={(e) => updateField("first_name", e.target.value)}
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Last name</Label>
                  <Input
                    value={ctx.profileForm.last_name || ""}
                    onChange={(e) => updateField("last_name", e.target.value)}
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Email address</Label>
                  <Input
                    value={ctx.profileForm.email || ""}
                    readOnly
                    className="opacity-65 cursor-not-allowed"
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Phone (WhatsApp)</Label>
                  <Input
                    placeholder="e.g. +919876543210"
                    value={ctx.profileForm.mobile_number || ""}
                    onChange={(e) =>
                      updateField("mobile_number", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0 col-span-full max-sm:col-span-1">
                  <Label>Default address</Label>
                  <Input
                    value={ctx.profileForm.default_address || ""}
                    onChange={(e) =>
                      updateField("default_address", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0 col-span-full max-sm:col-span-1">
                  <Label>Saved addresses (one per line)</Label>
                   <textarea
                    className="flex min-h-[60px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13.5px] text-text placeholder:text-faint focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] resize-none"
                    placeholder="Add one address per line to save them for future checkouts"
                    value={ctx.profileForm.address || ""}
                    onChange={(e) => updateField("address", e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {/* ─── BUSINESS TAB ─── */}
          {activeTab === "business" && ctx.role === "business" && (
            <>
              <div className="flex items-center gap-[18px]">
                {ctx.profileForm.company_logo_url ? (
                  <img
                    src={
                      ctx.profileForm.company_logo_url.startsWith("http")
                        ? ctx.profileForm.company_logo_url
                        : apiUrl(ctx.profileForm.company_logo_url)
                    }
                    alt="Logo"
                    className="w-16 h-12 object-contain border border-border rounded-lg p-1 bg-surface"
                  />
                ) : (
                  <div className="w-16 h-12 rounded-lg border border-dashed border-border-strong flex items-center justify-center text-faint text-[11px]">
                    No logo
                  </div>
                )}
                <div>
                  <Label className="cursor-pointer">
                    <Button variant="outline" size="sm" asChild>
                      <span>
                        <Camera size={16} weight="regular" className="mr-2" />
                        {ctx.uploadingLogo ? "Uploading…" : "Change logo"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            ctx.setCompanyLogoFile(e.target.files?.[0] || null)
                          }
                        />
                      </span>
                    </Button>
                  </Label>
                  {ctx.companyLogoFile && (
                    <Button
                      variant="default"
                      size="sm"
                      className="ml-2"
                      type="button"
                      disabled={ctx.uploadingLogo}
                      onClick={ctx.uploadCompanyLogo}
                    >
                      {ctx.uploadingLogo ? "…" : "Upload"}
                    </Button>
                  )}
                  <p className="text-faint text-[11.5px] mt-2">
                    PNG or JPG, at least 128×128
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 max-[821px]:grid-cols-1 mt-[26px]">
                <div className="mb-[18px] last:mb-0">
                  <Label>Business legal name</Label>
                  <Input
                    value={ctx.profileForm.business_name || ""}
                    onChange={(e) =>
                      updateField("business_name", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>GSTIN</Label>
                  <Input
                    value={ctx.profileForm.gst_number || ""}
                    onChange={(e) =>
                      updateField("gst_number", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Owner / representative name</Label>
                  <Input
                    value={ctx.profileForm.owner_name || ""}
                    onChange={(e) =>
                      updateField("owner_name", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Business address</Label>
                  <Input
                    value={ctx.profileForm.business_address || ""}
                    onChange={(e) =>
                      updateField("business_address", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Contact options</Label>
                  <Input
                    value={ctx.profileForm.contact_details || ""}
                    onChange={(e) =>
                      updateField("contact_details", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Bank account information</Label>
                  <Input
                    value={ctx.profileForm.bank_details || ""}
                    onChange={(e) =>
                      updateField("bank_details", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0 col-span-full max-sm:col-span-1">
                  <Label>
                    Invoice / quotation footer terms &amp; notes
                  </Label>
                   <textarea
                    className="flex min-h-[60px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13.5px] text-text placeholder:text-faint focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] resize-none"
                    placeholder="E.g. 1. Terms of payment. 2. Warranty details. 3. Bank routing info."
                    value={ctx.profileForm.invoice_footer || ""}
                    onChange={(e) =>
                      updateField("invoice_footer", e.target.value)
                    }
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === "business" && ctx.role !== "business" && (
            <div className="text-center py-12 px-6 text-muted text-[13.5px]">
              Business settings are available for business accounts only.
            </div>
          )}

          {/* ─── WHATSAPP TAB ─── */}
          {activeTab === "whatsapp" && (
            <>
              <div className="grid grid-cols-2 gap-5 max-[821px]:grid-cols-1">
                <div className="mb-[18px] last:mb-0">
                  <Label>WhatsApp number</Label>
                  <Input
                    placeholder="e.g. +919876543210"
                    value={ctx.profileForm.whatsapp_number || ""}
                    onChange={(e) =>
                      updateField("whatsapp_number", e.target.value)
                    }
                  />
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Social platform info</Label>
                  <Input
                    placeholder="e.g. Instagram: @mybiz, Telegram: @biz_support"
                    value={ctx.profileForm.social_platform_info || ""}
                    onChange={(e) =>
                      updateField("social_platform_info", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="border-t border-border mt-7 pt-[22px]">
                <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">
                  WhatsApp connection
                </div>
                <div className="flex items-center gap-3.5 border border-border rounded-[var(--radius-card)] p-4 bg-surface-2 mt-3.5">
                  <ChatCircleText size={22} weight="regular" className="text-[#1FAA59] shrink-0" />
                  <div className="flex-1">
                    <b className="text-[13.5px]">
                      {ctx.profileForm.whatsapp_number
                        ? `Connected to ${ctx.profileForm.whatsapp_number}`
                        : "No number configured"}
                    </b>
                    <p className="text-muted text-xs mt-0.5">
                      Incoming chats appear in your Live Chat inbox
                    </p>
                  </div>
                  {ctx.profileForm.whatsapp_number ? (
                    <Badge variant="default" className="bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Not connected</Badge>
                  )}
                  <Button variant="ghost" size="sm">
                    <ArrowSquareOut size={14} weight="regular" className="mr-1.5" />
                    Manage
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* ─── NOTIFICATIONS TAB ─── */}
          {activeTab === "notifications" && (
            <>
              <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">
                System preferences
              </div>
              <div className="mt-5 max-w-[440px]">
                <Label>Preferred timezone</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 appearance-auto"
                  value={timezone}
                  onChange={handleTimezoneChange}
                >
                  {allTimezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                <p className="text-muted text-xs mt-2">
                  Dates and times in the application will be adjusted to your
                  preference.
                </p>
              </div>
            </>
          )}

          {/* ─── APPEARANCE TAB ─── */}
          {activeTab === "appearance" && (
            <div className="text-center py-12 px-6 text-muted text-[13.5px]">
              <Palette size={32} weight="regular" className="mb-3 text-faint mx-auto" />
              <div>Theme and appearance settings coming soon.</div>
            </div>
          )}

          {/* ─── DANGER ROW ─── */}
          {activeTab === "account" && (
            <div className="flex justify-between items-center gap-3.5 border-t border-border mt-7 pt-[22px] max-sm:flex-col max-sm:items-start">
              <div>
                <div className="font-extrabold text-[15px] font-[family-name:var(--font-head)] flex items-center gap-2">
                  <Warning size={18} weight="fill" className="text-danger" />
                  Danger zone
                </div>
                <p className="text-muted text-xs mt-0.5">
                  Change your password or sign out
                </p>
              </div>
              <div className="flex gap-2.5">
                <Button variant="outline" size="sm">Change password</Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-danger border-danger-soft hover:text-danger"
                >
                  Sign out
                </Button>
              </div>
            </div>
          )}

          {/* ─── SAVE BUTTON ─── */}
          <Button
            variant="default"
            className="w-full mt-7 h-[46px]"
            onClick={ctx.saveProfile}
          >
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}
