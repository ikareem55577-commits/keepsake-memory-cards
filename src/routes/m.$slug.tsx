import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Calendar, Globe, Heart, Lock, MapPin, Sparkles, X } from "lucide-react";
import { BRAND, extractVideoEmbedUrl } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { getPublicMemoryPage } from "@/lib/memories.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/m/$slug")({
  loader: ({ params }) => getPublicMemoryPage({ data: { slug: params.slug } }),
  head: ({ loaderData }) => {
    if (!loaderData || loaderData.status !== "ok" || !loaderData.profile) {
      return {
        meta: [
          { title: "صفحة غير متاحة | Athar Memories" },
          { name: "robots", content: "noindex" },
          { property: "og:title", content: "Athar NFC Memory Page" },
          { property: "og:description", content: "Private NFC memory keepsake." },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ],
      };
    }
    const pageTitle = loaderData.profile.pageTitle || loaderData.profile.fullName;
    const desc =
      loaderData.profile.pageSubtitle ||
      `A curated NFC memory timeline by ${loaderData.profile.fullName}.`;
    return {
      meta: [
        { title: `${pageTitle} — ${BRAND.nameEn}` },
        { name: "description", content: desc },
        { property: "og:title", content: pageTitle },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: PublicMemoryPage,
});

function PublicMemoryPage() {
  const data = Route.useLoaderData();
  const { lang, toggleLang } = useLanguage();
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  if (data.status !== "ok" || !data.profile) {
    const isPrivate = data.status === "private" || data.status === "inactive";
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md space-y-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-sand text-gold">
            <Lock className="size-6" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold">
            {isPrivate
              ? pickText(lang, "هذه الصفحة خاصة حالياً", "This Memory Page Is Private")
              : pickText(lang, "لم يتم العثور على صفحة الذكريات", "Memory Page Not Found")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isPrivate
              ? pickText(
                  lang,
                  "قام صاحب الكارت بإخفاء الصفحة مؤقتاً أو أن الكارت غير مفعّل بعد.",
                  "The card owner has set this page to private or the card is not active yet.",
                )
              : pickText(
                  lang,
                  "تأكد من رابط كارت NFC أو استكشف مجموعتنا لإنشاء صفحتك الخاصة.",
                  "Please check your NFC card link or explore our collection to create your own.",
                )}
          </p>
          <Button asChild className="bg-obsidian text-obsidian-foreground">
            <Link to="/">{pickText(lang, "العودة إلى الرئيسية", "Back to Home")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { profile, memories = [] } = data;
  const heading = profile.pageTitle || profile.fullName;

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Intimate full-bleed cover hero */}
      <section className="relative overflow-hidden bg-obsidian text-obsidian-foreground">
        {profile.coverUrl && (
          <img
            src={profile.coverUrl}
            alt={heading}
            className="absolute inset-0 size-full object-cover opacity-50"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/65 to-obsidian/35" />

        <div className="relative mx-auto max-w-3xl px-4 pt-6 pb-16 sm:px-6 sm:pb-24">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 text-xs text-obsidian-foreground/75 hover:text-gold">
              <Sparkles className="size-3.5 text-gold" />
              <span>{pickText(lang, BRAND.nameAr, BRAND.nameEn)}</span>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleLang}
              className="gap-1.5 text-xs text-obsidian-foreground/85 hover:bg-obsidian-foreground/10 hover:text-obsidian-foreground"
            >
              <Globe className="size-3.5" />
              {lang === "ar" ? "EN" : "عربي"}
            </Button>
          </div>

          <div className="mt-14 flex flex-col items-center space-y-4 text-center animate-fade-lift">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="size-24 rounded-full border-2 border-gold/60 object-cover shadow-gold-glow sm:size-28"
              />
            ) : (
              <div className="flex size-20 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-gold">
                <Heart className="size-8" />
              </div>
            )}
            <h1 className="font-editorial text-4xl font-semibold sm:text-6xl">{heading}</h1>
            {profile.pageSubtitle && (
              <p className="max-w-xl text-base leading-relaxed text-obsidian-foreground/82 sm:text-lg">
                {profile.pageSubtitle}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Chronological memory timeline */}
      <section className="mx-auto max-w-3xl px-4 pt-12 sm:px-6 sm:pt-16">
        {memories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <p className="font-editorial text-2xl text-foreground">
              {pickText(lang, "الحكاية تبدأ قريباً", "Memories Coming Soon")}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {pickText(
                lang,
                "لم تتم إضافة ذكريات بعد إلى هذه الصفحة.",
                "No memories have been published to this timeline yet.",
              )}
            </p>
          </div>
        ) : (
          <div className="relative space-y-10 before:absolute before:top-3 before:bottom-3 before:w-px before:bg-border ltr:pl-7 ltr:before:left-2.5 rtl:pr-7 rtl:before:right-2.5">
            {memories.map((memory) => {
              const videoInfo = memory.memoryType === "video" && memory.mediaUrl ? extractVideoEmbedUrl(memory.mediaUrl) : null;
              return (
                <article key={memory.id} className="relative animate-fade-lift">
                  <span className="absolute top-2.5 size-3 rounded-full border-2 border-gold bg-background ltr:-left-[23px] rtl:-right-[23px]" />

                  <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
                    {memory.memoryType === "photo" && memory.mediaUrl && (
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ url: memory.mediaUrl!, title: memory.title })}
                        className="block w-full overflow-hidden bg-sand"
                      >
                        <img
                          src={memory.mediaUrl}
                          alt={memory.title}
                          loading="lazy"
                          className="max-h-[460px] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                        />
                      </button>
                    )}

                    {memory.memoryType === "video" && videoInfo && (
                      <div className="bg-obsidian">
                        {videoInfo.kind === "embed" ? (
                          <iframe
                            src={videoInfo.src}
                            title={memory.title}
                            className="aspect-video w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <video src={videoInfo.src} controls playsInline className="max-h-[460px] w-full" />
                        )}
                      </div>
                    )}

                    <div className={memory.memoryType === "message" ? "bg-sand/60 p-6 sm:p-8" : "p-5 sm:p-6"}>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5 text-gold" />
                          {memory.memoryDate}
                        </span>
                        {memory.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5 text-gold" />
                            {memory.location}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 font-editorial text-2xl font-semibold sm:text-3xl">{memory.title}</h2>
                      {memory.message && (
                        <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85 sm:text-base">
                          {memory.message}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="mt-16 text-center text-xs text-muted-foreground">
        <Link to="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground">
          <Sparkles className="size-3.5 text-gold" />
          {pickText(lang, `محفوظة عبر كارت ${BRAND.nameAr} الذكي`, `Preserved with ${BRAND.nameEn} NFC`)}
        </Link>
      </footer>

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/92 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 text-obsidian-foreground hover:bg-obsidian-foreground/15"
            aria-label="Close preview"
          >
            <X className="size-6" />
          </Button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            className="max-h-[88vh] max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}