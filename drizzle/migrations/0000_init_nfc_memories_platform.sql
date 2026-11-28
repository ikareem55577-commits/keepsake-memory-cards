-- 1. Roles enum & table
CREATE TYPE public.app_role AS ENUM ('admin', 'customer');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE POLICY "Users can read own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Auto-grant admin role ONLY to the user-specified verified admin email
CREATE OR REPLACE FUNCTION public.assign_verified_admin_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lower(COALESCE(NEW.email, '')) = 'ikemo0@gmail.com' AND NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_assign_verified_admin
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_verified_admin_role();

-- 2. Profiles table (customer account profile + NFC memory page config)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  full_name text NOT NULL,
  nfc_slug text NOT NULL UNIQUE,
  page_title text NOT NULL DEFAULT '',
  page_subtitle text NOT NULL DEFAULT '',
  avatar_url text,
  cover_url text,
  is_public boolean NOT NULL DEFAULT true,
  card_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_nfc_slug ON public.profiles (nfc_slug);
CREATE INDEX idx_profiles_username ON public.profiles (username);

GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active public memory profiles"
  ON public.profiles
  FOR SELECT
  TO anon, authenticated
  USING (is_public = true AND card_active = true);

CREATE POLICY "Owners can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Owners can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update all profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Protect admin-only columns on profiles from non-admin updates
CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF NEW.username IS DISTINCT FROM OLD.username
       OR NEW.nfc_slug IS DISTINCT FROM OLD.nfc_slug
       OR NEW.card_active IS DISTINCT FROM OLD.card_active THEN
      RAISE EXCEPTION 'Only administrators can change username, NFC URL slug, or card activation status';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_update();

-- 3. Memories timeline table
CREATE TABLE public.memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  memory_type text NOT NULL CHECK (memory_type IN ('photo', 'video', 'message')),
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  media_url text,
  memory_date date NOT NULL DEFAULT CURRENT_DATE,
  location text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_memories_owner_timeline ON public.memories (owner_id, memory_date DESC, sort_order ASC);

GRANT SELECT ON public.memories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.memories TO authenticated;
GRANT ALL ON public.memories TO service_role;

ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view memories of public active pages"
  ON public.memories
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = owner_id
        AND p.is_public = true
        AND p.card_active = true
    )
  );

CREATE POLICY "Owners can view own memories"
  ON public.memories
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Owners can insert own memories"
  ON public.memories
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can update own memories"
  ON public.memories
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can delete own memories"
  ON public.memories
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Admins can view all memories"
  ON public.memories
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete any memory"
  ON public.memories
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_memories_updated_at
  BEFORE UPDATE ON public.memories
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 4. Products table (NFC Memory Cards Store)
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  tagline_en text NOT NULL DEFAULT '',
  tagline_ar text NOT NULL DEFAULT '',
  description_en text NOT NULL,
  description_ar text NOT NULL,
  material_en text NOT NULL DEFAULT '',
  material_ar text NOT NULL DEFAULT '',
  price_egp integer NOT NULL CHECK (price_egp > 0),
  image_key text NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  in_stock boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view in-stock products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (in_stock = true);

CREATE POLICY "Admins can view all products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.products (slug, name_en, name_ar, tagline_en, tagline_ar, description_en, description_ar, material_en, material_ar, price_egp, image_key, featured, in_stock, sort_order)
VALUES
  (
    'athar-obsidian-metal',
    'Athar Obsidian Metal',
    'أثر أوبسيديان المعدني',
    'Matte black stainless steel with brushed gold edge',
    'فولاذ أسود مطفي بحافة ذهبية مصقولة',
    'Precision-milled matte obsidian metal card housing an encrypted NTAG 424 chip. Tap any smartphone to open your private timeline of photos, videos, and handwritten notes—no app required.',
    'كارت معدني أسود مطفي مصمم بدقة عالية ويحتوي على شريحة NFC ذكية. بلمسة واحدة على أي هاتف تفتح صفحة ذكرياتك الخاصة من صور وفيديوهات ورسائل شخصية بدون الحاجة لأي تطبيق.',
    'Brushed Stainless Steel · Gold Bevel',
    'ستانلس ستيل مطفي · حافة ذهبية',
    1250,
    'obsidian',
    true,
    true,
    1
  ),
  (
    'athar-imperial-gold',
    'Athar Imperial Gold',
    'أثر الذهبي الفاخر',
    'Champagne-brushed metal crafted like heirloom jewelry',
    'معدن بلون الشمبانيا الذهبي بلمسة فاخرة تدوم',
    'Finished in satin champagne gold with laser-engraved personalization. Built to carry weddings, anniversaries, and family milestones across decades with instant NFC access.',
    'تشطيب ذهبي مطفي فاخر مع إمكانية الحفر بالليزر. صُمم ليحفظ ذكريات الزفاف والمناسبات الخاصة ولحظات العائلة بلمسة واحدة تدوم لسنوات.',
    'Satin Champagne Brass · Laser Engraved',
    'معدن ذهبي مطفي · حفر بالليزر',
    1450,
    'gold',
    true,
    true,
    2
  ),
  (
    'athar-heritage-walnut',
    'Athar Heritage Walnut',
    'أثر خشب الجوز الطبيعي',
    'Hand-finished American walnut with inlaid brass line',
    'خشب جوز طبيعي مشغول يدوياً بخط نحاسي رفيع',
    'Organic warmth meets timeless digital preservation. Each card carries its own one-of-a-kind wood grain and links straight to your curated memory story.',
    'دفء الخشب الطبيعي يلتقي بحفظ الذكريات الرقمي. كل كارت يتميز بنقشة خشبية فريدة لا تتكرر ويرتبط مباشرة بصفحة ذكرياتك الخاصة.',
    'Natural Walnut Wood · Brass Inlay',
    'خشب جوز طبيعي · تطعيم نحاسي',
    950,
    'walnut',
    true,
    true,
    3
  ),
  (
    'athar-pearl-ceramic',
    'Athar Pearl Ceramic',
    'أثر السيراميك اللؤلؤي',
    'Matte ivory ceramic touch with champagne rim',
    'ملمس سيراميك عاجي هادئ بإطار ذهبي ناعم',
    'Minimal, luminous, and feather-smooth. Designed as an unforgettable keepsake gift for couples, newborns, and loved ones who treasure quiet beauty.',
    'تصميم عاجي هادئ بملمس ناعم ومظهر أنيق، مثالي كهدية راقية للمتزوجين والأحباء لحفظ أجمل الصور والرسائل واللحظات في مكان واحد.',
    'Matte Ivory Ceramic · Gold Rim',
    'سيراميك عاجي مطفي · إطار ذهبي',
    1150,
    'marble',
    true,
    true,
    4
  );

-- 5. Orders table (WhatsApp orders managed by admin)
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 50),
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  total_price integer NOT NULL CHECK (total_price >= 0),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  desired_slug text NOT NULL DEFAULT '',
  engraving_name text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'in_production', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_created_at ON public.orders (created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update all orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete orders"
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 6. Storage RLS policies on storage.objects for private bucket `memories-media`
CREATE POLICY "Owners can read own media files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'memories-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners can upload own media files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'memories-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners can update own media files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'memories-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners can delete own media files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'memories-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can manage all memories media"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'memories-media'
    AND public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    bucket_id = 'memories-media'
    AND public.has_role(auth.uid(), 'admin')
  );
