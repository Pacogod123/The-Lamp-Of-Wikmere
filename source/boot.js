// The Lamp of Wickmere: starts the newest version it has, and looks for newer ones.
(() => {
  const $id = i => document.getElementById(i), built = JSON.parse($id('pack').textContent), address = built.address, hosted = !!built.hosted, KEEP = 'pack', TRY = 'wickmere-trying', BAD = 'wickmere-bad';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('wickmere-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const get = async () => { const d = await db(); return new Promise((ok, no) => { const r = d.transaction('f').objectStore('f').get(KEEP); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
  const put = async p => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(p, KEEP); t.oncomplete = ok; t.onerror = () => no(t.error); }); };
  const valid = p => p && Number.isInteger(p.v) && ['html', 'css', 'lib', 'js'].every(k => typeof p[k] === 'string' && p[k].length > 200);
  const from = () => { const s = typeof now.server === 'string' && /^https?:\/\//.test(now.server) ? now.server.replace(/\/$/, '') + '/update/' : ''; return hosted ? ['/update/'] : [s, address].filter(Boolean); }; // the game server first, so everyone changes version together. GitHub is the spare
  let used = '';
  const load = async (name, ms) => { if (name === 'game.json') return load1(used, name, ms); let err; for (const a of from()) try { const r = await load1(a, name, ms); used = a; return r; } catch (e) { err = e; } throw err || new Error('no address'); };
  const load1 = async (address, name, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(`${address}${name}?t=${Date.now()}`, { cache: 'no-store', signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  const msg = t => { const e = $id('bootmsg'); if (e) e.textContent = t; };
  let now = built, ready = 0;
  const newest = async ms => { const i = await load('version.json', ms); return Number.isInteger(i?.v) && i.v > Math.max(now.v, ready) && String(i.v) !== ls.get(BAD) ? i : null; };
  const fetchPack = async i => { const p = await load('game.json', 60000); if (!valid(p) || p.v < i.v) throw new Error('incomplete'); await put(p).catch(() => { }); return p; };
  window.WICK = { hosted, address: address || (hosted ? '/update/' : ''), get v() { return now.v; }, text: () => `Version ${now.v}.${WICK.address ? ready ? ` Version ${ready} is ready. Restart the game to use it.` : ' New versions arrive by themselves when you are online.' : ''}`,
    async check(asked) { if (!WICK.address) return; try { const i = await newest(8000); if (!i) { if (asked) log(ready ? 'The new version is ready. Restart to use it.' : 'You have the newest version.', '#a8e0ff'); return; } if (asked) log('Downloading the new version.', '#a8e0ff'); await fetchPack(i); ready = i.v; offer(i); } catch { if (asked) log('Could not reach the update address. Are you online?', '#ffb08f'); } } };
  function offer(i) { let b = $id('newver'); if (b) b.remove(); b = document.createElement('div'); b.id = 'newver'; const t = document.createElement('span'), y = document.createElement('button'), n = document.createElement('button'); t.textContent = `A new version is ready.${i.note ? ' ' + String(i.note).slice(0, 140) : ''}`; y.textContent = 'Restart now'; n.textContent = 'Later'; y.onclick = () => { try { save(); } catch { } location.reload(); }; n.onclick = () => b.remove(); b.append(t, y, n); document.body.append(b); }
  function run(p) {
    now = p; ls.set(TRY, String(p.v)); const st = document.createElement('style'); st.textContent = p.css; document.head.append(st); document.body.innerHTML = p.html; for (const k of ['lib', 'js']) { const s = document.createElement('script'); s.textContent = p[k]; document.body.append(s); }
    const w = setInterval(() => { const g = $id('go'); if (g && !g.disabled) { clearInterval(w); ls.set(TRY, null); } }, 200); if (WICK.address) setInterval(() => WICK.check(), 10 * 60 * 1000);
  }
  (async () => {
    let p = built; const kept = await get().catch(() => null), failed = ls.get(TRY); if (failed && Number(failed) > built.v) ls.set(BAD, failed); // a version that never finished starting is not tried again
    if (valid(kept) && kept.v > p.v && String(kept.v) !== ls.get(BAD)) p = kept; now = p;
    if (WICK.address) { msg('Checking for updates'); try { const i = await newest(3500); if (i) { msg('Getting the new version'); p = await fetchPack(i); } } catch { } }
    msg('Building the world'); setTimeout(() => run(p), 30);
  })();
})();
