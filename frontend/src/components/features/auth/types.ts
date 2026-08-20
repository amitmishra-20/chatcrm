import type { ApiMethod } from "@/lib/api";

export type ApiRequestFn = <T>(
  path: string,
  method?: ApiMethod,
  body?: unknown,
  token?: string,
  headers?: Record<string, string>,
) => Promise<T>;
