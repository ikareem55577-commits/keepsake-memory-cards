import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  adminDeleteCustomer,
  adminGetOverview,
  adminUpdateOrderStatus,
  type OrderStatus,
} from "@/lib/admin.functions";
import { formatPriceEgp } from "@/lib/brand";
import { pickText, useLanguage } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminCustomerDialog, type AdminCustomerRecord } from "@/components/AdminCustomerDialog";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | Athar Admin" },
      { name: "description", content: "إدارة حسابات العملاء، تعيين روابط كروت NFC، ومتابعة طلبات واتساب." },
      { property: "og:title", content: "Athar Admin Dashboard" },
      { property: "og:description", content: "Manage NFC customers, card links, and WhatsApp orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminDashboardPage,
});

const STATUS_LABELS: Record<OrderStatus, { ar: string; en: string }> = {
  pending: { ar: "قيد الانتظار", en: "Pending" },
  confirmed: { ar: "مؤكد", en: "Confirmed" },
  in_production: { ar: "جاري التجهيز", en: "In Production" },
  shipped: { ar: "تم الشحن", en: "Shipped" },
  delivered: { ar: "تم التسليم", en: "Delivered" },
  cancelled: { ar: "ملغي", en: "Cancelled" },
};

function AdminDashboardPage() {
  const { lang } = useLanguage();
  const { isAdmin, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const getOverviewFn = useServerFn(adminGetOverview);
  const deleteCustomerFn = useServerFn(adminDeleteCustomer);
  const updateOrderStatusFn = useServerFn(adminUpdateOrderStatus);

  const { data, isPending } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => getOverviewFn(),
    enabled: !authLoading && isAdmin,
  });

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<AdminCustomerRecord | null>(null);
  const [prefill, setPrefill] = useState<{ fullName?: string; nfcSlug?: string } | null>(null);

  const customers = data?.customers ?? [];
  const orders = data?.orders ?? [];

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.nfc_slug.toLowerCase().includes(q),
    );
  }, [customers, search]);

  if (authLoading || (isAdmin && isPending)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-7 animate-spin text-gold" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-8">
          <ShieldAlert className="mx-auto size-10 text-destructive" />
          <h1 className="font-editorial text-3xl font-semibold">
            {pickText(lang, "صلاحية مخصصة للأدمن فقط", "Admin Access Only")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {pickText(lang, "هذا الحساب لا يملك صلاحيات إدارة المتجر.", "This account does not have administrator permissions.")}
          </p>
          <Button asChild className="bg-obsidian text-obsidian-foreground">
            <Link to="/dashboard">{pickText(lang, "العودة إلى لوحتي", "Back to Dashboard")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const activeCardsCount = customers.filter((c) => c.card_active).length;
  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;

  const handleCopyNfcUrl = async (slug: string) => {
    await navigator.clipboard.writeText(`${origin}/m/${slug}`);
    toast.success(pickText(lang, "تم نسخ رابط برمجة كارت NFC", "NFC card URL copied"));
  };

  const handleDeleteCustomer = async (customer: AdminCustomerRecord) => {
    if (
      !window.confirm(
        pickText(
          lang,
          `هل تريد حذف حساب ${customer.full_name} وجميع ذكرياته نهائياً؟`,
          `Permanently delete ${customer.full_name} and all their memories?`,
        ),
      )
    ) {
      return;
    }
    try {
      await deleteCustomerFn({ data: { customerId: customer.id } });
      toast.success(pickText(lang, "تم حذف الحساب", "Customer account deleted"));
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر الحذف", "Delete failed"));
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatusFn({ data: { orderId, status } });
      toast.success(pickText(lang, "تم تحديث حالة الطلب", "Order status updated"));
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : pickText(lang, "تعذر التحديث", "Update failed"));
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-editorial text-4xl font-semibold">
            {pickText(lang, "لوحة إدارة المنصة", "Admin Control Center")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {pickText(
              lang,
              "أنشئ حسابات العملاء، عيّن روابط كروت NFC الفريدة، وتابع طلبات واتساب.",
              "Create customer accounts, assign unique NFC card URLs, and manage WhatsApp orders.",
            )}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCustomer(null);
            setPrefill(null);
            setDialogOpen(true);
          }}
          className="gap-2 self-start bg-obsidian text-obsidian-foreground hover:bg-obsidian/90 sm:self-auto"
        >
          <UserPlus className="size-4 text-gold" />
          {pickText(lang, "إنشاء حساب عميل جديد", "New Customer Account")}
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: pickText(lang, "إجمالي العملاء", "Customers"), value: customers.length },
          { label: pickText(lang, "كروت NFC المفعّلة", "Active Cards"), value: activeCardsCount },
          { label: pickText(lang, "طلبات بانتظار التأكيد", "Pending Orders"), value: pendingOrdersCount },
          { label: pickText(lang, "إجمالي الطلبات", "Total Orders"), value: orders.length },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p className="mt-1 font-editorial text-3xl font-semibold">{kpi.value}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="customers" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="customers">
            {pickText(lang, `العملاء والكروت (${customers.length})`, `Customers (${customers.length})`)}
          </TabsTrigger>
          <TabsTrigger value="orders">
            {pickText(lang, `الطلبات (${orders.length})`, `Orders (${orders.length})`)}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pickText(lang, "ابحث بالاسم أو اسم المستخدم أو الرابط...", "Search name, username, or slug...")}
              className="ltr:pl-9 rtl:pr-9"
            />
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              {pickText(lang, "لا يوجد عملاء بعد. اضغط على «إنشاء حساب عميل جديد» للبدء.", "No customers yet. Click New Customer Account to add one.")}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredCustomers.map((customer) => (
                <article key={customer.id} className="space-y-3 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{customer.full_name}</h3>
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        @{customer.username} · {customer.memoryCount} {pickText(lang, "ذكريات", "memories")}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        customer.card_active ? "bg-gold/20 text-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {customer.card_active ? pickText(lang, "مفعّل", "Active") : pickText(lang, "متوقف", "Paused")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-sand px-3 py-2 text-xs">
                    <span className="truncate font-mono" dir="ltr">
                      /m/{customer.nfc_slug}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="icon" className="size-7" onClick={() => void handleCopyNfcUrl(customer.nfc_slug)} aria-label="Copy NFC URL">
                        <Copy className="size-3.5" />
                      </Button>
                      <Button asChild variant="ghost" size="icon" className="size-7" aria-label="Open Memory Page">
                        <Link to="/m/$slug" params={{ slug: customer.nfc_slug }}>
                          <ExternalLink className="size-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingCustomer(customer);
                        setPrefill(null);
                        setDialogOpen(true);
                      }}
                      className="gap-1.5"
                    >
                      <Pencil className="size-3.5" />
                      {pickText(lang, "تعديل / كلمة المرور", "Edit / Password")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDeleteCustomer(customer)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="orders" className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              {pickText(lang, "لا توجد طلبات واردة بعد.", "No orders received yet.")}
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const cleanPhone = order.customer_phone.replace(/[^0-9]/g, "");
                const waPhone = cleanPhone.startsWith("0") ? `2${cleanPhone}` : cleanPhone;
                return (
                  <article key={order.id} className="space-y-3 rounded-xl border border-border bg-card p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-mono text-xs text-gold">{order.order_code}</p>
                        <h3 className="font-semibold">
                          {order.customer_name} · <span dir="ltr">{order.customer_phone}</span>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {order.product_name} × {order.quantity} —{" "}
                          <strong className="text-foreground">{formatPriceEgp(order.total_price, lang)}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={order.status}
                          onValueChange={(val) => void handleOrderStatusChange(order.id, val as OrderStatus)}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((st) => (
                              <SelectItem key={st} value={st}>
                                {pickText(lang, STATUS_LABELS[st].ar, STATUS_LABELS[st].en)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                          <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer">
                            <MessageCircle className="size-3.5 text-gold" />
                            {pickText(lang, "واتساب", "WhatsApp")}
                          </a>
                        </Button>

                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditingCustomer(null);
                            setPrefill({
                              fullName: order.customer_name,
                              nfcSlug: order.desired_slug || order.customer_name,
                            });
                            setDialogOpen(true);
                          }}
                          className="gap-1.5"
                        >
                          <UserPlus className="size-3.5" />
                          {pickText(lang, "إنشاء حساب", "Create Account")}
                        </Button>
                      </div>
                    </div>

                    {(order.engraving_name || order.desired_slug || order.notes) && (
                      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-2.5 text-xs text-muted-foreground">
                        {order.engraving_name && (
                          <span>
                            {pickText(lang, "الحفر:", "Engraving:")} <strong className="text-foreground">{order.engraving_name}</strong>
                          </span>
                        )}
                        {order.desired_slug && (
                          <span dir="ltr">
                            Slug: <strong className="text-foreground">/m/{order.desired_slug}</strong>
                          </span>
                        )}
                        {order.notes && <span>{order.notes}</span>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AdminCustomerDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editingCustomer}
        prefill={prefill}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ["admin-overview"] })}
      />
    </div>
  );
}