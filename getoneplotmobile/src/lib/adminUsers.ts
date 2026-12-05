import Constants from "expo-constants";
import { Platform } from "react-native";

const ADMIN_API_PORT = 8787;

/** Resolve the admin API origin for local development and released builds. */
export function getMobileAdminApiOrigin(): string {
  const configured = process.env.EXPO_PUBLIC_MOBILE_API_URL;
  if (configured) return normalizeApiOrigin(configured);

  // Use the same configured API origin in local development and released builds.
  const apiOrigin = process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_APP_URL;
  if (apiOrigin) return normalizeApiOrigin(apiOrigin);

  // Fallback for environments without an explicit API origin.
  if (!Constants.isDevice) {
    if (Platform.OS === "android") {
      return `http://10.0.2.2:${ADMIN_API_PORT}`;
    }
    return `http://127.0.0.1:${ADMIN_API_PORT}`;
  }

  function normalizeApiOrigin(origin: string) {
    const normalized = origin.replace(/\/$/, "");
    return normalized === "https://getoneplot.com"
      ? "https://www.getoneplot.com"
      : normalized;
  }

  const hostUri =
    Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoClient?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:${ADMIN_API_PORT}`;
  }

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${ADMIN_API_PORT}`;
  }

  return `http://127.0.0.1:${ADMIN_API_PORT}`;
}

export type AdminUsersResponse = {
  data: Array<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    username: string | null;
    imageUrl: string;
    emailAddresses: Array<{ emailAddress: string }>;
    publicMetadata: Record<string, unknown>;
  }>;
};

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const origin = getMobileAdminApiOrigin();
  const url = `${origin}${path}`;

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log("[AdminUsers] GET/POST", url);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let res: Response;
  try {
    if (__DEV__) {
      console.log(
        "[AdminUsers] Authorization header:",
        new Headers(init.headers).has("Authorization") ? "present" : "missing",
      );
    }
    res = await fetch(url, { ...init, signal: init.signal ?? controller.signal });
  } catch (error) {
    if (error && typeof error === "object" && "name" in error && error.name === "AbortError") {
      throw new Error(`Admin API timed out at ${origin}. Check that npm run dev:api is running.`);
    }
    throw new Error(
      `Cannot reach admin API at ${origin}. In getoneplotmobile run: npm run dev:api`,
    );
  } finally {
    clearTimeout(timeout);
  }
  const contentType = res.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    const preview = (await res.text()).slice(0, 100);
    throw new Error(
      `Admin API is not running at ${origin}. Start it with: npm run dev:api (${preview})`,
    );
  }

  const data = (await res.json()) as T & { error?: string };
  if (__DEV__) {
    console.log("[AdminUsers] response:", {
      status: res.status,
      ok: res.ok,
      error: data?.error || null,
    });
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchAdminUsers(token: string | null) {
  return adminFetch<AdminUsersResponse>("/api/users", {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export async function updateAdminUser(
  token: string | null,
  body: {
    userId: string;
    firstName?: string;
    lastName?: string;
    username?: string;
    password?: string;
    newRole?: string;
    area?: string;
    banned?: boolean;
  },
) {
  return adminFetch("/api/admin/update-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

export async function deleteAdminUser(token: string | null, userId: string) {
  return adminFetch<{ success: boolean }>("/api/admin/delete-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ userId }),
  });
}
