import { sentenceTranslation } from './context.js';
// 生图只在扩展页面中按需发起。不要把图片或凭据混入网页高亮、MCP 或导出数据。
export function imageEndpoint(base) {
  let url;
  try { url = new URL(base.trim()); } catch { throw new Error('请检查生图接口地址'); }
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:' || (local && url.protocol === 'http:'))) {
    throw new Error('生图请使用 HTTPS 或本机 HTTP 地址，不含账号和查询参数');
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/images\/generations$/, '') + '/images/generations';
  return url;
}

export function storyPrompt(plan) {
  return `Illustrate ONLY this approved scene, not another sense of the word. Preserve the action, its object, and the visible consequence. ${plan.scene}
Exclude: ${plan.avoid || 'irrelevant generic symbolism'}.
Hand-painted editorial miniature, expressive faces and natural gestures, correct anatomy, soft gouache texture, dusty blue, muted teal and a small warm ochre accent. Compact horizontal composition, silhouette readable at 180px. Entire subject visible. Isolated on true transparent negative space. No background panel, white outline, text, lettering, logos, numbers or watermark.`;
}

export const storyId = (key,w) => 'story:'+JSON.stringify([key,w.addedAt??null,w.context||'']);

async function compress(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 24000000) throw new Error('接口需返回 b64_json 图片（不超过 18 MB）');
  let bitmap;
  try {
    const bytes = Uint8Array.from(atob(encoded), ch=>ch.charCodeAt(0));
    bitmap = await createImageBitmap(new Blob([bytes]));
    const scale = Math.min(1,1100/bitmap.width,820/bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width*scale));
    canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const {width,height}=canvas;
    const pixels=ctx.getImageData(0,0,width,height).data;
    let left=width, top=height, right=-1, bottom=-1;
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      if(pixels[(y*width+x)*4+3]<38) continue;
      left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    if(right<left) throw new Error();
    const crop=document.createElement('canvas');
    crop.width=right-left+1; crop.height=bottom-top+1;
    crop.getContext('2d').drawImage(canvas,-left,-top);
    return crop.toDataURL('image/webp',.91);
  } catch { throw new Error('图片无法解码或为空，已保留原图'); }
  finally { bitmap?.close(); }
}

export async function generateStory(key,w) {
  const id=storyId(key,w);
  return navigator.locks.request(id,{ifAvailable:true},async lock=>{
    if(!lock) throw new Error('另一个页面正在生成该词的关联图');
    const {storyConfig:c}=await chrome.storage.local.get('storyConfig');
    if(!c?.key || !c.model) throw new Error('请先到设置 → 09 关联图，填写 API Key 并保存');
    const url=imageEndpoint(c.base);
    if(!await chrome.permissions.contains({origins:[`${url.protocol}//${url.hostname}/*`]})) throw new Error('请在设置中重新保存并授权生图接口');
    const zh=w.context ? await sentenceTranslation(key,w).catch(()=>null) : null;
    const reply=await chrome.runtime.sendMessage({type:'wordContext',key,context:w.context,scene:true,zh});
    if(!reply?.ok) throw new Error(reply?.error || '场景构思失败，未发起生图');
    const signal=AbortSignal.timeout(240000);
    let res;
    try {
      res=await fetch(url,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal,
        headers:{Authorization:`Bearer ${c.key}`,'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({model:c.model,prompt:storyPrompt(reply.data),size:'1536x1024',background:'transparent',output_format:'png',n:1})});
    } catch { throw new Error(signal.aborted?'生图超时，请先核对服务端记录':'无法连接生图接口，请检查地址、网络与权限'); }
    if(!res.ok) throw new Error(`生图失败（${res.status}）`+({401:'请检查 API Key',403:'请检查接口授权或访问限制',429:'请求受限，请稍后再试',400:'请检查模型与透明 PNG 参数'}[res.status]||''));
    const result=await res.json().catch(()=>null);
    const image=await compress(result?.data?.[0]?.b64_json);
    const {words}=await chrome.storage.local.get('words');
    if(!words?.[key] || storyId(key,words[key])!==id) throw new Error('词条已变更，未写入图片');
    await chrome.storage.local.set({[id]:image});
    return image;
  });
}
