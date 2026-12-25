# فاهم

بيفهم المحاضرة، يشرحها بالمصري، ويمتحنك فيها. شغال بالكامل على جهازك.

## أول مرة

محتاج [Git](https://git-scm.com) و[Node.js LTS](https://nodejs.org) و[Docker Desktop](https://www.docker.com/products/docker-desktop). الأوامر من جوه فولدر `fahim`:

```bash
npm install
npm run setup
npm run doctor
```

## كل يوم

افتح Docker Desktop، وبعدها:

```bash
npm run dev
```

التطبيق على http://localhost:5173، و`Ctrl+C` بيوقفه.

## الأوامر

| الأمر | بيعمل إيه |
| --- | --- |
| `npm run setup` | يعمل ملف `.env` بباسورد جديد، ويركّب فحص الأسرار |
| `npm run doctor` | يفحص الجهاز ويقول الناقص |
| `npm run dev` | يشغّل الداتابيز والسيرفر والواجهة |
| `npm run dev:phone` | نفس `dev`، ومعاه رابط يفتح من الموبايل على نفس الـWi-Fi |
| `npm run db:stop` | يوقف الداتابيز. البيانات بتفضل محفوظة |
| `npm run check` | كل الفحوصات: lint والأنواع والاختبارات |

## الفولدرات

- `apps/web`: الواجهة (React).
- `apps/api`: السيرفر (Fastify). الوحيد اللي بيشوف الأسرار والداتابيز.
- `packages/ui`: الـDesign System. الألوان والخطوط في `theme.css`، والمعاينة على `/design`.
- `packages/contracts`: أشكال البيانات المشتركة بين الاتنين.
- `scripts`: أوامر المشروع.

الشاشات دلوقتي نماذج على بيانات تجريبية من `apps/web/src/samples`.

المستودع ده Public: `.env` والمحاضرات والبيانات ممنوع تترفع، وفيه فحص بيوقف أي commit فيه حاجة منهم.
