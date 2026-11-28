import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeNfcSlug } from "@/lib/brand";

export const STORAGE_PREFIX = "storage://memories-media/";

export interface PublicMemoryItem {
  id: string;
  memoryType: "photo" | "video" | "message";
  title: string;
  message: string;
  mediaUrl: string | null;
  rawMediaPath: string | null;
  memoryDate: string;
  location: string;
  sortOrder: number;
}

export interface PublicMemoryPageData {
  status: "ok" | "not_found" | "private" | "inactive";
  profile?: {
    fullName: string;
    nfcSlug: string;
    pageTitle: string;
    pageSubtitle: string;
    avatarUrl: string | null;
    coverUrl: string | null;
  };
  memories?: PublicMemoryItem[];
}

async function resolveStorageUrl(
  rawUrl: string | null,
  signPath: (path: string) => Promise<string | null>,
): Promise<string | null> {
  if (!rawUrl) return null;
  if (rawUrl.startsWith(STORAGE_PREFIX)) {
    const path = rawUrl.slice(STORAGE_PREFIX.length);
    if (!path) return null;
    return signPath(path);
  }
  return rawUrl;
}

export const getPublicMemoryPage = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ slug: z.string().min(1).max(64) }).parse(input))
  .handler(async ({ data }): Promise<PublicMemoryPageData> => {
    const slug = normalizeNfcSlug(data.slug);
    if (!slug) return { status: "not_found" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, nfc_slug, page_title, page_subtitle, avatar_url, cover_url, is_public, card_active")
      .eq("nfc_slug", slug)
      .maybeSingle();

    if (error || !profile) {
      return { status: "not_found" };
    }
    if (!profile.card_active) {
      return { status: "inactive" };
    }
    if (!profile.is_public) {
      return { status: "private" };
    }

    const { data: memoryRows } = await supabaseAdmin
      .from("memories")
      .select("id, memory_type, title, message, media_url, memory_date, location, sort_order")
      .eq("owner_id", profile.id)
      .order("memory_date", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    const signPath = async (path: string) => {
      const { data: signed } = await supabaseAdmin.storage
        .from("memories-media")
        .createSignedUrl(path, 3600);
      return signed?.signedUrl ?? null;
    };

    const [avatarUrl, coverUrl, memories] = await Promise.all([
      resolveStorageUrl(profile.avatar_url, signPath),
      resolveStorageUrl(profile.cover_url, signPath),
      Promise.all(
        (memoryRows ?? []).map(async (row) => ({
          id: row.id,
          memoryType: row.memory_type as "photo" | "video" | "message",
          title: row.title,
          message: row.message,
          mediaUrl: await resolveStorageUrl(row.media_url, signPath),
          rawMediaPath: row.media_url,
          memoryDate: row.memory_date,
          location: row.location,
          sortOrder: row.sort_order,
        })),
      ),
    ]);

    return {
      status: "ok",
      profile: {
        fullName: profile.full_name,
        nfcSlug: profile.nfc_slug,
        pageTitle: profile.page_title,
        pageSubtitle: profile.page_subtitle,
        avatarUrl,
        coverUrl,
      },
      memories,
    };
  });

export const getMyWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const [{ data: isAdminData }, { data: profile }, { data: memoryRows }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
      supabase
        .from("profiles")
        .select("id, username, full_name, nfc_slug, page_title, page_subtitle, avatar_url, cover_url, is_public, card_active")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("memories")
        .select("id, memory_type, title, message, media_url, memory_date, location, sort_order")
        .eq("owner_id", userId)
        .order("memory_date", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    const signOwnPath = async (path: string) => {
      if (!path.startsWith(`${userId}/`)) return null;
      const { data: signed } = await supabase.storage
        .from("memories-media")
        .createSignedUrl(path, 3600);
      return signed?.signedUrl ?? null;
    };

    const [avatarSigned, coverSigned, memories] = await Promise.all([
      resolveStorageUrl(profile?.avatar_url ?? null, signOwnPath),
      resolveStorageUrl(profile?.cover_url ?? null, signOwnPath),
      Promise.all(
        (memoryRows ?? []).map(async (row) => ({
          id: row.id,
          memoryType: row.memory_type as "photo" | "video" | "message",
          title: row.title,
          message: row.message,
          mediaUrl: await resolveStorageUrl(row.media_url, signOwnPath),
          rawMediaPath: row.media_url,
          memoryDate: row.memory_date,
          location: row.location,
          sortOrder: row.sort_order,
        })),
      ),
    ]);

    return {
      userId,
      isAdmin: Boolean(isAdminData),
      profile: profile
        ? {
            id: profile.id,
            username: profile.username,
            fullName: profile.full_name,
            nfcSlug: profile.nfc_slug,
            pageTitle: profile.page_title,
            pageSubtitle: profile.page_subtitle,
            avatarUrl: avatarSigned,
            rawAvatarUrl: profile.avatar_url,
            coverUrl: coverSigned,
            rawCoverUrl: profile.cover_url,
            isPublic: profile.is_public,
            cardActive: profile.card_active,
          }
        : null,
      memories,
    };
  });