import heroNfcCard from "@/assets/hero-nfc-card.jpg";
import cardObsidian from "@/assets/card-obsidian.jpg";
import cardGold from "@/assets/card-gold.jpg";
import cardWalnut from "@/assets/card-walnut.jpg";
import cardMarble from "@/assets/card-marble.jpg";

export const BRAND = {
  nameEn: "Athar",
  nameAr: "أثر",
  whatsappNumber: "201201007946",
  whatsappDisplay: "01201007946",
  syntheticEmailDomain: "athar.card",
} as const;

export const HERO_IMAGE = heroNfcCard;

const PRODUCT_IMAGES: Record<string, string> = {
  obsidian: cardObsidian,
  gold: cardGold,
  walnut: cardWalnut,
  marble: cardMarble,
};

export function getProductImage(imageKey: string): string {
  if (imageKey.startsWith("http://") || imageKey.startsWith("https://")) {
    return imageKey;
  }
  return PRODUCT_IMAGES[imageKey] ?? cardObsidian;
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

export function normalizeNfcSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function identifierToAuthEmail(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.includes("@")) {
    return cleaned;
  }
  const username = normalizeUsername(cleaned);
  return `${username}@${BRAND.syntheticEmailDomain}`;
}

export function formatPriceEgp(amount: number, lang: "ar" | "en"): string {
  const formatted = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-EG").format(amount);
  return lang === "ar" ? `${formatted} ج.م` : `EGP ${formatted}`;
}

export interface WhatsAppOrderMessageInput {
  orderCode: string;
  productName: string;
  quantity: number;
  totalPrice: number;
  customerName: string;
  customerPhone: string;
  engravingName?: string;
  desiredSlug?: string;
  notes?: string;
  lang: "ar" | "en";
}

export function buildWhatsAppOrderUrl(input: WhatsAppOrderMessageInput): string {
  const lines =
    input.lang === "ar"
      ? [
          `مرحباً، أرغب في تأكيد طلب كارت ذاكرة NFC من ${BRAND.nameAr}:`,
          `رقم الطلب: ${input.orderCode}`,
          `الكارت: ${input.productName}`,
          `الكمية: ${input.quantity}`,
          `الإجمالي: ${input.totalPrice} ج.م`,
          `الاسم: ${input.customerName}`,
          `الهاتف: ${input.customerPhone}`,
          input.engravingName ? `الاسم المطلوب حفره: ${input.engravingName}` : "",
          input.desiredSlug ? `رابط صفحة الذكريات المقترح: /m/${input.desiredSlug}` : "",
          input.notes ? `ملاحظات: ${input.notes}` : "",
        ]
      : [
          `Hello, I would like to confirm my ${BRAND.nameEn} NFC Memory Card order:`,
          `Order Code: ${input.orderCode}`,
          `Card: ${input.productName}`,
          `Quantity: ${input.quantity}`,
          `Total: EGP ${input.totalPrice}`,
          `Name: ${input.customerName}`,
          `Phone: ${input.customerPhone}`,
          input.engravingName ? `Engraving Name: ${input.engravingName}` : "",
          input.desiredSlug ? `Preferred Memory URL: /m/${input.desiredSlug}` : "",
          input.notes ? `Notes: ${input.notes}` : "",
        ];

  const text = encodeURIComponent(lines.filter(Boolean).join("\n"));
  return `https://wa.me/${BRAND.whatsappNumber}?text=${text}`;
}

export function extractVideoEmbedUrl(rawUrl: string): { kind: "embed" | "direct"; src: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v) return { kind: "embed", src: `https://www.youtube.com/embed/${v}` };
      const shortsMatch = parsed.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]+)/);
      if (shortsMatch?.[1]) return { kind: "embed", src: `https://www.youtube.com/embed/${shortsMatch[1]}` };
    }
    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (id) return { kind: "embed", src: `https://www.youtube.com/embed/${id}` };
    }
    if (host === "vimeo.com") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (id && /^\d+$/.test(id)) return { kind: "embed", src: `https://player.vimeo.com/video/${id}` };
    }
    return { kind: "direct", src: trimmed };
  } catch {
    return null;
  }
}