import { dictionaryInfo, importDictionary, removeDictionary } from './mdx.js';

const DEFAULTS = {
  trigger: 'click', confirm: 'button', highlightStyle: 'underline', color: 'amber', engine: 'dict',
  obsidian: 'off', obsidianUrl: 'http://127.0.0.1:27123', obsidianKey: '', obsidianFolder: 'WordLight',
  apiBase: '', apiKey: '', model: '', ttsEngine: 'edge', edgeVoice: 'en-US-AriaNeural', ttsModel: 'tts-1', ttsVoice: 'alloy', ttsRate: 1,
};
const form = document.getElementById('form');
const status = (text) => { document.getElementById('status').textContent = text; };
const values = () => {
  const data = Object.fromEntries(new FormData(form));
  const rate = Number(data.ttsRate);
  data.ttsRate = Number.isFinite(rate) ? Math.min(1.5, Math.max(0.5, rate)) : 1;
  return data;
};

chrome.storage.local.get('settings').then(({ settings = {} }) => {
  for (const [k, v] of Object.entries({ ...DEFAULTS, ...settings })) {
    if (form.elements[k]) form.elements[k].value = k === 'ttsEngine' && v !== 'api' ? 'edge' : v;
  }
});

async function save() {
  const next = values();
  if (next.apiBase) {
    let url;
    try { url = new URL(next.apiBase.trim()); } catch { throw new Error('接口地址要以 https:// 或 http:// 开头'); }
    // 必须在点击事件里直接申请权限
    const granted = await chrome.permissions.request({ origins: [`${url.protocol}//${url.hostname}/*`] });
    if (!granted) throw new Error('没有授权访问该地址，未保存');
  }
  const { settings = {} } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...settings, ...next } });
}

async function send(msg) {
  const res = await chrome.runtime.sendMessage(msg);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

const run = async (fn, done) => {
  status('处理中…');
  try { await fn(); status(done); } catch (e) { status(e.message); }
};

form.addEventListener('submit', (e) => { e.preventDefault(); run(save, '已保存'); });
document.getElementById('test').onclick = () => run(async () => { await save(); await send({ type: 'testApi', config: values() }); }, '连接成功');
document.getElementById('listen').onclick = () => run(async () => { await save(); await send({ type: 'speak', text: 'Hello, this is a pronunciation test.' }); }, '已播放');
document.getElementById('testObs').onclick = () => run(async () => { await save(); await send({ type: 'testObsidian', config: values() }); }, 'Obsidian 连接成功');
document.getElementById('syncObs').onclick = () => run(async () => { await save(); await send({ type: 'syncObsidian' }); }, '已同步到 Obsidian');

// ---------- 皮肤 ----------
const skins = document.getElementById('skins');
const dark = matchMedia('(prefers-color-scheme: dark)');
const showSkins = async () => {
  const { settings = {} } = await chrome.storage.local.get('settings');
  const current = WL_skinOf(settings.skin);
  skins.replaceChildren(...Object.entries(WL_SKINS).map(([id, skin]) => {
    const c = dark.matches ? skin.dark || skin.previewDark : skin.light || skin.preview;
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'skin-tile';
    tile.dataset.skinId = id;
    tile.setAttribute('aria-pressed', String(id === current));
    // 缩略图直接用这套皮肤自己的颜色和圆角
    const thumb = document.createElement('span');
    thumb.className = `skin-thumb skin-thumb-${id}`;
    for (const [k, v] of Object.entries(c)) thumb.style.setProperty(`--p-${k}`, v);
    thumb.style.fontFamily = skin.font || '';
    thumb.innerHTML = '<i><b>Aa</b><em></em><em></em></i>'; // 固定的示意图
    const name = document.createElement('b');
    name.textContent = skin.name;
    const note = document.createElement('small');
    note.textContent = skin.note;
    tile.append(thumb, name, note);
    tile.onclick = async () => {
      const { settings: now = {} } = await chrome.storage.local.get('settings');
      await chrome.storage.local.set({ settings: { ...now, skin: id } });
      for (const other of skins.children) other.setAttribute('aria-pressed', String(other === tile));
      status(`已换成“${skin.name}”`);
    };
    return tile;
  }));
};
dark.addEventListener('change', showSkins);
showSkins();

// ---------- 本地词典 ----------
const info = document.getElementById('dictInfo');
const setHasDict = async (hasDict) => {
  const { settings = {} } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...settings, hasDict } });
};
const showDict = async () => {
  const dict = await dictionaryInfo();
  dictName.textContent = dict ? dict.title : '还没有词典';
  info.textContent = dict ? `已导入 · ${dict.count.toLocaleString()} 个词条` : '导入后查词不联网';
  dictPick.hidden = !!dict;
  removeButton.hidden = !dict;
};
const dictName = document.getElementById('dictName');
const dictPick = document.getElementById('dictPick');
const removeButton = document.getElementById('removeDict');
document.getElementById('mdx').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.disabled = true;
  dictPick.hidden = true;
  dictName.textContent = file.name.replace(/\.mdx$/i, '');
  try {
    await importDictionary(file, (text) => { info.textContent = text; });
    await setHasDict(true);
    await showDict();
  } catch (err) {
    await showDict();
    info.textContent = `导入失败：${err.message}`;
  }
  e.target.disabled = false;
  e.target.value = '';
};
document.getElementById('removeDict').onclick = async () => {
  await removeDictionary();
  await setHasDict(false);
  await showDict();
};
showDict();

const cssInfo = document.getElementById('cssInfo');
const showCss = async () => {
  const { dictCss } = await chrome.storage.local.get('dictCss');
  cssInfo.textContent = dictCss ? `已导入 · ${Math.round(dictCss.length / 1024)} KB` : '可选。剑桥英汉词典已内置排版';
  document.getElementById('cssPick').hidden = !!dictCss;
  document.getElementById('removeCss').hidden = !dictCss;
};
document.getElementById('dictCss').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 2e6) { cssInfo.textContent = 'CSS 文件过大'; return; }
  await chrome.storage.local.set({ dictCss: await file.text() });
  await showCss();
};
document.getElementById('removeCss').onclick = async () => { await chrome.storage.local.remove('dictCss'); await showCss(); };
showCss();
