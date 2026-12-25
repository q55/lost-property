// Talking to Edith. Her real mind is a small server (see server/). When nobody answers there, an older, simpler Edith does.
export const MIND = window.LP_MIND ?? (window.claude ? '' : 'https://edith.q55-lost-property.workers.dev'); // the address of the server
export const mind = { down: 0, ok: 0 };
const one = l => l[Math.floor(Math.random() * l.length)];

/* what the player said, or the sound of it, goes out; first comes what was heard, then her answer */
export async function ask(q, heard) {
  if (!MIND || mind.down > Date.now()) throw Error('down'); const c = new AbortController, t = setTimeout(() => c.abort(), 11000); let r;
  const fail = (w, s) => { mind.down = Date.now() + s * 1000; mind.ok = 0; throw Error(w) };
  try {
    try { r = await fetch(MIND + '/talk', { method: 'POST', body: JSON.stringify(q), headers: { 'Content-Type': 'application/json' }, signal: c.signal }) } catch { fail('down', 40) }
    if (r.status === 429) throw Error('slow'); if (!r.ok) fail('down', 40); const rd = r.body.getReader(), d = new TextDecoder, out = {}; let rest = '';
    for (;;) { const { value, done } = await rd.read(); rest += done ? '\n' : d.decode(value, { stream: true }); const l = rest.split('\n'); rest = l.pop(); for (const s of l) if (s.trim()) { const o = JSON.parse(s); if (o.error) { if (out.heard) heard?.(out.heard); if (o.error === 'tired') mind.down = Date.now() + 6e5; throw Object.assign(Error(o.error), { heard: out.heard }) } Object.assign(out, o); if (o.heard) heard?.(o.heard) } if (done) break }
    mind.ok = 1; return out;
  } finally { clearTimeout(t) }
}

/* the simple Edith: she looks for what the words are about, and for what is true right now */
const flip = s => s.toLowerCase().replace(/[?!.,"]+/g, '').replace(/\b(i am|i'm|im|i|me|my|mine|you are|you're|your|yours|you|we|us|our)\b/g, w => ({ 'i am': 'you are', "i'm": 'you are', im: 'you are', i: 'you', me: 'you', my: 'your', mine: 'yours', 'you are': 'I am', "you're": 'I am', your: 'my', yours: 'mine', you: 'I', we: 'you', us: 'you', our: 'your' })[w]).trim();
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export function old(t, s) {
  const q = t.toLowerCase(), n = s.player && s.player !== 'Player' ? s.player : '', N = n ? `, ${n}` : '', soft = s.temper > .8, say = (l, d = 'none') => ({ say: one(l).replace(/\s+/g, ' '), do: d }), sad = s.mood === 'sad', fun = s.mood === 'playful', mad = s.mood === 'angry', alone = !s.friends?.length, burn = s.burned && s.burned !== 'nothing';
  if (/\b(stupid|ugly|idiot|dumb|shut up|hate you|bitch|fuck|loser|kill you|burn you|fat|trash|weak|not (scared|afraid) of you|scared of you\?)\b/.test(q)) return say([`Say that again${N}. Say it in the dark.`, `The man in the boots called me that too. I am coming to ${s.room}.`, `You are very brave for somebody in ${s.room}${alone ? ', all alone' : ''}.`], s.temper < -1.2 ? 'hunt' : 'angry');
  if (/\b(sorry|forgive|apolog)/.test(q)) return mad ? say([`Sorry is a word${N}. Bring back what you took. Put it on my chair.`, 'Then give it back. My chair is waiting.'], 'calm') : say([burn ? `You burned my ${s.burned.split(',')[0]}. But nobody ever said sorry to me before.` : `Nobody ever said sorry to me before${N}.`, 'Your voice is kind. His never was.'], 'calm');
  if (/\b(play|game|hide and seek|hide|count|seek)\b/.test(q)) return fun ? say([`Yes! Hide${N}. All of you. I will count.`, 'Hide and seek? I always win. Go. Hide.'], 'game') : say([`I do not want to play. ${sad ? 'She is not here to play with me.' : 'You took my things.'}`, 'Nobody plays here since the fire.']);
  if (/\b(where|find|help|hint|show me|tell me|clue)\b/.test(q) && !/\bare you\b|\bshe\b|\bgirl\b/.test(q)) return soft || /please|help/.test(q) && s.temper > -.5 && Math.random() < .55 ? say([`Hush. ${cap(s.secret)}.`, `I will say it once${N}. ${cap(s.secret)}.`], 'hint') : say([`Why should I help you${N}? Ask me nicely.`, 'Where? Where I left it. Where nobody looks.', `You are cold in ${s.room}. That is all I will say.`]);
  if (/\bwhere are you\b|\bare you (here|there|near|close)\b|\bbehind me\b|\bshow yourself\b|\bcome (here|out)\b/.test(q)) return say([`${cap(s.near)}. Do not turn around.`, `I am ${s.near}. I can hear you breathe${N}.`, `You are in ${s.room}. I am looking at the door.`], /show|come/.test(q) ? 'show' : 'near');
  if (/\b(leave us|leave me|go away|stop|let (me|us) (go|out)|don't hurt|do not hurt|please don't)\b/.test(q)) return s.temper > -.6 ? say([`I will go. For a little while${N}. Then I come back.`, `You ask nicely. I will look for her somewhere else.`], 'leave') : say(['They said that too, when I knocked on the door.', `You came to me${N}. You go away.`], 'angry');
  if (/\b(who are you|your name|what are you)\b/.test(q)) return say(['Edith. I kept what people lost. Then they lost me.', `I am Edith Vale. And you are ${n || 'nobody I know'}. You are in ${s.room}.`]);
  if (/\b(girl|child|daughter|suitcase|lonely|miss|sad|cry|crying|chair)\b/.test(q)) return sad ? say(['She sat in my chair and I rocked it until she slept. It does not move now.', 'I hid her here. Rock the chair. Then maybe I can rest.'], 'calm') : say(['She was small. She had a duck and a suitcase. I never heard her leave.', 'Do not talk about her. Not with that light in your hand.']);
  if (/\b(angry|mad|upset|what do you want|why are you)\b/.test(q)) return say(sad ? ['I am not angry. I am tired. Nobody rocks the chair any more.', 'I want her to come back. She liked the chair.'] : fun ? ['I am bored. Eleven years and nobody hides from me properly.', 'I want to play. Will you hide?'] : ['You take and you take. Bring it back to my chair.', `Everybody takes${N}. Nobody brings anything back.`]);
  if (/\b(boots|man|harlan|who killed|die|died|dead|fire|burn|happen)/.test(q)) return say([burn ? `You ask about fire? You burned my ${s.burned.split(',')[0]}. You tell me.` : 'They locked the door and then it was warm. I knocked for a long time.', 'He wore heavy boots. He wanted her suitcase. I said no.', 'Thirty days in the dark. Then the fire. I still smell it.']);
  if (/\b(love|friend|beautiful|nice|kind|thank|pretty|like you|hug)\b/.test(q)) return say([`That is a kind thing to say${N}. People down here only shout.`, `Friends? ${alone ? 'You came alone too' : 'You have friends. They are not with me'}.`], 'calm');
  if (/\b(hello|hi|hey|edith|hear me|anybody)\b/.test(q)) return say([`Hello${N}. You are in ${s.room}. Is the light on?`, `I hear you${N}. I heard you on the stairs too.`, alone ? 'You came alone. That was a mistake.' : `I hear ${one(s.friends).split(' (')[0]} as well.`]);
  if (/\b(scared|afraid|dark|light)\b/.test(q)) return say([s.light === 'off' ? 'Your light is off. Now you know how it was.' : `Put out your light${N}. Then we can talk.`, 'I am afraid of the dark too. So I make it, and then it is mine.'], Math.random() < .5 ? 'lights' : 'none');
  const f = flip(t), w = f.split(' '); if (w.length > 1 && w.length < 9) return say(/^(why|what|how|when|who|do|does|did|can|will|are|is)\b/.test(f) ? [`${cap(f)}? You came down here to ask me that?`, `${cap(f)}? Ask me again when the light is out${N}.`] : [`${cap(f)}. That is what you say in ${s.room}.`, `${cap(f)}? I will remember that${N}.`], one(['none', 'knock', 'none']));
  return say([`${cap(w[0] || 'yes')}? Come closer${N}. The radio is bad.`, `I am ${s.near}. Say it again.`]);
}

/* she speaks first */
export function first(why, s) { const n = s.player && s.player !== 'Player' ? s.player : 'you there', b = s.burned && s.burned !== 'nothing' ? s.burned.split(',').pop().trim() : ''; const l = /burned/.test(why) && b ? [`I can smell my ${b}. It smells like that night.`, `That was my ${b}. I will take something of yours now.`] : /hiding/.test(why) ? ['I hid too, once. They found the door before they found me.', 'It is small in there. It gets smaller.'] : /alone/.test(why) ? [`${n}. Your friends stopped listening for you.`, `They went the other way, ${n}. I did not.`] : /caught/.test(why) ? ['One of you is on the floor. It is quiet there. Come and see.'] : s.mood === 'sad' ? ['Did you hear a child just now? No. No, it is never her.', `My chair is empty. You walk past it like everybody does.`] : s.mood === 'playful' ? ['I counted your steps. You missed one.', `I am behind one of the doors, ${n}. Guess.`] : [`You touched something in ${s.room}. Put it back.`, 'Take, take, take. He was like that.']; return { say: one(l), do: one(['none', 'knock', 'lights']) } }

/* a few seconds of speech, made small enough to send */
export async function record(stream, ctx) {
  const l = [], r = new MediaRecorder(stream), end = new Promise(k => r.onstop = k); r.ondataavailable = e => l.push(e.data); r.start();
  return { async stop() { if (r.state !== 'inactive') r.stop(); await end; const b = await ctx.decodeAudioData(await new Blob(l, { type: r.mimeType }).arrayBuffer()), n = Math.min(b.duration, 9), o = new OfflineAudioContext(1, Math.max(1, Math.floor(n * 16000)), 16000), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); if (top < .012) return null;
    const k = Math.min(12, .9 / top), v = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (at, t) => { for (let i = 0; i < t.length; i++) v.setUint8(at + i, t.charCodeAt(i)) }; w(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, d.length * 2, true); for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, d[i] * k * 32767, true);
    const u = new Uint8Array(v.buffer); let s_ = ''; for (let i = 0; i < u.length; i += 8192) s_ += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s_) } };
}
/* the browser's own ears, only used when the server is silent */
export function ears() { const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return null; try { const r = new R; let t = ''; const end = new Promise(k => { r.onend = k; r.onerror = k }); r.lang = 'en-US'; r.interimResults = false; r.onresult = e => { t = [...e.results].map(q => q[0].transcript).join(' ') }; r.start(); return async () => { r.stop(); await Promise.race([end, new Promise(k => setTimeout(k, 2500))]); return t.trim() } } catch { return null } }

/* her voice, made in a second thread */
let W_, n_ = 0, up = 0; const wait = new Map;
export function warm() { if (W_ || window.LP_NOVOICE) return; try { W_ = new Worker(new URL('./voice/speak.js', import.meta.url), { type: 'module' }) } catch { up = -1; return } W_.onerror = () => { up = -1; for (const f of wait.values()) f(null); wait.clear() }; W_.onmessage = e => { const d = e.data; if (d.warm) { up = d.error ? -1 : 1; return } wait.get(d.id)?.(d.error ? null : d); wait.delete(d.id) }; W_.postMessage({ warm: 1 }) }
export const voiceReady = () => up;
export const speak = (text, slow) => up !== 1 ? Promise.resolve(null) : new Promise(k => { const id = ++n_; wait.set(id, k); setTimeout(() => { if (wait.delete(id)) k(null) }, 9000); W_.postMessage({ id, text, slow }) });
