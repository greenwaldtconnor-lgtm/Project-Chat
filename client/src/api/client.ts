const rawApiBaseUrl = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "/api" : "")).trim();
const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");
const SOCKET_BASE_URL = API_BASE_URL.replace(/\/api$/, "");

export type ApiOptions = {
  method?: string;
  token?: string | null;
  body?: unknown;
};

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "Request failed");
  }

  return data as T;
}

export { API_BASE_URL, SOCKET_BASE_URL };
