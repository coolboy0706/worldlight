import { edgeSpeech } from './edge.js';
import { toDataUrl } from './audio.js';

let audio;
const handlers = {
  edge: async (m) => toDataUrl(await edgeSpeech(m.text, m.voice, m.rate)),
  play: async (m) => {
    audio?.pause();
    audio = new Audio(m.src);
    // 被下一次播放打断不算错误
    await audio.play().catch((e) => { if (e.name !== 'AbortError') throw e; });
  },
};

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handler = handlers[msg.type];
  if (!handler) return false;
  handler(msg).then(
    (data) => reply({ ok: true, data }),
    (e) => reply({ ok: false, error: e.message }),
  );
  return true;
});
