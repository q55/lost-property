// Online play without any account. A free public server introduces the players, then everything, voices included,
// goes straight from one computer to the other. If two networks refuse to talk directly, a public relay passes the
// game along instead (names and positions only, never voices).
const PRE = 'lost-property-game-', OPT = window.LP_PEER || { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478', 'stun:stun1.l.google.com:19302'] }] } };
const RELAY = window.LP_RELAY || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const lib = () => window.Peer ? Promise.resolve(window.Peer) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('peerjs.js', import.meta.url); s.onload = () => ok(window.Peer); s.onerror = () => no(Error('lib')); document.head.append(s) });
const open = (Peer, id) => new Promise((ok, no) => { const p = id ? new Peer(id, OPT) : new Peer(OPT); let done = false; const t = setTimeout(() => { if (!done) { done = true; p.destroy(); no(Error('server')) } }, 12000); p.on('open', () => { if (!done) { done = true; clearTimeout(t); ok(p) } }); p.on('error', e => { if (!done) { done = true; clearTimeout(t); p.destroy(); no(Error(e.type === 'unavailable-id' ? 'taken' : 'server')) } }) });
/* the smallest useful piece of MQTT: connect, listen to one topic, send to another */
const T8 = new TextEncoder, D8 = new TextDecoder, str = s => { const b = T8.encode(s); return [b.length >> 8, b.length & 255, ...b] };
const pack = (h, body) => { let n = body.length; const l = []; do { let b = n & 127; n >>= 7; if (n) b |= 128; l.push(b) } while (n); const o = new Uint8Array(1 + l.length + body.length); o[0] = h; o.set(l, 1); o.set(body, 1 + l.length); return o };
function relay(url, hear, onmsg) {
  let w, up = false, dead = false, ping, tries = 0; const o = { get up() { return up }, send(topic, obj) { if (!up || w.bufferedAmount > 60000) return; const t = str(topic), d = T8.encode(JSON.stringify(obj)), b = new Uint8Array(t.length + d.length); b.set(t); b.set(d, t.length); w.send(pack(0x30, b)) }, close() { dead = true; clearInterval(ping); try { w?.close() } catch {} } };
  const go = () => { if (dead) return; try { w = new WebSocket(url, 'mqtt') } catch { return } w.binaryType = 'arraybuffer';
    w.onopen = () => w.send(pack(0x10, [0, 4, 77, 81, 84, 84, 4, 2, 0, 60, ...str('lp' + Math.random().toString(36).slice(2, 14))]));
    let rest = new Uint8Array(0); // a message may arrive in several pieces
    w.onmessage = e => { const x = new Uint8Array(e.data), a = new Uint8Array(rest.length + x.length); a.set(rest); a.set(x, rest.length); let i = 0; if (a.length > 1e6) return w.close(); while (i < a.length) { const from = i, h = a[i++]; let n = 0, m = 1, c; do { c = a[i++]; n += (c & 127) * m; m *= 128 } while (c & 128); if (c === undefined || i + n > a.length) { i = from; break } const b = a.subarray(i, i + n); i += n;
      if (h >> 4 === 2 && b[1] === 0) { w.send(pack(0x82, [0, 1, ...str(hear), 0])); clearInterval(ping); ping = setInterval(() => w.readyState === 1 && w.send(new Uint8Array([0xc0, 0])), 25000) }
      if (h >> 4 === 9) { up = true; tries = 0 } if (h >> 4 === 3) { const l = b[0] << 8 | b[1]; try { onmsg(JSON.parse(D8.decode(b.subarray(2 + l)))) } catch {} } } rest = a.slice(i) };
    w.onclose = () => { up = false; clearInterval(ping); if (!dead && tries++ < 20) setTimeout(go, 1500 + tries * 500) }; w.onerror = () => {} }; go(); return o;
}
const good = m => m && typeof m === 'object' && !Array.isArray(m);
export async function join(code, host) {
  const hostId = PRE + code, all = new Map, conns = new Map, calls = new Map, far = new Map, relays = []; let peer = null, me, mic = null, n = 0, gone = false, tick = 0;
  try { peer = await open(await lib(), host ? hostId : null) } catch (e) { if (e.message === 'taken' || !RELAY.length) throw e } // without the meeting server everybody can still play through the relay
  me = peer?.id || (host ? hostId : '') || 'g-' + Math.random().toString(36).slice(2, 12); all.set(me, { peer: me, sameTab: true, presence: {} });
  const put = (id, m) => { const q = all.get(id); q ? q.presence = m : all.set(id, { peer: id, sameTab: false, presence: m }) };
  // A voice only counts when its sound really arrives. A call can look answered although the two networks never found each other.
  const ways = new Map, now_ = new Map; const drop = (id, w) => { const l = ways.get(id) || []; if (l.includes(w)) l.splice(l.indexOf(w), 1); if (!l.length) ways.delete(id); try { w.c.close() } catch {} };
  const choose = id => { const l = ways.get(id) || [], cur = now_.get(id), ok = l.filter(w => w.ok), best = ok.find(w => w.direct) || (ok.includes(cur) ? cur : ok[0]) || null; if (best === (cur || null)) return; best ? now_.set(id, best) : now_.delete(id); room.onvoice?.(id, best ? best.s : null); if (best?.direct) for (const w of [...l]) if (!w.direct) drop(id, w) };
  const forget = id => { for (const w of [...ways.get(id) || []]) drop(id, w); if (now_.delete(id)) room.onvoice?.(id, null) };
  const listen = async () => { for (const [id, l] of [...ways]) { for (const w of [...l]) { const pc = w.c.peerConnection, st = pc?.iceConnectionState; let got = -1; if (/connected|completed/.test(st || '')) try { (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && (r.kind || r.mediaType) === 'audio') got = Math.max(got, r.packetsReceived || 0) }) } catch {} const t = Date.now(); if (got > w.got) { w.got = got; w.at = t; w.ok = true } else if (t - w.at > 5000) w.ok = false; if (!pc || /failed|closed/.test(st || '') || t - w.at > 26000) { w.ok = false; drop(id, w) } } choose(id) } };
  const passed = new Map; // two friends whose networks will not talk to each other still hear each other: the host hands the voice on
  const hush = id => { const c = calls.get(id); calls.delete(id); try { c?.close() } catch {} };
  const lost = id => { conns.delete(id); far.delete(id); if (host) all.delete(id); else if (!conns.size && !far.size) for (const k of [...all.keys()]) if (k !== me) all.delete(k); hush(id); forget(id) };
  const room = { me, link: true, onvoice: null, get through() { return conns.size ? 'direct' : far.size ? 'relay' : '' }, peers: () => [...all.values()],
    leave: async () => { gone = true; if (!host) for (const r of relays) r.send(hostId + '/h', { i: me, bye: 1 }); for (const id of [...calls.keys()]) hush(id); peer?.destroy(); setTimeout(() => { for (const r of relays) r.close() }, 200) },
    async presence(m) { // the host passes everybody's place on to everybody
      all.get(me).presence = m; const s = host ? { n: ++n, m: Object.fromEntries([...all].map(([k, v]) => [k, k === me ? m : { nm: v.presence.nm, p: v.presence.p, e: v.presence.e, a: v.presence.a, h: v.presence.h, gh: v.presence.gh, vm: v.presence.vm }])) } : { n: ++n, m };
      for (const c of conns.values()) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) try { c.send(s) } catch {}
      if (far.size && ++tick % 2 === 0) { if (host) { const u = new Set(far.values()); for (const r of relays) if (u.has(r)) r.send(hostId + '/g', s) } else for (const r of new Set(far.values())) r.send(hostId + '/h', { i: me, ...s }) } },
    pass(to, from, stream) { const k = to + '|' + from; if (!host || !peer || !stream?.active || to.startsWith('g-') || passed.get(k)?.t > Date.now()) return; try { passed.get(k)?.c?.close() } catch {} try { passed.set(k, { c: peer.call(to, stream, { metadata: { from } }), t: Date.now() + 15000 }) } catch {} },
    redo(id) { const c = calls.get(id); if (c && Date.now() - (c.born || 0) < 9500) return; hush(id); wait.delete(id); callAll() }, // he says that he does not hear me
    voice(stream) { mic = stream; if (!mic) { for (const id of [...calls.keys()]) hush(id) } else callAll() } };
  // everyone who talks calls everyone else; a call that fails is tried again later and never touches the game
  const wait = new Map, fails = new Map; const callAll = () => { if (!mic || gone || !peer || peer.destroyed || peer.disconnected) return; for (const id of all.keys()) if (id !== me && !id.startsWith('g-') && !calls.has(id) && !(wait.get(id) > Date.now())) { wait.set(id, Date.now() + 8000); let c; try { c = peer.call(id, mic) } catch {} if (!c) continue; c.born = Date.now(); calls.set(id, c); const end = () => { if (calls.get(id) === c) calls.delete(id) }; c.on('close', end); c.on('error', end); const up = () => /connected|completed/.test(c.peerConnection?.iceConnectionState || ''); setTimeout(() => { if (calls.get(id) === c && !up()) { end(); fails.set(id, (fails.get(id) || 0) + 1); wait.set(id, Date.now() + Math.min(45000, fails.get(id) * 6000 - 6000)); try { c.close() } catch {} } else if (up()) fails.delete(id) }, 9000); c.on('iceStateChanged', s => { if (s === 'failed') { end(); try { c.close() } catch {} } }) } };
  const take = (id, d, via) => { // one message from the other side
    if (!d || !(d.n > (via.last || 0)) || !good(d.m)) return; via.last = d.n; via.heard = Date.now();
    if (host) { if (!all.has(id) && all.size > 5) return; put(id, d.m) } else { for (const [k, v] of Object.entries(d.m).slice(0, 7)) if (k !== me && good(v)) put(k, v); for (const k of [...all.keys()]) if (k !== me && !(k in d.m)) { all.delete(k); hush(k); forget(k) } } callAll() };
  if (peer) {
    peer.on('error', () => {}); // trouble with one player is never a reason to drop the others
    peer.on('call', c => { const id = c.metadata?.from && c.peer === hostId && all.has(c.metadata.from) ? c.metadata.from : c.peer; let w = null; c.on('stream', s => { if (w) { w.s = s; return } w = { c, s, direct: id === c.peer, ok: false, got: 0, at: Date.now() }; const l = ways.get(id) || []; for (const o of [...l]) if (o.direct === w.direct && !o.ok) drop(id, o); ways.has(id) ? ways.get(id).push(w) : ways.set(id, [w]) }); c.on('close', () => { if (w) { w.ok = false; drop(id, w); choose(id) } }); c.answer() });
    const ear = setInterval(() => gone ? clearInterval(ear) : listen(), 700);
    const back = setInterval(() => { if (gone || peer.destroyed) return clearInterval(back); if (peer.disconnected) try { peer.reconnect() } catch {} }, 4000); // stay findable for friends who come later
  }
  const wire = c => { const via = { heard: Date.now(), born: Date.now() }; conns.set(c.peer, c); if (far.has(c.peer)) far.delete(c.peer); const end = () => { if (conns.get(c.peer) === c) lost(c.peer) };
    const watch = setInterval(() => { if (gone || conns.get(c.peer) !== c) clearInterval(watch); else if (Date.now() - via.heard > (Date.now() - via.born < 90000 ? 40000 : 20000)) { clearInterval(watch); try { c.close() } catch {} end() } }, 1000); // a crashed computer never says goodbye
    c.on('close', end); c.on('error', () => {}); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') end() }); c.on('data', d => take(c.peer, d, via)) };
  const farWatch = () => { const h = new Map; const t = setInterval(() => { if (gone) return clearInterval(t); for (const [id, v] of h) if (Date.now() - v.heard > 20000) { h.delete(id); if (far.has(id)) lost(id) } }, 1000); return id => { if (!h.has(id)) h.set(id, { heard: Date.now() }); return h.get(id) } };
  if (host) {
    peer?.on('connection', c => c.on('open', () => wire(c)));
    const via = farWatch(); for (const u of RELAY) { const r = relay(u, hostId + '/h', d => { if (!d || typeof d.i !== 'string' || d.i.length > 60 || d.i === me || conns.has(d.i)) return; if (d.bye) return far.has(d.i) && lost(d.i); if (!far.has(d.i)) { if (all.size > 5) return; far.set(d.i, r) } if (far.get(d.i) !== r) return; if (d.hi) return; take(d.i, d, via(d.i)) }); relays.push(r) }
    if (!peer) for (let i = 0; !relays.some(r => r.up); i++) { if (i > 80) { for (const r of relays) r.close(); throw Error('server') } await new Promise(r => setTimeout(r, 100)) }
    return room;
  }
  // a guest knocks at both doors at once: the direct way is better, so it gets a short head start. If the relay was quicker, the direct way may still take over later.
  let why = peer ? 'none' : 'server'; await new Promise((ok, no) => {
    const via = farWatch(), t0 = Date.now(); let ready = null, over = false, dead = !peer, hi = 0; const end = f => { if (over) return; over = true; clearInterval(tm); clearInterval(hi); f() }, use = () => end(() => { far.set(hostId, ready.r); for (const q of relays) if (q !== ready.r) q.close(); take(hostId, ready.d, via(hostId)); ok() });
    for (const u of RELAY) { const r = relay(u, hostId + '/g', d => { if (!d || !good(d.m) || conns.size || !(hostId in d.m)) return; if (!far.size) { if (over) return; ready ??= { r }; if (ready.r === r) ready.d = d; if (dead || Date.now() - t0 > 4000) use() } else if (far.get(hostId) === r) take(hostId, d, via(hostId)) }); relays.push(r) }
    if (peer) { const c = peer.connect(hostId, { serialization: 'json', reliable: false }), bad = e => { if (e.type === 'peer-unavailable' && !conns.size) dead = true }; peer.on('error', bad); c.on('open', () => { if (gone || conns.size) return c.close(); if (over && !far.size) return c.close(); far.clear(); wire(c); for (const r of relays) r.close(); end(ok) }) }
    hi = setInterval(() => { for (const r of relays) r.send(hostId + '/h', { i: me, hi: 1 }) }, 400);
    const tm = setInterval(() => { const s = Date.now() - t0; if (s > 3000 && peer && !dead) why = 'path'; if (ready?.d && (dead || s > 4000)) return use(); if (s > (dead ? 7000 : 18000)) end(() => { for (const r of relays) r.close(); peer?.destroy(); no(Error(dead && peer ? 'none' : why)) }) }, 200);
  });
  return room;
}
