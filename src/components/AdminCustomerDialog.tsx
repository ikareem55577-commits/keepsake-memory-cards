import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { adminCreateCustomer, adminUpdateCustomer } from "@/lib/admin.functions";
import { normalizeNfcSlug, normalizeUsername } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface AdminCustomerRecord {
  id: string;
  username: string;
  full_name: string;
  nfc_slug: string;
  page_title: string;
  page_subtitle: string;
  card_active: boolean;
  is_public: boolean;
  memoryCount: number;
}

interface AdminCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: AdminCustomerRecord | null;
  prefill?: { fullName?: string; nfcSlug?: string } | null;
  onSaved: () => void;
}

export function AdminCustomerDialog({
  open,
  onOpenChange,
  editing,
  prefill,
  onSaved,
}: AdminCustomerDialogProps) {
  const { lang } = useLanguage();
  const createFn = useServerFn(adminCreateCustomer);
  const updateFn = useServerFn(adminUpdateCustomer);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [nfcSlug, setNfcSlug] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [cardActive, setCardActive] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setUsername(editing.username);
      setPassword("");
      setFullName(editing.full_name);
      setNfcSlug(editing.nfc_slug);
      setPageTitle(editing.page_title);
      setCardActive(editing.card_active);
      setIsPublic(editing.is_public);
    } else {
      setUsername(prefill?.nfcSlug ? normalizeUsername(prefill.nfcSlug.replace(/-/g, "_")) : "");
      setPassword("");
      setFullName(prefill?.fullName ?? "");
      setNfcSlug(prefill?.nfcSlug ? normalizeNfcSlug(prefill.nfcSlug) : "");
      setPageTitle(prefill?.fullName ?? "");
      setCardActive(true);
      setIsPublic(true);
    }
  }, [editing, open, prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateFn({
          data: {
            customerId: editing.id,
            fullName: fullName.trim(),
            nfcSlug: normalizeNfcSlug(nfcSlug),
            cardActive,
            isPublic,
            newPassword: password.trim(),
          },
        });
        toast.success(pickText(lang, "تم تحديث بيانات العميل وكارت NFC", "Customer & NFC link updated"));
      } else {
        if (password.length < 6) {
          toast.error(pickText(lang, "كلمة المرور يجب أن تكون 6 أحرف على الأقل", "Password must be at least 6 characters"));
          setSaving(false);
          return;
        }
        await createFn({
          data: {
            username: normalizeUsername(username),
            password,
            fullName: fullName.trim(),
            nfcSlug: normalizeNfcSlug(nfcSlug),
            pageTitle: pageTitle.trim() || fullName.trim(),
            pageSubtitle: "",
          },
        });
        toast.success(pickText(lang, "تم إنشاء حساب العميل ورابط NFC بنجاح", "Customer account & NFC URL created"));
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر تنفيذ العملية", "Operation failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-editorial text-2xl">
            {editing
              ? pickText(lang, "تعديل حساب العميل وكارت NFC", "Edit Customer & NFC Card")
              : pickText(lang, "إنشاء حساب عميل جديد", "Create Customer Account")}
          </DialogTitle>
          <DialogDescription>
            {pickText(
              lang,
              "عيّن اسم المستخدم وكلمة المرور ورابط صفحة الذكريات الفريد لبرمجته على كارت NFC.",
              "Assign login credentials and a unique NFC memory URL slug.",
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="adm-fullname">{pickText(lang, "اسم العميل *", "Customer Full Name *")}</Label>
            <Input id="adm-fullname" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adm-username">{pickText(lang, "اسم المستخدم *", "Username *")}</Label>
              <Input
                id="adm-username"
                dir="ltr"
                required
                disabled={Boolean(editing)}
                value={username}
                onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                placeholder="sara_ali"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-slug">{pickText(lang, "رابط كارت NFC *", "NFC URL Slug *")}</Label>
              <Input
                id="adm-slug"
                dir="ltr"
                required
                value={nfcSlug}
                onChange={(e) => setNfcSlug(normalizeNfcSlug(e.target.value))}
                placeholder="sara-ali"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground" dir="ltr">
            NFC Link: /m/{nfcSlug || "slug"}
          </p>

          {!editing && (
            <div className="space-y-1.5">
              <Label htmlFor="adm-title">{pickText(lang, "عنوان الصفحة الافتراضي", "Initial Page Title")}</Label>
              <Input id="adm-title" value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adm-pwd">
              {editing
                ? pickText(lang, "كلمة مرور جديدة (اتركه فارغاً بدون تغيير)", "Reset Password (leave blank to keep)")
                : pickText(lang, "كلمة المرور * (6 أحرف فأكثر)", "Password * (min 6 chars)")}
            </Label>
            <Input
              id="adm-pwd"
              type="password"
              dir="ltr"
              required={!editing}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {editing && (
            <div className="space-y-3 rounded-lg bg-sand/70 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm">{pickText(lang, "تفعيل كارت NFC", "NFC Card Active")}</span>
                <Switch checked={cardActive} onCheckedChange={setCardActive} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">{pickText(lang, "الصفحة عامة", "Publicly Visible")}</span>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </div>
          )}

          <Button type="submit" disabled={saving} className="w-full bg-obsidian text-obsidian-foreground hover:bg-obsidian/90">
            {saving
              ? pickText(lang, "جاري الحفظ...", "Saving...")
              : editing
                ? pickText(lang, "حفظ التعديلات", "Save Changes")
                : pickText(lang, "إنشاء الحساب الآن", "Create Account")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}