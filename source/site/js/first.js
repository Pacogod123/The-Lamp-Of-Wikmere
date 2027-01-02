// Runs before everything else. The app and the page remember a version that never finished starting and go back to an older one (boot.js). Closing the window early, or waiting at the sign-in form, is not a broken version: only three starts in a row that never got ready are, or one that stops with an error.
const STARTS = { k: 'wickmere-trying', n: 'wickmere-starts', set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } }, get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  begin() { const [v, c] = (this.get(this.n) || '').split(':'), me = String(window.WICK?.v ?? 0), t = v === me ? (+c || 0) + 1 : 1; this.set(this.n, me + ':' + t); if (t < 3) this.set(this.k, null); },
  ready() { this.set(this.n, null); this.set(this.k, null); this.set('wickmere-bad', null); }, failed() { if (window.WICK?.v) this.set(this.k, String(WICK.v)); } };
STARTS.begin();
