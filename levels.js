import core from './core-levels.js';
import advanced from './advanced-levels.js';
import {deck} from './supplement.js';
const lookup = k => core.get(k) || advanced.get(k);
export function levelOf(text) {
  const key=text.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ');
  if(deck.has(key))return {level:deck.get(key).level,estimated:true};
  const hit=lookup(key);
  if(hit)return {level:hit,estimated:false};
  const variants = [key.replace(/ies$/,'y'),key.replace(/s$/,''),key.replace(/es$/,''),key.replace(/(?:ing|ed)$/,''),key.replace(/(?:ing|ed)$/,'e'),key.replace(/(.)\1(?:ing|ed)$/,'$1')];
  const root=variants.map(lookup).find(Boolean);
  if(root)return {level:root,estimated:true};
  const parts=key.split(/[ -]+/);
  const known=parts.every(p=>lookup(p));
  return {level:known?'B3':key.length<=5?'B1':key.length>=13?'C2':'C1',estimated:true};
}
