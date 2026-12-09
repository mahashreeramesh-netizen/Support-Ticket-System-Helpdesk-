/* =========================================================================
   TicketHub – utils.js
   Small helper functions used across the app: DOM helpers, formatting,
   ids, hashing, toasts, modals and file downloads.
   ========================================================================= */

/* ---------- DOM helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Escape text before it goes into an HTML string. */
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escape text and keep line breaks (used for ticket descriptions and replies). */
function escMultiline(value) {
  return esc(value).replace(/\n/g, '<br>');
}

/* ---------- safe browser storage ----------
   Falls back to memory when localStorage is blocked (e.g. private mode
   or a sandboxed frame) so the app still works for the session. */
function memoryStorage() {
  const data = {};
  return {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: k => { delete data[k]; },
    clear: () => { Object.keys(data).forEach(k => delete data[k]); }
  };
}
function pickStorage(name) {
  try {
    const s = window[name];
    s.setItem('__th_test', '1');
    s.removeItem('__th_test');
    return s;
  } catch (err) {
    return memoryStorage();
  }
}
const LS = typeof window !== 'undefined' ? pickStorage('localStorage') : memoryStorage();
const SS = typeof window !== 'undefined' ? pickStorage('sessionStorage') : memoryStorage();

/* ---------- ids ---------- */
function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- dates ---------- */
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ', ' +
    d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

/** "just now", "5 min ago", "3 h ago", "2 days ago" */
function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return min + ' min ago';
  const hrs = Math.round(min / 60);
  if (hrs < 24) return hrs + ' h ago';
  const days = Math.round(hrs / 24);
  if (days < 30) return days + (days === 1 ? ' day ago' : ' days ago');
  return formatDate(iso);
}

/** Turns a duration in milliseconds into "2h 15m" / "3d 4h". */
function formatDuration(ms) {
  if (ms == null || isNaN(ms)) return '—';
  const neg = ms < 0;
  ms = Math.abs(ms);
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  let out;
  if (d > 0) out = d + 'd ' + h + 'h';
  else if (h > 0) out = h + 'h ' + mm + 'm';
  else out = mm + 'm';
  return neg ? '-' + out : out;
}

function hoursBetween(a, b) {
  return (new Date(b) - new Date(a)) / HOUR;
}

function isSameDay(a, b) {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/* ---------- text helpers ---------- */
function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
}

function capitalize(s) {
  return String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
}

function truncate(s, n) {
  s = String(s || '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
}

const AVATAR_COLORS = ['#7C3AED', '#2563EB', '#DB2777', '#059669', '#D97706', '#0891B2', '#DC2626', '#4F46E5', '#65A30D'];
function colorFor(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function avatar(name, size = '') {
  return `<span class="avatar ${size}" style="--av:${colorFor(name)}">${esc(initials(name))}</span>`;
}

/* ---------- password hashing (SHA-256 with a salt) ----------
   Uses the browser's Web Crypto API. A small fallback keeps logins
   working on very old browsers or insecure origins. */
async function sha256(text) {
  if (globalThis.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(text);
}

function sha256Fallback(ascii) {
  // Compact SHA-256 implementation for environments without crypto.subtle
  const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
  const words = [], hash = [], k = [];
  let result = '', i, j;
  const str = unescape(encodeURIComponent(ascii));
  const len = str.length * 8;
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * 0x100000000) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * 0x100000000) | 0;
    }
  }
  let s = str + '\x80';
  while (s.length % 64 - 56) s += '\x00';
  for (i = 0; i < s.length; i++) {
    j = s.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (len / 0x100000000) | 0;
  words[words.length] = len;
  let h = hash.slice(0, 8);
  for (j = 0; j < words.length;) {
    const w = words.slice(j, j += 16);
    const oldHash = h;
    h = h.slice(0, 8);
    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = h[0], e = h[4];
      const temp1 = h[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & h[5]) ^ (~e & h[6])) + k[i] +
        (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
          w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
      h = [(temp1 + temp2) | 0].concat(h);
      h[4] = (h[4] + temp1) | 0;
      h.length = 8;
    }
    for (i = 0; i < 8; i++) h[i] = (h[i] + oldHash[i]) | 0;
  }
  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      const b = (h[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

async function hashPassword(password, salt) {
  return sha256(salt + ':' + password);
}

/* ---------- toasts ---------- */
function toast(message, type = 'success', icon) {
  const wrap = $('#toastWrap');
  if (!wrap) return;
  const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info', live: 'fa-bolt', mail: 'fa-envelope' };
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.innerHTML = `<i class="fa-solid ${icon || icons[type] || icons.info}"></i><span>${esc(message)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => el.classList.add('leaving'), 3600);
  setTimeout(() => el.remove(), 4000);
}

/* ---------- modal ---------- */
function openModal(html, opts = {}) {
  const overlay = $('#modal');
  const box = $('#modalBox');
  box.className = 'modal-box' + (opts.wide ? ' wide' : '');
  box.innerHTML = html;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  const first = box.querySelector('input, select, textarea, button.btn-primary');
  if (first) setTimeout(() => first.focus(), 50);
}

function closeModal() {
  const overlay = $('#modal');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  $('#modalBox').innerHTML = '';
}

/** Promise based confirm dialog that matches the app style. */
function confirmDialog(title, message, okLabel = 'Delete', danger = true) {
  return new Promise(resolve => {
    openModal(`
      <div class="modal-head"><h3>${esc(title)}</h3></div>
      <div class="modal-body"><p class="muted">${esc(message)}</p></div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-confirm="no">Cancel</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm="yes">${esc(okLabel)}</button>
      </div>`);
    $$('[data-confirm]', $('#modalBox')).forEach(btn => btn.addEventListener('click', () => {
      closeModal();
      resolve(btn.dataset.confirm === 'yes');
    }));
  });
}

/* ---------- downloads ---------- */
function downloadFile(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toCSV(rows) {
  return rows.map(r => r.map(v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n');
}

/* ---------- misc ---------- */
function debounce(fn, ms = 200) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function groupCount(list, keyFn) {
  const out = {};
  list.forEach(item => {
    const k = keyFn(item);
    out[k] = (out[k] || 0) + 1;
  });
  return out;
}

function average(nums) {
  const valid = nums.filter(n => n != null && !isNaN(n));
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

// Allow the seed script to reuse these helpers in Node when generating data
if (typeof module !== 'undefined') module.exports = { uid, hashPassword, sha256, HOUR, DAY };
