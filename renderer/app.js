/* Bridge — connection and remote control (renderer) */
(() => {
  const B = window.bridge;
  document.getElementById('checkUpdates').addEventListener('click', (e) => { e.preventDefault(); B.checkUpdates(); });
  const t = window.t;
  const $ = (s) => document.querySelector(s);

  const ID_PREFIX = 'bridge-';
  const PW_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
  const ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  /* ---------- helpers ---------- */
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('bridge.' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set: (k, v) => { try { localStorage.setItem('bridge.' + k, JSON.stringify(v)); } catch (_) {} },
  };
  const randDigits = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b % 10).join('').replace(/^0/, '1');
  const randPw = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => PW_CHARS[b % PW_CHARS.length]).join('');
  const fmtId = (id) => id.replace(/(\d{3})(?=\d)/g, '$1 ');
  const cleanId = (s) => (s || '').replace(/\D/g, '');

  let toastTimer;
  function toast(text, ms = 3500) {
    const t = $('#toast'); t.textContent = text; t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  }

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }

  function peerOptions() {
    const o = { config: { iceServers: ICE }, debug: 1 };
    if (B.env.peerHost) {
      o.host = B.env.peerHost;
      o.port = Number(B.env.peerPort) || 9000;
      o.path = '/';
      o.secure = B.env.peerSecure === '1';
    }
    return o;
  }

  /* ---------- state ---------- */
  let myId = B.env.testId || store.get('id', null);
  if (!myId) { myId = randDigits(9); store.set('id', myId); }
  let sessionPw = B.env.testPassword || randPw();
  let fixedPwHash = store.get('fixedPwHash', null);
  let peer = null;
  let platform = 'unknown';

  // host
  let activeConn = null;
  let activeCall = null;
  let stream = null;
  let globalFails = [];

  // viewer
  let vPeer = null, vConn = null, vCall = null;
  let controlOn = true;
  let hostScreen = null;
  const vPressed = new Set();

  /* ---------- UI: this computer ---------- */
  function renderMine() {
    $('#myId').textContent = fmtId(myId);
    $('#myPw').textContent = sessionPw;
    $('#allowControl').checked = store.get('allowControl', true);
    $('#fixedPwToggle').checked = !!fixedPwHash;
    $('#fixedPwBox').classList.toggle('hidden', !fixedPwHash && !$('#fixedPwToggle').checked);
    if (fixedPwHash) $('#fixedPw').placeholder = t('Išsaugotas — įvesk naują, jei nori pakeisti');
  }

  function setNet(state, text) {
    const n = $('#netStatus'); n.classList.remove('ok', 'bad');
    if (state) n.classList.add(state);
    $('#netText').textContent = text;
  }

  $('#newPw').onclick = () => { sessionPw = randPw(); renderMine(); toast(t('Sukurtas naujas slaptažodis')); };
  $('#copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText(t.copyText(fmtId(myId), sessionPw)); toast(t('Nukopijuota')); } catch (_) {}
  };
  $('#allowControl').onchange = (e) => {
    store.set('allowControl', e.target.checked);
    if (activeConn) activeConn.send({ t: 'control', on: e.target.checked });
    if (!e.target.checked) B.input({ t: 'release' });
  };
  $('#fixedPwToggle').onchange = (e) => {
    if (e.target.checked) { $('#fixedPwBox').classList.remove('hidden'); $('#fixedPw').focus(); }
    else { fixedPwHash = null; store.set('fixedPwHash', null); $('#fixedPwBox').classList.add('hidden'); toast(t('Nuolatinis slaptažodis išjungtas')); }
  };
  $('#saveFixedPw').onclick = async () => {
    const v = $('#fixedPw').value;
    if (v.length < 8) { toast(t('Slaptažodis turi būti bent 8 simbolių')); return; }
    fixedPwHash = await sha256('bridge:' + v);
    store.set('fixedPwHash', fixedPwHash);
    $('#fixedPw').value = '';
    renderMine();
    toast(t('Nuolatinis slaptažodis išsaugotas'));
  };
  $('#autoStart').onchange = async (e) => { $('#autoStart').checked = await B.autoStart(e.target.checked); };
  $('#kickBtn').onclick = () => endHostSession(t('Atjungei vartotoją'));

  /* ---------- HOST: priimti prisijungimus ---------- */
  let idRetries = 0;
  function startPeer() {
    setNet(null, t('Jungiamasi prie tinklo…'));
    peer = new Peer(ID_PREFIX + myId, peerOptions());
    peer.on('open', () => { idRetries = 0; setNet('ok', t('Pasiruošęs priimti prisijungimą')); });
    peer.on('connection', onIncoming);
    peer.on('disconnected', () => { setNet('bad', t('Atsijungta nuo tinklo, jungiamasi iš naujo…')); setTimeout(() => { try { peer.reconnect(); } catch (_) {} }, 2000); });
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        // The server still holds this computer's old session (e.g. right after a restart): retry the same ID later.
        // The ID never changes by itself, so the other computer can always find this one.
        idRetries += 1;
        const wait = Math.min(15000, 2000 * idRetries);
        setNet('bad', t.idTaken(Math.round(wait / 1000)));
        peer.destroy(); setTimeout(startPeer, wait);
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        setNet('bad', t('Nėra ryšio su tinklu. Bandoma iš naujo…'));
        setTimeout(() => { if (peer.destroyed) startPeer(); else try { peer.reconnect(); } catch (_) {} }, 4000);
      }
    });
  }

  // Protection against password guessing. Every attempt comes with a new internal ID,
  // so we count globally: 5 failures in a row = 1 min block, more than 20 in 10 min = block.
  let failStreak = 0, lockUntil = 0;
  function blocked() {
    const now = Date.now();
    globalFails = globalFails.filter(t => now - t < 10 * 60e3);
    return lockUntil > now || globalFails.length >= 20;
  }
  function noteFail() {
    const now = Date.now();
    globalFails.push(now);
    failStreak += 1;
    if (failStreak >= 5) { lockUntil = now + 60e3; failStreak = 0; toast(t('⚠️ Per daug neteisingų slaptažodžių — prisijungimai užblokuoti 1 min.'), 6000); }
  }

  async function passwordOk(pw) {
    if (typeof pw !== 'string' || !pw) return false;
    if (pw === sessionPw) return true;
    if (fixedPwHash && (await sha256('bridge:' + pw)) === fixedPwHash) return true;
    return false;
  }

  function onIncoming(conn) {
    let authed = false;
    const authTimer = setTimeout(() => { if (!authed) conn.close(); }, 15000);

    conn.on('data', async (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (!authed) {
        if (msg.t !== 'auth') return;
        if (blocked(conn.peer)) { conn.send({ t: 'denied', why: 'locked' }); setTimeout(() => conn.close(), 300); return; }
        if (!(await passwordOk(msg.pw))) {
          noteFail(conn.peer);
          conn.send({ t: 'denied', why: 'password' }); setTimeout(() => conn.close(), 300); return;
        }
        if (activeConn && activeConn.open) { conn.send({ t: 'denied', why: 'busy' }); setTimeout(() => conn.close(), 300); return; }
        authed = true; clearTimeout(authTimer);
        failStreak = 0;
        await beginHostSession(conn, msg);
        return;
      }
      if (conn !== activeConn) return;
      if (msg.t === 'bye') { endHostSession(t('Vartotojas atsijungė')); return; }
      if (await extraMessage(msg, conn, 'host')) return;
      if (!$('#allowControl').checked) return;
      if (['m', 'd', 'u', 'w', 'kd', 'ku', 'release'].includes(msg.t)) {
        if (msg.t === 'kd' || msg.t === 'ku') msg.p = conn.metadataPlatform;
        B.input(msg);
      }
    });
    conn.on('close', () => { clearTimeout(authTimer); if (conn === activeConn) endHostSession(t('Vartotojas atsijungė')); });
    conn.on('error', () => { if (conn === activeConn) endHostSession(t('Ryšys nutrūko')); });
  }

  async function beginHostSession(conn, msg) {
    activeConn = conn;
    conn.metadataPlatform = msg.p || 'unknown';
    const name = String(msg.name || t('Nežinomas kompiuteris')).slice(0, 60);
    try {
      stream = await captureScreen();
    } catch (err) {
      conn.send({ t: 'denied', why: 'capture', detail: String(err && err.message || err) });
      setTimeout(() => conn.close(), 300);
      activeConn = null;
      toast(t('Nepavyko užfiksuoti ekrano: ') + (err && err.message || err), 6000);
      return;
    }
    const info = await B.screenInfo();
    await B.input({ t: 'reset-size' });
    conn.send({ t: 'ok', screen: info, name: B.hostname, control: $('#allowControl').checked });
    activeCall = peer.call(conn.peer, stream);
    activeCall.on('close', () => { if (activeConn === conn) endHostSession(t('Ryšys nutrūko')); });
    tuneSender(activeCall);

    $('#hostPeerName').textContent = name;
    $('#hostSession').classList.remove('hidden');
    chats.host.log.innerHTML = '';
    setNet('ok', t('Kažkas prisijungęs prie šio kompiuterio'));
    toast(t.joined(name), 6000);
    B.flash();
  }

  async function captureScreen() {
    const src = await B.screenSource();
    if (!src) throw new Error(t('nerastas ekranas'));
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src.id, maxWidth: 3840, maxHeight: 2160, maxFrameRate: 30 } },
    });
    s.getVideoTracks().forEach(t => { try { t.contentHint = 'detail'; } catch (_) {} });
    return s;
  }

  const QUALITY = {
    fast: { maxBitrate: 2_500_000, maxFramerate: 30, scale: 2, pref: 'maintain-framerate' },
    balanced: { maxBitrate: 8_000_000, maxFramerate: 30, scale: 1, pref: 'maintain-resolution' },
    best: { maxBitrate: 20_000_000, maxFramerate: 30, scale: 1, pref: 'maintain-resolution' },
  };
  let quality = 'balanced';
  function applyQuality(call) {
    const pc = call && call.peerConnection; if (!pc) return;
    const q = QUALITY[quality] || QUALITY.balanced;
    pc.getSenders().forEach(sender => {
      if (!sender.track || sender.track.kind !== 'video') return;
      const p = sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = q.maxBitrate;
      p.encodings[0].maxFramerate = q.maxFramerate;
      p.encodings[0].scaleResolutionDownBy = q.scale;
      p.degradationPreference = q.pref;
      sender.setParameters(p).catch(() => {});
    });
  }
  function tuneSender(call) {
    const pc = call.peerConnection;
    if (!pc) return;
    quality = 'balanced';
    pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') applyQuality(call); });
  }

  /* ---------- 1.2: chat, files, clipboard (both sides use the same data connection) ---------- */
  const chats = {
    host: { panel: $('#hostChatPanel'), log: $('#hostChatLog'), form: $('#hostChatForm'), input: $('#hostChatInput'), btn: $('#hChat'), unread: 0, conn: () => activeConn },
    viewer: { panel: $('#chatPanel'), log: $('#chatLog'), form: $('#chatForm'), input: $('#chatInput'), btn: $('#vChat'), unread: 0, conn: () => vConn },
  };
  function chatLine(side, cls, text, onClick) {
    const c = chats[side];
    const m = document.createElement('div'); m.className = 'm ' + cls;
    if (onClick) { const a = document.createElement('a'); a.textContent = text; a.onclick = onClick; m.appendChild(a); } else m.textContent = text;
    c.log.appendChild(m); c.log.scrollTop = c.log.scrollHeight;
    if (cls === 'them' && c.panel.classList.contains('hidden')) { c.unread++; c.btn.innerHTML = '💬<span class="badge">' + c.unread + '</span>'; toast('💬 ' + text.slice(0, 80)); }
  }
  function toggleChat(side, show) {
    const c = chats[side];
    const on = show ?? c.panel.classList.contains('hidden');
    c.panel.classList.toggle('hidden', !on);
    if (on) { c.unread = 0; c.btn.textContent = '💬'; setTimeout(() => c.input.focus(), 30); }
  }
  for (const side of ['host', 'viewer']) {
    const c = chats[side];
    c.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = c.input.value.trim(); const conn = c.conn();
      if (!text || !conn || !conn.open) return;
      conn.send({ t: 'chat', text: text.slice(0, 2000) });
      chatLine(side, 'me', text); c.input.value = '';
    });
    c.input.addEventListener('keydown', (e) => e.stopPropagation(), true);
    c.input.addEventListener('keyup', (e) => e.stopPropagation(), true);
  }
  $('#hChat').onclick = () => toggleChat('host');
  $('#vChat').onclick = () => toggleChat('viewer');
  $('#chatClose').onclick = () => toggleChat('viewer', false);
  $('#hChatClose').onclick = () => toggleChat('host', false);

  // files: sent in 11 KB pieces (PeerJS JSON messages must stay under ~16 KB); waits when the connection's buffer is full
  const MAX_FILE = 500 * 1024 * 1024;
  const incoming = new Map();
  async function sendFile(file, side) {
    const conn = chats[side].conn();
    if (!conn || !conn.open) return;
    if (file.size > MAX_FILE) { toast(t('Failas per didelis (daugiausia 500 MB)')); return; }
    const id = randPw(10);
    conn.send({ t: 'fs', id, name: file.name, size: file.size });
    chatLine(side, 'sys', t.sending(file.name));
    const buf = new Uint8Array(await file.arrayBuffer());
    const CH = 11 * 1024;
    for (let off = 0; off < buf.length; off += CH) {
      const dc = conn.dataChannel;
      while (dc && dc.bufferedAmount > 4 * 1024 * 1024) { await new Promise(r => setTimeout(r, 20)); if (!conn.open) return; }
      let bin = ''; const part = buf.subarray(off, off + CH);
      for (let i = 0; i < part.length; i += 0x8000) bin += String.fromCharCode.apply(null, part.subarray(i, i + 0x8000));
      conn.send({ t: 'fc', id, d: btoa(bin) });
    }
    conn.send({ t: 'fe', id });
    chatLine(side, 'sys', t.sent(file.name));
  }
  function pickAndSend(side) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
    inp.onchange = async () => { for (const f of inp.files) await sendFile(f, side); };
    inp.click();
  }
  $('#hFile').onclick = () => pickAndSend('host');
  $('#vFile').onclick = () => pickAndSend('viewer');
  // drag a file onto the remote screen to send it
  const stageEl = $('#stage');
  stageEl.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#vDrop').classList.remove('hidden'); } });
  stageEl.addEventListener('dragleave', () => $('#vDrop').classList.add('hidden'));
  stageEl.addEventListener('drop', async (e) => { e.preventDefault(); $('#vDrop').classList.add('hidden'); for (const f of e.dataTransfer.files) await sendFile(f, 'viewer'); });

  // clipboard
  async function sendClipboard(side) {
    const conn = chats[side].conn(); if (!conn || !conn.open) return;
    const text = await B.clipRead();
    if (!text) { toast(t('Iškarpinė tuščia')); return; }
    conn.send({ t: 'clip', text: text.slice(0, 1_000_000) });
    toast(t('Iškarpinė nusiųsta'));
  }
  $('#hClip').onclick = () => sendClipboard('host');
  $('#vClip').onclick = () => sendClipboard('viewer');
  $('#vClipGet').onclick = () => { if (vConn && vConn.open) vConn.send({ t: 'clip-get' }); };
  $('#vQuality').onchange = (e) => { if (vConn && vConn.open) vConn.send({ t: 'quality', level: e.target.value }); };

  // returns true when the message was one of these extras
  async function extraMessage(msg, conn, side) {
    const trusted = side === 'viewer' || $('#allowControl').checked; // the host only accepts files/clipboard when control is allowed
    switch (msg.t) {
      case 'chat':
        if (typeof msg.text === 'string') chatLine(side, 'them', msg.text.slice(0, 2000));
        return true;
      case 'fs':
        if (!trusted || typeof msg.id !== 'string' || !(msg.size <= MAX_FILE)) return true;
        incoming.set(msg.id, { name: String(msg.name || 'file'), size: msg.size, parts: [], got: 0 });
        chatLine(side, 'sys', t.receiving(String(msg.name || 'file')));
        return true;
      case 'fc': {
        const f = incoming.get(msg.id); if (!f || typeof msg.d !== 'string') return true;
        const bin = atob(msg.d); const part = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) part[i] = bin.charCodeAt(i);
        f.parts.push(part); f.got += part.length;
        if (f.got > f.size) incoming.delete(msg.id);
        return true;
      }
      case 'fe': {
        const f = incoming.get(msg.id); if (!f) return true;
        incoming.delete(msg.id);
        const all = new Uint8Array(f.got); let o = 0; for (const p of f.parts) { all.set(p, o); o += p.length; }
        const where = await B.fileSave(f.name, all);
        chatLine(side, 'sys', t.received(f.name), () => B.fileShow(where));
        toast(t.received(f.name));
        return true;
      }
      case 'clip':
        if (!trusted || typeof msg.text !== 'string') return true;
        await B.clipWrite(msg.text);
        toast(t('Gauta iškarpinė – gali įklijuoti'));
        return true;
      case 'clip-get':
        if (side === 'host' && trusted) conn.send({ t: 'clip', text: (await B.clipRead()).slice(0, 1_000_000) });
        return true;
      case 'quality':
        if (side === 'host' && QUALITY[msg.level]) { quality = msg.level; applyQuality(activeCall); }
        return true;
    }
    return false;
  }

  // connection quality for the viewer: ping, frames per second, speed
  let statsTimer = null, lastBytes = 0, lastAt = 0;
  function startStats() {
    clearInterval(statsTimer); lastBytes = 0; lastAt = 0;
    statsTimer = setInterval(async () => {
      const pc = vCall && vCall.peerConnection; if (!pc) return;
      let fps = 0, bytes = 0, rtt = null;
      (await pc.getStats()).forEach(r => {
        if (r.type === 'inbound-rtp' && r.kind === 'video') { fps = r.framesPerSecond || 0; bytes = r.bytesReceived || 0; }
        if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime != null) rtt = r.currentRoundTripTime;
      });
      const now = performance.now();
      const mbps = lastAt ? ((bytes - lastBytes) * 8) / ((now - lastAt) / 1000) / 1e6 : 0;
      lastBytes = bytes; lastAt = now;
      $('#vStats').textContent = `${rtt != null ? Math.round(rtt * 1000) + ' ms · ' : ''}${Math.round(fps)} fps · ${mbps.toFixed(1)} Mb/s`;
    }, 1000);
  }

  function endHostSession(reason) {
    const conn = activeConn;
    activeConn = null;
    B.input({ t: 'release' });
    if (activeCall) { try { activeCall.close(); } catch (_) {} activeCall = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (conn) { try { conn.send({ t: 'bye' }); } catch (_) {} setTimeout(() => { try { conn.close(); } catch (_) {} }, 200); }
    $('#hostSession').classList.add('hidden');
    $('#hostChatPanel').classList.add('hidden');
    if (peer && peer.open) setNet('ok', t('Pasiruošęs priimti prisijungimą'));
    if (reason && conn) toast(reason);
    // The one-time password changes after each session (the permanent one stays)
    if (conn && !B.env.testPassword) { sessionPw = randPw(); renderMine(); }
  }

  /* ---------- VIEWER: prisijungti prie kito ---------- */
  // address book: recent computers; a password is kept only if you tick "remember" (encrypted by the system)
  const recent = store.get('recent', []);
  function renderRecent() {
    const box = $('#recentBox'); box.innerHTML = '';
    recent.slice(0, 8).forEach(r => {
      const d = document.createElement('span'); d.className = 'rc';
      const label = document.createElement('span'); label.textContent = `${r.sealed ? '🔑 ' : ''}${r.name || t('Kompiuteris')} · ${fmtId(r.id)}`;
      label.style.cursor = 'pointer';
      label.onclick = () => { $('#peerId').value = fmtId(r.id); $('#peerPw').value = ''; $('#peerPw').focus(); };
      d.appendChild(label);
      if (r.sealed) {
        const go = document.createElement('button'); go.className = 'go'; go.textContent = t('Jungtis');
        go.onclick = async () => { const pw = await B.unseal(r.sealed); if (pw) { $('#peerId').value = fmtId(r.id); connectTo(r.id, pw); } else toast(t('Slaptažodžio nepavyko atkurti – įvesk jį dar kartą')); };
        d.appendChild(go);
      }
      const rm = document.createElement('button'); rm.textContent = '✕'; rm.title = t('Pašalinti');
      rm.onclick = () => { const i = recent.indexOf(r); if (i >= 0) recent.splice(i, 1); store.set('recent', recent); renderRecent(); };
      d.appendChild(rm);
      box.appendChild(d);
    });
  }
  async function rememberRecent(id, name, pw) {
    const i = recent.findIndex(r => r.id === id); const old = i >= 0 ? recent.splice(i, 1)[0] : null;
    const entry = { id, name, sealed: old && old.sealed };
    if (pw) entry.sealed = await B.seal(pw);
    recent.unshift(entry); recent.length = Math.min(recent.length, 8);
    store.set('recent', recent); renderRecent();
  }

  $('#peerId').addEventListener('input', (e) => { const d = cleanId(e.target.value).slice(0, 9); e.target.value = fmtId(d); });

  function connectMsg(text, cls) { const m = $('#connectMsg'); m.textContent = text; m.className = 'msg' + (cls ? ' ' + cls : ''); }

  $('#connectForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = cleanId($('#peerId').value);
    const pw = $('#peerPw').value.trim();
    if (id.length !== 9) { connectMsg(t('ID turi būti 9 skaitmenys'), 'bad'); return; }
    if (id === myId) { connectMsg(t('Tai šio kompiuterio ID'), 'bad'); return; }
    if (!pw) { connectMsg(t('Įvesk slaptažodį'), 'bad'); return; }
    connectTo(id, pw);
  });

  function connectTo(id, pw) {
    disconnectViewer(true);
    $('#connectBtn').disabled = true;
    connectMsg(t('Jungiamasi…'));
    let settled = false;
    const fail = (text) => { if (settled) return; settled = true; $('#connectBtn').disabled = false; connectMsg(text, 'bad'); disconnectViewer(true); };
    const timer = setTimeout(() => fail(t('Kompiuteris neatsako. Patikrink ID ir ar ten įjungtas Bridge.')), 25000);

    const p = new Peer(ID_PREFIX + 'v-' + randPw(12), peerOptions());
    vPeer = p;
    const current = () => vPeer === p; // is this attempt still the current one
    p.on('error', (err) => {
      if (!current()) return;
      clearTimeout(timer);
      if (err.type === 'peer-unavailable') fail(t('Kompiuteris su tokiu ID neprisijungęs prie tinklo.'));
      else if (!settled) fail(t('Ryšio klaida: ') + err.type);
    });
    p.on('call', (call) => {
      if (!current()) { try { call.close(); } catch (_) {} return; }
      vCall = call;
      call.answer();
      call.on('stream', (s) => {
        if (!current()) return;
        const v = $('#remote'); v.srcObject = s; v.play().catch(() => {});
        $('#vWait').classList.add('hidden');
      });
      call.on('close', () => { if (current() && vConn) endViewer(t('Ryšys nutrūko')); });
    });
    p.on('open', () => {
      if (!current()) return;
      const conn = p.connect(ID_PREFIX + id, { reliable: true, serialization: 'json' });
      vConn = conn;
      conn.on('open', () => { if (vConn === conn) conn.send({ t: 'auth', pw, name: B.hostname, p: platform }); });
      conn.on('data', (msg) => {
        if (vConn !== conn || !msg || typeof msg !== 'object') return;
        if (msg.t === 'ok') {
          clearTimeout(timer); settled = true;
          $('#connectBtn').disabled = false; connectMsg('');
          hostScreen = msg.screen;
          rememberRecent(id, msg.name, $('#rememberPw').checked ? pw : null);
          openViewer(msg.name || fmtId(id), msg.screen, msg.control !== false);
        } else if (msg.t === 'denied') {
          clearTimeout(timer);
          const why = { password: t('Neteisingas slaptažodis.'), busy: t('Prie šio kompiuterio jau kažkas prisijungęs.'), locked: t('Per daug neteisingų bandymų. Palauk minutę.'), capture: t('Kitas kompiuteris negali rodyti ekrano.') }[msg.why] || t('Prisijungti neleista.');
          fail(why);
        } else if (msg.t === 'control') {
          setControlAllowed(msg.on);
        } else if (['chat', 'fs', 'fc', 'fe', 'clip'].includes(msg.t)) {
          extraMessage(msg, conn, 'viewer');
        } else if (msg.t === 'bye') {
          endViewer(t('Kitas kompiuteris nutraukė ryšį'));
        }
      });
      conn.on('close', () => { if (settled && vConn === conn) endViewer(t('Ryšys nutrūko')); });
    });
  }

  let hostAllowsControl = true;
  function setControlAllowed(on) {
    hostAllowsControl = on;
    updateControlBtn();
    if (!on) toast(t('Kitas kompiuteris išjungė valdymą — tik peržiūra'));
  }
  function updateControlBtn() {
    const btn = $('#vControl');
    const active = controlOn && hostAllowsControl;
    btn.textContent = !hostAllowsControl ? t('👁️ Tik peržiūra') : (controlOn ? t('🖱️ Valdau') : t('👁️ Žiūriu'));
    btn.disabled = !hostAllowsControl;
    $('#stage').classList.toggle('control', active);
  }

  function openViewer(name, screenInfo, control) {
    $('#vName').textContent = name;
    $('#vInfo').textContent = screenInfo ? `${screenInfo.width}×${screenInfo.height}` : '';
    $('#vWait').classList.remove('hidden');
    $('#home').classList.add('hidden');
    $('#viewer').classList.remove('hidden');
    controlOn = true; hostAllowsControl = control; updateControlBtn();
    chats.viewer.log.innerHTML = ''; $('#vQuality').value = 'balanced'; $('#vStats').textContent = '';
    startStats();
  }

  function endViewer(reason) {
    if (!vConn && !vPeer) return;
    disconnectViewer(false);
    $('#viewer').classList.add('hidden');
    $('#home').classList.remove('hidden');
    $('#chatPanel').classList.add('hidden'); clearInterval(statsTimer);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (reason) toast(reason);
  }

  function disconnectViewer(silent) {
    releaseAllRemote();
    if (vConn) { try { if (vConn.open) vConn.send({ t: 'bye' }); } catch (_) {} const c = vConn; vConn = null; setTimeout(() => { try { c.close(); } catch (_) {} }, 150); }
    if (vCall) { try { vCall.close(); } catch (_) {} vCall = null; }
    if (vPeer) { const p = vPeer; vPeer = null; setTimeout(() => { try { p.destroy(); } catch (_) {} }, 300); }
    const v = $('#remote'); if (v.srcObject) { v.srcObject = null; }
  }

  $('#vDisconnect').onclick = () => endViewer(t('Atsijungei'));
  $('#vControl').onclick = () => { controlOn = !controlOn; if (!controlOn) releaseAllRemote(); updateControlBtn(); };
  $('#vFull').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else $('#viewer').requestFullscreen().catch(() => {});
  };
  document.addEventListener('fullscreenchange', () => $('#viewer').classList.toggle('fs', !!document.fullscreenElement));
  $('#stage').addEventListener('mousemove', (e) => {
    if ($('#viewer').classList.contains('fs')) $('#vbar').classList.toggle('show', e.clientY < 40);
  });

  /* ---------- VIEWER: control input ---------- */
  function canControl() { return vConn && vConn.open && controlOn && hostAllowsControl; }
  function send(ev) { if (canControl()) vConn.send(ev); }

  // Video uses object-fit: contain, so work out where the picture really is
  function normPoint(e) {
    const v = $('#remote');
    const r = v.getBoundingClientRect();
    const vw = v.videoWidth || (hostScreen && hostScreen.width) || r.width;
    const vh = v.videoHeight || (hostScreen && hostScreen.height) || r.height;
    const scale = Math.min(r.width / vw, r.height / vh);
    const w = vw * scale, h = vh * scale;
    const ox = r.left + (r.width - w) / 2, oy = r.top + (r.height - h) / 2;
    const x = (e.clientX - ox) / w, y = (e.clientY - oy) / h;
    if (x < 0 || y < 0 || x > 1 || y > 1) return null;
    return { x, y };
  }

  let pendingMove = null, moveScheduled = false;
  const stage = $('#stage');
  stage.addEventListener('mousemove', (e) => {
    const p = normPoint(e); if (!p) return;
    pendingMove = p;
    if (!moveScheduled) {
      moveScheduled = true;
      requestAnimationFrame(() => { moveScheduled = false; if (pendingMove) { send({ t: 'm', x: pendingMove.x, y: pendingMove.y }); pendingMove = null; } });
    }
  });
  const BTN = ['left', 'middle', 'right'];
  stage.addEventListener('mousedown', (e) => {
    const p = normPoint(e); if (!p) return;
    e.preventDefault();
    send({ t: 'm', x: p.x, y: p.y });
    send({ t: 'd', b: BTN[e.button] });
  });
  window.addEventListener('mouseup', (e) => { if (!$('#viewer').classList.contains('hidden')) send({ t: 'u', b: BTN[e.button] }); });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('wheel', (e) => { e.preventDefault(); send({ t: 'w', dx: e.deltaX, dy: e.deltaY }); }, { passive: false });

  const typingHere = (e) => e.target && e.target.closest && e.target.closest('.chat, input, select, textarea');
  window.addEventListener('keydown', (e) => {
    if ($('#viewer').classList.contains('hidden') || !canControl() || typingHere(e)) return;
    e.preventDefault();
    if (e.repeat && vPressed.has(e.code)) { send({ t: 'kd', code: e.code }); return; }
    vPressed.add(e.code);
    send({ t: 'kd', code: e.code });
  }, true);
  window.addEventListener('keyup', (e) => {
    if ($('#viewer').classList.contains('hidden') || !canControl() || typingHere(e)) return;
    e.preventDefault();
    vPressed.delete(e.code);
    send({ t: 'ku', code: e.code });
  }, true);
  // Window lost focus: release keys so none stay stuck
  window.addEventListener('blur', releaseAllRemote);
  function releaseAllRemote() {
    if (vConn && vConn.open) {
      for (const code of vPressed) { try { vConn.send({ t: 'ku', code }); } catch (_) {} }
      try { vConn.send({ t: 'release' }); } catch (_) {}
    }
    vPressed.clear();
  }

  /* ---------- paleidimas ---------- */
  (async () => {
    platform = await B.platform();
    $('#autoStart').checked = await B.autoStart();
    renderMine();
    renderRecent();
    startPeer();
  })();

  // testams
  window.__bridgeTest = { connectTo, sendFile, get myId() { return myId; }, get sessionPw() { return sessionPw; } };
})();
