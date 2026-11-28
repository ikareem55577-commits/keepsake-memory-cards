import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Calendar,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquareHeart,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMyWorkspace, STORAGE_PREFIX, type PublicMemoryItem } from "@/lib/memories.functions";
import { pickText, useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MemoryEditorDialog } from "@/components/MemoryEditorDialog";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة الذكريات | Athar Customer Dashboard" },
      { name: "description", content: "أدر صورك وفيديوهاتك ورسائلك وصفحة كارت NFC الخاصة بك." },
      { property: "og:title", content: "Athar Customer Dashboard" },
      { property: "og:description", content: "Manage your NFC memory timeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CustomerDashboardPage,
});

function CustomerDashboardPage() {
  const { lang } = useLanguage();
  const queryClient = useQueryClient();
  const fetchWorkspace = useServerFn(getMyWorkspace);

  const { data, isPending, refetch } = useQuery({
    queryKey: ["my-workspace"],
    queryFn: () => fetchWorkspace(),
  });

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<PublicMemoryItem | null>(null);

  const [fullName, setFullName] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [pageSubtitle, setPageSubtitle] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingField, setUploadingField] = useState<"avatar" | "cover" | null>(null);

  useEffect(() => {
    if (!data?.profile) return;
    setFullName(data.profile.fullName);
    setPageTitle(data.profile.pageTitle);
    setPageSubtitle(data.profile.pageSubtitle);
    setIsPublic(data.profile.isPublic);
  }, [data?.profile]);

  if (isPending) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-7 animate-spin text-gold" />
      </div>
    );
  }

  if (!data?.profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-8">
          <h1 className="font-editorial text-3xl font-semibold">
            {data?.isAdmin
              ? pickText(lang, "مرحباً بك في حساب الإدارة", "Welcome, Administrator")
              : pickText(lang, "لم يتم ربط كارت NFC بهذا الحساب بعد", "No NFC Card Linked Yet")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data?.isAdmin
              ? pickText(
                  lang,
                  "يمكنك إدارة حسابات العملاء وروابط كروت NFC والطلبات مباشرة من لوحة الإدارة.",
                  "Manage customer accounts, NFC card URLs, and WhatsApp orders from your admin dashboard.",
                )
              : pickText(
                  lang,
                  "تواصل مع فريقنا لتفعيل كارت NFC وربطه بحسابك.",
                  "Contact our team to activate and link your NFC memory card.",
                )}
          </p>
          {data?.isAdmin && (
            <Button asChild className="gap-2 bg-obsidian text-obsidian-foreground">
              <Link to="/admin">
                <Shield className="size-4 text-gold" />
                {pickText(lang, "الانتقال إلى لوحة الإدارة", "Go to Admin Dashboard")}
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const { profile, memories, userId } = data;
  const publicUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/m/${profile.nfcSlug}`;

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(publicUrl);
    toast.success(pickText(lang, "تم نسخ رابط صفحة الذكريات", "Memory page link copied"));
  };

  const handleDeleteMemory = async (memory: PublicMemoryItem) => {
    if (!window.confirm(pickText(lang, "هل تريد حذف هذه الذكرى نهائياً؟", "Delete this memory permanently?"))) {
      return;
    }
    const { error } = await supabase.from("memories").delete().eq("id", memory.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (memory.rawMediaPath?.startsWith(STORAGE_PREFIX)) {
      const path = memory.rawMediaPath.slice(STORAGE_PREFIX.length);
      await supabase.storage.from("memories-media").remove([path]);
    }
    toast.success(pickText(lang, "تم حذف الذكرى", "Memory deleted"));
    void queryClient.invalidateQueries({ queryKey: ["my-workspace"] });
  };

  const handleUploadProfilePhoto = async (field: "avatar" | "cover", file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${userId}/${field}-${Date.now()}.${ext}`;
    setUploadingField(field);
    try {
      const { error: uploadErr } = await supabase.storage.from("memories-media").upload(path, file, {
        cacheControl: "3600",
        upsert: true,
      });
      if (uploadErr) throw uploadErr;
      const col = field === "avatar" ? "avatar_url" : "cover_url";
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ [col]: `${STORAGE_PREFIX}${path}` })
        .eq("id", userId);
      if (updateErr) throw updateErr;
      toast.success(pickText(lang, "تم تحديث الصورة بنجاح", "Image updated"));
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "فشل الرفع", "Upload failed"));
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error(pickText(lang, "يرجى إدخال الاسم", "Please enter your name"));
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          page_title: pageTitle.trim(),
          page_subtitle: pageSubtitle.trim(),
          is_public: isPublic,
        })
        .eq("id", userId);
      if (error) throw error;
      toast.success(pickText(lang, "تم حفظ إعدادات الصفحة", "Page settings saved"));
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر الحفظ", "Save failed"));
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      {/* Header & NFC Link card */}
      <div className="rounded-2xl bg-obsidian p-6 text-obsidian-foreground sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <p className="text-xs tracking-widest uppercase text-gold">
              @{profile.username} · {profile.cardActive ? pickText(lang, "كارت NFC مفعّل", "NFC Card Active") : pickText(lang, "الكارت متوقف", "Card Paused")}
            </p>
            <h1 className="font-editorial text-3xl font-semibold sm:text-4xl">
              {profile.pageTitle || profile.fullName}
            </h1>
            <p className="text-xs text-obsidian-foreground/70" dir="ltr">
              {publicUrl}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" size="sm" onClick={() => void handleCopyUrl()} className="gap-1.5 border-obsidian-foreground/25 bg-transparent text-obsidian-foreground hover:bg-obsidian-foreground/10 hover:text-obsidian-foreground">
              <Copy className="size-3.5" />
              {pickText(lang, "نسخ الرابط", "Copy Link")}
            </Button>
            <Button asChild size="sm" className="gap-1.5 bg-gold text-gold-foreground hover:bg-gold/90">
              <Link to="/m/$slug" params={{ slug: profile.nfcSlug }}>
                <ExternalLink className="size-3.5" />
                {pickText(lang, "معاينة صفحتي", "View Live Page")}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <Tabs defaultValue="timeline" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="timeline">{pickText(lang, "خط الذكريات", "Memory Timeline")}</TabsTrigger>
          <TabsTrigger value="settings">{pickText(lang, "تخصيص الصفحة", "Page Settings")}</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {pickText(lang, `عدد الذكريات: ${memories.length}`, `${memories.length} memories published`)}
            </p>
            <Button
              onClick={() => {
                setEditingMemory(null);
                setEditorOpen(true);
              }}
              className="gap-2 bg-obsidian text-obsidian-foreground hover:bg-obsidian/90"
            >
              <Plus className="size-4 text-gold" />
              {pickText(lang, "إضافة ذكرى", "Add Memory")}
            </Button>
          </div>

          {memories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
              <p className="font-editorial text-2xl font-semibold">
                {pickText(lang, "ابدأ بإضافة أول ذكرى", "Add Your First Memory")}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {pickText(
                  lang,
                  "ارفع صورة مميزة أو فيديو أو اكتب رسالة قلبية لتظهر فور ملامسة كارت NFC.",
                  "Upload a favorite photo, share a video, or write a heartfelt letter for anyone tapping your NFC card.",
                )}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {memories.map((memory) => (
                <article key={memory.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
                  {memory.memoryType === "photo" && memory.mediaUrl && (
                    <img src={memory.mediaUrl} alt={memory.title} className="h-48 w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5 font-medium text-gold">
                          {memory.memoryType === "photo" && <ImageIcon className="size-3.5" />}
                          {memory.memoryType === "video" && <Film className="size-3.5" />}
                          {memory.memoryType === "message" && <MessageSquareHeart className="size-3.5" />}
                          {memory.memoryType === "photo"
                            ? pickText(lang, "صورة", "Photo")
                            : memory.memoryType === "video"
                              ? pickText(lang, "فيديو", "Video")
                              : pickText(lang, "رسالة", "Message")}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3" />
                          {memory.memoryDate}
                        </span>
                      </div>
                      <h3 className="font-editorial text-2xl font-semibold">{memory.title}</h3>
                      {memory.message && (
                        <p className="line-clamp-3 text-sm text-muted-foreground">{memory.message}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingMemory(memory);
                          setEditorOpen(true);
                        }}
                        className="gap-1.5"
                      >
                        <Pencil className="size-3.5" />
                        {pickText(lang, "تعديل", "Edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeleteMemory(memory)}
                        className="gap-1.5 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        {pickText(lang, "حذف", "Delete")}
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="settings">
          <form onSubmit={(e) => void handleSaveProfile(e)} className="max-w-2xl space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>{pickText(lang, "الصورة الشخصية", "Profile Avatar")}</Label>
                <div className="flex items-center gap-3">
                  {profile.avatarUrl ? (
                    <img src={profile.avatarUrl} alt={profile.fullName} className="size-14 rounded-full object-cover" />
                  ) : (
                    <div className="size-14 rounded-full bg-sand" />
                  )}
                  <Label htmlFor="upload-avatar" className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-sand">
                    {uploadingField === "avatar" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                    {pickText(lang, "رفع صورة", "Upload")}
                  </Label>
                  <input
                    id="upload-avatar"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadProfilePhoto("avatar", f);
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>{pickText(lang, "صورة الغلاف", "Cover Photo")}</Label>
                <div className="flex items-center gap-3">
                  {profile.coverUrl ? (
                    <img src={profile.coverUrl} alt="Cover" className="h-14 w-24 rounded-md object-cover" />
                  ) : (
                    <div className="h-14 w-24 rounded-md bg-sand" />
                  )}
                  <Label htmlFor="upload-cover" className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-sand">
                    {uploadingField === "cover" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                    {pickText(lang, "رفع غلاف", "Upload")}
                  </Label>
                  <input
                    id="upload-cover"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadProfilePhoto("cover", f);
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">{pickText(lang, "الاسم المعروض", "Display Name")}</Label>
                <Input id="prof-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-title">{pickText(lang, "عنوان صفحة الذكريات", "Memory Page Title")}</Label>
                <Input
                  id="prof-title"
                  value={pageTitle}
                  onChange={(e) => setPageTitle(e.target.value)}
                  placeholder={pickText(lang, "مثال: حكايتنا الجميلة", "e.g. Our Story")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-sub">{pickText(lang, "إهداء أو نبذة قصيرة", "Dedication / Subtitle")}</Label>
              <Textarea
                id="prof-sub"
                rows={3}
                value={pageSubtitle}
                onChange={(e) => setPageSubtitle(e.target.value)}
                placeholder={pickText(lang, "رسالة ترحيب تظهر أعلى الصفحة...", "A welcoming note shown at the top of your page...")}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg bg-sand/70 p-4">
              <div>
                <p className="text-sm font-medium">{pickText(lang, "إظهار صفحة الذكريات للزوار", "Make Memory Page Public")}</p>
                <p className="text-xs text-muted-foreground">
                  {pickText(
                    lang,
                    "عند إيقاف هذا الخيار، ستظهر الصفحة كخاصة لمن يمسح الكارت.",
                    "When off, anyone tapping your NFC card will see a private notice.",
                  )}
                </p>
              </div>
              <Switch checked={isPublic} onCheckedChange={setIsPublic} />
            </div>

            <Button type="submit" disabled={savingProfile} className="bg-obsidian text-obsidian-foreground hover:bg-obsidian/90">
              {savingProfile ? pickText(lang, "جاري الحفظ...", "Saving...") : pickText(lang, "حفظ التغييرات", "Save Changes")}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <MemoryEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        userId={userId}
        editing={editingMemory}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ["my-workspace"] })}
      />
    </div>
  );
}