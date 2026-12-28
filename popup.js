import { isDue } from './srs.js';

const $ = (id) => document.getElementById(id);
const SPEAKER = '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

(async () => {
  const { settings = {}, words = {} } = await chrome.storage.local.get(['settings', 'words']);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let hostname = '';
  try { const u = new URL(tab.url); if (/^https?:/.test(u.protocol)) hostname = u.hostname; } catch {}

  const disabled = new Set(settings.disabledSites || []);
  const save = () => chrome.storage.local.set({ settings });
  const syncState = () => {
    $('state').textContent = !hostname ? '此页面不支持划词' : settings.enabled === false ? '已暂停' : disabled.has(hostname) ? '本网站已关闭' : '划词翻译已开启';
  };

  $('enabled').checked = settings.enabled !== false;
  $('site').checked = !!hostname && !disabled.has(hostname);
  $('site').disabled = !hostname;
  $('host').textContent = hostname || '此页面不支持';
  $('enabled').onchange = (e) => { settings.enabled = e.target.checked; save(); syncState(); };
  $('site').onchange = (e) => {
    e.target.checked ? disabled.delete(hostname) : disabled.add(hostname);
    settings.disabledSites = [...disabled];
    save();
    syncState();
  };
  syncState();

  $('engine').value = !settings.engine || settings.engine === 'bili' ? 'dict' : settings.engine;
  $('engine').onchange = (e) => { settings.engine = e.target.value; save(); };

  const syncColors = () => {
    for (const b of $('colors').children) b.setAttribute('aria-pressed', String(b.dataset.color === (settings.color || 'amber')));
  };
  for (const b of $('colors').children) b.onclick = () => { settings.color = b.dataset.color; save(); syncColors(); };
  syncColors();

  const syncSkins = () => {
    for (const b of $('skins').children) b.setAttribute('aria-pressed', String(b.dataset.skinId === WL_skinOf(settings.skin)));
  };
  $('skins').replaceChildren(...Object.entries(WL_SKINS).map(([id, skin]) => {
    const b = el('button', 'skin', skin.name);
    b.dataset.skinId = id;
    b.onclick = () => { settings.skin = id; save(); syncSkins(); };
    return b;
  }));
  syncSkins();

  const all = Object.values(words).filter((w) => w && typeof w === 'object');
  const midnight = new Date().setHours(0, 0, 0, 0);
  $('today').textContent = all.filter((w) => w.addedAt >= midnight).length;
  $('learning').textContent = all.filter((w) => w.status === 'learning').length;
  $('mastered').textContent = all.filter((w) => w.status === 'mastered').length;

  const due = all.filter(isDue).length;
  $('reviewTitle').textContent = due ? `今日复习 · ${due} 个` : '今天没有待复习';
  $('reviewDescription').textContent = due ? '按记忆曲线巩固已收藏的单词' : all.some((w) => w.status === 'learning') ? '可以提前练习学习中的单词' : '收藏单词后，这里会出现复习任务';
  $('review').onclick = () => chrome.tabs.create({ url: 'review.html' });

  const recent = [...all].sort((a, b) => b.addedAt - a.addedAt).slice(0, 3);
  $('recent').replaceChildren(...recent.map((w) => {
    const row = el('div', 'row');
    const label = el('div', 'label');
    label.append(el('b', '', w.text), el('span', '', w.translation));
    const play = el('button', 'play');
    play.innerHTML = SPEAKER;
    play.setAttribute('aria-label', `朗读 ${w.text}`);
    play.onclick = async () => {
      $('error').textContent = '';
      const res = await chrome.runtime.sendMessage({ type: 'speak', text: w.text });
      if (!res.ok) $('error').textContent = res.error;
    };
    row.append(label, play);
    return row;
  }));
  if (!recent.length) $('recent').append(el('p', 'empty', '在英文网页上划选单词，点翻译后再点星标收藏'));

  $('book').onclick = () => chrome.tabs.create({ url: 'words.html' });
  $('options').onclick = () => chrome.runtime.openOptionsPage();
})();
