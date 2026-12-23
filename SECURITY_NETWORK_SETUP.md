# حماية الشبكة: خطوات Vercel وCloudflare

آخر فحص: 2026-12-23. ده وضع الموقع وقتها:

| الحاجة | الوضع |
|---|---|
| الدومين الشغال | `levelx-team.vercel.app` بس |
| `levelxeg.com` | الـ DNS بتاعه عند **Vercel** (`ns1/ns2.vercel-dns.com`)، بس **مش مربوط بالمشروع** وبيرجّع 404 |
| Cloudflare | **مش مستخدم** |
| خطة Vercel | **Hobby** |

## القرار الأول: محتاج Cloudflare؟

**الترشيح: لأ. اربط `levelxeg.com` بـ Vercel مباشرة، واستخدم Vercel Firewall.** (الجزء أ)

- Vercel نفسها بترشّح إن الزوار يوصلوا لها مباشرة من غير proxy.
- ميزة Bot Protection في Vercel **ما بتشتغلش** ورا Cloudflare، وممكن تطلّع اختبار تحقق متكرر لعملاء حقيقيين.
- الـ DNS عند Vercel أصلًا، فالنقل لـ Cloudflare معناه نقل سجلات الإيميل كمان (Zoho وResend).

الكود جاهز للحالتين. لو قررت تستخدم Cloudflare، امشي على الجزء ب.

---

## الجزء أ: Vercel (الترشيح)

### 1. الخطة: Pro قبل ما تبيع
- [ ] شروط Vercel بتقول إن Hobby للاستخدام الشخصي أو غير التجاري بس. المتجر تجاري، فممكن يتوقف.
- [ ] من غير Pro مفيش Spend Management.

### 2. ربط الدومين
- [ ] المشروع `levelx-team` ← **Settings** ← **Domains** ← أضف `levelxeg.com` و`www.levelxeg.com`.
- [ ] في Supabase ← **Authentication** ← **URL Configuration**: حدّث **Site URL**، وأضف الدومين الجديد في **Redirect URLs**. من غير ده روابط التأكيد و"نسيت كلمة المرور" ممكن تفتح على الدومين القديم.
- [ ] جرّب التسجيل والدخول وأوردر واحد على الدومين الجديد.
- [ ] بعدها بس: من **Domains** ← **Edit** على `levelx-team.vercel.app` ← **Redirect to** ← الدومين الجديد.

### 3. قاعدة Rate Limit
في Hobby مسموح بقاعدة Rate Limit **واحدة** (من 3 قواعد مخصصة)، فالقاعدة دي بتغطي الكل.

- [ ] المشروع ← **Firewall** ← **Configure** ← **+ New Rule**
- [ ] الاسم: `Public endpoints`
- [ ] الشروط، وبين المجموعتين **OR**:
  - مجموعة 1: **Request Path** — *Starts with* — `/api/`، **و** **Request Path** — *Does not start with* — `/api/webhooks/`
  - مجموعة 2: **Request Path** — *Ends with* — `/login`، **و** **Method** — *Equals* — `POST`
- [ ] **Then**: *Rate Limit*، *Fixed Window*، ‏60 ثانية، ‏60 طلب، المفتاح **IP**.
- [ ] ابدأ بـ **Log** يوم أو اتنين، وبعدها حوّلها لـ **Too Many Requests (429)**.
- [ ] احفظ واعمل **Publish**.

> **ليه مش `/api/auth/*` و`/checkout`؟** لأن الدخول والتسجيل بيتبعتوا POST على `/ar/login` و`/en/login`، والأوردر بيتبعت على `/api/orders`. قاعدة على `/api/auth/*` و`/checkout` مش هتحمي أي واحد فيهم.

الحد هنا (60) أعلى من حدود الكود (5 و10) عن قصد. ده بيوقف الإغراق قبل ما يوصل للسيرفر، والكود هو الحد الدقيق.

### 4. Bot Protection
- [ ] **Firewall** ← قواعد البوتات ← **Bot Protection** ← **Log**.
- [ ] راجع النتايج كام يوم. لو مفيش عملاء حقيقيين ظاهرين، حوّلها لـ **Challenge**.
- [ ] قبل تشغيل Paymob أو Bosta: أضف قاعدة **Bypass** لمسار `/api/webhooks/`، وواحدة لـ `/api/revalidate` لو n8n رجع.

### 5. Attack Mode (وقت الهجوم بس)
- المكان: المشروع ← **Firewall** ← قايمة **⋯** فوق على اليمين ← **Enable Attack Mode** ← ساعة أو 6 أو 24.
- متاح مجانًا في كل الخطط وبيقفل لوحده. **ما تسيبهوش شغال**، لأن كل زائر هيعدّي على اختبار تحقق.

### 6. Spend Management (في Pro بس)
- [ ] **Settings** بتاعة الفريق ← **Billing** ← **Spend Management** ← حدد المبلغ.
- [ ] شغّل **Pause production deployments**. من غيرها المبلغ بيبعت تنبيه بس ومش بيوقف الصرف.
- [ ] حط المبلغ أقل من أقصى حد تتحمله، لأن الفحص كل كام دقيقة مش لحظي.
- ⚠️ لما الحد يتوصل **المتجر كله بيقف** لحد ما ترجّعه بنفسك.
- في Hobby مفيش فاتورة استهلاك: لو عدّيت الحدود، الميزة ممكن تقف لحد 30 يوم.

---

## الجزء ب: لو قررت تستخدم Cloudflare

### 1. قبل النقل
- [ ] اعمل خطوة "ربط الدومين" من الجزء أ الأول، واتأكد إن `https://levelxeg.com` شغال.
- [ ] انقل **كل** سجلات DNS من Vercel لـ Cloudflare قبل تغيير الـ nameservers، خصوصًا **MX بتاعة Zoho** وسجلات Resend (‏`send` وDKIM وSPF). لو سجل نقص، الإيميلات هتقف.

### 2. الإعدادات

| المكان | الإعداد |
|---|---|
| **DNS** ← **Records** | `levelxeg.com` و`www`: **Proxied** (سحابة برتقالي). سجلات الإيميل: **DNS only** |
| **SSL/TLS** ← **Overview** | **Full (strict)**. ‏`Flexible` بيعمل redirect لا نهائي مع Vercel |
| **Caching** | ما تعملش قاعدة Cache Everything، عشان ما يتعرضش سعر قديم أو صفحة عميل لغيره |
| **Managed Rules** | في Free، مجموعة Free Managed Ruleset شغالة تلقائي. المجموعة الكاملة من Pro |

- [ ] سيب المسارات دي توصل لـ Vercel من غير redirect أو cache أو challenge، لأن شهادة HTTPS بتعتمد عليها: `/.well-known/acme-challenge/*` و`/.well-known/vercel/*`.

### 3. Bot Fight Mode
- المكان: **Security Settings** ← فلتر **Bot traffic** ← **Bot fight mode**.
- ⚠️ في Free **مفيش أي طريقة تستثني مسار منه**، ولا حتى بقاعدة Skip. ممكن يوقف webhooks بتاعة Paymob وBosta، فالدفع يتم والأوردر ما يتأكدش.
- [ ] شغّله دلوقتي لو حابب، و**اقفله قبل تشغيل Paymob أو Bosta**، أو اشترك في Pro واستخدم Super Bot Fight Mode مع قاعدة Skip لـ `/api/webhooks/`.
- [ ] سيب Bot Protection بتاع Vercel مقفول طول ما Cloudflare قدامه.

### 4. قاعدة Rate Limiting
في Free: قاعدة **واحدة**، والمدة 10 ثواني بس، والفلترة بالمسار بس.

- [ ] **Security rules** ← **Create rule** ← **Rate limiting rules** ← **Edit expression**:

```
(starts_with(http.request.uri.path, "/api/") and not starts_with(http.request.uri.path, "/api/webhooks/")) or ends_with(http.request.uri.path, "/login")
```

- [ ] ‏20 طلب، **10 seconds**، **Block**، ‏10 ثواني.

### 5. منع تخطي Cloudflare
أي حد يعرف `levelx-team.vercel.app` يقدر يتخطى Cloudflare.
- [ ] الأساس: اعمل redirect من `levelx-team.vercel.app` للدومين الجديد (الجزء أ، خطوة 2).
- ده مش قفل كامل، لأن عناوين Vercel معروفة وممكن حد يبعت لها مباشرة. ساعتها حدود الكود لسه شغالة، لأنها ما بتصدقش `cf-connecting-ip` إلا لو الاتصال جاي فعلًا من سيرفرات Cloudflare.

---

## HSTS قبل ما تربط الدومين
الموقع بيبعت `max-age=63072000; includeSubDomains; preload`. معناها إن المتصفح هيرفض **أي** subdomain من `levelxeg.com` مش شغال بـ HTTPS، لمدة سنتين.

- [ ] لو عندك subdomain على خدمة تانية (زي بريد Zoho على `mail.`)، اتأكد إنه بيفتح بـ `https://`.
- [ ] **ما تسجلش** في hstspreload.org غير لما تكون متأكد. الخروج منها بياخد شهور.

## اللي الكود بيعمله
| الملف | الدور |
|---|---|
| `lib/get-client-ip.ts` | الـ IP الحقيقي للزائر، بـ Cloudflare أو من غيره |
| `lib/rate-limit.ts` | حدود الطلبات |
| `proxy.ts` | بيرفض أدوات الهجوم المعروفة والطلبات من غير user agent على `/api/*`، ما عدا `/api/revalidate` و`/api/webhooks/*` |
| `next.config.ts` | الـ security headers |

أي webhook جديد لازم يتحط تحت `/api/webhooks/` ويتحقق من التوقيع بنفسه.
