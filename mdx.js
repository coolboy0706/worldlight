// 读取 MDict 的 .mdx 词典（格式版本 1.2 / 2.0，zlib 或不压缩）。
// 导入时只建索引，释义在查词时从文件里按需解压。
const DICT_DB = 'worldlight-dict';
const LEGACY_DICT_DB = 'word' + 'light-dict';
let selectedDb;
function dictionaryDbName() {
  // 同一扩展内保留旧词典，不复制大文件；新安装使用新名称。
  selectedDb ??= indexedDB.databases().then((databases) => {
    const names = new Set(databases.map(({ name }) => name));
    return names.has(LEGACY_DICT_DB) && !names.has(DICT_DB) ? LEGACY_DICT_DB : DICT_DB;
  }).catch((error) => { selectedDb = undefined; throw error; });
  return selectedDb;
}
const openDb = async () => {
  const name = await dictionaryDbName();
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('meta'); req.result.createObjectStore('words'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};
const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = resolve;
  tx.onerror = tx.onabort = () => reject(tx.error);
});
const get = (db, store, key) => new Promise((resolve, reject) => {
  const req = db.transaction(store).objectStore(store).get(key);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

// ---------- RIPEMD-128（词典的索引加密用到） ----------
export function ripemd128(data) {
  const len = data.length;
  const buf = new Uint8Array((((len + 8) >> 6) + 1) << 6);
  buf.set(data);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(buf.length - 8, len * 8, true);
  const R = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,7,4,13,1,10,6,15,3,12,0,9,5,2,14,11,8,3,10,14,4,9,15,8,1,2,7,0,6,13,11,5,12,1,9,11,10,0,8,12,4,13,3,7,15,14,5,6,2];
  const RR = [5,14,7,0,9,2,11,4,13,6,15,8,1,10,3,12,6,11,3,7,0,13,5,10,14,15,8,12,4,9,1,2,15,5,1,3,7,14,6,9,11,8,12,2,10,0,4,13,8,6,4,1,3,11,15,0,5,12,2,13,9,7,10,14];
  const S = [11,14,15,12,5,8,7,9,11,13,14,15,6,7,9,8,7,6,8,13,11,9,7,15,7,12,15,9,11,7,13,12,11,13,6,7,14,9,13,15,14,8,13,6,5,12,7,5,11,12,14,15,14,15,9,8,9,14,5,6,8,6,5,12];
  const SS = [8,9,9,11,13,15,15,5,7,7,8,11,14,14,12,6,9,13,15,7,12,8,9,11,7,7,12,7,6,15,13,11,9,7,15,11,8,6,6,14,12,13,5,14,13,13,7,5,15,5,8,11,14,14,6,14,6,9,12,9,12,5,15,8];
  const F = [(x,y,z) => x ^ y ^ z, (x,y,z) => (x & y) | (~x & z), (x,y,z) => (x | ~y) ^ z, (x,y,z) => (x & z) | (y & ~z)];
  const K = [0, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc];
  const KK = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0];
  const rol = (v, n) => (v << n) | (v >>> (32 - n));
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let off = 0; off < buf.length; off += 64) {
    let [a, b, c, d] = h;
    let [aa, bb, cc, dd] = h;
    for (let j = 0; j < 64; j++) {
      const r = j >> 4;
      let t = rol((a + F[r](b, c, d) + view.getUint32(off + R[j] * 4, true) + K[r]) | 0, S[j]);
      [a, d, c, b] = [d, c, b, t];
      t = rol((aa + F[3 - r](bb, cc, dd) + view.getUint32(off + RR[j] * 4, true) + KK[r]) | 0, SS[j]);
      [aa, dd, cc, bb] = [dd, cc, bb, t];
    }
    const t = (h[1] + c + dd) | 0;
    h[1] = (h[2] + d + aa) | 0;
    h[2] = (h[3] + a + bb) | 0;
    h[3] = (h[0] + b + cc) | 0;
    h[0] = t;
  }
  const out = new Uint8Array(16);
  h.forEach((x, i) => new DataView(out.buffer).setUint32(i * 4, x, true));
  return out;
}

function decryptIndex(block) {
  const seed = new Uint8Array(8);
  seed.set(block.subarray(4, 8));
  new DataView(seed.buffer).setUint32(4, 0x3695, true);
  const key = ripemd128(seed);
  const out = block.slice();
  let prev = 0x36;
  for (let i = 8; i < out.length; i++) {
    const b = out[i];
    out[i] = (((b >> 4) | (b << 4)) & 0xff) ^ prev ^ ((i - 8) & 0xff) ^ key[(i - 8) % 16];
    prev = b;
  }
  return out;
}

async function unpack(block) {
  const type = block[0];
  if (type === 0) return block.subarray(8);
  if (type === 2) {
    const stream = new Blob([block.subarray(8)]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error(type === 1 ? '这本词典用的是 LZO 压缩，暂不支持' : '词典数据无法识别');
}

const bytes = async (file, from, length) => new Uint8Array(await file.slice(from, from + length).arrayBuffer());
const viewOf = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
const decoderFor = (name) => new TextDecoder(/utf-?16/i.test(name) ? 'utf-16le' : /gb|chinese/i.test(name) ? 'gb18030' : /big5/i.test(name) ? 'big5' : 'utf-8');

// 返回字符串结束符的位置
function zeroAt(data, from, wide) {
  if (!wide) { const i = data.indexOf(0, from); return i < 0 ? data.length : i; }
  let i = from;
  while (i + 1 < data.length && (data[i] || data[i + 1])) i += 2;
  return i;
}

export async function parseMdx(file, onProgress = () => {}) {
  const headerLength = viewOf(await bytes(file, 0, 4)).getUint32(0);
  if (!headerLength || headerLength > 1e6) throw new Error('这不是 mdx 词典文件');
  const header = new TextDecoder('utf-16le').decode(await bytes(file, 4, headerLength));
  const attr = (name) => header.match(new RegExp(`${name}="([^"]*)"`, 'i'))?.[1] || '';
  const version = parseFloat(attr('GeneratedByEngineVersion'));
  if (!(version < 3)) throw new Error('暂不支持这个版本的词典（3.0 及以上或无法识别）');
  const encrypted = attr('Encrypted') === 'Yes' ? 1 : Number(attr('Encrypted')) || 0;
  if (encrypted & 1) throw new Error('这本词典需要注册码，无法读取');
  const encoding = attr('Encoding') || 'UTF-8';
  const decoder = decoderFor(encoding);
  const wide = /utf-?16/i.test(encoding);
  const v2 = version >= 2;
  const size = v2 ? 8 : 4;
  const num = (view, at) => (v2 ? Number(view.getBigUint64(at)) : view.getUint32(at));

  let pos = 4 + headerLength + 4;
  const head = viewOf(await bytes(file, pos, v2 ? 40 : 16));
  const blockCount = num(head, 0);
  const infoLength = num(head, v2 ? 24 : 8);
  const keysLength = num(head, v2 ? 32 : 12);
  pos += v2 ? 44 : 16;

  let info = await bytes(file, pos, infoLength);
  if (v2) info = await unpack(encrypted & 2 ? decryptIndex(info) : info);
  pos += infoLength;

  const infoView = viewOf(info);
  const keyBlocks = [];
  for (let at = 0, i = 0; i < blockCount; i++) {
    at += size;
    for (let k = 0; k < 2; k++) { // 跳过首尾词条
      const length = v2 ? infoView.getUint16(at) : infoView.getUint8(at);
      at += (v2 ? 2 : 1) + (length + (v2 ? 1 : 0)) * (wide ? 2 : 1);
    }
    keyBlocks.push(num(infoView, at));
    at += size * 2;
  }

  const index = new Map();
  let keyPos = pos;
  for (let i = 0; i < keyBlocks.length; i++) {
    const data = await unpack(await bytes(file, keyPos, keyBlocks[i]));
    keyPos += keyBlocks[i];
    const view = viewOf(data);
    for (let at = 0; at < data.length;) {
      const offset = num(view, at);
      const end = zeroAt(data, at + size, wide);
      const word = decoder.decode(data.subarray(at + size, end)).trim().toLowerCase();
      at = end + (wide ? 2 : 1);
      if (!index.has(word)) index.set(word, []);
      index.get(word).push(offset);
    }
    onProgress(`读取词条 ${Math.round(((i + 1) / keyBlocks.length) * 100)}%`);
  }
  pos += keysLength;

  const recordHead = viewOf(await bytes(file, pos, size * 4));
  const recordCount = num(recordHead, 0);
  const recordInfoLength = num(recordHead, size * 2);
  pos += size * 4;
  const recordInfo = viewOf(await bytes(file, pos, recordInfoLength));
  pos += recordInfoLength;
  const blocks = [];
  for (let i = 0, start = 0; i < recordCount; i++) {
    const packed = num(recordInfo, i * size * 2);
    const unpacked = num(recordInfo, i * size * 2 + size);
    blocks.push([pos, packed, start, unpacked]);
    pos += packed;
    start += unpacked;
  }
  const title = attr('Title').replace(/&lt;[^]*?&gt;|<[^>]*>/g, '');
  return { index, blocks, encoding, title: title && !title.startsWith('Title (No') ? title : file.name.replace(/\.mdx$/i, '') };
}

export async function importDictionary(file, onProgress = () => {}) {
  const { index, blocks, encoding, title } = await parseMdx(file, onProgress);
  const db = await openDb();
  await removeDictionary();
  let written = 0;
  let tx;
  let store;
  for (const [word, offsets] of index) {
    if (written % 5000 === 0) {
      if (tx) await done(tx);
      onProgress(`写入索引 ${Math.round((written / index.size) * 100)}%`);
      tx = db.transaction('words', 'readwrite');
      store = tx.objectStore('words');
    }
    store.put(offsets, word);
    written++;
  }
  if (tx) await done(tx);
  // 最后写 meta：中途失败时不会留下半本词典
  const meta = db.transaction('meta', 'readwrite');
  meta.objectStore('meta').put({ file, blocks, encoding, title, count: index.size }, 'dict');
  await done(meta);
  return { title, count: index.size };
}

export async function removeDictionary() {
  const db = await openDb();
  const tx = db.transaction(['meta', 'words'], 'readwrite');
  tx.objectStore('meta').clear();
  tx.objectStore('words').clear();
  await done(tx);
}

export async function dictionaryInfo() {
  const meta = await get(await openDb(), 'meta', 'dict');
  return meta && { title: meta.title, count: meta.count };
}

// 释义是 HTML，只取纯文字，不执行也不显示词典自带的脚本和样式
export function htmlToText(html) {
  const names = { nbsp: ' ', lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  return html
    .replace(/<(script|style)[^>]*>[^]*?<\/\1>/gi, '')
    .replace(/<\/?(p|div|br|li|tr|h\d|ul|ol|table|hr|dt|dd)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : m; })
    .replace(/&(\w+);/g, (m, n) => names[n] ?? m)
    .replace(/`\d+`/g, '')
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

// 查不到原词时尝试常见词形
const forms = (w) => [...new Set([w, w.replace(/['’]s$/, ''), w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y'),
  w.replace(/ed$/, ''), w.replace(/d$/, ''), w.replace(/ied$/, 'y'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'),
  w.replace(/([b-df-hj-np-tv-z])\1(ed|ing)$/, '$1')])].filter(Boolean);

export async function lookup(text) {
  const db = await openDb();
  const meta = await get(db, 'meta', 'dict');
  if (!meta) throw new Error('还没有导入本地词典，请到设置页导入 .mdx 文件');
  const wide = /utf-?16/i.test(meta.encoding);
  const decoder = decoderFor(meta.encoding);

  async function read(offset) {
    const block = meta.blocks.findLast((b) => b[2] <= offset);
    const data = await unpack(await bytes(meta.file, block[0], block[1]));
    const from = offset - block[2];
    return decoder.decode(data.subarray(from, zeroAt(data, from, wide)));
  }

  async function find(word, depth) {
    const offsets = await get(db, 'words', word);
    if (!offsets) return '';
    const parts = [];
    for (const offset of offsets.slice(0, 4)) {
      const html = await read(offset);
      const link = html.match(/^@@@LINK=([^\r\n\0]+)/);
      parts.push(link ? (depth < 3 ? await find(link[1].trim().toLowerCase(), depth + 1) : '') : html);
    }
    return parts.filter(Boolean).join('\n');
  }

  for (let word of forms(text.trim().toLowerCase())) {
    let found = await find(word, 0);
    const see = !found.includes('def-block') && found.match(/class="hw_sublist"[^>]*href="entry:\/\/([^"#]+)"/)?.[1];
    if (see) {
      const target = await find(see.toLowerCase(), 0);
      if (target) { found = target; word = see; }
    }
    if (found) return { text: htmlToText(found).slice(0, 4000), html: found.slice(0, 800000), word, title: meta.title };
  }
  throw new Error('本地词典里没有查到');
}
