// Where the app server and the audio clean-up service live. Set both in .env.local before putting the site online.
export const SERVER_URL = (process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4000").replace(/\/$/, "");
export const AUDIO_URL = (process.env.NEXT_PUBLIC_AUDIO_URL || "http://localhost:8000").replace(/\/$/, "");
export const API_URL = `${SERVER_URL}/api`;

export const getToken = () => localStorage.getItem("collabmusic_token");

// fetch() for our API: sends the login token, and returns to the login page if it is rejected.
export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401) {
    localStorage.removeItem("collabmusic_token");
    localStorage.removeItem("collabmusic_user");
    window.location.assign("/login");
  }
  return response;
}

// Like apiFetch, but sends and returns JSON (or FormData) and throws the server's error message.
export async function apiJson<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await apiFetch(path, {
    method,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Something went wrong (${response.status})`);
  return data;
}
