# Telegram Inline UNO Bot

إضافة مستقلة لبوت أونو (UNO) بنظام **Inline** داخل قروبات تيليجرام، مزوّدة بـ **114 صورة PNG** جاهزة:

- **`images/classic/`** (54 بطاقة ملونة)
- **`images/classic_lowsat/`** (54 بطاقة رمادية للأوراق غير القابلة للعب في الـ Inline)
- **`images/options/`** (6 أيقونات لعب: `option_draw2.png`، `option_pass2.png`، `option_bluff.png`، `option_info.png`، `option_draw.png`، `option_pass.png`)

## الدمج داخل بوتك نفسه (`nawaf-games` — بدون بوت ثاني)

1. فك ضغط `telegram-uno-addon.zip` وضع مجلد `telegram-uno-addon/` في جذر مشروعك `nawaf-games`.
2. لرفع حزمة الملصقات **`Nawaf Uno`** (114 صورة) بحسابك `8453977662` مرة واحدة باستخدام نفس `BOT_TOKEN` الموجود في `.env` أو Render:
   ```bash
   cd telegram-uno-addon
   npm run setup-stickers
   ```
   سيُحفظ `stickerIds.json` داخل `telegram-uno-addon/` (ارفعه مع المشروع إذا كنت تستخدم Render).
3. أضف هذه الأسطر فقط داخل **`src/bot.js`** في مشروع `nawaf-games`:

```js
// أعلى الملف مع الاستيرادات
import {
  handleUnoStartCommand,
  handleUnoMessage,
  handleUnoCallback,
  handleUnoInlineQuery,
  handleUnoChosenInlineResult,
} from "../telegram-uno-addon/unoPlugin.js";

// بدّل سطري inline_query و chosen_inline_result إلى:
bot.on("inline_query", async (ctx) => {
  if (await handleUnoInlineQuery(ctx)) return;
  return handleInlineGamesQuery(ctx, quranGame);
});
bot.on("chosen_inline_result", async (ctx) => {
  if (await handleUnoChosenInlineResult(ctx)) return;
  return handleInlineGameChosen(ctx, quranGame);
});

// مع أوامر callbackQuery:
bot.callbackQuery(/^uno_/, handleUnoCallback);

// داخل bot.command("start", ...) كأول سطر:
if (await handleUnoStartCommand(ctx)) return;

// داخل bot.on("message", ...) بعد clearStartEditorSessionForCommand(ctx):
if (await handleUnoMessage(ctx)) return;
```

> فعّل **`/setinline`** و **`/setinlinefeedback`** (100%) من `@BotFather` لبوتك نفسه حتى تعمل الأوراق والملصقات مباشرة داخل القروب.

## التشغيل المستقل (اختياري)

```bash
# يقرأ BOT_TOKEN تلقائيًا من متغيرات البيئة أو .env أو ../.env
npm run setup-stickers
npm start
```

## الأوامر المتاحة

| الأمر | الوصف |
|---|---|
| `/new` | إنشاء لعبة جديدة (الافتراضي: English مع زر التبديل للعربية قبل البدء) |
| `/join` | الانضمام إلى اللوبي |
| `/start` | بدء اللعبة (7 أوراق لكل لاعب) |
| `/mode` | تغيير الوضع: `Classic` · `Sanic (fast)` · `Wild` · `Text` |
| `/lang en` / `/lang ar` | تغيير اللغة قبل بدء الجولة |
| `/open` / `/close` | فتح أو إغلاق اللوبي |
| `/skip` | تخطي اللاعب الحالي |
| `/leave` | مغادرة اللعبة |
| `/kill` | إنهاء اللعبة الحالية |
| `/stickers` | إرسال رابط حزمة الملصقات |
| `/notify_me` | تنبيهك عند بدء لعبة جديدة |

## قواعد اللعب

- لا يمكن إنهاء اللعبة بورقة خاصة (`colorchooser` أو `draw_four`).
- لا يمكن لعب `colorchooser` أو `draw_four` فوق ورقة خاصة أخرى.
- عند السحب العادي (1 ورقة) تبقى في دورك لتلعبها أو تضغط أيقونة `Pass`.
- **مؤقت الطور السريع (`Sanic mode`):** يبدأ تلقائيًا لكل دور (افتراضيًا `60` ثانية، ويقل بـ `20` ثانية مع كل تأخير حتى الاستبعاد). يمكن ضبطه عبر متغيرات البيئة: `FAST_TURN_SECONDS`، `FAST_TIME_REDUCTION`، `MIN_FAST_SECONDS`.
- **`CALL BLUFF`:** يُمنع لعب `+4` إذا كان في يدك ورقة من نفس اللون السابق على الطاولة؛ عند التحدي:
  - لو كان لديك نفس اللون: تسحب أنت **4 أوراق**.
  - لو لم يكن لديك نفس اللون: يسحب المتحدي **6 أوراق**.
