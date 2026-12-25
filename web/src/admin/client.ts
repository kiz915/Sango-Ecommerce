"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { refreshShop } from "./actions";

let supabase: SupabaseClient;

export function connect(url: string, anonKey: string) {
  supabase ??= createClient(url, anonKey, { auth: { flowType: "pkce" } });
  return supabase;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

/** Calls the Java server as the signed-in owner. */
export async function api<T = void>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isFile = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      cache: "no-store",
      headers: { Authorization: `Bearer ${await token()}`, ...(body && !isFile ? { "Content-Type": "application/json" } : {}) },
      body: isFile ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("The shop server could not be reached. Check your connection and try again.", 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // an error page, not an answer from the server
  }
  if (!res.ok) {
    const { error, errors } = (data ?? {}) as { error?: string; errors?: Record<string, string> };
    if (res.status === 401) throw new ApiError("You have been signed out. Reload this page to sign in.", 401);
    throw new ApiError(error ?? (errors ? "Check the marked fields." : "Something went wrong. Try again."), res.status, errors);
  }
  return data as T;
}

/** Saves an answer from the server as a file on this device. */
export async function download(path: string, name: string) {
  const res = await fetch(`/api/admin${path}`, { method: "POST", cache: "no-store", headers: { Authorization: `Bearer ${await token()}` } }).catch(() => null);
  if (!res?.ok) throw new Error("The download did not work. Reload the page and try again.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Saves a change that customers can see, and updates the shop pages. */
export async function publish<T = void>(path: string, method: string, body?: unknown) {
  const saved = await api<T>(path, method, body);
  // The change is saved even if this fails: the shop then updates by itself within a few minutes
  await refreshShop(await token()).catch(() => {});
  return saved;
}

export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    api<T>(path)
      .then((data) => current && setState({ path, data }))
      .catch((e: Error) => current && setState({ path, error: e.message }));
    return () => {
      current = false;
    };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data: T) => setState({ path, data }), [path]);
  const fresh = state.path === path;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, reload, setData };
}

export const useBase = () => `/manage/${useParams<{ key: string }>().key}`;
