import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { formatPriceEgp, getProductImage } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { listProducts, type ProductRow } from "@/lib/store.functions";
import { Button } from "@/components/ui/button";
import { WhatsAppOrderDialog } from "@/components/WhatsAppOrderDialog";

const storeProductsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: () => listProducts(),
});

export const Route = createFileRoute("/store")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storeProductsQueryOptions),
  head: () => ({
    meta: [
      { title: "المتجر | Athar Store — كروت الذكريات الذكية NFC" },
      {
        name: "description",
        content: "تصفح مجموعة كروت الذكريات الذكية NFC المعدنية والخشبية والسيراميك واطلب مباشرة عبر واتساب.",
      },
      { property: "og:title", content: "المتجر | Athar NFC Memory Cards Store" },
      {
        property: "og:description",
        content: "Browse metal, champagne gold, walnut wood, and ceramic NFC memory cards. Order instantly via WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StorePage,
});

function StorePage() {
  const { lang } = useLanguage();
  const { data: products } = useSuspenseQuery(storeProductsQueryOptions);
  const [selectedProduct, setSelectedProduct] = useState<ProductRow | null>(null);

  return (
    <div className="pb-20">
      <section className="border-b border-border bg-sand py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-3">
            <h1 className="font-editorial text-4xl font-semibold sm:text-6xl">
              {pickText(lang, "متجر كروت الذاكرة الذكية", "The NFC Card Collection")}
            </h1>
            <p className="text-muted-foreground sm:text-lg">
              {pickText(
                lang,
                "كل كارت يشمل صفحة ذكريات رقمية خاصة بك، حساب دخول محمي، وبرمجة فورية لرابطك الفريد. اطلب مباشرة عبر واتساب بدون دفع إلكتروني.",
                "Every card includes your unique memory page, private login dashboard, and pre-programmed NFC link. Order directly on WhatsApp.",
              )}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-6 text-sm text-foreground/80">
            <span className="flex items-center gap-2">
              <Smartphone className="size-4 text-gold" />
              {pickText(lang, "يعمل على جميع الهواتف بدون تطبيق", "Works on iOS & Android, no app")}
            </span>
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-gold" />
              {pickText(lang, "لوحة تحكم خاصة محمية للعميل", "Private customer dashboard included")}
            </span>
            <span className="flex items-center gap-2">
              <Sparkles className="size-4 text-gold" />
              {pickText(lang, "تخصيص الرابط وحفر الاسم", "Custom URL & laser engraving")}
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="grid gap-8 md:grid-cols-2">
          {products.map((product) => {
            const name = pickText(lang, product.name_ar, product.name_en);
            const tagline = pickText(lang, product.tagline_ar, product.tagline_en);
            const description = pickText(lang, product.description_ar, product.description_en);
            const material = pickText(lang, product.material_ar, product.material_en);

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:shadow-editorial"
              >
                <div className="aspect-[4/3] overflow-hidden bg-sand">
                  <img
                    src={getProductImage(product.image_key)}
                    alt={name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-5 p-6 sm:p-7">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-gold">{material}</p>
                        <h2 className="mt-0.5 font-editorial text-3xl font-semibold">{name}</h2>
                      </div>
                      <p className="shrink-0 font-editorial text-2xl font-semibold text-foreground">
                        {formatPriceEgp(product.price_egp, lang)}
                      </p>
                    </div>
                    <p className="text-sm font-medium text-foreground/85">{tagline}</p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                  </div>

                  <Button
                    size="lg"
                    onClick={() => setSelectedProduct(product)}
                    className="w-full gap-2 bg-obsidian text-obsidian-foreground hover:bg-obsidian/90"
                  >
                    <MessageCircle className="size-4 text-gold" />
                    {pickText(lang, "اطلب هذا الكارت عبر واتساب", "Order This Card on WhatsApp")}
                  </Button>
                </div>
              </article>
            );
          })}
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