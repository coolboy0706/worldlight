import { imageEndpoint } from './story.js';
import { dictionaryInfo, importDictionary, removeDictionary } from './mdx.js';
import { DEFAULT_OBSIDIAN_FOLDER, obsidianFolder } from './obsidian.js';

const DEFAULTS = {
  highlightStyle: 'underline', color: 'amber', engine: 'dict',
  obsidian: 'off', obsidianUrl: 'http://127.0.0.1:27123', obsidianKey: '', obsidianFolder: DEFAULT_OBSIDIAN_FOLDER,
  apiBase: '', apiKey: '', model: '', ttsEngine: 'edge', edgeVoice: 'en-US-AriaNeural', ttsModel: 'tts-1', ttsVoice: 'alloy', ttsRate: 1,
};
const form = document.getElementById('form');
const saveToast = document.getElementById('save-toast');
const status = (text, state = '') => {
  const output = document.getElementById('status');
  const saved = state === 'saved';
  output.dataset.state = saved ? '' : state;
  output.textContent = saved ? '' : text;
  saveToast.textContent = saved ? text : '';
};
saveToast.addEventListener('animationend', (event) => {
  if (event.animationName === 'save-toast-fade') saveToast.textContent = '';
});
const values = () => {
  const data = Object.fromEntries(new FormData(form));
  data.obsidianFolder = obsidianFolder(data.obsidianFolder);
  const rate = Number(data.ttsRate);
  data.ttsRate = Number.isFinite(rate) ? Math.min(1.5, Math.max(0.5, rate)) : 1;
  return data;
};

const imageBase = document.getElementById('imageBase');
const imageKey = document.getElementById('imageKey');
const imageModel = document.getElementById('imageModel');
let savedBase = imageBase.value;
imageBase.addEventListener('input', () => {
  if (savedBase !== imageBase.value.trim()) imageKey.value = '';
});
chrome.storage.local.get(['settings','storyConfig']).then(({ settings = {}, storyConfig }) => {
  if (storyConfig) {
    imageBase.value = savedBase = storyConfig.base;
    imageKey.value = storyConfig.key;
    imageModel.value = storyConfig.model;
  }
  for (const [k, v] of Object.entries({ ...DEFAULTS, ...settings })) {
    if (form.elements[k]) form.elements[k].value = k === 'ttsEngine' && v !== 'api' ? 'edge' : v;
  }
  form.elements.obsidianFolder.value = obsidianFolder(settings.obsidianFolder);
});

async function save() {
  const next = values();
  const storyConfig = {base:imageBase.value.trim(),key:imageKey.value.trim(),model:imageModel.value.trim()};
  const origins = new Set();
  if (storyConfig.key) {
    const endpoint = imageEndpoint(storyConfig.base);
    if (!storyConfig.model) throw new Error('请填写生图模型');
    origins.add(`${endpoint.protocol}//${endpoint.hostname}/*`);
  }
  if (next.apiBase) {
    let url;
    try { url = new URL(next.apiBase.trim()); } catch { throw new Error('接口地址要以 https:// 或 http:// 开头'); }
    // 必须在点击事件里直接申请权限
    origins.add(`${url.protocol}//${url.hostname}/*`);
  }
  if (origins.size) {
    const granted = await chrome.permissions.request({ origins: [...origins] });
    if (!granted) throw new Error('没有授权访问该地址，未保存');
  }
  const { settings = {} } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...settings, ...next }, storyConfig });
  savedBase = storyConfig.base;
  form.elements.obsidianFolder.value = next.obsidianFolder;
}

async function send(msg) {
  const res = await chrome.runtime.sendMessage(msg);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

const run = async (fn, done) => {
  status('处理中…');
  try { await fn(); status(done); } catch (e) { status(e.message, 'error'); }
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  status('');
  try {
    await save();
    status('已保存', 'saved');
  } catch (error) {
    status(error.message, 'error');
  }
});
form.addEventListener('input', () => {
  saveToast.textContent = '';
});
document.getElementById('test').onclick = () => run(async () => { await save(); await send({ type: 'testApi', config: values() }); }, '连接成功');
document.getElementById('listen').onclick = () => run(async () => { await save(); await send({ type: 'speak', text: 'Hello, this is a pronunciation test.' }); }, '已播放');
document.getElementById('testObs').onclick = () => run(async () => { await save(); await send({ type: 'testObsidian', config: values() }); }, 'Obsidian 连接成功');
document.getElementById('syncObs').onclick = () => run(async () => { await save(); await send({ type: 'syncObsidian' }); }, '生词和提问记录已同步到 Obsidian');

// ---------- 皮肤 ----------
const skins = document.getElementById('skins');

const showSkins = async () => {
  const { settings = {} } = await chrome.storage.local.get('settings');
  const current = WL_skinOf(settings.skin);
  skins.replaceChildren(...Object.entries(WL_SKINS).map(([id, skin]) => {

    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'skin-tile';
    tile.dataset.skinId = id;
    tile.setAttribute('aria-pressed', String(id === current));
    const thumb = document.createElement('span');
    thumb.className = `skin-thumb skin-thumb-${id}`;
    thumb.setAttribute('aria-hidden','true');
    const name = document.createElement('b');
    name.textContent = skin.name;
    const note = document.createElement('small');
    note.textContent = skin.note;
    tile.append(thumb, name, note);
    tile.onclick = async () => {
      const { settings: now = {} } = await chrome.storage.local.get('settings');
      await chrome.storage.local.set({ settings: { ...now, skin: id } });
      for (const other of skins.children) other.setAttribute('aria-pressed', String(other === tile));
    };
    return tile;
  }));
};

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
const bookSwitch = document.getElementById('bookSwitch');
async function showBridge() {
  const {bookEnabled} = await chrome.storage.local.get('bookEnabled');
  bookSwitch.value = bookEnabled ? 'on' : 'off';
  const state = await chrome.runtime.sendMessage({type:'bookStatus'});
  document.getElementById('bookState').textContent = !bookEnabled ? '开启后允许本机查询生词、添加单词和查看统计。' : state?.data ? '已连接 · 可查询、添加及统计，不能删除' : '未连接 · 请检查本机桥接程序。扩展 ID：'+chrome.runtime.id;
}
bookSwitch.onchange = async () => {
  const enabled = bookSwitch.value === 'on';
  await chrome.storage.local.set({bookEnabled:enabled});
  await chrome.runtime.sendMessage({type:'bookReconnect'});
  setTimeout(showBridge,500);
};
showBridge();
window.addEventListener('focus',showBridge);
