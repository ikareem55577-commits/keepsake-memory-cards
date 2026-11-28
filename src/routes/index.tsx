import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Film, Heart, Image as ImageIcon, MessageCircle, Smartphone } from "lucide-react";
import { HERO_IMAGE, formatPriceEgp, getProductImage } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { listProducts, type ProductRow } from "@/lib/store.functions";
import { Button } from "@/components/ui/button";
import { WhatsAppOrderDialog } from "@/components/WhatsAppOrderDialog";

const productsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: () => listProducts(),
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  head: () => ({
    meta: [
      { title: "أثر | Athar — كروت الذكريات الذكية NFC" },
      {
        name: "description",
        content: "كارت ذاكرة ذكي بتقنية NFC يحفظ صورك وفيديوهاتك ورسائلك الخاصة في صفحة ذكريات فريدة تفتح بلمسة واحدة.",
      },
      { property: "og:title", content: "أثر | Athar — NFC Memory Cards" },
      {
        property: "og:description",
        content: "Tap one card to relive your photos, videos, and handwritten letters forever.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { lang, isAr } = useLanguage();
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const [selectedProduct, setSelectedProduct] = useState<ProductRow | null>(null);

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div>
      {/* Full-bleed editorial luxury hero */}
      <section className="relative flex min-h-[88vh] items-end overflow-hidden bg-obsidian text-obsidian-foreground sm:items-center">
        <img
          src={HERO_IMAGE}
          alt={pickText(lang, "كارت ذاكرة ذكي بتقنية NFC", "Athar NFC Memory Card")}
          width={1600}
          height={1024}
          className="absolute inset-0 size-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/65 to-obsidian/30" />

        <div className="relative mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="max-w-2xl space-y-6 animate-fade-lift">
            <p className="text-xs font-medium tracking-[0.22em] uppercase text-gold">
              {pickText(lang, "كروت الذاكرة الذكية · تقنية NFC", "HEIRLOOM NFC MEMORY CARDS")}
            </p>
            <h1 className="font-editorial text-5xl leading-[1.08] font-semibold sm:text-7xl">
              {pickText(lang, "لمسة واحدة… تحيي أجمل ذكرياتك للأبد", "One Tap. Every Memory Preserved.")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-obsidian-foreground/82 sm:text-lg">
              {pickText(
                lang,
                "حوّل أجمل صورك وفيديوهاتك ورسائلك إلى كارت معدني أو خشبي فاخر. بلمسة على أي هاتف، تُفتح صفحتك الخاصة فوراً بدون أي تطبيق.",
                "Turn your cherished photos, films, and letters into a crafted metal or walnut NFC keepsake. Tap any smartphone to open your private memory timeline—no app required.",
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Button asChild size="lg" className="gap-2 bg-gold px-7 text-gold-foreground shadow-gold-glow hover:bg-gold/90">
                <Link to="/store">
                  {pickText(lang, "اختر كارتك الآن", "Explore the Collection")}
                  <ArrowIcon className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-obsidian-foreground/30 bg-obsidian/40 text-obsidian-foreground backdrop-blur-sm hover:bg-obsidian-foreground/15 hover:text-obsidian-foreground"
              >
                <Link to="/auth">{pickText(lang, "دخول حسابك", "Customer Login")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* How it works — clean full-width sand band */}
      <section className="bg-sand py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl space-y-3">
            <h2 className="font-editorial text-3xl font-semibold sm:text-5xl">
              {pickText(lang, "كيف تبدأ قصتك في ثلاث خطوات", "How Your Story Comes Alive")}
            </h2>
            <p className="text-muted-foreground">
              {pickText(
                lang,
                "تجربة بسيطة وسريعة من لحظة الطلب حتى أول لمسة على الهاتف.",
                "An effortless keepsake experience from order to first tap.",
              )}
            </p>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              {
                num: "01",
                title: pickText(lang, "اختر الكارت واطلبه عبر واتساب", "Choose & Order via WhatsApp"),
                desc: pickText(
                  lang,
                  "اختر خامة الكارت المفضلة وحدد الاسم المطلوب حفره ورابط صفحتك الفريد، وأكد طلبك مباشرة عبر واتساب.",
                  "Select your signature finish, optional laser engraving, and custom memory link, then confirm instantly on WhatsApp.",
                ),
              },
              {
                num: "02",
                title: pickText(lang, "أضف صورك وفيديوهاتك ورسائلك", "Curate Your Memory Timeline"),
                desc: pickText(
                  lang,
                  "سجّل الدخول بحسابك الخاص لرفع الصور والفيديوهات وكتابة الرسائل الشخصية وترتيبها في خط زمني أنيق.",
                  "Sign in to your private dashboard to upload photos, embed videos, write personal letters, and organize milestones by date.",
                ),
              },
              {
                num: "03",
                title: pickText(lang, "المس الهاتف وعِش اللحظة", "Tap Any Phone to Relive"),
                desc: pickText(
                  lang,
                  "قرّب كارت NFC من أي هاتف ذكي لتفتح صفحتك الفريدة في ثانية واحدة وتشاركها مع من تحب.",
                  "Hold your NFC card near any iPhone or Android device to instantly unveil your dedicated memory page—no app needed.",
                ),
              },
            ].map((step) => (
              <div key={step.num} className="space-y-3 border-t border-border pt-6">
                <span className="font-editorial text-3xl font-semibold text-gold">{step.num}</span>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Curated NFC Cards Collection */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h2 className="font-editorial text-3xl font-semibold sm:text-5xl">
                {pickText(lang, "مجموعة الكروت المختارة", "Signature Card Editions")}
              </h2>
              <p className="text-muted-foreground">
                {pickText(
                  lang,
                  "خامات فاخرة مبرمجة بشريحة NFC ذكية ومربوطة بصفحة ذكريات خاصة بك.",
                  "Precision-crafted keepsakes pre-linked to your dedicated memory page.",
                )}
              </p>
            </div>
            <Button asChild variant="outline" className="self-start sm:self-auto">
              <Link to="/store" className="gap-2">
                {pickText(lang, "عرض المتجر بالكامل", "View All Cards")}
                <ArrowIcon className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => {
              const name = pickText(lang, product.name_ar, product.name_en);
              const material = pickText(lang, product.material_ar, product.material_en);
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-editorial"
                >
                  <div className="aspect-square overflow-hidden bg-sand">
                    <img
                      src={getProductImage(product.image_key)}
                      alt={name}
                      loading="lazy"
                      width={1024}
                      height={1024}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">{material}</p>
                      <h3 className="font-editorial text-2xl font-semibold">{name}</h3>
                      <p className="text-base font-semibold text-gold">{formatPriceEgp(product.price_egp, lang)}</p>
                    </div>
                    <Button
                      onClick={() => setSelectedProduct(product)}
                      className="w-full gap-2 bg-obsidian text-obsidian-foreground hover:bg-obsidian/90"
                    >
                      <MessageCircle className="size-4 text-gold" />
                      {pickText(lang, "اطلب عبر واتساب", "Order on WhatsApp")}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Inside every memory card — editorial dark feature band */}
      <section className="bg-obsidian py-20 text-obsidian-foreground sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div className="space-y-6">
            <h2 className="font-editorial text-3xl font-semibold sm:text-5xl">
              {pickText(lang, "مساحتك الرقمية الخاصة… تنبض بالذكريات", "A Private Sanctuary Behind Every Card")}
            </h2>
            <p className="leading-relaxed text-obsidian-foreground/78">
              {pickText(
                lang,
                "كل كارت يمنحك لوحة تحكم محمية باسم مستخدم وكلمة مرور لتحديث صفحتك في أي وقت، وإضافة لحظات جديدة تبقى معك للأبد.",
                "Every card includes your private, password-protected dashboard so you can keep adding milestones, photos, and heartfelt messages whenever life gives you a new moment to keep.",
              )}
            </p>
            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              {[
                { icon: ImageIcon, text: pickText(lang, "رفع الصور بجودة عالية", "High-resolution photo uploads") },
                { icon: Film, text: pickText(lang, "إضافة فيديوهات وروابط يوتيوب", "Uploaded videos & embeds") },
                { icon: Heart, text: pickText(lang, "رسائل شخصية وخط زمني مرتب", "Personal letters & timeline") },
                { icon: Smartphone, text: pickText(lang, "تعمل فوراً على آيفون وأندرويد", "Instant tap on iOS & Android") },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3 text-sm text-obsidian-foreground/90">
                  <item.icon className="size-4 shrink-0 text-gold" />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-center">
            <div className="relative w-full max-w-sm rounded-3xl border border-gold/25 bg-obsidian-foreground/5 p-6 backdrop-blur-sm">
              <div className="relative mx-auto mb-6 flex size-16 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
                <span className="absolute inset-0 rounded-full border border-gold/50 animate-nfc-wave" />
                <Smartphone className="size-7" />
              </div>
              <div className="space-y-4 text-center">
                <p className="font-editorial text-2xl text-gold">
                  {pickText(lang, "حكايتنا في مكان واحد", "Our Story, Always Within Reach")}
                </p>
                <p className="text-xs tracking-wider text-obsidian-foreground/60" dir="ltr">
                  athar.card/m/your-unique-link
                </p>
                <div className="space-y-2.5 pt-2 text-start text-xs">
                  <div className="rounded-lg border border-obsidian-foreground/10 bg-obsidian-foreground/5 p-3">
                    <p className="font-semibold text-gold">{pickText(lang, "١٤ فبراير ٢٠٢٥ · رسالة خاصة", "Feb 14, 2025 · Personal Letter")}</p>
                    <p className="mt-1 text-obsidian-foreground/75">
                      {pickText(lang, "إلى أجمل صدفة في حياتي… كل لحظة معك تستحق أن تبقى خالدة.", "To every quiet morning and golden sunset we never want to forget.")}
                    </p>
                  </div>
                  <div className="rounded-lg border border-obsidian-foreground/10 bg-obsidian-foreground/5 p-3">
                    <p className="font-semibold text-gold">{pickText(lang, "ألبوم الرحلة · صور وفيديو", "Summer Trip · Photos & Film")}</p>
                    <p className="mt-1 text-obsidian-foreground/75">
                      {pickText(lang, "معرض متكامل يفتح تلقائياً بمجرد ملامسة الكارت للهاتف.", "Full-screen gallery revealed the moment your card touches any phone.")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <WhatsAppOrderDialog
        product={selectedProduct}
        open={Boolean(selectedProduct)}
        onOpenChange={(open) => {
          if (!open) setSelectedProduct(null);
        }}
      />
    </div>
  );
}
