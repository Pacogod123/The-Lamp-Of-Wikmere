// Update warnings for the online game: a countdown everyone sees before a new version arrives.
// The warning is one shared note, live/update: { at: time in milliseconds, note: what is new }. Only the owner and editors can write it.
const NOTICE = {
  at: 0, note: '', said: new Set(), over: false,
  async start() { setInterval(() => this.tick(), 500); if (ONLINE.use || !window.claude?.use) return; const db = await claude.use('db'); if (!db) return; db.doc('live/update').onSnapshot(s => { const d = s.exists ? s.data() : null, at = num(d?.at, 0, 9e15); if (!d || at < Date.now() - 180000) return this.clear(); this.set(at, str(d.note, 160)); }, () => { }); },
  set(at, note) { if (at !== this.at) { this.said.clear(); this.over = false; } this.at = at; this.note = note; this.tick(); },
  clear() { const was = this.at && !this.over && this.at > Date.now(); this.at = 0; $('notice').hidden = true; if (!$('updating').hidden) { $('updating').hidden = true; G.paused = false; } if (was && G.started) log('The update was called off. Carry on playing.', '#a8e0ff'); },
  tick() {
    if (!this.at) return; const left = Math.ceil((this.at - Date.now()) / 1000), box = $('notice');
    if (left > 0) {
      box.hidden = false; box.classList.toggle('soon', left <= 60); const t = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if ($('noticeT').textContent !== t) $('noticeT').textContent = t; $('noticeN').textContent = left <= 60 ? 'Finish your fight and pick up your things. Your game saves by itself.' : this.note ? `New: ${this.note}` : 'Your game saves by itself.';
      const step = [600, 300, 120, 60, 30, 10].filter(s => left <= s).pop(); if (step && !this.said.has(step)) { this.said.add(step); if (G.started) { log(`The game updates in ${left >= 90 ? `${Math.round(left / 60)} minutes` : `${left} seconds`}.`, '#ffb08f'); sfx(left <= 60 ? 'level' : 'quest'); } } return;
    }
    box.hidden = true; if (this.over) return;
    if ($('updating').hidden) { $('updating').hidden = false; if (G.started) { if (openPanel === 'trade') NET.endTrade('The trade was cancelled for the update.'); G.paused = true; lastCloud = 0; save(); } }
    if (G.started) try { localStorage.setItem('wickmere-resume', String(Date.now())); } catch { }
    if (left < -170) { this.over = true; $('updating').hidden = true; G.paused = !$('talk').hidden || ['menu', 'shop', 'craft', 'bank', 'market', 'plot', 'build', 'ways'].includes(openPanel); try { localStorage.removeItem('wickmere-resume'); } catch { } if (G.started) log('The update is taking longer than planned. Carry on playing.', '#a8e0ff'); }
  },
  resume() { // straight back into the game after an update, instead of the title screen
    let t = 0; try { t = Number(localStorage.getItem('wickmere-resume')) || 0; localStorage.removeItem('wickmere-resume'); } catch { } if (!saved || G.started || Date.now() - t > 240000) return false; begin(saved); banner('Updated', 'Welcome back'); return true;
  }
};
