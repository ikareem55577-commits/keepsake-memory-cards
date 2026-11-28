import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, MessageCircle, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatPriceEgp, getProductImage, normalizeNfcSlug } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { createWhatsAppOrder, type ProductRow } from "@/lib/store.functions";

interface WhatsAppOrderDialogProps {
  product: ProductRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WhatsAppOrderDialog({ product, open, onOpenChange }: WhatsAppOrderDialogProps) {
  const { lang } = useLanguage();
  const submitOrder = useServerFn(createWhatsAppOrder);

  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [engravingName, setEngravingName] = useState("");
  const [desiredSlug, setDesiredSlug] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{ orderCode: string; whatsappUrl: string } | null>(null);

  if (!product) return null;

  const productName = pickText(lang, product.name_ar, product.name_en);
  const totalPrice = product.price_egp * quantity;

  const resetAndClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setConfirmation(null);
      setQuantity(1);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customerName.trim().length < 2) {
      toast.error(pickText(lang, "يرجى إدخال اسمك الكامل", "Please enter your full name"));
      return;
    }
    if (customerPhone.trim().length < 7) {
      toast.error(pickText(lang, "يرجى إدخال رقم هاتف صحيح", "Please enter a valid phone number"));
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitOrder({
        data: {
          productId: product.id,
          quantity,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          engravingName: engravingName.trim(),
          desiredSlug: desiredSlug.trim(),
          notes: notes.trim(),
          lang,
        },
      });
      setConfirmation({ orderCode: result.orderCode, whatsappUrl: result.whatsappUrl });
      toast.success(pickText(lang, "تم تسجيل طلبك! جاري فتح واتساب...", "Order recorded! Opening WhatsApp..."));
      window.open(result.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر إرسال الطلب", "Could not submit order"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-editorial text-2xl">
            {pickText(lang, "اطلب عبر واتساب", "Order via WhatsApp")}
          </DialogTitle>
          <DialogDescription>
            {pickText(
              lang,
              "سجّل بيانات طلبك وسنفتح محادثة واتساب مباشرة لتأكيد التوصيل وتجهيز كارتك.",
              "Enter your details to save your order and open WhatsApp directly for confirmation.",
            )}
          </DialogDescription>
        </DialogHeader>

        {confirmation ? (
          <div className="space-y-5 py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-gold" />
            <div className="space-y-1">
              <p className="text-lg font-semibold">
                {pickText(lang, "تم تسجيل طلبك بنجاح", "Your order is saved")}
              </p>
              <p className="text-sm text-muted-foreground">
                {pickText(lang, `رقم الطلب: ${confirmation.orderCode}`, `Order code: ${confirmation.orderCode}`)}
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button asChild className="gap-2 bg-obsidian text-obsidian-foreground hover:bg-obsidian/90">
                <a href={confirmation.whatsappUrl} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" />
                  {pickText(lang, "إكمال الطلب على واتساب", "Continue on WhatsApp")}
                </a>
              </Button>
              <Button variant="outline" onClick={() => resetAndClose(false)}>
                {pickText(lang, "إغلاق", "Close")}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-lg bg-sand p-3">
              <img
                src={getProductImage(product.image_key)}
                alt={productName}
                width={64}
                height={64}
                className="size-16 rounded-md object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{productName}</p>
                <p className="text-sm text-muted-foreground">{formatPriceEgp(product.price_egp, lang)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-8"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-8"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="order-name">{pickText(lang, "الاسم الكامل *", "Full Name *")}</Label>
                <Input
                  id="order-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={pickText(lang, "مثال: سارة محمود", "e.g. Sarah Mahmoud")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="order-phone">{pickText(lang, "رقم الواتساب / الهاتف *", "WhatsApp / Phone *")}</Label>
                <Input
                  id="order-phone"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="order-engraving">
                  {pickText(lang, "الاسم المطلوب حفره (اختياري)", "Engraving Name (optional)")}
                </Label>
                <Input
                  id="order-engraving"
                  value={engravingName}
                  onChange={(e) => setEngravingName(e.target.value)}
                  placeholder={pickText(lang, "مثال: كريم & نور", "e.g. Kareem & Nour")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="order-slug">
                  {pickText(lang, "رابط الذكريات المقترح (إنجليزي)", "Preferred URL Slug")}
                </Label>
                <Input
                  id="order-slug"
                  dir="ltr"
                  value={desiredSlug}
                  onChange={(e) => setDesiredSlug(normalizeNfcSlug(e.target.value))}
                  placeholder="kareem-nour"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="order-notes">{pickText(lang, "ملاحظات التوصيل أو الهدية", "Delivery or Gift Notes")}</Label>
              <Textarea
                id="order-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={pickText(lang, "العنوان أو أي تفاصيل إضافية...", "Address or special request...")}
              />
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm text-muted-foreground">{pickText(lang, "الإجمالي", "Total")}</span>
              <span className="font-editorial text-2xl font-semibold">{formatPriceEgp(totalPrice, lang)}</span>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full gap-2 bg-obsidian py-5 text-obsidian-foreground hover:bg-obsidian/90"
            >
              <MessageCircle className="size-4 text-gold" />
              {submitting
                ? pickText(lang, "جاري تجهيز الطلب...", "Preparing order...")
                : pickText(lang, "تأكيد الطلب عبر واتساب", "Confirm Order on WhatsApp")}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}