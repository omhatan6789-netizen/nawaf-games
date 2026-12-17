# إضافة لعبة البلنتيات إلى مشروع nawaf-games

هذه الحزمة مخصصة للاندماج المباشر داخل مشروع **`nawaf-games`** (`https://github.com/omhatan6789-netizen/nawaf-games`) وتعتمد على نفس المكتبات الموجودة في المشروع (`@resvg/resvg-js`, `ffmpeg-static`, `grammy`, `pg`, `tsx`).

## المميزات الأساسية
1. **صور ثابتة عالية الدقة أثناء اللعب:**
   - جميع ركلات اللعب والتصدي والأهداف تُولّد وتُرسل فوراً كصور PNG عالية الدقة عبر `@resvg/resvg-js` تلقائياً بدون الحاجة لإضافة ملفات يدوياً.
2. **فيديو احتفال الفوز (MP4):**
   - عند فوز أي فريق (الأحمر أو الأزرق)، يولّد البوت فيديو MP4 يظهر فيه لاعبو الفريق الفائز بأسمائهم وأرقامهم وهم ممسكون بأكتاف بعضهم وينطون احتفالاً بالكأس باستخدام `ffmpeg-static` ويُرسل مباشرة داخل تيليجرام.

## طريقة الربط في `src/bot.js` داخل `nawaf-games`
```js
import { handlePenaltyMessage, handlePenaltyCallback } from "../telegram-bot/bot.ts";

// بجانب handlers الأزرار في src/bot.js:
bot.callbackQuery(/^penalty:/, async (ctx) => {
  if (!(await handlePenaltyCallback(ctx))) await ctx.answerCallbackQuery();
});

// داخل bot.on("message") بعد ألعاب القروب مثل handleWordRaceMessage:
if (await handlePenaltyMessage(ctx)) return;
```
