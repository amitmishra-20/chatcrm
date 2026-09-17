"use client";

import { useState } from "react";

import { apiRequest } from "@/lib/api";
import type { ProfileDraft } from "@/types";

export interface UseProfileOptions {
  token: string;
  authedLoad: () => Promise<void>;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  parseError: (err: unknown) => string;
  apiRequest: typeof apiRequest;
}

export function useProfile(options: UseProfileOptions) {
  const {
    token,
    authedLoad,
    notifySuccess,
    notifyError,
    parseError,
    apiRequest,
  } = options;

  const [profileForm, setProfileForm] = useState<ProfileDraft>({
    first_name: "",
    last_name: "",
    mobile_number: "",
    email: "",
    default_address: "",
    gst_number: "",
    profile_photo_url: "",
    company_logo_url: "",
    business_name: "",
    owner_name: "",
    business_address: "",
    contact_details: "",
    bank_details: "",
    whatsapp_number: "",
    social_platform_info: "",
    invoice_footer: "",
    address: "",
    currency: "INR",
  });

  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [companyLogoFile, setCompanyLogoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const uploadProfilePhoto = async () => {
    if (!profilePhotoFile) return;
    setUploadingPhoto(true);
    const formData = new FormData();
    formData.append("file", profilePhotoFile);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/profile/upload-photo`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });
      if (!res.ok) throw new Error(await res.text() || "Upload failed");
      const data = await res.json();
      notifySuccess("Profile photo uploaded!");
      setProfileForm((prev) => ({ ...prev, profile_photo_url: data.photo_url }));
      setProfilePhotoFile(null);
      await authedLoad();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Failed to upload profile photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const uploadCompanyLogo = async () => {
    if (!companyLogoFile) return;
    setUploadingLogo(true);
    const formData = new FormData();
    formData.append("file", companyLogoFile);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/profile/upload-logo`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });
      if (!res.ok) throw new Error(await res.text() || "Upload failed");
      const data = await res.json();
      notifySuccess("Company logo uploaded!");
      setProfileForm((prev) => ({ ...prev, company_logo_url: data.company_logo_url }));
      setCompanyLogoFile(null);
      await authedLoad();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Failed to upload company logo");
    } finally {
      setUploadingLogo(false);
    }
  };

  const saveProfile = async () => {
    try {
      await apiRequest("/profile/me", "PATCH", profileForm, token);
      notifySuccess("Profile updated");
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  return {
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
  };
}
