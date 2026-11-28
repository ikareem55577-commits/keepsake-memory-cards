import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, Lock, Sparkles, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { identifierToAuthEmail } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول | Athar Login" },
      {
        name: "description",
        content: "سجّل الدخول إلى لوحة ذكرياتك الخاصة أو لوحة إدارة كروت NFC.",
      },
      { property: "og:title", content: "تسجيل الدخول | Athar Login" },
      { property: "og:description", content: "Sign in to manage your NFC memory timeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { lang } = useLanguage();
  const { userId, isAdmin, loading } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  useEffect(() => {
    if (!loading && userId) {
      void navigate({ to: isAdmin ? "/admin" : "/dashboard", replace: true });
    }
  }, [isAdmin, loading, navigate, userId]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = identifier.trim();
    if (!trimmedId || password.length < 6) {
      toast.error(
        pickText(
          lang,
          "يرجى إدخال اسم المستخدم وكلمة المرور (6 أحرف على الأقل)",
          "Please enter your username and password (at least 6 characters)",
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      const authEmail = identifierToAuthEmail(trimmedId);
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password,
      });
      if (error) {
        toast.error(
          pickText(
            lang,
            "اسم المستخدم أو كلمة المرور غير صحيحة",
            "Invalid username or password",
          ),
        );
        return;
      }
      toast.success(pickText(lang, "مرحباً بعودتك!", "Welcome back!"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setOauthLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) {
        toast.error(result.error.message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر تسجيل الدخول", "Sign-in failed"));
    } finally {
      setOauthLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-md items-center px-4 py-14 sm:px-6">
      <div className="w-full space-y-6 rounded-2xl border border-border bg-card p-6 shadow-editorial sm:p-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-obsidian text-gold">
            <Sparkles className="size-5" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold">
            {pickText(lang, "دخول حساب الذكريات", "Memory Vault Sign In")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {pickText(
              lang,
              "أدخل اسم المستخدم وكلمة المرور المرفقة مع كارت NFC الخاص بك.",
              "Enter the username and password provided with your NFC card.",
            )}
          </p>
        </div>

        <form onSubmit={(e) => void handlePasswordLogin(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-identifier">
              {pickText(lang, "اسم المستخدم (أو بريد الأدمن)", "Username (or Admin Email)")}
            </Label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3" />
              <Input
                id="login-identifier"
                dir="ltr"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="sara_ali"
                className="ltr:pl-9 rtl:pr-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">{pickText(lang, "كلمة المرور", "Password")}</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3" />
              <Input
                id="login-password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ltr:pl-9 rtl:pr-9"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full gap-2 bg-obsidian py-5 text-obsidian-foreground hover:bg-obsidian/90"
          >
            <KeyRound className="size-4 text-gold" />
            {submitting
              ? pickText(lang, "جاري التحقق...", "Signing in...")
              : pickText(lang, "تسجيل الدخول", "Sign In")}
          </Button>
        </form>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-card px-2.5 text-muted-foreground">
              {pickText(lang, "دخول مدير المتجر", "Store Admin Access")}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={oauthLoading}
          onClick={() => void handleGoogleSignIn()}
          className="w-full gap-2"
        >
          {oauthLoading
            ? pickText(lang, "جاري التحويل...", "Redirecting...")
            : pickText(lang, "تسجيل الدخول عبر Google (للأدمن)", "Continue with Google (Admin)")}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          {pickText(
            lang,
            "حسابات العملاء تُنشأ تلقائياً من فريقنا عند طلب الكارت. نسيت كلمة المرور؟ تواصل معنا على واتساب.",
            "Customer accounts are created by our team when your card is prepared. Need a reset? Contact us on WhatsApp.",
          )}
        </p>
      </div>
    </div>
  );
}