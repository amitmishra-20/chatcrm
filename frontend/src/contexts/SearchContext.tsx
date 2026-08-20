"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { SearchResult } from "@/types";
import type { SearchCategory } from "@/hooks/useSearch";

export interface SearchContextValue {
  searchText: string;
  setSearchText: Dispatch<SetStateAction<string>>;
  searchCategory: SearchCategory;
  setSearchCategory: Dispatch<SetStateAction<SearchCategory>>;
  searchResult: SearchResult | null;
  runSearch: () => Promise<void>;
}

export const SearchContext = createContext<SearchContextValue | null>(null);

export function useSearchContext(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearchContext must be used within SearchProvider");
  return ctx;
}
