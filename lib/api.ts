export const SERVER_URL = "http://localhost:4000";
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
