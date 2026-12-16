# إيميلات الطلب الجديد

أول ما عميل يسجّل طلب، قاعدة البيانات بتنادي الـ function دي، وهي بتبعت إيميلين:

| لمين | على فين | فيه إيه |
|---|---|---|
| المتجر | `orders@levelxeg.com` | كل بيانات الطلب والعميل |
| العميل | الإيميل اللي كتبه في الطلب (لو كتب) | رقم الطلب والمنتجات والإجمالي. لو رد، الرد يوصل `support@levelxeg.com` |

الاتنين بيتبعتوا من `orders@levelxeg.com`. نفس الإيميل بياخد 3 تأكيدات بالكتير في الساعة.

## الإعداد (مرة واحدة)

> اتعمل على المشروع الحقيقي يوم 2026-12-16. الخطوات هنا مرجع لو المشروع اتنقل أو اتعمل من جديد.

### 1. الدومين في Resend
1. سجّل في [resend.com](https://resend.com).
2. **Domains → Add Domain**، واكتب `levelxeg.com`.
3. دوس **Auto Configure** ووافق من حساب Vercel (الـ DNS بتاع الدومين هناك).
4. استنى لحد ما الحالة تبقى **Verified**.

السجلات دي بتتضاف على `send.levelxeg.com` و`resend._domainkey.levelxeg.com`، فإيميلات Zoho
بتفضل شغالة زي ما هي. ماتفعّلش **Receiving**: دي اللي بتحوّل الإيميلات الداخلة لـ Resend.

### 2. مفتاح Resend
1. في Resend: **API Keys → Create API Key**، الاسم `levelx-orders`، والصلاحية **Sending access**.
2. انسخ المفتاح (بيبدأ بـ `re_`). بيظهر مرة واحدة بس. ماتبعتوش في شات ولا تحطه في الكود.
3. في Supabase: **Edge Functions → Secrets**، ضيف `RESEND_API_KEY` وقيمته المفتاح.

### 3. التشغيل
1. نشر الـ function `new-order-alert` مع إيقاف **Verify JWT** (متظبطة في `supabase/config.toml`).
2. تطبيق `supabase/migrations/0014_new_order_alert.sql`.
3. إضافة العنوان من **SQL Editor**. قبل الخطوة دي مفيش حاجة بتتبعت:

```sql
select vault.create_secret('https://xeylyyfmcucphggqwxdv.supabase.co/functions/v1/new-order-alert', 'new_order_alert_url');
```

## تغيير العناوين
من **Edge Functions → Secrets**، من غير نشر جديد: `ALERT_EMAIL` لإيميل المتجر، و`ALERT_FROM`
للمرسل (زي `LevelX <orders@levelxeg.com>`، ولازم يكون على دومين متأكد في Resend).

## لو الإيميل ماوصلش
الطلب نفسه متسجّل في كل الأحوال، وهتلاقيه في صفحة الطلبات في الداشبورد. السبب بيظهر في:
- **Edge Functions → new-order-alert → Logs**: مشكلة في Resend، أو إعداد ناقص، أو إيميل وصل حده.
- **Logs → Postgres**، وابحث عن `new order alert not sent`: القاعدة ماقدرتش تنادي الـ function.

حساب Resend المجاني بيبعت 100 إيميل في اليوم، يعني حوالي 50 طلب. إيميل المتجر بيتبعت الأول.
