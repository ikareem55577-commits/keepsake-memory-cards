import { useEffect, useState } from "react";
import { Film, Image as ImageIcon, Loader2, MessageSquareHeart, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { STORAGE_PREFIX, type PublicMemoryItem } from "@/lib/memories.functions";
import { pickText, useLanguage } from "@/lib/i18n";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface MemoryEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  editing: PublicMemoryItem | null;
  onSaved: () => void;
}

export function MemoryEditorDialog({
  open,
  onOpenChange,
  userId,
  editing,
  onSaved,
}: MemoryEditorDialogProps) {
  const { lang } = useLanguage();
  const [memoryType, setMemoryType] = useState<"photo" | "video" | "message">("photo");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [memoryDate, setMemoryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [videoLink, setVideoLink] = useState("");
  const [storedMediaPath, setStoredMediaPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setMemoryType(editing.memoryType);
      setTitle(editing.title);
      setMessage(editing.message);
      setMemoryDate(editing.memoryDate);
      setLocation(editing.location);
      const raw = editing.rawMediaPath ?? "";
      if (raw.startsWith(STORAGE_PREFIX)) {
        setStoredMediaPath(raw);
        setVideoLink("");
      } else {
        setStoredMediaPath(null);
        setVideoLink(raw);
      }
    } else {
      setMemoryType("photo");
      setTitle("");
      setMessage("");
      setMemoryDate(new Date().toISOString().slice(0, 10));
      setLocation("");
      setVideoLink("");
      setStoredMediaPath(null);
    }
  }, [editing, open]);

  const handleFileUpload = async (file: File) => {
    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(pickText(lang, "الحد الأقصى لحجم الملف 50 ميجابايت", "Maximum file size is 50MB"));
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const objectPath = `${userId}/${uniqueName}`;

    setUploading(true);
    try {
      const { error } = await supabase.storage.from("memories-media").upload(objectPath, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setStoredMediaPath(`${STORAGE_PREFIX}${objectPath}`);
      setVideoLink("");
      toast.success(pickText(lang, "تم رفع الملف بنجاح", "File uploaded successfully"));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      toast.error(pickText(lang, "أدخل عنواناً للذكرى", "Please enter a title for this memory"));
      return;
    }

    let finalMediaUrl: string | null = null;
    if (memoryType === "photo") {
      finalMediaUrl = storedMediaPath;
      if (!finalMediaUrl) {
        toast.error(pickText(lang, "يرجى رفع صورة أولاً", "Please upload a photo first"));
        return;
      }
    } else if (memoryType === "video") {
      finalMediaUrl = storedMediaPath || videoLink.trim() || null;
      if (!finalMediaUrl) {
        toast.error(
          pickText(lang, "ارفع فيديو أو أضف رابط يوتيوب/فيميو", "Upload a video or paste a YouTube/Vimeo URL"),
        );
        return;
      }
    }

    setSaving(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("memories")
          .update({
            memory_type: memoryType,
            title: title.trim(),
            message: message.trim(),
            media_url: finalMediaUrl,
            memory_date: memoryDate,
            location: location.trim(),
          })
          .eq("id", editing.id);
        if (error) throw error;
        toast.success(pickText(lang, "تم تحديث الذكرى", "Memory updated"));
      } else {
        const { error } = await supabase.from("memories").insert({
          owner_id: userId,
          memory_type: memoryType,
          title: title.trim(),
          message: message.trim(),
          media_url: finalMediaUrl,
          memory_date: memoryDate,
          location: location.trim(),
        });
        if (error) throw error;
        toast.success(pickText(lang, "تمت إضافة الذكرى إلى خطك الزمني", "Memory added to your timeline"));
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر الحفظ", "Could not save memory"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-editorial text-2xl">
            {editing
              ? pickText(lang, "تعديل الذكرى", "Edit Memory")
              : pickText(lang, "إضافة ذكرى جديدة", "Add New Memory")}
          </DialogTitle>
          <DialogDescription>
            {pickText(
              lang,
              "اختر نوع الذكرى وأضف التفاصيل لتظهر مباشرة في صفحتك المرتبطة بكارت NFC.",
              "Choose a memory type and add details to publish on your NFC page.",
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "photo", icon: ImageIcon, ar: "صورة", en: "Photo" },
                { id: "video", icon: Film, ar: "فيديو", en: "Video" },
                { id: "message", icon: MessageSquareHeart, ar: "رسالة", en: "Message" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMemoryType(opt.id)}
                className={`flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-colors ${
                  memoryType === opt.id
                    ? "border-gold bg-obsidian text-obsidian-foreground"
                    : "border-border bg-card text-foreground hover:bg-sand"
                }`}
              >
                <opt.icon className={`size-4 ${memoryType === opt.id ? "text-gold" : "text-muted-foreground"}`} />
                <span>{pickText(lang, opt.ar, opt.en)}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mem-title">{pickText(lang, "عنوان الذكرى *", "Memory Title *")}</Label>
            <Input
              id="mem-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pickText(lang, "مثال: يوم زفافنا", "e.g. Our Wedding Day")}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-date">{pickText(lang, "التاريخ", "Date")}</Label>
              <Input
                id="mem-date"
                type="date"
                required
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-location">{pickText(lang, "المكان (اختياري)", "Location (optional)")}</Label>
              <Input
                id="mem-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={pickText(lang, "مثال: الإسكندرية", "e.g. Alexandria")}
              />
            </div>
          </div>

          {memoryType === "photo" && (
            <div className="space-y-2 rounded-lg border border-dashed border-border bg-sand/50 p-4">
              <Label htmlFor="mem-photo-file" className="flex cursor-pointer flex-col items-center gap-2 text-center">
                {uploading ? <Loader2 className="size-6 animate-spin text-gold" /> : <Upload className="size-6 text-gold" />}
                <span className="text-sm font-medium">
                  {uploading
                    ? pickText(lang, "جاري رفع الصورة...", "Uploading photo...")
                    : storedMediaPath
                      ? pickText(lang, "تم رفع الصورة — اضغط لتغييرها", "Photo ready — click to replace")
                      : pickText(lang, "اضغط لاختيار صورة من جهازك", "Click to upload a photo")}
                </span>
              </Label>
              <input
                id="mem-photo-file"
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
              />
            </div>
          )}

          {memoryType === "video" && (
            <div className="space-y-3 rounded-lg border border-border bg-sand/40 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="mem-video-url">{pickText(lang, "رابط فيديو (YouTube أو Vimeo)", "Video URL (YouTube or Vimeo)")}</Label>
                <Input
                  id="mem-video-url"
                  dir="ltr"
                  value={videoLink}
                  onChange={(e) => {
                    setVideoLink(e.target.value);
                    if (e.target.value.trim()) setStoredMediaPath(null);
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
              </div>
              <div className="text-center text-xs text-muted-foreground">{pickText(lang, "أو ارفع ملف فيديو مباشرة", "OR upload a video file")}</div>
              <Label
                htmlFor="mem-video-file"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border bg-card px-3 py-2.5 text-xs font-medium hover:bg-sand"
              >
                {uploading ? <Loader2 className="size-4 animate-spin text-gold" /> : <Upload className="size-4 text-gold" />}
                <span>
                  {storedMediaPath
                    ? pickText(lang, "تم رفع الفيديو بنجاح — اضغط للتغيير", "Video uploaded — click to replace")
                    : pickText(lang, "رفع فيديو (حتى 50MB)", "Upload video (up to 50MB)")}
                </span>
              </Label>
              <input
                id="mem-video-file"
                type="file"
                accept="video/*"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mem-message">{pickText(lang, "الرسالة أو القصة", "Personal Message / Story")}</Label>
            <Textarea
              id="mem-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={pickText(lang, "اكتب مشاعرك أو تفاصيل هذه اللحظة...", "Write the story behind this moment...")}
            />
          </div>

          <Button
            type="submit"
            disabled={saving || uploading}
            className="w-full bg-obsidian text-obsidian-foreground hover:bg-obsidian/90"
          >
            {saving ? pickText(lang, "جاري الحفظ...", "Saving...") : pickText(lang, "حفظ الذكرى", "Save Memory")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}