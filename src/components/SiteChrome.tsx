import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Globe, LogOut, Menu, Shield, Sparkles, User, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { lang, toggleLang } = useLanguage();
  const { userId, isAdmin, loading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const brandName = pickText(lang, BRAND.nameAr, BRAND.nameEn);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-foreground" onClick={() => setMobileOpen(false)}>
          <span className="flex size-8 items-center justify-center rounded-full bg-obsidian text-gold">
            <Sparkles className="size-4" />
          </span>
          <span className="font-editorial text-2xl font-semibold tracking-tight">{brandName}</span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
          <Link to="/" className="text-foreground/80 transition-colors hover:text-foreground [&.active]:text-foreground">
            {pickText(lang, "الرئيسية", "Home")}
          </Link>
          <Link to="/store" className="text-foreground/80 transition-colors hover:text-foreground [&.active]:text-foreground">
            {pickText(lang, "المتجر", "Store")}
          </Link>
          {userId && (
            <Link to="/dashboard" className="text-foreground/80 transition-colors hover:text-foreground [&.active]:text-foreground">
              {pickText(lang, "ذكرياتي", "My Memories")}
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="flex items-center gap-1.5 text-gold transition-colors hover:text-foreground">
              <Shield className="size-3.5" />
              {pickText(lang, "لوحة الإدارة", "Admin")}
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Button variant="ghost" size="sm" onClick={toggleLang} className="gap-1.5 text-xs">
            <Globe className="size-3.5" />
            {lang === "ar" ? "EN" : "عربي"}
          </Button>

          {!loading &&
            (userId ? (
              <Button variant="outline" size="sm" onClick={() => void signOut()} className="gap-1.5">
                <LogOut className="size-3.5" />
                {pickText(lang, "خروج", "Sign out")}
              </Button>
            ) : (
              <Button asChild size="sm" className="bg-obsidian text-obsidian-foreground hover:bg-obsidian/90">
                <Link to="/auth" className="gap-1.5">
                  <User className="size-3.5" />
                  {pickText(lang, "دخول العملاء", "Customer Login")}
                </Link>
              </Button>
            ))}
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <Button variant="ghost" size="sm" onClick={toggleLang} className="px-2.5 text-xs">
            {lang === "ar" ? "EN" : "عربي"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={pickText(lang, "فتح القائمة", "Toggle menu")}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link to="/" onClick={() => setMobileOpen(false)} className="py-1.5">
              {pickText(lang, "الرئيسية", "Home")}
            </Link>
            <Link to="/store" onClick={() => setMobileOpen(false)} className="py-1.5">
              {pickText(lang, "المتجر", "Store")}
            </Link>
            {userId ? (
              <>
                <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="py-1.5">
                  {pickText(lang, "ذكرياتي", "My Memories")}
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="py-1.5 text-gold">
                    {pickText(lang, "لوحة الإدارة", "Admin Dashboard")}
                  </Link>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="mt-1 justify-center gap-1.5"
                >
                  <LogOut className="size-3.5" />
                  {pickText(lang, "تسجيل الخروج", "Sign out")}
                </Button>
              </>
            ) : (
              <Button asChild size="sm" className="mt-1 bg-obsidian text-obsidian-foreground">
                <Link to="/auth" onClick={() => setMobileOpen(false)}>
                  {pickText(lang, "دخول العملاء", "Customer Login")}
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { lang } = useLanguage();
  const brandName = pickText(lang, BRAND.nameAr, BRAND.nameEn);

  return (
    <footer className="border-t border-border bg-obsidian text-obsidian-foreground">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 py-12 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-2">
          <p className="font-editorial text-2xl font-semibold text-gold">{brandName}</p>
          <p className="max-w-sm text-sm text-obsidian-foreground/70">
            {pickText(
              lang,
              "كروت ذاكرة ذكية بتقنية NFC تحفظ صورك وفيديوهاتك ورسائلك بلمسة واحدة.",
              "Timeless NFC memory cards preserving your photos, videos, and letters in a single tap.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-obsidian-foreground/80">
          <Link to="/store" className="transition-colors hover:text-gold">
            {pickText(lang, "تصفح الكروت", "Explore Cards")}
          </Link>
          <Link to="/auth" className="transition-colors hover:text-gold">
            {pickText(lang, "دخول العملاء", "Customer Login")}
          </Link>
          <a
            href={`https://wa.me/${BRAND.whatsappNumber}`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-gold"
          >
            {pickText(lang, `واتساب: ${BRAND.whatsappDisplay}`, `WhatsApp: ${BRAND.whatsappDisplay}`)}
          </a>
        </div>
      </div>
    </footer>
  );
}