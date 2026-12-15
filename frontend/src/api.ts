import { storage } from "@/src/utils/storage";

export const TOKEN_KEY = "auth_token";
const DEFAULT_BACKEND_URL =
  process.env.NODE_ENV === "production"
    ? "https://vetflow-api-glcu.onrender.com"
    : "http://localhost:8001";
export const BACKEND_URL = (process.env.EXPO_PUBLIC_BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/$/, "");
const BASE = `${BACKEND_URL}/api`;

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await storage.secureGet(TOKEN_KEY, "");
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.detail ?? "Algo deu errado. Tente de novo.");
  return data as T;
}

export async function apiDownload(path: string, filename: string): Promise<void> {
  const token = await storage.secureGet(TOKEN_KEY, "");
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.detail ?? "Não foi possível exportar o relatório.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
