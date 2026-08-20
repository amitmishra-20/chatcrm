"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { ProfileDraft } from "@/types";

export interface ProfileContextValue {
  profileForm: ProfileDraft;
  setProfileForm: Dispatch<SetStateAction<ProfileDraft>>;
  profilePhotoFile: File | null;
  setProfilePhotoFile: Dispatch<SetStateAction<File | null>>;
  companyLogoFile: File | null;
  setCompanyLogoFile: Dispatch<SetStateAction<File | null>>;
  uploadingPhoto: boolean;
  uploadingLogo: boolean;
  uploadProfilePhoto: () => Promise<void>;
  uploadCompanyLogo: () => Promise<void>;
  saveProfile: () => Promise<void>;
}

export const ProfileContext = createContext<ProfileContextValue | null>(null);

export function useProfileContext(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfileContext must be used within ProfileProvider");
  return ctx;
}
