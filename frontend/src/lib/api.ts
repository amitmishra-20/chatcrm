const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function apiRequest<T>(
  path: string,
  method: ApiMethod = "GET",
  body?: unknown,
  token?: string,
  headers?: Record<string, string>,
): Promise<T> {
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

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(contentType ? { "Content-Type": contentType } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: requestBody,
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}
