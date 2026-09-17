"use client";
import { useState, useEffect } from "react";
import {
  User,
  Storefront,
  Bell,
  Palette,
  Camera,
  Warning,
} from "@/components/hero-icons";
import { getActiveTimezone, setActiveTimezone, getAllTimezones } from "@/utils/timezone";
import type { ProfileDraft } from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthContext } from "@/contexts/AuthContext";
import { useProfileContext } from "@/contexts/ProfileContext";
import { apiUrl } from "@/lib/api";
import { useUIStore } from "@/stores/uiStore";
import { AppearanceControls } from "@/components/features/shell/AppearanceControls";
import { CurrencyField } from "@/components/features/profile/CurrencyField";

type SettingsTab = "account" | "business" | "notifications" | "appearance";

const NAV_ITEMS: { id: SettingsTab; icon: typeof User; label: string; businessOnly?: boolean }[] = [
  { id: "account", icon: User, label: "Account" },
  { id: "business", icon: Storefront, label: "Business", businessOnly: true },
  { id: "notifications", icon: Bell, label: "Preferences" },
  { id: "appearance", icon: Palette, label: "Appearance" },
];

export default function ProfileTab() {
  const {
    profileForm,
    setProfileForm,
    profilePhotoFile,
    setProfilePhotoFile,
    companyLogoFile,
    setCompanyLogoFile,
    uploadingPhoto,
    uploadingLogo,
    uploadProfilePhoto,
    uploadCompanyLogo,
    saveProfile,
  } = useProfileContext();
  const { role } = useAuthContext();
  const [activeTab, setActiveTab] = useState<SettingsTab>("account");
  const [timezone, setTimezone] = useState("");
  const [allTimezones, setAllTimezones] = useState<string[]>([]);

  useEffect(() => {
    setTimezone(getActiveTimezone());
    setAllTimezones(getAllTimezones());
  }, []);

  const handleTimezoneChange = (tz: string) => {
    setTimezone(tz);
    setActiveTimezone(tz);
  };

  const updateField = (field: keyof ProfileDraft, value: string) => {
    setProfileForm({ ...profileForm, [field]: value });
  };

  const isBusiness = role === "business";
  const initials =
    (profileForm.first_name?.[0] || "") + (profileForm.last_name?.[0] || "");
  const avatarSrc = profileForm.profile_photo_url
    ? profileForm.profile_photo_url.startsWith("http")
      ? profileForm.profile_photo_url
      : apiUrl(profileForm.profile_photo_url)
    : null;
  const logoSrc = profileForm.company_logo_url
    ? profileForm.company_logo_url.startsWith("http")
      ? profileForm.company_logo_url
      : apiUrl(profileForm.company_logo_url)
    : null;

  const renderLogoRow = () => (
    <>
      {logoSrc ? (
        <img
          src={logoSrc}
          alt="Business logo"
          className="w-[64px] h-[64px] rounded-full object-contain border border-border bg-surface"
        />
      ) : (
        <span className="w-[64px] h-[64px] rounded-full flex items-center justify-center font-extrabold text-white bg-primary">
          {(profileForm.business_name?.[0] || "B").toUpperCase()}
        </span>
      )}
      <div>
        <Label className="cursor-pointer">
          <Button variant="outline" size="sm" asChild>
            <span>
              <Camera size={16} weight="regular" className="mr-2" />
              {uploadingLogo ? "Uploading…" : "Change logo"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  setCompanyLogoFile(e.target.files?.[0] || null)
                }
              />
            </span>
          </Button>
        </Label>
        {companyLogoFile && (
          <Button
            variant="default"
            size="sm"
            className="ml-2"
            type="button"
            disabled={uploadingLogo}
            onClick={uploadCompanyLogo}
          >
            {uploadingLogo ? "…" : "Upload"}
          </Button>
        )}
        <p className="text-faint text-[11.5px] mt-2">
          PNG or JPG, at least 128×128
        </p>
      </div>
    </>
  );

  const TabHeader = ({ title, sub }: { title: string; sub: string }) => (
    <div className="mb-6">
      <h2 className="font-[family-name:var(--font-head)] font-extrabold text-[16px] tracking-[-0.01em] text-text">
        {title}
      </h2>
      <p className="text-muted text-[13px] mt-1">{sub}</p>
    </div>
  );

  const navVisible = NAV_ITEMS.filter(
    (item) => !item.businessOnly || role === "business"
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
              <TabHeader title="Account" sub="Your name, contact details and saved addresses." />
              {!isBusiness && (
                <div className="flex items-center gap-[18px] mb-6">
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
                          {uploadingPhoto ? "Uploading…" : "Change photo"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              setProfilePhotoFile(e.target.files?.[0] || null)
                            }
                          />
                        </span>
                      </Button>
                    </Label>
                    {profilePhotoFile && (
                      <Button
                        variant="default"
                        size="sm"
                        className="ml-2"
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={uploadProfilePhoto}
                      >
                        {uploadingPhoto ? "…" : "Upload"}
                      </Button>
                    )}
                    <p className="text-faint text-[11.5px] mt-2">
                      PNG or JPG, at least 256×256
                    </p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-x-5 gap-y-4 max-[821px]:grid-cols-1 mt-[26px]">
                <div>
                  <Label>First name</Label>
                  <Input
                    value={profileForm.first_name || ""}
                    onChange={(e) => updateField("first_name", e.target.value)}
                  />
                </div>
                <div>
                  <Label>Last name</Label>
                  <Input
                    value={profileForm.last_name || ""}
                    onChange={(e) => updateField("last_name", e.target.value)}
                  />
                </div>
                <div>
                  <Label>Email address</Label>
                  <Input
                    value={profileForm.email || ""}
                    readOnly
                    className="opacity-65 cursor-not-allowed"
                  />
                </div>
                <div>
                  <Label>Phone number</Label>
                  <Input
                    placeholder="e.g. +919876543210"
                    value={profileForm.mobile_number || ""}
                    onChange={(e) =>
                      updateField("mobile_number", e.target.value)
                    }
                  />
                </div>
                <div className="col-span-full max-sm:col-span-1">
                  <Label>Default address</Label>
                  <Input
                    value={profileForm.default_address || ""}
                    onChange={(e) =>
                      updateField("default_address", e.target.value)
                    }
                  />
                </div>
                <div className="col-span-full max-sm:col-span-1">
                  <Label>Saved addresses (one per line)</Label>
                   <textarea
                    className="flex min-h-[60px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13.5px] text-text placeholder:text-faint focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] resize-none"
                    placeholder="Add one address per line to save them for future checkouts"
                    value={profileForm.address || ""}
                    onChange={(e) => updateField("address", e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {/* ─── BUSINESS TAB ─── */}
          {activeTab === "business" && role === "business" && (
            <>
              <TabHeader title="Business" sub="Details shown on your invoices and quotations." />
              {renderLogoRow()}

              <div className="grid grid-cols-2 gap-x-5 gap-y-4 max-[821px]:grid-cols-1 mt-[26px]">
                <div>
                  <Label>Business legal name</Label>
                  <Input
                    value={profileForm.business_name || ""}
                    onChange={(e) =>
                      updateField("business_name", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label>GSTIN</Label>
                  <Input
                    value={profileForm.gst_number || ""}
                    onChange={(e) =>
                      updateField("gst_number", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label>Owner / representative name</Label>
                  <Input
                    value={profileForm.owner_name || ""}
                    onChange={(e) =>
                      updateField("owner_name", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label>Business address</Label>
                  <Input
                    value={profileForm.business_address || ""}
                    onChange={(e) =>
                      updateField("business_address", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label>Contact options</Label>
                  <Input
                    value={profileForm.contact_details || ""}
                    onChange={(e) =>
                      updateField("contact_details", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label>Bank account information</Label>
                  <Input
                    value={profileForm.bank_details || ""}
                    onChange={(e) =>
                      updateField("bank_details", e.target.value)
                    }
                  />
                </div>
                <div className="col-span-full max-sm:col-span-1">
                  <Label>
                    Invoice / quotation footer terms &amp; notes
                  </Label>
                   <textarea
                    className="flex min-h-[60px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13.5px] text-text placeholder:text-faint focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] resize-none"
                    placeholder="E.g. 1. Terms of payment. 2. Warranty details. 3. Bank routing info."
                    value={profileForm.invoice_footer || ""}
                    onChange={(e) =>
                      updateField("invoice_footer", e.target.value)
                    }
                  />
                </div>
              </div>
            </>
          )}

          {/* ─── PREFERENCES TAB ─── */}
          {activeTab === "notifications" && (
            <>
              <TabHeader title="Preferences" sub="How times and amounts are shown to you." />
              <div className="max-w-[600px]">
                <div className="flex items-center justify-between gap-8 border-b border-border pb-6 max-[821px]:flex-col max-[821px]:items-start max-[821px]:gap-3">
                  <div>
                    <p className="text-text text-[14px] font-bold">Timezone</p>
                    <p className="text-muted text-[12.5px] mt-0.5">
                      Dates and times in the application will be adjusted to your
                      preference.
                    </p>
                  </div>
                  <Select value={timezone} onValueChange={(v: string | null) => handleTimezoneChange(v ?? "")}>
                    <SelectTrigger className="w-[200px] shrink-0 text-[13.5px] max-[821px]:w-full">
                      <SelectValue placeholder="Select timezone…" />
                    </SelectTrigger>
                    <SelectContent>
                      {allTimezones.map((tz) => (
                        <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <CurrencyField variant={isBusiness ? "base" : "display"} />
              </div>
            </>
          )}

          {/* ─── APPEARANCE TAB ─── */}
          {activeTab === "appearance" && (
            <>
              <TabHeader title="Appearance" sub="Theme and accent colour across the app." />
              <AppearanceControls variant="page" />
            </>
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
                  onClick={() => useUIStore.getState().setSignOutOpen(true)}
                >
                  Sign out
                </Button>
              </div>
            </div>
          )}

          {/* ─── SAVE BUTTON ─── */}
          {(activeTab === "account" || activeTab === "business") && (
            <div className="flex justify-end border-t border-border mt-7 pt-5">
              <Button variant="default" onClick={saveProfile}>
                Save settings
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
