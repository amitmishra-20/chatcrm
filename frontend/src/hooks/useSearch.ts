"use client";

import { useState } from "react";

import { apiRequest } from "@/lib/api";
import type { SearchResult } from "@/types";

export type SearchCategory = "all" | "users" | "products" | "orders" | "invoices";

export interface UseSearchOptions {
  token: string;
  apiRequest: typeof apiRequest;
}

export function useSearch(options: UseSearchOptions) {
  const { token, apiRequest } = options;

  const [searchText, setSearchText] = useState("");
  const [searchCategory, setSearchCategory] = useState<SearchCategory>("all");
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);

  const runSearch = async () => {
    if (!searchText.trim()) return;
    try {
      const data = await apiRequest<SearchResult>(
        `/search?q=${encodeURIComponent(searchText.trim())}`,
        "GET",
        undefined,
        token,
      );
      setSearchResult(data);
    } catch {
      setSearchResult(null);
    }
  };

  return {
    searchText,
    setSearchText,
    searchCategory,
    setSearchCategory,
    searchResult,
    setSearchResult,
    runSearch,
  };
}
