// Online play without any account. A free public server only introduces the players to each other;
// after that everything, voices included, goes straight from one computer to the other.
const PRE = 'lost-property-game-', OPT = window.LP_PEER || { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
const lib = () => window.Peer ? Promise.resolve(window.Peer) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('peerjs.js', import.meta.url); s.onload = () => ok(window.Peer); s.onerror = () => no(Error('lib')); document.head.append(s) });
const open = (Peer, id) => new Promise((ok, no) => { const p = id ? new Peer(id, OPT) : new Peer(OPT), t = setTimeout(() => { p.destroy(); no(Error('server')) }, 14000); p.on('open', () => { clearTimeout(t); ok(p) }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); no(Error(e.type === 'unavailable-id' ? 'taken' : 'server')) } }) });
export async function join(code, host) {
  const Peer = await lib(), hostId = PRE + code, peer = await open(Peer, host ? hostId : null), me = peer.id, all = new Map([[me, { peer: me, sameTab: true, presence: {} }]]), conns = new Map, calls = new Map; let mic = null, n = 0, gone = false;
  const room = { me, link: true, onvoice: null, peers: () => [...all.values()], leave: async () => { gone = true; for (const c of calls.values()) c.close(); peer.destroy() },
    async presence(m) { // the host passes everybody's place on to everybody
      all.get(me).presence = m; const s = host ? { n: ++n, m: Object.fromEntries([...all].map(([k, v]) => [k, k === me ? m : { nm: v.presence.nm, p: v.presence.p, e: v.presence.e, a: v.presence.a }])) } : { n: ++n, m };
      for (const c of conns.values()) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s) },
    voice(stream) { mic = stream; if (!mic) { for (const c of calls.values()) c.close(); calls.clear() } else callAll() } };
  const callAll = () => { if (mic && !gone) for (const id of all.keys()) if (id !== me && !calls.has(id)) { const c = peer.call(id, mic); if (!c) continue; calls.set(id, c); const end = () => { if (calls.get(id) === c) calls.delete(id) }; c.on('close', end); c.on('error', end) } };
  peer.on('call', c => { c.on('stream', s => room.onvoice?.(c.peer, s)); c.on('close', () => room.onvoice?.(c.peer, null)); c.answer() });
  peer.on('disconnected', () => { if (!gone) setTimeout(() => { if (!gone && !peer.destroyed) peer.reconnect() }, 2500) }); // only the introductions stop, the game goes on
  const lost = id => { conns.delete(id); all.delete(id); calls.get(id)?.close(); calls.delete(id); room.onvoice?.(id, null) };
  const wire = c => { let last = 0, heard = Date.now(); const watch = setInterval(() => { if (gone || conns.get(c.peer) !== c) clearInterval(watch); else if (Date.now() - heard > 9000) { clearInterval(watch); c.close(); lost(c.peer) } }, 1000); // a crashed computer never says goodbye
    conns.set(c.peer, c); c.on('close', () => lost(c.peer)); c.on('error', () => {}); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') lost(c.peer) });
    c.on('data', d => { if (!d || typeof d !== 'object' || !(d.n > last) || !d.m || typeof d.m !== 'object') return; last = d.n; heard = Date.now();
      if (host) { if (!all.has(c.peer) && all.size > 5) return c.close(); const q = all.get(c.peer); q ? q.presence = d.m : all.set(c.peer, { peer: c.peer, sameTab: false, presence: d.m }) }
      else { for (const [k, v] of Object.entries(d.m).slice(0, 7)) if (k !== me && v && typeof v === 'object') { const q = all.get(k); q ? q.presence = v : all.set(k, { peer: k, sameTab: false, presence: v }) } for (const k of [...all.keys()]) if (k !== me && !(k in d.m)) { all.delete(k); room.onvoice?.(k, null) } } callAll() }) };
  if (host) peer.on('connection', c => c.on('open', () => wire(c)));
  else await new Promise((ok, no) => { const c = peer.connect(hostId, { serialization: 'json', reliable: false }), t = setTimeout(() => { peer.destroy(); no(Error('path')) }, 20000); c.on('open', () => { clearTimeout(t); wire(c); ok() }); peer.on('error', e => { if (e.type === 'peer-unavailable') { clearTimeout(t); peer.destroy(); no(Error('none')) } }) });
  return room;
}
