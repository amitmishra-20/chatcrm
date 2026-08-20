// [DUMMY-AUTH] — Remove this import to revert
import { MOCK_API_RESPONSES } from "@/lib/dummy-data";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Track parallel refresh token rotation request states to avoid race conditions
let isRefreshing = false;
let refreshSubscribers: { resolve: (token: string) => void; reject: (err: Error) => void }[] = [];

function subscribeTokenRefresh(cb: { resolve: (token: string) => void; reject: (err: Error) => void }) {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb.resolve(token));
  refreshSubscribers = [];
}

function onRefreshFailed(err: Error) {
  refreshSubscribers.forEach((cb) => cb.reject(err));
  refreshSubscribers = [];
}

export async function apiRequest<T>(
  path: string,
  method: ApiMethod = "GET",
  body?: unknown,
  token?: string,
  headers?: Record<string, string>,
): Promise<T> {
  // [DUMMY-AUTH] — Remove this entire block to revert
  // Intercept API calls and return mock data if path matches
  for (const [mockPath, mockData] of Object.entries(MOCK_API_RESPONSES)) {
    if (path === mockPath || path.startsWith(mockPath + "?")) {
      await new Promise((r) => setTimeout(r, 150)); // simulate network latency
      return mockData as T;
    }
  }

  const isFormData = body instanceof FormData;
  const isUrlEncoded = body instanceof URLSearchParams;
  const contentType = isFormData
    ? undefined
    : isUrlEncoded
      ? "application/x-www-form-urlencoded"
      : "application/json";

  let requestBody: BodyInit | undefined;
  if (body === undefined || body === null) {
    requestBody = undefined;
  } else if (isFormData || isUrlEncoded || typeof body === "string") {
    requestBody = body as BodyInit;
  } else {
    requestBody = JSON.stringify(body);
  }

  // Fallback to active localStorage token if no token parameter is passed
  let currentToken = token;
  if (typeof window !== "undefined" && !currentToken) {
    currentToken = localStorage.getItem("chatcrm_token") || sessionStorage.getItem("chatcrm_token") || undefined;
  }

  const makeRequest = (authToken?: string) => {
    return fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(contentType ? { "Content-Type": contentType } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
      body: requestBody,
      cache: "no-store",
    });
  };

  let response = await makeRequest(currentToken);

  // If unauthorized, attempt to silently refresh access token (except when trying to login/refresh)
  if (response.status === 401 && path !== "/auth/login" && path !== "/auth/refresh") {
    if (typeof window !== "undefined") {
      const savedRefreshToken = localStorage.getItem("chatcrm_refresh_token") || sessionStorage.getItem("chatcrm_refresh_token");
      if (savedRefreshToken) {
        if (!isRefreshing) {
          isRefreshing = true;
          try {
            const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ refresh_token: savedRefreshToken }),
            });

            if (refreshResponse.ok) {
              const data = await refreshResponse.json();
              if (localStorage.getItem("chatcrm_token")) {
                localStorage.setItem("chatcrm_token", data.access_token);
                localStorage.setItem("chatcrm_refresh_token", data.refresh_token);
              } else {
                sessionStorage.setItem("chatcrm_token", data.access_token);
                sessionStorage.setItem("chatcrm_refresh_token", data.refresh_token);
              }
              
              // Broadcast token updates to page.tsx listeners
              window.dispatchEvent(new CustomEvent("token-refreshed", { detail: data.access_token }));
              
              isRefreshing = false;
              onRefreshed(data.access_token);
            } else {
              isRefreshing = false;
              localStorage.removeItem("chatcrm_token");
              localStorage.removeItem("chatcrm_refresh_token");
              sessionStorage.removeItem("chatcrm_token");
              sessionStorage.removeItem("chatcrm_refresh_token");
              window.dispatchEvent(new Event("session-expired"));
              const sessionError = new Error("Session expired");
              onRefreshFailed(sessionError);
              throw sessionError;
            }
          } catch (err) {
            isRefreshing = false;
            localStorage.removeItem("chatcrm_token");
            localStorage.removeItem("chatcrm_refresh_token");
            sessionStorage.removeItem("chatcrm_token");
            sessionStorage.removeItem("chatcrm_refresh_token");
            window.dispatchEvent(new Event("session-expired"));
            onRefreshFailed(err instanceof Error ? err : new Error("Session expired"));
            throw err;
          }
        }

        // Return a promise that resolves when the token refresh is complete and retries the request
        const newToken = await new Promise<string>((resolve, reject) => {
          subscribeTokenRefresh({ resolve, reject });
        });
        response = await makeRequest(newToken);
      }
    }
  }

  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.detail) {
        message = typeof parsed.detail === "string" ? parsed.detail : JSON.stringify(parsed.detail);
      } else if (parsed && parsed.message) {
        message = typeof parsed.message === "string" ? parsed.message : JSON.stringify(parsed.message);
      }
    } catch {
      // Fallback to raw text if not valid JSON
    }
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}
