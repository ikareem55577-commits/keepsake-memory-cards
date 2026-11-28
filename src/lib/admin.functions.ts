import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BRAND, normalizeNfcSlug, normalizeUsername } from "@/lib/brand";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "in_production",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

async function assertAdmin(
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" | "customer" }) => PromiseLike<{ data: boolean | null; error: unknown }> },
  userId: string,
) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !isAdmin) {
    throw new Error("Forbidden: Admin access required");
  }
}

export const adminGetOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: profiles, error: pErr }, { data: memories }, { data: orders, error: oErr }] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabaseAdmin.from("memories").select("owner_id"),
        supabaseAdmin
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

    if (pErr) throw new Error(pErr.message);
    if (oErr) throw new Error(oErr.message);

    const memoryCounts = new Map<string, number>();
    for (const row of memories ?? []) {
      memoryCounts.set(row.owner_id, (memoryCounts.get(row.owner_id) ?? 0) + 1);
    }

    return {
      customers: (profiles ?? []).map((p) => ({
        ...p,
        memoryCount: memoryCounts.get(p.id) ?? 0,
      })),
      orders: orders ?? [],
    };
  });

const createCustomerSchema = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(6).max(72),
  fullName: z.string().trim().min(2).max(120),
  nfcSlug: z.string().trim().min(3).max(48),
  pageTitle: z.string().trim().max(120).optional().default(""),
  pageSubtitle: z.string().trim().max(240).optional().default(""),
});

export const adminCreateCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => createCustomerSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const username = normalizeUsername(data.username);
    const nfcSlug = normalizeNfcSlug(data.nfcSlug);
    if (username.length < 3) {
      throw new Error("Username must contain at least 3 letters or digits");
    }
    if (nfcSlug.length < 3) {
      throw new Error("NFC URL slug must contain at least 3 letters or digits");
    }

    const { data: conflict } = await supabaseAdmin
      .from("profiles")
      .select("username, nfc_slug")
      .or(`username.eq.${username},nfc_slug.eq.${nfcSlug}`)
      .limit(1)
      .maybeSingle();

    if (conflict) {
      if (conflict.username === username) {
        throw new Error("Username is already in use");
      }
      throw new Error("NFC URL slug is already assigned to another card");
    }

    const syntheticEmail = `${username}@${BRAND.syntheticEmailDomain}`;
    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: syntheticEmail,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        username,
        full_name: data.fullName,
      },
    });

    if (authError || !created.user) {
      throw new Error(authError?.message ?? "Failed to create customer account");
    }

    const userId = created.user.id;

    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: userId,
      username,
      full_name: data.fullName,
      nfc_slug: nfcSlug,
      page_title: data.pageTitle || data.fullName,
      page_subtitle: data.pageSubtitle,
      is_public: true,
      card_active: true,
    });

    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(profileError.message);
    }

    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "customer" });

    return {
      id: userId,
      username,
      nfcSlug,
    };
  });

const updateCustomerSchema = z.object({
  customerId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  nfcSlug: z.string().trim().min(3).max(48),
  cardActive: z.boolean(),
  isPublic: z.boolean(),
  newPassword: z.string().min(6).max(72).optional().or(z.literal("")),
});

export const adminUpdateCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateCustomerSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const nfcSlug = normalizeNfcSlug(data.nfcSlug);
    if (nfcSlug.length < 3) {
      throw new Error("NFC URL slug must contain at least 3 letters or digits");
    }

    const { data: slugConflict } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("nfc_slug", nfcSlug)
      .neq("id", data.customerId)
      .maybeSingle();

    if (slugConflict) {
      throw new Error("NFC URL slug is already assigned to another card");
    }

    const { error: updateErr } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.fullName,
        nfc_slug: nfcSlug,
        card_active: data.cardActive,
        is_public: data.isPublic,
      })
      .eq("id", data.customerId);

    if (updateErr) throw new Error(updateErr.message);

    if (data.newPassword && data.newPassword.length >= 6) {
      const { error: pwdErr } = await supabaseAdmin.auth.admin.updateUserById(data.customerId, {
        password: data.newPassword,
      });
      if (pwdErr) throw new Error(pwdErr.message);
    }

    return { ok: true, nfcSlug };
  });

export const adminDeleteCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ customerId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.customerId === context.userId) {
      throw new Error("You cannot delete your own admin account");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.customerId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpdateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        status: z.enum(ORDER_STATUSES),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });