-- Private Storage Bucket for Customer & Bill Photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-photos',
  'shop-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Shop members can upload photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'shop-photos'
  AND (storage.foldername(name))[1] = public.auth_shop_id()::text
);

CREATE POLICY "Shop members can view photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'shop-photos'
  AND (storage.foldername(name))[1] = public.auth_shop_id()::text
);

CREATE POLICY "Admins can delete photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'shop-photos'
  AND (storage.foldername(name))[1] = public.auth_shop_id()::text
  AND public.is_admin()
);
