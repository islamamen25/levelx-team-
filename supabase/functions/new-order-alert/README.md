# تنبيه الطلب الجديد

أول ما عميل يسجّل طلب، قاعدة البيانات بتنادي الـ function دي، وهي بتبعت إيميل فيه رقم
الطلب والاسم والموبايل والعنوان والمنتجات والإجمالي.

## الإعداد (مرة واحدة)

### 1. مفتاح Resend
1. سجّل في [resend.com](https://resend.com) **بالإيميل اللي عايز التنبيهات توصل عليه**.
   لحد ما الدومين يتأكد، Resend بيوصّل لإيميل الحساب ده بس.
2. من القائمة: **API Keys → Create API Key**.
3. الاسم `levelx-orders`، والصلاحية **Sending access**، وبعدها **Add**.
4. انسخ المفتاح (بيبدأ بـ `re_`). بيظهر مرة واحدة بس. ماتبعتوش في شات ولا تحطه في الكود.

### 2. كلمة السر بين القاعدة والـ function
في Supabase افتح **SQL Editor** وشغّل:

```sql
select vault.create_secret('https://xeylyyfmcucphggqwxdv.supabase.co/functions/v1/new-order-alert', 'new_order_alert_url');
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'new_order_alert_secret');
select decrypted_secret from vault.decrypted_secrets where name = 'new_order_alert_secret';
```

انسخ الناتج من آخر سطر، هتحتاجه في الخطوة الجاية.

### 3. إعدادات الـ function
في Supabase افتح **Edge Functions → Secrets** وضيف:

| الاسم | القيمة |
|---|---|
| `RESEND_API_KEY` | المفتاح من خطوة 1 |
| `ALERT_EMAIL` | إيميل حساب Resend |
| `ORDER_WEBHOOK_SECRET` | الناتج من خطوة 2 |

### 4. النشر
1. نشر الـ function `new-order-alert` مع إيقاف **Verify JWT** (متظبطة في `supabase/config.toml`).
2. تطبيق `supabase/migrations/0014_new_order_alert.sql`.

## بعد تأكيد الدومين في Resend
غيّر `ALERT_EMAIL` إلى `orders@levelxeg.com`، وضيف `ALERT_FROM` بقيمة زي
`LevelX <alerts@levelxeg.com>`. مفيش كود بيتغيّر ومفيش نشر جديد.

## لو الإيميل ماوصلش
الطلب نفسه متسجّل في كل الأحوال، وهتلاقيه في صفحة الطلبات في الداشبورد. السبب بيظهر في:
- **Edge Functions → new-order-alert → Logs**: مشكلة في Resend أو إعداد ناقص.
- **Logs → Postgres**، وابحث عن `new order alert not sent`: القاعدة ماقدرتش تنادي الـ function.
