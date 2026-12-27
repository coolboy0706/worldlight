import { isDue } from './srs.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const button = (text, onClick, cls) => { const b = el('button', cls, text); b.onclick = onClick; return b; };
const row = (...items) => { const d = el('div', 'actions'); d.append(...items); return d; };

async function send(msg) {
  $('error').textContent = '';
  const res = await chrome.runtime.sendMessage(msg);
  if (!res.ok) { $('error').textContent = res.error; throw new Error(res.error); }
  return res.data;
}
const speak = (text) => send({ type: 'speak', text }).catch(() => {});

const { words = {} } = await chrome.storage.local.get('words');
let queue = [];
let initialTotal = 0;
let practice = false; // 提前练习不改变复习计划
const graded = new Set(); // 一轮里每个词只按第一次的回答记进度

function start(all) {
  practice = all;
  graded.clear();
  queue = Object.keys(words).filter((k) => (all ? words[k].status === 'learning' : isDue(words[k])));
  initialTotal = queue.length;
  show();
}

// 原句里把目标词挖空
function blanked(w) {
  const escaped = w.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+');
  return (w.context || '').replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'), '______');
}

function show() {
  const completed = Math.max(0, initialTotal - queue.length);
  const percent = initialTotal ? Math.min(100, Math.round(completed / initialTotal * 100)) : 100;
  $('progress').textContent = `${completed} / ${initialTotal}`;
  $('progressFill').style.width = `${percent}%`;
  if (!queue.length) {
    const learning = Object.values(words).some((w) => w.status === 'learning');
    $('quiz').replaceChildren(el('p', '', '目前没有要复习的词。新收藏的词从第二天开始复习。'),
      ...(learning ? [row(button('提前练习全部生词', () => start(true)))] : []));
    return;
  }
  const key = queue[0];
  const w = words[key];
  const sentence = blanked(w);
  // 原句里找不到可挖空的词时，直接给单词让你回想意思
  const question = sentence.includes('______') ? sentence : w.text;
  $('quiz').replaceChildren(el('div', 'sentence', question), row(button('看答案', () => reveal(key), 'primary')));
  $('quiz').querySelector('button').focus();
}

function reveal(key) {
  const w = words[key];
  const answer = el('div');
  const showAi = () => answer.replaceChildren(WL_explanation(w.ai.answer));
  if (w.ai) showAi();
  else {
    answer.append(row(button('生成 AI 解释', async () => {
      answer.replaceChildren(el('p', 'hint', '正在解释…'));
      try {
        const text = await send({ type: 'explain', text: w.text, context: w.context });
        w.ai = { answer: text, context: w.context };
        await send({ type: 'setAi', key, ai: w.ai });
        showAi();
      } catch (e) { answer.replaceChildren(el('p', 'hint', e.message)); }
    })));
  }

  let grading = false;
  const mark = (result) => async () => {
    if (grading) return;
    grading = true;
    const buttons = [...$('quiz').querySelectorAll('.grade button')];
    buttons.forEach((b) => { b.disabled = true; });
    try {
      if (!practice && !graded.has(key)) await send({ type: 'grade', key, result });
      graded.add(key);
      queue.shift();
      if (result === 'again') queue.push(key); // 忘了的本轮再来一次
      show();
    } catch (e) {
      // 保存失败时保留当前题目，并恢复按钮，允许直接重试
      buttons.forEach((b) => { b.disabled = false; });
    } finally {
      grading = false;
    }
  };
  const grades = row(button('认识', mark('good'), 'primary'), button('模糊', mark('hard')), button('忘了', mark('again')));
  grades.classList.add('grade');

  $('quiz').replaceChildren(
    el('div', 'sentence', w.context || ''),
    el('h2', '', w.text),
    el('div', '', w.translation),
    row(button('读单词', () => speak(w.text)), ...(w.context ? [button('读整句', () => speak(w.context))] : [])),
    answer,
    grades,
  );
}

start(false);
