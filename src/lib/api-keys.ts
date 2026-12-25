import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { createAdminClient } from "@/utils/supabase/admin";

const KEY_PREFIX = "kf";

function getCipherSecret(): Buffer | null {
  const raw =
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!raw) return null;
  return createHash("sha256").update(`kuzafasta-api-key:${raw}`).digest();
}

function encodeUserId(userId: string): string | null {
  const hex = userId.replace(/-/g, "");
  if (!/^[0-9a-fA-F]{32}$/.test(hex)) return null;
  return Buffer.from(hex, "hex").toString("base64url");
}

function decodeUserId(encoded: string): string | null {
  try {
    const buf = Buffer.from(encoded, "base64url");
    if (buf.length !== 16) return null;
    const h = buf.toString("hex");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  } catch {
    return null;
  }
}

function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

function encryptApiKey(plain: string): string | null {
  const secret = getCipherSecret();
  if (!secret) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function decryptApiKey(payload: unknown): string | null {
  if (typeof payload !== "string") return null;
  const parts = payload.split(".");
  if (parts.length !== 3) return null;
  const secret = getCipherSecret();
  if (!secret) return null;
  try {
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const data = Buffer.from(parts[2], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", secret, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function maskApiKey(key: string): string {
  if (key.length <= 14) return "kf_••••••••";
  return `${key.slice(0, 10)}••••••••••••${key.slice(-6)}`;
}

export type UserApiKeyInfo = {
  hasKey: boolean;
  apiKey: string | null;
  maskedKey: string | null;
  createdAt: string | null;
};

export async function getUserApiKeyInfo(userId: string): Promise<UserApiKeyInfo> {
  const admin = createAdminClient();
  if (!admin) {
    return { hasKey: false, apiKey: null, maskedKey: null, createdAt: null };
  }

  const { data } = await admin.auth.admin.getUserById(userId);
  const meta = (data.user?.app_metadata ?? {}) as Record<string, unknown>;
  const hasHash = typeof meta.api_key_hash === "string" && meta.api_key_hash.length > 0;
  if (!hasHash) {
    return { hasKey: false, apiKey: null, maskedKey: null, createdAt: null };
  }

  const decrypted = decryptApiKey(meta.api_key_enc);
  const createdAt = typeof meta.api_key_created_at === "string" ? meta.api_key_created_at : null;

  return {
    hasKey: true,
    apiKey: decrypted,
    maskedKey: decrypted
      ? maskApiKey(decrypted)
      : typeof meta.api_key_preview === "string"
        ? meta.api_key_preview
        : "kf_••••••••••••••••",
    createdAt,
  };
}

export async function rotateUserApiKey(userId: string): Promise<UserApiKeyInfo & { error?: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      hasKey: false,
      apiKey: null,
      maskedKey: null,
      createdAt: null,
      error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY).",
    };
  }

  const encodedUid = encodeUserId(userId);
  if (!encodedUid) {
    return {
      hasKey: false,
      apiKey: null,
      maskedKey: null,
      createdAt: null,
      error: "Akaunti si sahihi.",
    };
  }

  const { data: userRes, error: fetchErr } = await admin.auth.admin.getUserById(userId);
  if (fetchErr || !userRes.user) {
    return {
      hasKey: false,
      apiKey: null,
      maskedKey: null,
      createdAt: null,
      error: "Imeshindikana kupata akaunti yako.",
    };
  }

  const secretPart = randomBytes(24).toString("base64url");
  const apiKey = `${KEY_PREFIX}_${encodedUid}_${secretPart}`;
  const nowIso = new Date().toISOString();
  const masked = maskApiKey(apiKey);
  const appMeta = (userRes.user.app_metadata ?? {}) as Record<string, unknown>;

  const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...appMeta,
      api_key_hash: hashApiKey(apiKey),
      api_key_enc: encryptApiKey(apiKey),
      api_key_preview: masked,
      api_key_created_at: nowIso,
    },
  });

  if (updErr) {
    return {
      hasKey: false,
      apiKey: null,
      maskedKey: null,
      createdAt: null,
      error: updErr.message,
    };
  }

  return {
    hasKey: true,
    apiKey,
    maskedKey: masked,
    createdAt: nowIso,
  };
}

export async function revokeUserApiKey(userId: string): Promise<{ error?: string }> {
  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika." };

  const { data: userRes, error: fetchErr } = await admin.auth.admin.getUserById(userId);
  if (fetchErr || !userRes.user) return { error: "Akaunti haijapatikana." };

  const appMeta = (userRes.user.app_metadata ?? {}) as Record<string, unknown>;
  const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...appMeta,
      api_key_hash: null,
      api_key_enc: null,
      api_key_preview: null,
      api_key_created_at: null,
    },
  });

  return updErr ? { error: updErr.message } : {};
}

export async function authenticateApiKey(rawKey: string): Promise<{ userId: string } | null> {
  const trimmed = rawKey.trim();
  if (!trimmed.startsWith(`${KEY_PREFIX}_`)) return null;

  const parts = trimmed.split("_");
  if (parts.length !== 3) return null;

  const [, encodedUid, secretPart] = parts;
  if (!encodedUid || !secretPart || secretPart.length < 24) return null;

  const userId = decodeUserId(encodedUid);
  if (!userId) return null;

  const admin = createAdminClient();
  if (!admin) return null;

  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return null;

  const storedHash = data.user.app_metadata?.api_key_hash;
  if (typeof storedHash !== "string" || storedHash.length !== 64) return null;

  const candidateHash = hashApiKey(trimmed);
  const a = Buffer.from(storedHash, "hex");
  const b = Buffer.from(candidateHash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return { userId };
}

export type ResellerKeyRecord = {
  userId: string;
  email: string | null;
  maskedKey: string;
  createdAt: string | null;
};

export async function listResellersWithKeys(): Promise<ResellerKeyRecord[]> {
  const admin = createAdminClient();
  if (!admin) return [];

  const records: ResellerKeyRecord[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;

    for (const u of data.users) {
      const meta = (u.app_metadata ?? {}) as Record<string, unknown>;
      const hasHash = typeof meta.api_key_hash === "string" && meta.api_key_hash.length > 0;
      if (!hasHash) continue;

      const decrypted = decryptApiKey(meta.api_key_enc);
      const maskedKey = decrypted
        ? maskApiKey(decrypted)
        : typeof meta.api_key_preview === "string" && meta.api_key_preview.length > 0
          ? meta.api_key_preview
          : "kf_••••••••••••••••";

      records.push({
        userId: u.id,
        email: u.email ?? null,
        maskedKey,
        createdAt: typeof meta.api_key_created_at === "string" ? meta.api_key_created_at : null,
      });
    }

    if (data.users.length < 1000) break;
  }

  return records;
}
