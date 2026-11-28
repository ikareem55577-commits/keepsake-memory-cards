import { describe, expect, it } from "vitest";
import {
  BRAND,
  buildWhatsAppOrderUrl,
  extractVideoEmbedUrl,
  identifierToAuthEmail,
  normalizeNfcSlug,
  normalizeUsername,
} from "@/lib/brand";

describe("brand & NFC helpers", () => {
  it("normalizes usernames and resolves bare usernames to synthetic auth emails", () => {
    expect(normalizeUsername("  Sara_Ali! 2026 ")).toBe("sara_ali2026");
    expect(identifierToAuthEmail("sara_ali")).toBe(`sara_ali@${BRAND.syntheticEmailDomain}`);
    expect(identifierToAuthEmail("ikemo0@gmail.com")).toBe("ikemo0@gmail.com");
  });

  it("normalizes NFC slugs safely for /m/$slug URLs", () => {
    expect(normalizeNfcSlug("  Kareem & Nour!! ")).toBe("kareem-nour");
  });

  it("builds WhatsApp order URL targeting the configured store number 01201007946", () => {
    const url = buildWhatsAppOrderUrl({
      orderCode: "ATH-123456",
      productName: "أثر أوبسيديان المعدني",
      quantity: 2,
      totalPrice: 2500,
      customerName: "سارة محمود",
      customerPhone: "01001234567",
      engravingName: "سارة",
      desiredSlug: "sara-memories",
      lang: "ar",
    });
    expect(url.startsWith("https://wa.me/201201007946?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("ATH-123456");
    expect(decodeURIComponent(url)).toContain("2500");
    expect(decodeURIComponent(url)).toContain("/m/sara-memories");
  });

  it("parses YouTube and Vimeo links into embeddable URLs and preserves direct video links", () => {
    expect(extractVideoEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      kind: "embed",
      src: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    });
    expect(extractVideoEmbedUrl("https://vimeo.com/123456789")).toEqual({
      kind: "embed",
      src: "https://player.vimeo.com/video/123456789",
    });
    expect(extractVideoEmbedUrl("https://cdn.example.com/clip.mp4")).toEqual({
      kind: "direct",
      src: "https://cdn.example.com/clip.mp4",
    });
  });
});