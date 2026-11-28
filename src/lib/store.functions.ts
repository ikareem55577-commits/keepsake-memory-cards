import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { buildWhatsAppOrderUrl, normalizeNfcSlug } from "@/lib/brand";

export type ProductRow = Database["public"]["Tables"]["products"]["Row"];

function createServerPublicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY");
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const listProducts = createServerFn({ method: "GET" }).handler(async (): Promise<ProductRow[]> => {
  const supabasePublic = createServerPublicClient();
  const { data, error } = await supabasePublic
    .from("products")
    .select("*")
    .eq("in_stock", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
});

const createOrderSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(30),
  engravingName: z.string().trim().max(60).optional().default(""),
  desiredSlug: z.string().trim().max(48).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  lang: z.enum(["ar", "en"]).default("ar"),
});

export const createWhatsAppOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createOrderSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("id, name_ar, name_en, price_egp, in_stock")
      .eq("id", data.productId)
      .single();

    if (productError || !product || !product.in_stock) {
      throw new Error("Selected card is currently unavailable");
    }

    const unitPrice = product.price_egp;
    const totalPrice = unitPrice * data.quantity;
    const randomBytes = new Uint32Array(1);
    crypto.getRandomValues(randomBytes);
    const codeSuffix = String((randomBytes[0] ?? 100000) % 900000 + 100000);
    const orderCode = `ATH-${codeSuffix}`;
    const cleanedSlug = data.desiredSlug ? normalizeNfcSlug(data.desiredSlug) : "";
    const productName = data.lang === "ar" ? product.name_ar : product.name_en;

    const { error: insertError } = await supabaseAdmin.from("orders").insert({
      order_code: orderCode,
      product_id: product.id,
      product_name: `${product.name_ar} / ${product.name_en}`,
      quantity: data.quantity,
      unit_price: unitPrice,
      total_price: totalPrice,
      customer_name: data.customerName,
      customer_phone: data.customerPhone,
      engraving_name: data.engravingName,
      desired_slug: cleanedSlug,
      notes: data.notes,
      status: "pending",
    });

    if (insertError) {
      throw new Error(insertError.message);
    }

    const whatsappUrl = buildWhatsAppOrderUrl({
      orderCode,
      productName,
      quantity: data.quantity,
      totalPrice,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      engravingName: data.engravingName,
      desiredSlug: cleanedSlug,
      notes: data.notes,
      lang: data.lang,
    });

    return {
      orderCode,
      totalPrice,
      whatsappUrl,
    };
  });