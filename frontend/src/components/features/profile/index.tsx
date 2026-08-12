import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getActiveTimezone, setActiveTimezone, getAllTimezones } from "@/utils/timezone";
import type { ProfileDraft } from "@/types";

type ProfileTabProps = {
  profileForm: ProfileDraft;
  setProfileForm: React.Dispatch<React.SetStateAction<ProfileDraft>>;
  role: string;
  uploadProfilePhoto: () => void;
  uploadCompanyLogo: () => void;
  uploadingPhoto: boolean;
  uploadingLogo: boolean;
  profilePhotoFile: File | null;
  setProfilePhotoFile: (val: File | null) => void;
  companyLogoFile: File | null;
  setCompanyLogoFile: (val: File | null) => void;
  saveProfile: () => void;
  apiUrl: (path: string) => string;
};

export default function ProfileTab({
  profileForm,
  setProfileForm,
  role,
  uploadProfilePhoto,
  uploadCompanyLogo,
  uploadingPhoto,
  uploadingLogo,
  profilePhotoFile,
  setProfilePhotoFile,
  companyLogoFile,
  setCompanyLogoFile,
  saveProfile,
  apiUrl,
}: ProfileTabProps) {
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

  return (
    <Card className="border-border bg-card animate-enter">
      <CardHeader>
        <CardTitle>Profile Vault</CardTitle>
        <CardDescription>
          Modify personal information and corporate details.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Photo & Logo Upload Headers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground">Profile Photo</p>
            {profileForm.profile_photo_url && (
              <img
                src={profileForm.profile_photo_url.startsWith("http") ? profileForm.profile_photo_url : apiUrl(profileForm.profile_photo_url)}
                alt="Avatar"
                className="h-16 w-16 rounded-full object-cover border border-border"
              />
            )}
            <div className="flex gap-2">
              <Input
                type="file"
                accept="image/*"
                className="text-xs max-w-[200px]"
                onChange={(e) => setProfilePhotoFile(e.target.files?.[0] || null)}
              />
              <Button
                size="sm"
                type="button"
                disabled={!profilePhotoFile || uploadingPhoto}
                onClick={uploadProfilePhoto}
              >
                {uploadingPhoto ? "..." : "Upload"}
              </Button>
            </div>
          </div>

          {role === "business" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Company Logo</p>
              {profileForm.company_logo_url && (
                <img
                  src={profileForm.company_logo_url.startsWith("http") ? profileForm.company_logo_url : apiUrl(profileForm.company_logo_url)}
                  alt="Logo"
                  className="h-16 w-24 object-contain border border-border p-1 bg-card"
                />
              )}
              <div className="flex gap-2">
                <Input
                  type="file"
                  accept="image/*"
                  className="text-xs max-w-[200px]"
                  onChange={(e) => setCompanyLogoFile(e.target.files?.[0] || null)}
                />
                <Button
                  size="sm"
                  type="button"
                  disabled={!companyLogoFile || uploadingLogo}
                  onClick={uploadCompanyLogo}
                >
                  {uploadingLogo ? "..." : "Upload"}
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-3 gap-y-4 md:grid-cols-2">
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            First Name
            <Input
              value={profileForm.first_name || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  first_name: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            Last Name
            <Input
              value={profileForm.last_name || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  last_name: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            Mobile Contact
            <Input
              value={profileForm.mobile_number || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  mobile_number: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            Shipping/Default Address
            <Input
              value={profileForm.default_address || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  default_address: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            WhatsApp Number
            <Input
              placeholder="e.g. +919876543210"
              value={profileForm.whatsapp_number || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  whatsapp_number: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
            Social Platform Info
            <Input
              placeholder="e.g. Instagram: @mybiz, Telegram: @biz_support"
              value={profileForm.social_platform_info || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  social_platform_info: e.target.value,
                })
              }
            />
          </label>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
            Saved Addresses List (one per line)
            <textarea
              className="flex min-h-[80px] w-full rounded-[10px] border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 text-foreground"
              placeholder="Add one address per line to save them for future checkouts"
              value={profileForm.address || ""}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  address: e.target.value,
                })
              }
            />
          </label>

          {role === "business" && (
            <>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Business Legal Name
                <Input
                  value={profileForm.business_name || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      business_name: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                GSTIN
                <Input
                  value={profileForm.gst_number || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      gst_number: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Owner/Representative Name
                <Input
                  value={profileForm.owner_name || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      owner_name: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Business Address
                <Input
                  value={profileForm.business_address || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      business_address: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Contact Options
                <Input
                  value={profileForm.contact_details || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      contact_details: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Bank Account Information
                <Input
                  value={profileForm.bank_details || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      bank_details: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
                Invoice/Quotation Footer Terms & Notes
                <textarea
                  className="flex min-h-[60px] w-full rounded-[10px] border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 text-foreground"
                  placeholder="E.g. 1. Terms of payment. 2. Warranty details. 3. Bank routing info."
                  value={profileForm.invoice_footer || ""}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      invoice_footer: e.target.value,
                    })
                  }
                />
              </label>
            </>
          )}
        </div>

        {/* TIMEZONE PREFERENCE */}
        <div className="border-t pt-4 mt-4 space-y-4">
          <h4 className="text-[19px] font-bold tracking-tight">System Preferences</h4>
          <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground block max-w-md">
            Preferred Timezone
            <div className="relative">
              <select
                value={timezone}
                onChange={handleTimezoneChange}
                className="flex h-10 w-full rounded-[10px] border border-input bg-transparent px-3 py-2 text-xs shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring text-foreground"
              >
                {allTimezones.map((tz) => (
                  <option key={tz} value={tz} className="text-foreground bg-background">
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Select your timezone. Dates and times in the application will be adjusted to your preference.
            </p>
          </label>
        </div>

        <Button className="w-full font-semibold py-4" onClick={saveProfile}>
          Save Profile Settings
        </Button>
      </CardContent>
    </Card>
  );
}
