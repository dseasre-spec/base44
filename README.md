# 🚖 تكسي العراق - React Native / Expo

تطبيق حجز تاكسي مبني على **Expo + React Native** متصل بـ **Supabase** كـ Backend.

---

## 📁 هيكل المشروع

```
taxi-iraq/
├── app/
│   ├── _layout.jsx              ← Root layout
│   └── (tabs)/
│       ├── _layout.jsx          ← Bottom navigation
│       ├── index.jsx            ← شاشة الخريطة + الحجز
│       └── history.jsx          ← سجل الرحلات
├── components/
│   ├── LocationInput.jsx        ← بحث العناوين
│   ├── VehicleSelector.jsx      ← اختيار نوع السيارة
│   └── TripCard.jsx             ← بطاقة الرحلة
├── lib/
│   └── supabase.js              ← Supabase client + CRUD
├── services/
│   └── nominatim.js             ← Geocoding API
├── utils/
│   └── helpers.js               ← المسافة + الأسعار
└── constants/
    └── theme.js                 ← ألوان + خطوط + ظلال
```

---

## 🚀 خطوات التشغيل

### 1. تثبيت الحزم
```bash
cd taxi-iraq
npm install
```

### 2. إنشاء جدول Supabase
افتح **Supabase Dashboard → SQL Editor** وشغّل:

```sql
create table trips (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  pickup_address text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  dropoff_address text not null,
  dropoff_lat double precision not null,
  dropoff_lng double precision not null,
  status text default 'pending'
    check (status in ('pending','accepted','in_progress','completed','cancelled')),
  estimated_price numeric,
  distance_km numeric,
  vehicle_type text default 'economy'
    check (vehicle_type in ('economy','comfort','premium')),
  notes text,
  created_by text
);

alter table trips enable row level security;

create policy "allow all" on trips
  for all using (true) with check (true);
```

### 3. تشغيل التطبيق
```bash
npx expo start
```
ثم افتح Expo Go على جهازك وامسح QR Code.

---

## ⚙️ المتغيرات (app.json)

المتغيرات موجودة في `app.json` تحت `extra`:
```json
"extra": {
  "supabaseUrl": "https://ubbtouwgccbqowddlgft.supabase.co",
  "supabaseAnonKey": "eyJ..."
}
```

---

## 📱 الميزات

| الميزة | الوصف |
|---|---|
| 🗺️ خريطة OSM | CartoDB Positron (فاتحة نظيفة) |
| 📍 الموقع الحالي | expo-location تلقائي |
| 🔍 بحث عناوين | Nominatim API بالعربية |
| 🖱️ اختيار من الخريطة | نقر مباشر على الخريطة |
| 💰 حساب الأسعار | Haversine + 3 فئات |
| 🗄️ Supabase | حفظ + جلب + تحديث فوري |
| 📋 سجل الرحلات | فلاتر + إحصائيات |
| ❌ إلغاء الرحلة | تحديث فوري |

---

## ⚠️ ملاحظات مهمة

1. **Google Maps على Android**: تحتاج `GOOGLE_MAPS_API_KEY` في `app.json`
2. **Nominatim**: حد 1 طلب/ثانية - للإنتاج استخدم سيرفر Nominatim خاص
3. **Realtime**: `subscribeToTrips()` موجودة في `lib/supabase.js` جاهزة للاستخدام
