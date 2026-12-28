import { dayKey, isDue, tally, total } from './srs.js';
import './lang.js';
import {levelOf} from './levels.js';
import {validQuiz} from './supplement.js';
const normalize = globalThis.WL_LANGS.en.normalize;
const clean = (v, max) => {
  if (typeof v !== 'string' || v.length > max || /[\x00-\x1f<>]/.test(v)) throw Error('字段格式或长度不正确');
  return v.trim();
};
export async function bookAction({name, args = {}}, add) {
  if (name === 'add_word') {
    const text = clean(args.word,80), translation = clean(args.translation,300), context = clean(args.context ?? '',600);
    const key = normalize(text);
    if (!/[a-z]/i.test(text) || !translation || !/^[\p{L}\p{M}\d '’./-]+$/u.test(text) || Object.hasOwn(Object.prototype,key)) throw Error('请提供英文单词或短语和中文释义');
    return add(key,{text,translation,context,url:'',phonetic:''});
  }
  const {words={},reviewLog={},studyToday} = await chrome.storage.local.get(['words','reviewLog','studyToday']);
  const date=dayKey(Date.now()), entries=Object.values(words);
  const recorded=studyToday?.date===date ? studyToday : {keys:[],count:0};
  const today=tally(reviewLog[date]);
  if (name==='stats') {
    const days = Number.isInteger(args.days) ? Math.min(31,Math.max(1,args.days)) : 7;
    const history=Array.from({length:days},(_,i)=>{
      const d=new Date(); d.setDate(d.getDate()-i); const day=dayKey(d), t=tally(reviewLog[day]);
      return {date:day,ratings:total(t),...t};
    });
    return {date,total:entries.length,learning:entries.filter(w=>w.status==='learning').length,mastered:entries.filter(w=>w.status==='mastered').length,due:entries.filter(isDue).length,addedToday:entries.filter(w=>dayKey(w.addedAt)===date).length,ratingsToday:total(today),uniqueReviewedToday:recorded.keys.length,partialUnique:total(today)!==recorded.count,history};
  }
  if(name!=='list_words') throw Error('不支持的操作');
  const q=normalize(clean(args.query??'',100)), filter=args.filter??'all', reviewed=new Set(recorded.keys);
  const limit=Number.isInteger(args.limit)?Math.min(50,Math.max(1,args.limit)):20;
  const offset=Number.isInteger(args.offset)?Math.max(0,args.offset):0;
  const list=Object.entries(words).filter(([key,w])=>{
    if(q && !key.includes(q) && !String(w.translation).toLowerCase().includes(q)) return false;
    switch(filter){
      case 'all':return true;
      case 'due':return isDue(w);
      case 'reviewed_today':return reviewed.has(key);
      case 'added_today':return dayKey(w.addedAt)===date;
      case 'weak':return tally(w.stats).again>0;
      default:return filter===w.status;
    }
  }).sort((a,b)=>filter==='weak'?tally(b[1].stats).again-tally(a[1].stats).again:b[1].addedAt-a[1].addedAt);
  return {matches:list.length,offset,items:list.slice(offset,offset+limit).map(([,w])=>({word:w.text.slice(0,200),translation:w.translation.slice(0,500),...levelOf(w.text),quizReady:validQuiz(w),status:w.status,added:dayKey(w.addedAt),due:isDue(w),stats:tally(w.stats),...(args.include_context === true && {context:typeof w.context === 'string' ? w.context : ''})}))};
}
export function connectBook(add) {
  let port, ready=false, retry;
  async function connect(){
    clearTimeout(retry);
    const {bookEnabled}=await chrome.storage.local.get('bookEnabled');
    if (!bookEnabled) {port?.disconnect();port=null;ready=false;return false;}
    if(port) return ready;
    const link=chrome.runtime.connectNative('com.worldlight.book'); port=link;
    link.onDisconnect.addListener(()=>{
      void chrome.runtime.lastError;
      if(port!==link)return;
      port=null;ready=false;retry=setTimeout(connect,15000);
    });
    link.onMessage.addListener(async msg=>{
      if(port!==link) return;
      if(msg.ready){ready=true;return;}
      let reply;
      try {
        if(!(await chrome.storage.local.get('bookEnabled')).bookEnabled) return;
        reply={id:msg.id,result:await bookAction(msg,add)};
      }catch(e){reply={id:msg.id,error:e.message};}
      if(port===link)link.postMessage(reply);
    });
    return ready;
  }
  chrome.runtime.onStartup.addListener(connect);
  chrome.runtime.onInstalled.addListener(connect);
  chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.bookEnabled)connect();});
  connect();
  return {bookReconnect:connect,bookStatus:()=>ready};
}
