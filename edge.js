// Edge 朗读语音（非官方接口）。协议和 Sec-MS-GEC 算法移植自开源项目
// edge-tts 7.4.2（https://github.com/rany2/edge-tts，LGPL-3.0 / MIT）。
// 微软改协议后会失效，届时对照该项目更新这个文件即可。
const HOST = 'speech.platform.bing.com/consumer/speech/synthesize/readaloud';
const TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const VERSION = '143.0.3650.75';

const K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
const INIT = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
const STATE = [0xfd9fbea2,0x91243ce7,0xbe499094,0xcd2e1e0a,0x6c006f49,0x04bd35ab,0xfeb0a7e4,0x03effbd2];
const SCHEDULE = [0xeb24bf9e,0x1558691f,0xa0c09ee2,0x0cfa32ba,0xa622ee8c,0xd1dd9491,0xc0dd25a0,0xf9e70ab6,0xf0c31573,0x7058ce4e,0x7188e606,0x00e5ab33,0xd258b060,0x72766564];
const ADJ = 0xc9dc06a7;
const BLOCK_K = [...K.slice(0, 14), ADJ, ...K.slice(15)];
const CS = [
  [0xe82e91b1,0xb32700d0],[0x44de24c6,0x88dff51d],[0x3beb65bc,0x29514038],[0xc89c5933,0xb328cbdf],[0x8d1ec211,0xd405b4d5],[0x314ef5d5,0x26e55f3c],[0xe92491b1,0x607801c6],
  [0xf0a5b9d5,0x82b2c1fb],[0x06064cf3,0xfa51a3da],[0xda79fa60,0x207cc464],[0xbed20560,0x3c3c74f3],[0x89f9c9f8,0xd2d14b61],[0x35fa38c6,0xbb04a2c1],[0xcb49e3c6,0xc5626167]];

const rotr = (v, n) => ((v >>> n) | (v << (32 - n))) >>> 0;
const rol16 = (v) => rotr(v >>> 0, 16);
const mul = (a, b) => Math.imul(a, b) >>> 0;
const add = (...v) => v.reduce((a, b) => (a + b) >>> 0, 0);
const sig0 = (v) => (rotr(v, 7) ^ rotr(v, 18) ^ (v >>> 3)) >>> 0;
const sig1 = (v) => (rotr(v, 17) ^ rotr(v, 19) ^ (v >>> 10)) >>> 0;

function rounds(state, w, first = 0) {
  let [a, b, c, d, e, f, g, h] = state;
  const k = first === 14 ? BLOCK_K : K;
  for (let i = first; i < 64; i++) {
    const t1 = add(h, rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), g ^ (e & (f ^ g)), k[i], w[i]);
    const t2 = add(rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), (a & b) | (c & (a | b)));
    [a, b, c, d, e, f, g, h] = [add(t1, t2), a, b, c, add(d, t1), e, f, g];
  }
  return [a, b, c, d, e, f, g, h];
}

const expand = (w, from) => {
  for (let i = from; i < 64; i++) w[i] = add(sig1(w[i - 2]), w[i - 7], sig0(w[i - 15]), w[i - 16]);
};

function digest(data) {
  const be = (from, to) => data.slice(from, to).reduce((n, x) => ((n << 8) | x) >>> 0, 0);
  const w = [...Array(14).fill(0), be(0, 3), be(3, 7)];
  for (let i = 16; i < 30; i++) {
    let v = SCHEDULE[i - 16];
    if (i - 2 >= 14) v = add(v, i === 16 ? sig1(w[i - 2]) ^ 0x000b92c0 : sig1(w[i - 2]));
    if (i - 7 >= 14) v = add(v, w[i - 7]);
    if (i - 15 >= 14) v = add(v, i === 29 ? sig0(w[i - 15]) ^ 0x059c0b80 : sig0(w[i - 15]));
    w[i] = v;
  }
  w[30] = add(sig1(w[28]), w[23], sig0(w[15]), w[14], ADJ, -K[14] >>> 0);
  expand(w, 31);
  let state = rounds(STATE, w, 14).map((x, i) => add(x, INIT[i]));

  const rest = data.slice(7);
  const zeros = (((55 - (57 + data.length)) % 64) + 64) % 64;
  const padded = new Uint8Array(rest.length + 1 + zeros + 8);
  padded.set(rest);
  padded[rest.length] = 0x80;
  new DataView(padded.buffer).setUint32(padded.length - 4, (57 + data.length) * 8);
  const view = new DataView(padded.buffer);
  for (let off = 0; off < padded.length; off += 64) {
    const words = Array.from({ length: 16 }, (_, i) => view.getUint32(off + i * 4));
    expand(words, 16);
    const next = rounds(state, words);
    state = state.map((x, i) => add(x, next[i]));
  }
  const out = new Uint8Array(32);
  state.forEach((x, i) => new DataView(out.buffer).setUint32(i * 4, x));
  return out;
}

function cs64(data, hash) {
  const hv = new DataView(hash.buffer);
  const keyA = (hv.getUint32(0, true) | 1) >>> 0;
  const keyB = (hv.getUint32(4, true) | 1) >>> 0;
  const factors = [mul(keyA, 0x82893933), mul(keyB, 0x82893933)];
  const terms = CS.map(([c], i) => mul(c, factors[i % 2]));
  const offsets = CS.map(([, o]) => o);

  const src = new Uint8Array(data.length + 1);
  src.set(data, 1);
  const padded = new Uint8Array(Math.ceil(src.length / 8) * 8);
  padded.set(src);
  const view = new DataView(padded.buffer);
  for (let i = 0; i < padded.length / 4; i++) {
    const word = view.getUint32(i * 4, true);
    let term = mul(word, i % 2 === 0 ? keyA : keyB);
    let offset = mul(rol16(word), i % 2 === 0 ? 0xef0569fb : 0xc31713db);
    if (i === 0) {
      term = add(term, mul(0xf2f90b1a, factors[0]));
      offset = add(offset, 0x0b1a0000);
    }
    terms.push(term);
    offsets.push(offset);
  }

  let swapAcc = 0, swapLast = 0, state = 0, acc = 0;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i], y = terms[i + 1];
    let t = rol16(add(offsets[i], x));
    let q = mul(t, 0x76f50f34);
    swapAcc = add(swapAcc, mul(rol16(q), 0xc3efea97), q);
    t = rol16(add(offsets[i + 1], y));
    q = mul(t, 0x1881ce3c);
    swapLast = add(mul(rol16(q), 0x35bd1ec9), q);
    swapAcc = add(swapAcc, swapLast);

    state = add(mul(state, keyA), x);
    for (const m of [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83]) state = mul(rol16(state), m);
    acc = add(acc, state);
    t = add(mul(state, keyB), y);
    t = mul(rol16(t), 0xa27416f5);
    t = mul(rol16(t), 0xd38396ff);
    state = mul(rol16(mul(rol16(t), 0x7c932b89)), 0xbfa49f69);
    acc = add(acc, state);
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

export function secMsGec(unixSeconds) {
  let t = Math.floor(unixSeconds) + 11644473600;
  t -= t % 300;
  const data = new TextEncoder().encode(`${t}0000000${TOKEN}`);
  const hash = digest(data);
  const tail = new Uint8Array(8);
  cs64(data, hash).forEach((v, i) => new DataView(tail.buffer).setUint32(i * 4, v, true));
  return `${hex(tail)}-${hex(hash)}`;
}

// ---------- 请求头：浏览器的 WebSocket 不能自定义，用 DNR 改写 ----------
// 实测该规则对后台脚本发起的 WebSocket 不生效，所以：后台脚本调用 setHeaders，
// offscreen 页面调用 edgeSpeech 建立连接。
export async function setHeaders() {
  const major = VERSION.split('.')[0];
  const muid = hex(crypto.getRandomValues(new Uint8Array(16)));
  const set = (header, value) => ({ header, value, operation: 'set' });
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [1],
    addRules: [{
      id: 1,
      condition: { urlFilter: '||speech.platform.bing.com/', initiatorDomains: [chrome.runtime.id], resourceTypes: ['websocket'] },
      action: {
        type: 'modifyHeaders',
        requestHeaders: [
          set('User-Agent', `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36 Edg/${major}.0.0.0`),
          set('Origin', 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold'),
          set('Cookie', `muid=${muid};`),
        ],
      },
    }],
  });
}

// ---------- 合成 ----------
let skew = 0;
const escapeXml = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
  .replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);
const uuid = () => crypto.randomUUID().replace(/-/g, '');

function request(text, voice, rate) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://${HOST}/edge/v1?TrustedClientToken=${TOKEN}&ConnectionId=${uuid()}`
      + `&Sec-MS-GEC=${secMsGec(Date.now() / 1000 + skew)}&Sec-MS-GEC-Version=2-${VERSION}`);
    ws.binaryType = 'arraybuffer';
    const chunks = [];
    const timer = setTimeout(() => finish(new Error('Edge 语音超时')), 15000);
    function finish(error) {
      clearTimeout(timer);
      ws.onclose = ws.onmessage = null;
      ws.close();
      if (error) reject(error);
      else resolve(chunks);
    }
    ws.onopen = () => {
      const now = new Date().toString();
      const percent = Math.round((rate - 1) * 100);
      ws.send(`X-Timestamp:${now}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n`
        + '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n');
      ws.send(`X-RequestId:${uuid()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${now}Z\r\nPath:ssml\r\n\r\n`
        + `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='${escapeXml(voice)}'>`
        + `<prosody pitch='+0Hz' rate='${percent >= 0 ? '+' : ''}${percent}%' volume='+0%'>${escapeXml(text)}</prosody></voice></speak>`);
    };
    ws.onmessage = ({ data }) => {
      if (typeof data === 'string') {
        if (data.includes('Path:turn.end')) finish(chunks.length ? null : new Error('Edge 语音没有返回音频'));
        return;
      }
      const headerLength = new DataView(data).getUint16(0);
      const audio = new Uint8Array(data, 2 + headerLength);
      if (audio.length) chunks.push(audio);
    };
    ws.onclose = () => finish(new Error('连不上 Edge 语音服务'));
  });
}

export async function edgeSpeech(text, voice, rate) {
  try {
    return await request(text, voice, rate);
  } catch (e) {
    // 本机时间不准会被拒绝：按服务器时间校正后重试一次
    try {
      const res = await fetch(`https://${HOST}/voices/list?trustedclienttoken=${TOKEN}`, { signal: AbortSignal.timeout(8000) });
      const server = Date.parse(res.headers.get('Date'));
      if (server) skew = (server - Date.now()) / 1000;
    } catch { throw e; }
    return request(text, voice, rate);
  }
}
