import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getRankLevel } from '../ranks.js';
import { getBigGame, lockBigGame, unlockBigGame } from './big-game-lock.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const words = JSON.parse(fs.readFileSync(path.join(dir, 'assets', 'quran-words.json'), 'utf8'));
const games = new Map();
const TARGET = 10, NEXT_MS = 4000, ROUND_MS = 60000;
const shuffle = a => { const x=[...a]; for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];} return x; };
const normalize = s => String(s||'').normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
const nameOf = u => [u?.first_name,u?.last_name].filter(Boolean).join(' ').trim() || (u?.username ? '@'+u.username : 'لاعب');
const admin = async (uid,cid) => Number(await getRankLevel(uid,cid)) >= 2;
function stopTimers(g){clearTimeout(g.roundTimer);clearTimeout(g.nextTimer);g.roundTimer=g.nextTimer=null;}
function markup(g){return {inline_keyboard:[0,1,2].map(r=>g.options.slice(r*2,r*2+2).map((word,i)=>{const n=r*2+i,c=g.claims[n];return {text:c?(c.ok?'🟢 ':'🔴 ')+word+' • '+c.name:word,callback_data:`qw:${g.token}:${n}`};}))};}
function scores(g,final=false){const a=[...g.scores.values()].sort((x,y)=>y.score-x.score);return (final?'🏁 النتائج النهائية':'📊 نتائج لعبة تفسير')+'\n\n'+(a.length?a.map((p,i)=>`${i+1}. ${p.name} — ${p.score}/10`).join('\n'):'لا توجد نقاط مسجلة حتى الآن.');}
function choose(g){let a=words.filter(w=>!g.used.has(w.id));if(!a.length){g.used.clear();a=words;}const w=a[Math.floor(Math.random()*a.length)];g.used.add(w.id);const distractors=Array.isArray(w.distractors)?w.distractors.slice(0,5):[];return {...w,distractors};}
export function createQuranGame(bot){
 const send=async(cid,text,reply_markup)=>bot.api.sendMessage(cid,text,reply_markup?{reply_markup}:{});
 const edit=async(g)=>{try{await bot.api.editMessageReplyMarkup(g.chatId,g.messageId,{reply_markup:markup(g)});}catch{}};
 async function next(g,editText=false){if(!g.active)return;stopTimers(g);const w=choose(g);g.word=w;g.options=shuffle([w.word,...w.distractors]);g.correct=g.options.indexOf(w.word);g.claims=Array(6).fill(null);g.attempted.clear();g.token=String(++g.seq);const text='📖 معنى كلمة قرآنية:\n\n'+w.meaning;let sent;
  if(editText&&g.messageId){try{await bot.api.editMessageText(g.chatId,g.messageId,text,{reply_markup:markup(g)});sent={message_id:g.messageId};}catch{sent=null;}}
  if(!sent)sent=await send(g.chatId,text,markup(g));g.messageId=sent?.message_id||g.messageId;
  const token=g.token;g.roundTimer=setTimeout(async()=>{if(!g.active||g.token!==token)return;g.locked=true;g.claims[g.correct]={ok:true,name:'انتهى الوقت'};await edit(g);g.nextTimer=setTimeout(()=>void next(g,true),NEXT_MS);},ROUND_MS);g.roundTimer.unref?.();
 }
 async function finish(g,winner=null,manual=false){if(!g.active)return;g.active=false;stopTimers(g);unlockBigGame(g.chatId,'quran');if(g.messageId){try{await bot.api.editMessageReplyMarkup(g.chatId,g.messageId,{reply_markup:{inline_keyboard:[[{text:manual?'🛑 تم إيقاف اللعبة':'🏆 الفائز: '+winner,callback_data:'qw:done'}]]}});}catch{}}if(manual)await send(g.chatId,'🛑 أنهى المشرف لعبة تفسير.\n\n'+scores(g,true));else await send(g.chatId,'🏆 انتهت لعبة تفسير!\nالفائز: '+winner+'\n\n'+scores(g,true));}
 async function message(ctx){const cid=ctx.chat?.id,uid=ctx.from?.id,t=ctx.message?.text?.trim();if(!cid||!uid||!t||!['group','supergroup'].includes(ctx.chat.type))return false;let g=games.get(cid);const cmd=t.replace(/\\s+/g,' ').replace(/@\\S+$/,'');
  if(['تفسير','القرآن','القران','معاني القرآن','معاني القران','كلمات القرآن','كلمات القران','/quran'].includes(cmd)){if(!await admin(uid,cid)){await ctx.reply('❌ بدء لعبة تفسير للمشرفين فقط.');return true;}const lock=getBigGame(cid);if(lock&&lock.key!=='quran'){await ctx.reply(`⚠️ توجد ${lock.name||'لعبة جماعية'} شغالة في هذا القروب.`);return true;}if(g?.active){g.active=false;stopTimers(g);unlockBigGame(cid,'quran');}if(!lockBigGame(cid,'quran','لعبة تفسير')){await ctx.reply('⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.');return true;}g={chatId:cid,active:true,locked:false,seq:0,token:'0',messageId:null,used:new Set(),scores:new Map(),attempted:new Set(),roundTimer:null,nextTimer:null};games.set(cid,g);await ctx.reply('📖 بدأت لعبة تفسير!\n🎯 أول لاعب يصل إلى 10 نقاط يفوز.');await next(g);return true;}
  if(!g?.active)return false;
  if(['النتائج','النتايج','النقاط'].includes(t)){await ctx.reply(scores(g));return true;}
  if(t==='تخطي'||t==='التالي'){if(!g.locked){g.locked=true;stopTimers(g);g.claims[g.correct]={ok:true,name:'تم التخطي'};await edit(g);g.nextTimer=setTimeout(()=>void next(g,true),NEXT_MS);}return true;}
  if(['ايقاف','انهاء','ايقاف القرآن','ايقاف القران','/stop_quran'].includes(cmd)){if(!await admin(uid,cid)){await ctx.reply('❌ إنهاء لعبة تفسير للمشرفين فقط.');return true;}await finish(g,null,true);return true;}
  return false;
 }
 async function callback(ctx){const q=ctx.callbackQuery,d=q?.data||'';if(!d.startsWith('qw:'))return false;if(d==='qw:done'){await ctx.answerCallbackQuery({text:'انتهت اللعبة بالفعل ⏳'});return true;}const cid=q.message?.chat?.id,g=games.get(cid);const parts=d.split(':');if(parts.length!==3||!g?.active||g.locked||parts[1]!==g.token){await ctx.answerCallbackQuery({text:'انتهت الجولة، انتظر السؤال التالي ⏳'});return true;}const i=Number(parts[2]),uid=String(q.from.id),name=nameOf(q.from);if(!Number.isInteger(i)||i<0||i>=6)return false;if(g.claims[i]){await ctx.answerCallbackQuery({text:'هذا الخيار تم اختياره بالفعل.'});return true;}if(g.attempted.has(uid)){await ctx.answerCallbackQuery({text:'لك محاولة واحدة في كل سؤال.'});return true;}g.attempted.add(uid);await ctx.answerCallbackQuery();if(i!==g.correct){g.claims[i]={ok:false,name};await edit(g);if(g.claims.filter(c=>c&&!c.ok).length>=5){g.locked=true;stopTimers(g);g.claims[g.correct]={ok:true,name:'الإجابة الصحيحة'};await edit(g);g.nextTimer=setTimeout(()=>void next(g,true),NEXT_MS);}return true;}g.locked=true;stopTimers(g);g.claims[i]={ok:true,name};const p=g.scores.get(uid)||{name,score:0};p.name=name;p.score++;g.scores.set(uid,p);await edit(g);if(p.score>=TARGET){g.nextTimer=setTimeout(()=>void finish(g,name),NEXT_MS);}else g.nextTimer=setTimeout(()=>void next(g,true),NEXT_MS);return true;}
 return {handleMessage:message,handleCallback:callback,wordsCount:words.length};
}
