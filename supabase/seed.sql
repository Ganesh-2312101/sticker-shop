-- Optional Initial Seed Data for a New Shop
-- Replace :shop_id with your actual shop UUID from public.shops

-- Example:
-- INSERT INTO public.shops (id, shop_name, phone, address)
-- VALUES ('00000000-0000-0000-0000-000000000001', 'Sri Murugan Sticker Shop', '+91 9876543210', 'Main Road, Tamil Nadu');

DO $$
DECLARE
  v_shop_id UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
  INSERT INTO public.shops (id, shop_name, phone, address)
  VALUES (v_shop_id, 'Selvan Stickers', '+91 9876543210', 'Main Road, Tamil Nadu')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.shop_settings (shop_id)
  VALUES (v_shop_id)
  ON CONFLICT (shop_id) DO NOTHING;

  INSERT INTO public.vehicle_types (shop_id, name_en, name_ta, icon, sort_order) VALUES
    (v_shop_id, 'Bike', 'பைக்', 'bike', 1),
    (v_shop_id, 'Car', 'கார்', 'car', 2),
    (v_shop_id, 'Auto', 'ஆட்டோ', 'auto', 3),
    (v_shop_id, 'Van', 'வேன்', 'van', 4),
    (v_shop_id, 'Truck', 'லாரி', 'truck', 5),
    (v_shop_id, 'Bus', 'பஸ்', 'bus', 6),
    (v_shop_id, 'Others', 'மற்றவை', 'others', 7);

  INSERT INTO public.service_types (shop_id, name_en, name_ta, default_price) VALUES
    (v_shop_id, 'Name Sticker', 'பெயர் ஸ்டிக்கர்', 100),
    (v_shop_id, 'Design Sticker', 'டிசைன் ஸ்டிக்கர்', 150),
    (v_shop_id, 'Logo Sticker', 'லோகோ ஸ்டிக்கர்', 100),
    (v_shop_id, 'Vehicle Lettering', 'வாகன எழுத்து', 200),
    (v_shop_id, 'Reflective Sticker', 'பிரதிபலிப்பு ஸ்டிக்கர்', 150),
    (v_shop_id, 'Vinyl Sticker', 'வினைல் ஸ்டிக்கர்', 250),
    (v_shop_id, 'Sticker Replacement', 'ஸ்டிக்கர் மாற்றம்', 100),
    (v_shop_id, 'Sticker Installation', 'ஸ்டிக்கர் ஒட்டுதல்', 50),
    (v_shop_id, 'Other', 'மற்றவை', 100);

  INSERT INTO public.expense_categories (shop_id, name_en, name_ta, icon) VALUES
    (v_shop_id, 'Vinyl Sticker Rolls', 'வினைல் ரோல்', 'layers'),
    (v_shop_id, 'Reflective Materials', 'பிரதிபலிப்பு ஸ்டிக்கர்', 'sparkles'),
    (v_shop_id, 'Cutting Blades', 'கட்டிங் பிளேடு', 'scissors'),
    (v_shop_id, 'Transfer Tape', 'டிரான்ஸ்பர் டேப்', 'tape'),
    (v_shop_id, 'Printing Expenses', 'பிரிண்டிங் செலவு', 'printer'),
    (v_shop_id, 'Machine Maintenance', 'மெஷின் பராமரிப்பு', 'wrench'),
    (v_shop_id, 'Electricity', 'மின்சாரம்', 'zap'),
    (v_shop_id, 'Shop Rent', 'கடை வாடகை', 'home'),
    (v_shop_id, 'Employee Salary', 'சம்பளம்', 'users'),
    (v_shop_id, 'Transportation', 'போக்குவரத்து', 'truck'),
    (v_shop_id, 'Tools & Equipment', 'கருவிகள்', 'hammer'),
    (v_shop_id, 'Internet Charges', 'இணைய கட்டணம்', 'wifi'),
    (v_shop_id, 'Other Expenses', 'மற்ற செலவுகள்', 'receipt');
END $$;
