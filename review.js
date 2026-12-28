import { STEPS, addResult, dayKey, isDue, tally, total } from './srs.js';
import {validQuiz} from './supplement.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const button = (text, onClick, cls) => { const b = el('button', cls, text); b.onclick = onClick; return b; };
const row = (...items) => { const d = el('div', 'actions'); d.append(...items); return d; };

// 顺序固定，颜色只和含义绑定
const KINDS = [['good', '认识'], ['hard', '模糊'], ['again', '忘了']];

async function send(msg) {
  $('error').textContent = '';
  const res = await chrome.runtime.sendMessage(msg);
  if (!res.ok) { $('error').textContent = res.error; throw new Error(res.error); }
  return res.data;
}
const speak = (text) => send({ type: 'speak', text }).catch(() => {});

let { words = {}, reviewLog = {} } = await chrome.storage.local.get(['words', 'reviewLog']);
let { reviewChoiceMode: choiceMode = true } = await chrome.storage.local.get('reviewChoiceMode');
let queue = [];
let initialTotal = 0;
let practice = false; // 提前练习不改变复习计划
let session = tally();
const graded = new Set(); // 一轮里每个词只按第一次的回答记进度

function start(all) {
  practice = all;
  graded.clear();
  session = tally();
  queue = Object.keys(words).filter((k) => (all ? words[k].status === 'learning' : isDue(words[k])));
  initialTotal = queue.length;
  if (choiceMode) chrome.runtime.sendMessage({ type: 'prepareQuizzes', keys: queue }).catch(() => {});
  show();
  renderStats();
}

const choiceToggle = $('choiceToggle');
function paintChoiceToggle() {
  choiceToggle.textContent = choiceMode ? '选择题：开' : '选择题：关';
  choiceToggle.setAttribute('aria-pressed', String(choiceMode));
}
choiceToggle.onclick = async () => {
  choiceMode = !choiceMode;
  await chrome.storage.local.set({ reviewChoiceMode: choiceMode });
  paintChoiceToggle();
  if (choiceMode) chrome.runtime.sendMessage({ type: 'prepareQuizzes', keys: queue }).catch(() => {});
  show();
};
paintChoiceToggle();

// ---------- 数据面板 ----------
const allTime = () => Object.values(reviewLog).map(tally).reduce((sum, t) => ({ good: sum.good + t.good, hard: sum.hard + t.hard, again: sum.again + t.again }), tally());

function stat(label, value, unit, cls) {
  const box = el('div', `stat ${cls || ''}`);
  const dd = el('dd', '', String(value));
  if (unit) dd.append(el('small', '', unit));
  box.append(el('dt', '', label), dd);
  return box;
}

const panel = (id, title, note) => {
  const head = el('div', 'panel-head');
  head.append(el('h2', '', title));
  if (note) head.append(el('span', '', note));
  $(id).replaceChildren(head);
  return $(id);
};

// 堆叠条：三段之间留缝
function bar(t, cls) {
  const box = el('div', cls);
  for (const [kind] of KINDS) {
    if (!t[kind]) continue;
    const part = el('i', kind);
    part.style.flexGrow = t[kind];
    box.append(part);
  }
  return box;
}

function renderRatio() {
  const t = allTime();
  const box = panel('ratio', '累计结果', total(t) ? `${total(t)} 次` : '');
  if (!total(t)) return box.append(el('p', 'hint', '还没有复习记录，从这次开始累计。'));
  const legend = el('ul', 'legend');
  for (const [kind, label] of KINDS) {
    const li = el('li');
    li.append(el('i', kind), el('span', '', label), el('b', '', String(t[kind])), el('small', '', `${Math.round(t[kind] / total(t) * 100)}%`));
    legend.append(li);
  }
  box.append(bar(t, 'ratio-bar'), legend);
}

function renderWeek() {
  const days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return { label: i === 6 ? '今天' : `${d.getMonth() + 1}/${d.getDate()}`, t: tally(reviewLog[dayKey(d)]) };
  });
  const max = Math.max(1, ...days.map((d) => total(d.t)));
  const box = panel('week', '近 7 天', `${days.reduce((n, d) => n + total(d.t), 0)} 次`);
  const chart = el('div', 'week-chart');
  for (const d of days) {
    const column = el('div', 'week-day');
    const tip = `${d.label}：${KINDS.map(([k, label]) => `${label} ${d.t[k]}`).join('，')}`;
    column.title = tip;
    column.tabIndex = 0;
    column.setAttribute('aria-label', tip);
    const plot = el('div', 'week-plot');
    const stack = bar(d.t, 'week-stack');
    stack.style.height = `${total(d.t) / max * 100}%`;
    plot.append(el('b', '', total(d.t) ? String(total(d.t)) : ''), stack);
    column.append(plot, el('span', '', d.label));
    chart.append(column);
  }
  box.append(chart);
}

function renderWeak() {
  const weak = Object.entries(words)
    .map(([key, w]) => ({ key, w, t: tally(w.stats) }))
    .filter(({ t }) => t.hard + t.again)
    .sort((a, b) => (b.t.again * 2 + b.t.hard) - (a.t.again * 2 + a.t.hard))
    .slice(0, 5);
  const box = panel('weak', '最容易忘');
  if (!weak.length) return box.append(el('p', 'hint', '点过“模糊”或“忘了”的词会排在这里。'));
  const list = el('ul', 'weak');
  for (const { key, w, t } of weak) {
    const li = el('li');
    li.style.setProperty('--tone', WL_tone(key));
    const copy = el('div', 'weak-copy');
    copy.append(el('strong', '', w.text || key), el('small', 'weak-translation', w.translation || '暂无中文释义'));
    li.append(copy, el('span', 'weak-count', [t.again && `忘了 ${t.again}`, t.hard && `模糊 ${t.hard}`].filter(Boolean).join(' · ')));
    list.append(li);
  }
  box.append(list);
}

function renderStats() {
  const list = Object.values(words);
  const t = allTime();
  $('stats').replaceChildren(
    stat('待复习', list.filter(isDue).length, '个', 'accent'),
    stat('今日已复习', total(tally(reviewLog[dayKey(Date.now())])), '次'),
    stat('未掌握', list.filter((w) => w.status === 'learning').length, '个'),
    stat('已掌握', list.filter((w) => w.status === 'mastered').length, '个'),
    stat('认识率', total(t) ? Math.round(t.good / total(t) * 100) : '—', total(t) ? '%' : ''),
  );
  renderRatio();
  renderWeek();
  renderWeak();
}

// ---------- 题目 ----------
// 把原句按目标词切开，单数下标是目标词
function split(w) {
  const escaped = w.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+');
  return (w.context || '').split(new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, 'iu'));
}
const sentence = (parts, blank) => {
  const box = el('p', 'sentence');
  parts.forEach((part, i) => box.append(i % 2 ? el('mark', blank ? 'blank' : '', blank ? '______' : part) : part));
  return box;
};

// 这个词的复习记录和记忆阶段
function history(w) {
  const t = tally(w.stats);
  const box = el('div', 'history');
  const chips = el('div', 'chips');
  chips.append(el('span', 'chip', total(t) ? `复习过 ${total(t)} 次` : '第一次复习'));
  for (const [kind, label] of KINDS) {
    if (!total(t)) break;
    const chip = el('span', 'chip');
    chip.append(el('i', kind), `${label} ${t[kind]}`);
    chips.append(chip);
  }
  const stage = w.status === 'mastered' ? STEPS.length : w.srs?.stage ?? 0;
  const steps = el('div', 'stages');
  steps.setAttribute('aria-label', `记忆阶段 ${stage} / ${STEPS.length}`);
  steps.title = '每认识一次前进一格，走完就算掌握';
  steps.append(el('span', '', '记忆阶段'), ...STEPS.map((_, i) => el('i', i < stage ? 'done' : '')));
  box.append(chips, steps);
  return box;
}

function progress() {
  const completed = Math.max(0, initialTotal - queue.length);
  $('progress').textContent = `${completed} / ${initialTotal}`;
  $('progressFill').style.width = `${initialTotal ? Math.round(completed / initialTotal * 100) : 100}%`;
}

function finished() {
  const box = el('div', 'summary');
  const learning = Object.values(words).some((w) => w.status === 'learning');
  if (total(session)) {
    box.append(el('h2', '', practice ? '练习完成' : '本轮完成'),
      el('p', '', KINDS.map(([k, label]) => `${label} ${session[k]}`).join(' · ')), bar(session, 'ratio-bar'));
  } else box.append(el('h2', '', '目前没有要复习的词'));
  box.append(el('p', 'hint', '新收藏的词从第二天开始复习。'));
  if (learning) box.append(row(button('提前练习全部生词', () => start(true))));
  return box;
}

function show() {
  queue = queue.filter((k) => Object.hasOwn(words, k)); // 别处删掉的词跳过
  progress();
  const quiz = $('quiz').parentElement;
  if (!queue.length) {
    quiz.style.removeProperty('--tone');
    $('quiz').replaceChildren(finished());
    return;
  }
  const key = queue[0];
  const w = words[key];
  quiz.style.setProperty('--tone', WL_tone(key));
  const parts = split(w);
  // 原句里找不到可挖空的词时，直接给单词让你回想意思
  const question = parts.length > 1 ? sentence(parts, true) : el('p', 'sentence word', w.text);
  const baseLabel = parts.length > 1 ? '空格里是哪个词？' : '这个词是什么意思？';
  if (choiceMode && validQuiz(w)) {
    // 有原句就考原句；收藏时没带句子的词才用内置题库的例句
    const prompt = parts.length > 1 ? '' : w.quiz.prompt;
    const label = el('div', 'question-label', prompt || parts.length > 1 ? '根据句意，选出空缺的词或短语' : '根据中文释义，选出对应的英文词或短语');
    const choiceQuestion = prompt ? sentence(prompt.split(/(______)/), true) : parts.length > 1 ? question : el('p', 'sentence word', w.translation || '这个词的中文释义');
    const choices = el('div', 'choice-list');
    const wrongNote = el('div', 'choice-feedback is-wrong');
    wrongNote.setAttribute('role', 'status');
    wrongNote.hidden = true;
    w.quiz.options.forEach((option, i) => {
      // 选错只标红、留在本题；选对了才显示详情
      const pick = button('', () => {
        if (option.word === w.quiz.correct) return reveal(key, { selected: option.word, correct: true }, { label, question: choiceQuestion });
        pick.classList.add('is-wrong');
        pick.disabled = true;
        wrongNote.textContent = '不正确，再选一次';
        wrongNote.hidden = false;
      }, 'choice-option');
      const copy = el('span', 'choice-copy');
      copy.append(el('b', '', option.word), el('small', '', option.meaning));
      pick.append(el('kbd', '', String(i + 1)), copy);
      choices.append(pick);
    });
    $('quiz').replaceChildren(history(w), label, choiceQuestion, choices, wrongNote);
    choices.querySelector('button')?.focus();
    return;
  }
  const label = el('div', 'question-label', choiceMode ? '选择题选项未准备好，暂用回忆模式' : baseLabel);
  const reveal_ = button('看答案', () => reveal(key), 'primary reveal');
  $('quiz').replaceChildren(history(w), label, question, row(reveal_));
  reveal_.focus();
}

// 评分按钮下面写清楚点了之后什么时候再见
function after(w, key, result) {
  if (graded.has(key)) return result === 'again' ? '本轮再来' : '本轮重练';
  if (result === 'again') return '本轮再来';
  if (practice) return '不改复习计划';
  if (result === 'hard') return '明天再看';
  const next = (w.srs?.stage ?? 0) + 1;
  return next >= STEPS.length ? '标为已掌握' : `${STEPS[next]} 天后`;
}

function reveal(key, choiceResult = null, prompt = null) {
  const w = words[key];
  if (!w) return show();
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
      if (!graded.has(key)) {
        await send({ type: 'grade', key, result, practice });
        session = addResult(session, result);
        ({ words = {}, reviewLog = {} } = await chrome.storage.local.get(['words', 'reviewLog']));
        renderStats();
      }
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
  const grades = el('div', 'grade');
  KINDS.forEach(([kind, label], i) => {
    const b = button('', mark(kind), kind);
    b.setAttribute('aria-keyshortcuts', String(i + 1));
    b.append(el('b', '', label), el('small', '', after(w, key, kind)));
    grades.append(b);
  });

  const head = el('div', 'answer-head');
  const sound = button('', () => speak(w.text), 'word-sound');
  sound.setAttribute('aria-label', '读单词');
  sound.append(WL_speakerIcon());
  head.append(el('h2', '', w.text), sound);

  const feedback = choiceResult && el('div', `choice-feedback ${choiceResult.correct ? 'is-correct' : 'is-wrong'}`, choiceResult.correct ? '回答正确' : `正确答案：${w.quiz?.correct || w.text} · ${w.translation || ''}`);
  $('quiz').replaceChildren(
    history(w),
    ...(prompt ? [prompt.label, prompt.question, feedback] : []),
    head,
    el('div', 'answer-translation', w.translation),
    ...(w.context ? [sentence(split(w)), row(button('读整句', () => speak(w.context)))] : []),
    answer,
    grades,
  );
}

// 快捷键 1 / 2 / 3 评分
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const index = ['1', '2', '3'].indexOf(e.key);
  if (index < 0) return;
  const choices = $('quiz').querySelectorAll('.choice-list button');
  const grades = $('quiz').querySelectorAll('.grade button');
  (choices.length ? choices[index] : grades[index])?.click();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.reviewChoiceMode) { choiceMode = changes.reviewChoiceMode.newValue !== false; paintChoiceToggle(); if (!$('quiz').querySelector('.answer-head')) show(); }
  if (!changes.words) return;
  words = changes.words.newValue || {};
  const key = queue[0];
  if (key && !Object.hasOwn(words,key)) return show();
  if (choiceMode && key && words[key]?.quiz && !$('quiz').querySelector('.choice-list, .answer-head')) show();
});

start(false);
