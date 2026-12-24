'use strict';
/* WorkNest SPA — buyer / seller / admin marketplace */
const $ = s => document.querySelector(s);
const app = $('#app');
/* Session tokens are httpOnly cookies set by the server — never stored
   in localStorage. Only the non-sensitive profile is cached locally. */
localStorage.removeItem('wn_token'); localStorage.removeItem('wn_refresh');
let user = JSON.parse(localStorage.getItem('wn_user') || 'null');
let savedIds = new Set();
const CATEGORIES = ['Development', 'Design', 'Writing', 'Marketing', 'Data', 'Video & Animation', 'Business', 'Music & Audio'];
/* ---------- professional SVG icon system (no emojis) ---------- */
const ICON_PATHS = {
  code:'<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>',
  palette:'<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="10" r="1" fill="currentColor"/><path d="M12 21c4 0 9-2.5 9-7"/>',
  pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  megaphone:'<path d="m3 11 14-5v12L3 13v-2Z"/><path d="M7 13v5a2 2 0 0 0 4 0v-3.5"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  briefcase:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18"/>',
  music:'<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
  bell:'<path d="M18 9a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  heart:'<path d="M12 20.5C7 16.5 3 13.3 3 9.3A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 3.3c0 4-4 7.2-9 11.2Z"/>',
  pin:'<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  home:'<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
  box:'<path d="M12 3 3 8v8l9 5 9-5V8l-9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v3"/><path d="M3 7v11a2 2 0 0 0 2 2h16v-9H6a3 3 0 0 1-3-3Z"/><circle cx="16.5" cy="15.5" r="1" fill="currentColor"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',
  shield:'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  message:'<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/>',
  cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 3h2l2.5 12h10L20 7H6"/>',
  rocket:'<path d="M12 15c5-4 7-9 7-12-3 0-8 2-12 7l-3 7 7-3 1 1Z"/><path d="M9 12 4.5 10.5C6 7 9 4.5 12 3M12 15l1.5 4.5C17 18 19.5 15 21 12"/><circle cx="14.5" cy="9.5" r="1.5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  check:'<path d="m4 12.5 5 5L20 6.5"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8L12 3Z"/>',
  file:'<path d="M6 2h8l5 5v15H6Z"/><path d="M14 2v5h5"/>',
  zap:'<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 5a3.5 3.5 0 0 1 0 7M17.5 15.5c2 .7 3.5 2.2 4 4.5"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  upload:'<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  play:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',
  swap:'<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 20 4-4-4-4"/><path d="M21 16H7"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  paperclip:'<path d="m21 12.5-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13 5a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.8 1.8 0 0 1-2.6-2.6L14 9.2"/>',
};
const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.star}</svg>`;
const CAT_ICON_NAMES = { 'Development':'code','Design':'palette','Writing':'pen','Marketing':'megaphone','Data':'chart','Video & Animation':'video','Business':'briefcase','Music & Audio':'music' };
const CAT_COLORS = { 'Development': '#dbeafe', 'Design': '#fde7f3', 'Writing': '#fef3c7', 'Marketing': '#ffe4d6', 'Data': '#d9f5e3', 'Video & Animation': '#e6e0ff', 'Business': '#e2e8f0', 'Music & Audio': '#ffe0e6' };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Number(n || 0).toLocaleString();
const initials = n => String(n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
const fmtDate = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const memberSince = d => d ? new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '';
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3400); }
const apiCache = new Map(), apiInflight = new Map();
async function api(path, opts = {}) {
  const method = opts.method || 'GET';
  const cacheable = method === 'GET' && !user && /^\/api\/(home|categories|gigs|sellers|requests)/.test(path);
  if (cacheable) {
    const hit = apiCache.get(path);
    if (hit && Date.now() - hit.at < 30000) return hit.data;
    if (apiInflight.has(path)) return apiInflight.get(path);
  }
  const run = (async () => {
  const res = await fetch(path, {
    method: opts.method || 'GET', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: 'Bearer ' + opts.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = await res.json().catch(() => ({}));
  if (res.status === 401 && user && !path.startsWith('/api/auth/')) {
    try {
      const rr = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const rd = await rr.json().catch(() => ({}));
      if (rr.ok && rd.user) {
        setSession(rd.user);
        const retry = await fetch(path, { method: opts.method || 'GET', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: opts.body ? JSON.stringify(opts.body) : undefined });
        data = await retry.json().catch(() => ({}));
        if (retry.ok) { if (cacheable) apiCache.set(path, { at: Date.now(), data }); return data; }
      }
    } catch { /* fall through */ }
  }
  if (!res.ok) throw new Error(data.error || 'Request failed. Please try again.');
  if (cacheable) apiCache.set(path, { at: Date.now(), data });
  return data;
  })();
  if (cacheable) { apiInflight.set(path, run); run.finally(() => apiInflight.delete(path)); }
  return run;
}
function skeletonHome() {
  return `<section class="hero"><div class="heroGrid"><div>
    <div class="sk skLine w40"></div><div class="sk skTitle"></div><div class="sk skTitle w70"></div>
    <div class="sk skLine"></div><div class="sk skLine w80"></div><div class="sk skSearch"></div>
    <div class="skStats">${'<div class="sk skStat"></div>'.repeat(4)}</div></div>
    <div class="sk skCard"></div></div></section>
    <section class="section"><div class="wrap"><div class="sk skLine w40"></div>
    <div class="grid">${'<div class="sk skGig"></div>'.repeat(3)}</div></div></section>`;
}
function setSession(u) {
  user = u || null;
  if (u) localStorage.setItem('wn_user', JSON.stringify(u));
  else { localStorage.removeItem('wn_user'); savedIds = new Set(); }
  renderAuth();
}
async function loadSaved() {
  if (!user) return;
  try { const d = await api('/api/favorites'); savedIds = new Set(d.ids); } catch { /* ignore */ }
}

/* ---------- site config + captcha (Turnstile when configured) ---------- */
let siteConfig = null;
async function loadConfig() {
  if (siteConfig) return siteConfig;
  try { siteConfig = await api('/api/config'); } catch { siteConfig = {}; }
  return siteConfig;
}
const honeypotField = '<div style="position:absolute;left:-9999px;top:-9999px" aria-hidden="true"><label>Website<input name="website" id="hpWebsite" tabindex="-1" autocomplete="off"></label></div>';
let turnstileWidget = null;
async function mountCaptcha() {
  const cfg = await loadConfig();
  const box = document.getElementById('captchaBox');
  if (!box || !cfg.turnstileSiteKey) return;
  if (!window.turnstile) {
    await new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.onload = resolve; sc.onerror = reject; document.head.appendChild(sc);
    }).catch(() => {});
  }
  if (window.turnstile && document.getElementById('captchaBox'))
    turnstileWidget = window.turnstile.render('#captchaBox', { sitekey: cfg.turnstileSiteKey, theme: 'light' });
}
async function captchaPayload() {
  const hp = document.getElementById('hpWebsite');
  const base = { website: hp ? hp.value : '' };
  const cfg = await loadConfig();
  if (cfg.turnstileSiteKey) {
    let captchaToken = '';
    try { if (window.turnstile && turnstileWidget != null) captchaToken = window.turnstile.getResponse(turnstileWidget) || ''; } catch {}
    return { ...base, captchaToken };
  }
  // Built-in proof-of-work: find a counter with enough leading zero bits.
  const box = document.getElementById('captchaBox');
  if (box) box.innerHTML = '<p class="hint">Verifying your browser…</p>';
  const ch = await api('/api/auth/challenge');
  const enc = new TextEncoder();
  for (let counter = 0; ; counter++) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(ch.nonce + ':' + counter)));
    let bits = 0;
    for (const byte of hash) { if (byte === 0) { bits += 8; continue; } bits += Math.clz32(byte) - 24; break; }
    if (bits >= ch.difficulty) {
      if (box) box.innerHTML = '<p class="hint">Browser verified.</p>';
      return { ...base, powNonce: ch.nonce, powExp: ch.exp, powSig: ch.sig, powCounter: String(counter) };
    }
  }
}
const demoBadge = label => `<span class="demoBadge" title="Sample listing shown for demonstration">${label || 'Demo'}</span>`;
const paymentsNote = '<div class="note paymentsNote"><b>Payments are tracking-only right now.</b> Milestone amounts and approvals are recorded in WorkNest, but no real money moves until a payment merchant account (Stripe / JazzCash / Easypaisa) is connected. Agree payment terms in chat before starting work.</div>';

/* ---------- uploads ---------- */
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result); r.onerror = reject;
    r.readAsDataURL(file);
  });
}
async function compressImage(file, maxW = 1280) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size < 350 * 1024) return fileToDataUrl(file);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, maxW / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
async function uploadFile(file, kind) {
  if (!file) throw new Error('Choose a file first.');
  const limits = { image: 3, video: 8, document: 5 };
  if (kind === 'video' && file.size > limits.video * 1048576) throw new Error('Video is too large — maximum 8MB. Compress it or use a shorter clip.');
  const dataUrl = kind === 'image' ? await compressImage(file) : await fileToDataUrl(file);
  return api('/api/uploads', { method: 'POST', body: { kind, name: file.name, dataUrl } });
}
function uploadField(id, label, accept, hint) {
  return `<div class="uploadField"><label>${label}</label>
    <div class="uploadRow"><label class="btn small ghost uploadBtn">${icon('upload','icoSm')} Choose file<input type="file" id="${id}" accept="${accept}" hidden></label>
    <span class="hint" id="${id}State">${hint}</span></div></div>`;
}
async function signOut() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
  setSession(null); toast('Signed out.'); location.hash = '#/';
}
async function switchRole() {
  if (!user || user.role === 'admin') return;
  const target = user.role === 'seller' ? 'buyer' : 'seller';
  try {
    const d = await api('/api/profile/switch-role', { method: 'POST', body: { role: target } });
    user = d.user; localStorage.setItem('wn_user', JSON.stringify(user));
    toast(target === 'seller' ? 'Seller mode — publish gigs and receive orders.' : 'Buyer mode — hire freelancers and place orders.');
    renderAuth(); location.hash = '#/dashboard'; router();
  } catch (err) { toast(err.message); }
}

/* ---------- gig cover: uploaded thumbnail first, else a professional
   editorial template (muted palette, strong type, no clipart) ---------- */
const COVER_THEMES = {
  'Development':      { bg: '#0d2137', panel: '#123152', ink: '#f4f7fb', sub: 'rgba(226,238,250,.72)', accent: '#e8b44a' },
  'Design':           { bg: '#2b1a2e', panel: '#3d2542', ink: '#faf3fa', sub: 'rgba(245,230,245,.72)', accent: '#e8b44a' },
  'Writing':          { bg: '#f3ead8', panel: '#e7d9bd', ink: '#2a2118', sub: 'rgba(64,50,32,.72)', accent: '#0f6b4f' },
  'Marketing':        { bg: '#33190d', panel: '#4a2412', ink: '#fdf3ec', sub: 'rgba(252,232,218,.74)', accent: '#e8b44a' },
  'Data':             { bg: '#0b2e2a', panel: '#11423c', ink: '#effaf6', sub: 'rgba(214,242,233,.72)', accent: '#e8b44a' },
  'Video & Animation':{ bg: '#16161f', panel: '#23232f', ink: '#f5f5fa', sub: 'rgba(226,226,240,.72)', accent: '#e8b44a' },
  'Business':         { bg: '#1d2733', panel: '#2a3746', ink: '#f2f6fa', sub: 'rgba(220,232,242,.72)', accent: '#e8b44a' },
  'Music & Audio':    { bg: '#2e1420', panel: '#421d2f', ink: '#fdf1f5', sub: 'rgba(250,226,235,.74)', accent: '#e8b44a' },
};
function coverSVG(gig, variant = 0) {
  if (gig.imageUrl) return `<img class="coverImg" src="${esc(gig.imageUrl)}" alt="${esc(gig.title || 'Gig thumbnail')}" loading="lazy">`;
  const style = ((variant || gig.coverStyle || 0) % 3 + 3) % 3;
  const t = COVER_THEMES[gig.category] || COVER_THEMES.Business;
  const cleanTitle = String(gig.title || 'Professional service').replace(/^I will\s+/i, '').trim();
  const words = cleanTitle.split(/\s+/);
  const lines = []; let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 21 && cur) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
    if (lines.length === 3) break;
  }
  if (lines.length < 3 && cur && lines.join(' ').length + cur.length <= 66) lines.push(cur);
  const titleLines = lines.slice(0, 3);
  const fontSize = titleLines.some(l => l.length > 18) ? 37 : 43;
  const lineH = fontSize + 10;
  const titleY = 164 - (titleLines.length - 1) * lineH / 2;
  const tag = ((gig.tags && gig.tags[0]) || gig.category || 'Freelance service').toUpperCase();
  const sellerName = gig.seller && gig.seller.name ? gig.seller.name : '';
  const price = gig.price ? 'FROM $' + Number(gig.price).toLocaleString() : '';
  const uid = Math.abs(cleanTitle.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) + '-' + style;
  const initial = esc((gig.category || 'W').charAt(0));
  const deco = style === 1
    ? `<rect x="430" y="0" width="210" height="340" fill="${t.panel}"/>
       <circle cx="535" cy="128" r="78" fill="none" stroke="${t.accent}" stroke-width="1.5" opacity=".55"/>
       <circle cx="535" cy="128" r="52" fill="none" stroke="${t.accent}" stroke-width="1" opacity=".35"/>
       <text x="535" y="152" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="72" fill="${t.ink}" opacity=".92">${initial}</text>
       <rect x="478" y="238" width="114" height="2" fill="${t.accent}"/>`
    : style === 2
    ? `<circle cx="560" cy="60" r="170" fill="${t.panel}"/>
       <circle cx="560" cy="60" r="118" fill="none" stroke="${t.accent}" stroke-width="1.5" opacity=".5"/>
       <circle cx="560" cy="60" r="72" fill="none" stroke="${t.accent}" stroke-width="1" opacity=".3"/>
       <text x="560" y="86" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="64" fill="${t.ink}" opacity=".92">${initial}</text>
       ${[0,1,2,3].map(i => `<rect x="${452 + i * 34}" y="272" width="22" height="${26 + i * 16}" fill="${t.accent}" opacity="${0.35 + i * 0.18}"/>`).join('')}`
    : `<circle cx="545" cy="160" r="138" fill="${t.panel}"/>
       <circle cx="545" cy="160" r="96" fill="none" stroke="${t.accent}" stroke-width="1.5" opacity=".55"/>
       <circle cx="545" cy="160" r="58" fill="none" stroke="${t.accent}" stroke-width="1" opacity=".32"/>
       <text x="545" y="186" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="76" fill="${t.ink}" opacity=".94">${initial}</text>
       <rect x="492" y="262" width="106" height="2" fill="${t.accent}"/>
       <text x="545" y="290" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="700" letter-spacing="3" fill="${t.sub}">${esc(tag.slice(0, 18))}</text>`;
  return `<svg viewBox="0 0 640 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(gig.title || 'Gig cover')}" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="cg${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.panel}"/></linearGradient></defs>
    <rect width="640" height="340" fill="url(#cg${uid})"/>
    ${deco}
    <rect x="44" y="42" width="34" height="3" fill="${t.accent}"/>
    <text x="44" y="76" font-family="Inter,system-ui,sans-serif" font-size="14" font-weight="800" letter-spacing="3.5" fill="${t.accent}">${esc(String(gig.category || 'FREELANCE').toUpperCase())}</text>
    ${titleLines.map((line, i) => `<text x="44" y="${titleY + i * lineH}" font-family="Georgia,'Times New Roman',serif" font-size="${fontSize}" font-weight="600" letter-spacing="-.5" fill="${t.ink}">${esc(line)}</text>`).join('')}
    <rect x="44" y="${titleY + titleLines.length * lineH - 18}" width="56" height="3" fill="${t.accent}"/>
    <text x="44" y="300" font-family="Inter,system-ui,sans-serif" font-size="15" font-weight="600" fill="${t.sub}">${esc(sellerName ? 'by ' + sellerName : 'WorkNest freelancer')}</text>
    ${price ? `<text x="44" y="324" font-family="Inter,system-ui,sans-serif" font-size="14" font-weight="800" letter-spacing="2" fill="${t.accent}">${esc(price)}</text>` : ''}
  </svg>`;
}
function portfolioSVG(item, i) {
  if (item.imageUrl) return `<img class="coverImg" src="${esc(item.imageUrl)}" alt="${esc(item.title)}" loading="lazy">`;
  return coverSVG({ title: item.title, category: item.category, tags: [] });
}
const avatar = (u, cls = '') => !u ? ''
  : u.avatarUrl ? `<img class="avatar ${cls} avatarImg" src="${esc(u.avatarUrl)}" alt="${esc(u.name)}">`
  : `<span class="avatar ${cls}" style="background:hsl(${u.avatarHue || 160},45%,30%)">${esc(initials(u.name))}</span>`;
const stars = (rating, count) => `<span class="stars">★ ${rating ? Number(rating).toFixed(1) : 'New'}${count != null ? ` <span>(${count} review${count === 1 ? '' : 's'})</span>` : ''}</span>`;
const statusPill = s => `<span class="status ${esc(s)}">${esc(s)}</span>`;

function gigCard(g) {
  const saved = savedIds.has(g.id);
  return `<article class="gigCard">
    <div class="gigCover"><a href="#/gig/${g.id}">${coverSVG(g)}</a>
      <button class="saveBtn ${saved ? 'saved' : ''}" data-save="${g.id}" aria-label="${saved ? 'Remove from saved' : 'Save gig'}" title="${saved ? 'Remove from saved' : 'Save gig'}">${icon('heart')}</button>
      <span class="catTag">${esc(g.category)}</span>${g.seller&&g.seller.online?'<span class="onlineTag">● Online</span>':''}</div>
    <div class="gigBody">
      <div class="sellerLine">${avatar(g.seller)}
        <div><a href="#/seller/${g.seller ? g.seller.id : ''}"><b>${esc(g.seller ? g.seller.name : 'Seller')}</b></a>
        <small>${esc(g.seller ? g.seller.headline : '')}</small></div>
        ${g.seller && g.seller.sellerLevel ? `<span class="level">${esc(g.seller.sellerLevel)}</span>` : ''}</div>
      <a class="gigTitle" href="#/gig/${g.id}">${esc(g.title)}</a>
      <div>${stars(g.rating, g.reviewCount)} <span class="meta" style="display:inline">· ${g.orders || 0} orders · ${g.queue||1} in queue</span></div>
      <div class="tags">${g.isDemo ? '<span class="demoChip">Demo listing</span>' : ''}${(g.tags || []).slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('')}</div>
      <div class="gigFoot"><div><small>Starting at</small><span class="price">${money(g.price)}</span></div>
        <a class="btn small ghost" href="#/gig/${g.id}">View gig</a></div>
    </div></article>`;
}
function sellerCard(s) {
  return `<article class="sellerCard">${s.online?'<span class="onlineBadge">● Online</span>':''}${s.isDemo ? demoBadge('Demo profile') : ''}${avatar(s)}
    <h3><a href="#/seller/${s.id}">${esc(s.name)}</a></h3>
    <div>${s.sellerLevel ? `<span class="level">${esc(s.sellerLevel)}</span>` : ''}</div>
    <p><b style="color:var(--ink)">${esc(s.headline || 'Freelancer')}</b><br>${esc((s.bio || '').slice(0, 110))}${(s.bio || '').length > 110 ? '…' : ''}</p>
    <div>${stars(s.rating, s.reviewCount)}</div>
    <div class="sellerMeta"><span><b>${s.activeGigs}</b> gigs</span><span>${icon('pin','icoSm')} ${esc(s.location || 'Remote')}</span><span>${icon('clock','icoSm')} ${esc(s.responseTime || 'within a day')}</span></div>
    <div class="tags" style="justify-content:center;margin-bottom:16px">${(s.skills || []).slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('')}</div>
    <a class="btn small block ghost" href="#/seller/${s.id}">View profile</a></article>`;
}
const emptyState = (title, text, btn = '') => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${btn}</div>`;
const errorState = msg => `<section class="section"><div class="wrap">${emptyState('Something went wrong', msg, '<a class="btn" href="#/">Back to home</a>')}</div></section>`;

document.addEventListener('submit', async e => {
  const rf = e.target.closest('.replyForm');
  if (rf) {
    e.preventDefault();
    try { await api('/api/reviews/' + rf.dataset.review + '/reply', { method: 'PATCH', body: { reply: rf.querySelector('input').value.trim() } }); toast('Reply published.'); router(); }
    catch (err) { toast(err.message); }
  }
});
document.addEventListener('click', async e => {
  const follow = e.target.closest('[data-follow]');
  if (follow) {
    if (!user) { toast('Sign in to follow sellers.'); location.hash = '#/login'; return; }
    try {
      const d = await api('/api/follow/' + follow.dataset.follow, { method: 'POST' });
      follow.textContent = d.following ? 'Following' : 'Follow seller';
      toast(d.following ? 'Following this seller.' : 'Unfollowed.');
    } catch (err) { toast(err.message); }
    return;
  }
  const save = e.target.closest('[data-save]');
  if (save) {
    if (!user) { toast('Sign in to save gigs to your wishlist.'); location.hash = '#/login'; return; }
    try {
      const d = await api('/api/favorites/' + save.dataset.save, { method: 'POST' });
      if (d.saved) savedIds.add(save.dataset.save); else savedIds.delete(save.dataset.save);
      save.classList.toggle('saved', d.saved); /* heart state via class */
      toast(d.saved ? 'Saved to your wishlist.' : 'Removed from saved gigs.');
      if (location.hash.startsWith('#/saved')) router();
    } catch (err) { toast(err.message); }
  }
});

/* ---------- header ---------- */
async function renderAuth() {
  const area = $('#authArea');
  if (!user) {
    area.innerHTML = `<a class="btn ghost small" href="#/login">Sign in</a><a class="btn small" href="#/register">Join WorkNest</a>`;
  } else {
    let unread = 0;
    try { unread = (await api('/api/dashboard')).stats.unread; } catch { /* ignore */ }
    area.innerHTML = `
      ${user.role === 'seller' ? '<a class="btn small" href="#/create-gig">Publish a gig</a>' : ''}
      <a class="bell" href="#/notifications" title="Notifications" style="display:grid;place-items:center">${icon('bell')}${unread ? `<b>${unread}</b>` : ''}</a>
      <div class="userMenuWrap">
        <button class="userChip" id="userMenuBtn" aria-haspopup="true" aria-expanded="false">${avatar(user, 'sm')}<span>${esc(user.name.split(' ')[0])}<small>${esc(user.role)} mode</small></span></button>
        <div class="userMenu hidden" id="userMenu">
          <a href="#/dashboard">${icon('home','icoSm')} Dashboard</a>
          <a href="#/profile">${icon('user','icoSm')} Profile</a>
          <a href="#/orders">${icon('box','icoSm')} ${user.role === 'seller' ? 'Orders & requests' : 'My orders'}</a>
          <a href="#/saved">${icon('heart','icoSm')} Saved gigs</a>
          ${user.role !== 'admin' ? `<button id="switchRoleBtn">${icon('swap','icoSm')} Switch to ${user.role === 'seller' ? 'buying' : 'selling'}</button>` : ''}
          <button id="signOutBtn">${icon('logout','icoSm')} Sign out</button>
        </div>
      </div>`;
    const menuBtn = $('#userMenuBtn'), menu = $('#userMenu');
    menuBtn.onclick = e => { e.stopPropagation(); const open = menu.classList.toggle('hidden') === false; menuBtn.setAttribute('aria-expanded', open); };
    document.addEventListener('click', () => menu.classList.add('hidden'), { once: true });
    const sw = $('#switchRoleBtn'); if (sw) sw.onclick = switchRole;
    $('#signOutBtn').onclick = signOut;
  }
  $('#mobileNav').innerHTML = `
    <a href="#/gigs">Find services</a><a href="#/requests">Buyer requests</a><a href="#/sellers">Freelancers</a><a href="#/how">How it works</a>
    ${user ? `<a href="#/dashboard">Dashboard</a><a href="#/orders">Orders</a><a href="#/saved">Saved gigs</a><a href="#/notifications">Notifications</a>
      ${user.role === 'seller' ? '<a href="#/create-gig">Publish a gig</a><a href="#/earnings">Earnings</a>' : ''}
      ${user.role === 'admin' ? '<a href="#/admin">Admin</a>' : ''}
      ${user.role !== 'admin' ? `<a href="#" id="mobileSwitch">Switch to ${user.role === 'seller' ? 'buying' : 'selling'}</a>` : ''}
      <a href="#" id="mobileSignOut">Sign out</a>`
    : '<a href="#/login">Sign in</a><a href="#/register">Join WorkNest</a>'}`;
}
document.addEventListener('click', e => {
  if (e.target.id === 'mobileSwitch') { e.preventDefault(); switchRole(); }
  if (e.target.id === 'mobileSignOut') { e.preventDefault(); signOut(); }
});
$('#menuBtn').addEventListener('click', () => $('#mobileNav').classList.toggle('hidden'));
$('#mobileNav').addEventListener('click', () => $('#mobileNav').classList.add('hidden'));

/* ---------- home ---------- */
async function viewHome() {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('wn_home') || 'null'); } catch {}
  if (cached && cached.data) {
    renderHome(cached.data);
    api('/api/home').then(data => {
      localStorage.setItem('wn_home', JSON.stringify({ at: Date.now(), data }));
      if (!location.hash || location.hash === '#/') renderHome(data);
    }).catch(() => {});
    return;
  }
  app.innerHTML = skeletonHome();
  const data = await api('/api/home');
  try { localStorage.setItem('wn_home', JSON.stringify({ at: Date.now(), data })); } catch {}
  renderHome(data);
}
function renderHome(home) {
  const cats = home.categories, gigData = { gigs: home.gigs }, sellerData = { sellers: home.sellers };
  const health = { counts: home.counts };
  const featured = gigData.gigs[0];
  const marqueeItems = [...CATEGORIES, 'Milestone contracts', 'Verified reviews', 'Custom offers', 'Secure chat'];
  app.innerHTML = `
  <section class="hero corpHero">
    <div class="heroBg" aria-hidden="true"><span class="orb orbA" data-parallax="0.12"></span><span class="orb orbB" data-parallax="-0.08"></span><span class="heroGridLines"></span></div>
    <div class="heroGrid">
    <div class="heroCopy">
      <p class="eyebrow light"><span class="liveDot"></span> WorkNest Marketplace</p>
      <h1>Hire proven talent.<br>Deliver with <span class="hl">certainty.</span></h1>
      <p class="lead">A corporate-grade freelancing platform: structured gigs, transparent packages, milestone contracts and verified reviews — for buyers who need work done right, and sellers who deliver professionally.</p>
      <form class="searchBar corpSearch" id="heroSearch">${icon('search')}<input id="heroQ" placeholder="Search services — React website, brand identity, SEO…" aria-label="Search services"><button class="btn accent" type="submit">Search</button></form>
      <div class="popular light"><span>Trending</span>${(home.trending || ['React website','Logo design','Flutter app']).map(t => `<a href="#/gigs?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
      <div class="heroStats corpStats">
        <div><b data-count="${health.counts.gigs}">0</b><span>Live gigs</span></div>
        <div><b data-count="${health.counts.sellers}">0</b><span>Freelancers</span></div>
        <div><b data-count="8">0</b><span>Categories</span></div>
        <div><b data-count="3">0</b><span>Packages / gig</span></div>
      </div>
      <div class="trustRow corpTrust"><span>${icon('layers','icoSm')} Milestone tracking</span><span>${icon('shield','icoSm')} Secure contracts</span><span>${icon('star','icoSm')} Verified reviews</span></div>
    </div>
    <div class="heroStage" id="heroStage">
      <div class="stageCard stageMain" data-tilt>
        ${featured ? `<div class="cover">${coverSVG(featured)}</div>
        <div class="sellerLine">${avatar(featured.seller)}<div><b>${esc(featured.seller.name)}</b><small>${esc(featured.seller.headline)}</small></div><span class="level">${esc(featured.seller.sellerLevel || '')}</span></div>
        <h3><a href="#/gig/${featured.id}">${esc(featured.title)}</a></h3>
        <div>${stars(featured.rating, featured.reviewCount)}</div>
        <div class="gigFoot"><div><small>Starting at</small><span class="price">${money(featured.price)}</span></div>
        <a class="btn small" href="#/gig/${featured.id}">View gig</a></div>` : '<p>Featured gigs loading.</p>'}
      </div>
      <div class="stageCard stageFloat floatA" data-parallax="0.06">
        <span class="floatIco">${icon('layers')}</span><div><b>Milestone approved</b><small>Contract progress · 75%</small>
        <div class="progress"><i style="width:75%"></i></div></div>
      </div>
      <div class="stageCard stageFloat floatB" data-parallax="-0.05">
        <span class="floatIco gold">${icon('wallet')}</span><div><b>Milestone approved</b><small>Tracked on buyer approval</small></div>
      </div>
      <div class="stageCard stageFloat floatC" data-parallax="0.09">
        <span class="floatIco">${icon('shield')}</span><div><b>Verified seller</b><small>Level, rating & reviews</small></div>
      </div>
    </div>
  </div>
  <div class="marquee" aria-hidden="true"><div class="marqueeTrack">${[...marqueeItems, ...marqueeItems].map(t => `<span>${esc(t)}</span><i></i>`).join('')}</div></div>
  </section>

  ${(home.counts.demoGigs || home.counts.demoSellers) ? `<section class="demoStrip"><div class="wrap"><b>Demo marketplace:</b> sample sellers, gigs and reviews are labelled “Demo” so you can explore the full workflow. Real accounts you create are never labelled demo.</div></section>` : ''}
  <section class="section servicesSection corpSection"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow">01 — Services</p><h2>Expertise for every stage<br>of your business</h2>
    <p class="sectionSub">Eight professional categories with clear packages, delivery timelines and seller accountability built in.</p></div>
    <a class="btn ghost" href="#/gigs">Browse all gigs</a></div>
    <div class="catGrid corpCats">${cats.map((c, i) => `<a class="catCard" style="--i:${i}" href="#/gigs?category=${encodeURIComponent(c.name)}" data-tilt>
      <span class="catNum">0${i+1}</span>
      <div class="catIcon" style="--catbg:${CAT_COLORS[c.name] || '#eef7f2'}">${icon(CAT_ICON_NAMES[c.name] || 'layers')}</div>
      <b>${esc(c.name)}</b><p>${c.gigs} gig${c.gigs === 1 ? '' : 's'} available</p>
      <span class="catExplore">Explore services <i>→</i></span></a>`).join('')}</div>
  </div></section>

  <section class="section corpDark"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow light">02 — How it works</p><h2>From brief to delivery,<br>without the chaos</h2></div>
    <a class="btn ghost lightBtn" href="#/how">Full guide</a></div>
    <div class="stepsGrid corpSteps">
      <article class="stepCard"><b>01</b><span class="stepIco">${icon('search')}</span><h3>Find the right gig</h3><p>Compare packages, ratings, delivery time, queue and seller level before you commit.</p></article>
      <article class="stepCard"><b>02</b><span class="stepIco">${icon('file')}</span><h3>Send a structured proposal</h3><p>Share goals, requirements and references. Pricing is fixed by the package — no surprises.</p></article>
      <article class="stepCard"><b>03</b><span class="stepIco">${icon('layers')}</span><h3>Track every milestone</h3><p>Accepted proposals become contracts with due dates, submissions and revision rounds.</p></article>
      <article class="stepCard"><b>04</b><span class="stepIco">${icon('check')}</span><h3>Approve & review</h3><p>Approve only when work meets the brief, then leave a verified review.</p></article>
    </div>
    <div class="whyStrip corpWhy"><div><strong>For buyers</strong><span>Transparent pricing, visible progress, accountable delivery.</span></div>
    <div><strong>For sellers</strong><span>Professional gig studio with photo and video uploads, custom offers, analytics and reputation that compounds.</span></div>
    <a class="btn accent" href="#/register">Create free account</a></div>
  </div></section>

  <section class="section corpSection"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow">03 — Featured work</p><h2>Popular gigs right now</h2>
    <p class="sectionSub">Top-performing services ranked by orders and buyer ratings.</p></div><a class="btn ghost" href="#/gigs">See all gigs</a></div>
    <div class="grid">${gigData.gigs.map(gigCard).join('')}</div>
  </div></section>

  <section class="section corpFeatures"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow">04 — Platform</p><h2>Built for serious work</h2>
    <p class="sectionSub">The controls businesses expect, without enterprise complexity.</p></div></div>
    <div class="featureGrid">
      ${[['shield','Secure contracts','Every order becomes a contract with parties, amount, package and delivery date on record.'],
         ['layers','Milestone control','Split work into tracked stages. Approve or request revisions — step by step.'],
         ['users','Buyer & seller modes','One account, switch between buying and selling. Permissions enforced on the server.'],
         ['chart','Seller analytics','Views, orders, conversion and revenue per gig, so sellers improve what matters.'],
         ['message','Chat with attachments','Messages and files stay attached to the work, with contact-sharing blocked for safety.'],
         ['lock','Account security','Supabase Auth, password reset, rate limiting, CSP headers and report moderation.']]
        .map(([ico,t,d]) => `<article class="featureCard" data-tilt><span class="featureIco">${icon(ico)}</span><h3>${t}</h3><p>${d}</p></article>`).join('')}
    </div>
  </div></section>

  <section class="section profilesSection corpSection"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow">05 — Talent</p><h2>Top-rated sellers</h2>
    <p class="sectionSub">Compare level, completion rate, response time and portfolio before hiring.</p></div>
    <a class="btn ghost" href="#/sellers">All freelancers</a></div>
    <div class="grid sellers">${sellerData.sellers.map(sellerCard).join('')}</div>
  </div></section>

  ${(home.reviews && home.reviews.length) ? `<section class="section corpReviews"><div class="wrap">
    <div class="headRow"><div><p class="eyebrow">06 — Client proof</p><h2>Work buyers rated highly</h2></div></div>
    <div class="grid">${home.reviews.map(r => `<article class="reviewCard"><div>${stars(r.rating)}</div><p>“${esc(r.comment)}”</p><small><b>${esc(r.buyerName)}</b> · hired ${esc(r.sellerName)}</small></article>`).join('')}</div>
  </div></section>` : ''}
  <div id="recentWrap"></div>

  <section class="section corpSection"><div class="wrap faqWrap">
    <div><p class="eyebrow">07 — Questions</p><h2>Before you hire<br>or get hired</h2>
    <p class="sectionSub">Straight answers on pricing, milestones and getting started.</p></div>
    <div>
      ${[['How does pricing work?','Each gig has Basic, Standard and Premium packages set by the seller, plus optional extras. The server enforces package pricing, so the price you see is the price in the contract.'],
         ['When does the seller get paid?','Work is split into milestones and approval is tracked in WorkNest. Real payments are not connected yet — no money moves through the platform until a payment merchant account is added, so agree payment terms with the other party before starting.'],
         ['Can I post a brief instead of ordering a gig?','Yes. Buyers post requests and sellers reply with custom offers. Accepting an offer creates a contract automatically.'],
         ['How do sellers publish a gig?','Switch to seller mode and use the gig studio: thumbnail, gallery and video uploads, live preview, quality checklist, packages, extras and FAQs in four steps.']]
        .map(([q,a]) => `<details class="faq corpFaq"><summary>${q}</summary><p>${a}</p></details>`).join('')}
    </div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="wrap"><div class="cta corpCta">
    <div><p class="eyebrow light">Get started</p><h2>Ready to get work done —<br>or get hired?</h2>
    <p>Join as a Buyer to hire through gigs and milestones, or as a Seller to publish packages and build a professional reputation. Switch mode anytime from your profile menu.</p></div>
    <div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn accent" href="#/register">Join WorkNest</a><a class="btn ghost lightBtn" href="#/how">How it works</a></div>
  </div></div></section>`;
  try {
    const recent = JSON.parse(localStorage.getItem('wn_recent') || '[]');
    if (recent.length) $('#recentWrap').innerHTML = `<section class="section" style="padding-top:10px"><div class="wrap">
      <div class="headRow"><div><p class="eyebrow">Continue</p><h2>Recently viewed</h2></div>
      <button class="btn ghost small" id="clearRecent">Clear</button></div>
      <div class="recentRow">${recent.slice(0,4).map(r => `<a class="recentCard" href="#/gig/${esc(r.id)}"><span>${coverSVG(r)}</span><b>${esc(r.title)}</b><small>From ${money(r.price)} · ${esc(r.category)}</small></a>`).join('')}</div>
      </div></section>`;
    const cr = $('#clearRecent'); if (cr) cr.onclick = () => { localStorage.removeItem('wn_recent'); $('#recentWrap').innerHTML=''; };
  } catch {}
  $('#heroSearch').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = '#/gigs?q=' + encodeURIComponent($('#heroQ').value.trim());
  });
  initCorpMotion();
}

/* ---------- corporate motion: 3D tilt, parallax, counters ---------- */
let corpScrollBound = false;
function initCorpMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // animated counters
  document.querySelectorAll('[data-count]').forEach(el => {
    const target = Number(el.dataset.count) || 0;
    if (reduced || !target) { el.textContent = target; return; }
    const start = performance.now(), dur = 1100;
    const tick = t => {
      const p = Math.min(1, (t - start) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  if (reduced) return;
  // 3D tilt on cards (desktop pointer only)
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('[data-tilt]').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
    const stage = $('#heroStage');
    if (stage) {
      stage.addEventListener('pointermove', e => {
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        stage.style.setProperty('--tiltX', (x * 10) + 'deg');
        stage.style.setProperty('--tiltY', (-y * 8) + 'deg');
      });
      stage.addEventListener('pointerleave', () => {
        stage.style.setProperty('--tiltX', '0deg'); stage.style.setProperty('--tiltY', '0deg');
      });
    }
  }
  // scroll parallax (single rAF-throttled listener)
  if (!corpScrollBound) {
    corpScrollBound = true;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        document.querySelectorAll('[data-parallax]').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -100 || r.top > innerHeight + 100) return;
          const offset = (r.top + r.height / 2 - innerHeight / 2) * Number(el.dataset.parallax);
          el.style.translate = `0 ${offset.toFixed(1)}px`;
        });
        const bar = $('#scrollProgress');
        if (bar) {
          const max = document.documentElement.scrollHeight - innerHeight;
          bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%';
        }
      });
    }, { passive: true });
  }
}

/* ---------- gigs browse ---------- */
async function viewGigs(params) {
  const state = { q: params.get('q') || '', category: params.get('category') || 'All',
    sort: params.get('sort') || 'recommended', min: params.get('min') || '', max: params.get('max') || '',
    online: params.get('online') || '', rating: params.get('rating') || '', delivery: params.get('delivery') || '',
    page: parseInt(params.get('page')) || 1 };
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="eyebrow">Marketplace</p><h2>Find the right service</h2>
    <p class="lead" style="margin-bottom:26px">Every gig includes Basic, Standard and Premium packages with clear pricing, delivery time and revisions.</p>
    <form class="filterBar" id="filters">
      <input class="grow" id="fQ" placeholder="Search gigs, skills, keywords…" value="${esc(state.q)}">
      <select id="fCat"><option>All</option>${CATEGORIES.map(c => `<option ${c === state.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <input type="number" id="fMin" placeholder="Min $" min="0" value="${esc(state.min)}">
      <input type="number" id="fMax" placeholder="Max $" min="0" value="${esc(state.max)}">
      <select id="fSort">
        ${[['recommended', 'Recommended'], ['rating', 'Highest rated'], ['orders', 'Most orders'], ['fastest', 'Fastest delivery'], ['price-low', 'Price: low to high'], ['price-high', 'Price: high to low'], ['newest', 'Newest first']]
          .map(([v, l]) => `<option value="${v}" ${v === state.sort ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      <select id="fRating"><option value="">Any rating</option>${[4,4.5,5].map(r=>`<option value="${r}" ${String(r)===state.rating?'selected':''}>${r}★ & up</option>`).join('')}</select>
      <select id="fDelivery"><option value="">Any delivery</option>${[2,3,5,7].map(d=>`<option value="${d}" ${String(d)===state.delivery?'selected':''}>Within ${d} days</option>`).join('')}</select>
      <label class="checkPill"><input type="checkbox" id="fOnline" ${state.online==='1'?'checked':''}> Online sellers</label>
      <button class="btn small" type="submit">Apply filters</button>
      <a class="btn small ghost" href="#/gigs">Reset</a>
    </form>
    <div class="quickCats">${['All',...CATEGORIES].map(c=>`<a class="${c===state.category?'active':''}" href="#/gigs${c==='All'?'':'?category='+encodeURIComponent(c)}">${c==='All'?'':icon(CAT_ICON_NAMES[c]||'layers','icoSm')} ${c}</a>`).join('')}</div>
    <div id="gigResults"><div class="grid">${'<div class="sk skGig"></div>'.repeat(3)}</div></div>
  </div></section>`;
  const qs = new URLSearchParams({ q: state.q, category: state.category, sort: state.sort, page: state.page, limit: 9 });
  if (state.min) qs.set('min', state.min);
  if (state.max) qs.set('max', state.max);
  if (state.online) qs.set('online', state.online);
  if (state.rating) qs.set('rating', state.rating);
  if (state.delivery) qs.set('delivery', state.delivery);
  const data = await api('/api/gigs?' + qs);
  const go = patch => {
    const next = { ...state, ...patch };
    const p = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => { if (v && v !== 'All' && v !== 'recommended') p.set(k, v); });
    location.hash = '#/gigs' + (p.toString() ? '?' + p : '');
  };
  $('#filters').addEventListener('submit', e => {
    e.preventDefault();
    go({ q: $('#fQ').value.trim(), category: $('#fCat').value, sort: $('#fSort').value,
      min: $('#fMin').value, max: $('#fMax').value, rating: $('#fRating').value,
      delivery: $('#fDelivery').value, online: $('#fOnline').checked ? '1' : '', page: 1 });
  });
  $('#gigResults').innerHTML = data.gigs.length ? `
    <p class="meta" style="margin-bottom:16px">${data.total} gig${data.total === 1 ? '' : 's'} found · page ${data.page} of ${data.pages}</p>
    <div class="grid">${data.gigs.map(gigCard).join('')}</div>
    <div class="pager">
      <button class="btn ghost small" id="prevPage" ${data.page <= 1 ? 'disabled' : ''}>← Previous</button>
      <span>${data.page} / ${data.pages}</span>
      <button class="btn ghost small" id="nextPage" ${data.page >= data.pages ? 'disabled' : ''}>Next →</button>
    </div>`
    : emptyState('No gigs match your filters', 'Try a different keyword, category or price range.', '<a class="btn" href="#/gigs">Clear filters</a>');
  const prev = $('#prevPage'), next = $('#nextPage');
  if (prev) prev.onclick = () => go({ page: state.page - 1 });
  if (next) next.onclick = () => go({ page: state.page + 1 });
}

/* ---------- sellers browse ---------- */
async function viewSellers(params) {
  const q = params.get('q') || '';
  const data = await api('/api/sellers' + (q ? '?q=' + encodeURIComponent(q) : ''));
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="eyebrow">Freelancers</p><h2>Meet our sellers</h2>
    <p class="lead" style="margin-bottom:26px">Profiles with skills, portfolio, reviews, response time and seller level — hire with confidence.</p>
    <form class="filterBar" id="sellerSearch"><input class="grow" id="sQ" placeholder="Search by name, skill or headline…" value="${esc(q)}">
      <button class="btn small" type="submit">Search</button><a class="btn small ghost" href="#/sellers">Reset</a></form>
    ${data.sellers.length ? `<div class="grid sellers">${data.sellers.map(sellerCard).join('')}</div>`
      : emptyState('No freelancers found', 'Try searching for a different skill, for example “React” or “Logo”.')}
  </div></section>`;
  $('#sellerSearch').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = '#/sellers?q=' + encodeURIComponent($('#sQ').value.trim());
  });
}

/* ---------- gig detail ---------- */
async function viewGig(id) {
  const { gig, reviews, related } = await api('/api/gigs/' + id);
  setPageMeta(gig.title + ' — WorkNest', String(gig.description || '').slice(0, 155));
  try {
    const recent = JSON.parse(localStorage.getItem('wn_recent') || '[]').filter(r => r.id !== gig.id);
    recent.unshift({ id: gig.id, title: gig.title, category: gig.category, price: gig.price, hue: gig.hue, coverStyle: gig.coverStyle, tags: gig.tags });
    localStorage.setItem('wn_recent', JSON.stringify(recent.slice(0, 8)));
  } catch {}
  let pkgIndex = 1; // Standard highlighted by default
  let galleryVariant = 0;
  const saved = savedIds.has(gig.id);
  app.innerHTML = `<section class="section"><div class="wrap">
    ${gig.isDemo ? '<div class="note" style="margin-bottom:16px"><b>Demo listing.</b> This sample gig and seller are shown to demonstrate WorkNest. Orders on demo gigs do not reach a real freelancer.</div>' : ''}
    <p class="meta" style="margin-bottom:14px"><a href="#/gigs">Gigs</a> / <a href="#/gigs?category=${encodeURIComponent(gig.category)}">${esc(gig.category)}</a> / ${esc(gig.title)}</p>
    <div class="detailGrid">
      <div>
        <h2 style="font-size:clamp(26px,3.4vw,38px)">${esc(gig.title)}</h2>
        <div class="sellerLine" style="margin:16px 0 20px">${avatar(gig.seller)}
          <div><a href="#/seller/${gig.seller.id}"><b>${esc(gig.seller.name)}</b></a>
          <small>${esc(gig.seller.headline)} · ${esc(gig.seller.location || 'Remote')}</small></div>
          ${gig.seller.sellerLevel ? `<span class="level">${esc(gig.seller.sellerLevel)}</span>` : ''}
          <span style="margin-left:8px">${stars(gig.rating, gig.reviewCount)}</span>
          <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn small ghost" data-save="${gig.id}">${saved ? 'Saved' : 'Save'}</button>
          <button class="btn small ghost" id="shareGig">Share</button>
          ${user && user.id !== gig.ownerId ? '<button class="btn small ghost" id="reportGig">Report</button>' : ''}</span>
        </div>
        <div class="gallery"><div class="main" id="galleryMain"></div>
          <div class="thumbs" id="galleryThumbs"></div>
        </div>
        <div class="panel"><h3>About this gig</h3><p>${esc(gig.description)}</p>
          <div class="tags" style="margin-top:16px">${gig.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div></div>
        <div class="panel"><h3>Compare packages</h3>
          <div style="overflow-x:auto"><table class="compareTable">
            <tr><th></th>${gig.packages.map(p => `<th>${esc(p.name)}<br><small>${esc(p.title)}</small></th>`).join('')}</tr>
            <tr><td><b>Price</b></td>${gig.packages.map(p => `<td><b>${money(p.price)}</b></td>`).join('')}</tr>
            <tr><td><b>Delivery</b></td>${gig.packages.map(p => `<td>${p.deliveryDays} days</td>`).join('')}</tr>
            <tr><td><b>Revisions</b></td>${gig.packages.map(p => `<td>${p.revisions >= 99 ? 'Unlimited' : p.revisions}</td>`).join('')}</tr>
            <tr><td><b>Includes</b></td>${gig.packages.map(p => `<td style="text-align:left">${p.features.map(f => '✓ ' + esc(f)).join('<br>')}</td>`).join('')}</tr>
          </table></div></div>
        <div class="panel"><h3>Frequently asked questions</h3>${(gig.faqs||[]).map(f=>`<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')||'<p>No FAQs yet.</p>'}</div>
        <div class="panel"><h3>What the seller needs from you</h3><p>${esc(gig.requirements)}</p></div>
        <div class="panel"><h3>Reviews for ${esc(gig.seller.name)}</h3>
          ${reviews.length ? reviews.map(r => `<div class="review">
            <span class="avatar sm" style="background:hsl(${(r.buyerName.length * 47) % 360},45%,38%)">${esc(initials(r.buyerName))}</span>
            <div><b>${esc(r.buyerName)}</b> ${stars(r.rating)} <small>· ${fmtDate(r.createdAt)}</small><p>${esc(r.comment)}</p>
            ${r.sellerReply ? `<div class="sellerReply"><b>Seller reply</b><p>${esc(r.sellerReply)}</p></div>` : ''}
            ${user && user.id === r.sellerId && !r.sellerReply ? `<form class="replyForm" data-review="${r.id}"><input placeholder="Reply to this review" required><button class="btn small ghost" type="submit">Reply</button></form>` : ''}
            </div></div>`).join('')
            : '<p>No reviews yet — be the first to order and review.</p>'}
        </div>
      </div>
      <aside>
        <div class="panel" style="margin-top:0" id="orderPanel"></div>
        <div class="panel">
          <div class="sellerLine">${avatar(gig.seller)}<div><b>${esc(gig.seller.name)}</b><small>${esc(gig.seller.headline)}</small></div></div>
          <div class="factList" style="margin-top:16px">
            <div><span>Rating</span><b>${gig.seller.rating ? gig.seller.rating.toFixed(1) + ' ★' : 'New'} (${gig.seller.reviewCount})</b></div>
            <div><span>Response time</span><b>${esc(gig.seller.responseTime || 'within a day')}</b></div>
            <div><span>Member since</span><b>${memberSince(gig.seller.createdAt)}</b></div>
            <div><span>Active gigs</span><b>${gig.seller.activeGigs}</b></div>
            <div><span>Order completion</span><b>${gig.seller.completionRate || '—'}${gig.seller.completionRate ? '%' : ''}</b></div>
            <div><span>On-time delivery</span><b>${gig.seller.onTimeRate || '—'}${gig.seller.onTimeRate ? '%' : ''}</b></div>
            <div><span>Repeat clients</span><b>${gig.seller.repeatClients || 0}</b></div>
            <div><span>Queue</span><b>${gig.queue || 0} order${(gig.queue||0)===1?'':'s'}</b></div>
          </div>
          <a class="btn ghost block" style="margin-top:18px" href="#/seller/${gig.seller.id}">View full profile</a>
          ${!user || user.id !== gig.ownerId ? `<button class="btn ghost block" style="margin-top:10px" data-follow="${gig.seller.id}">Follow seller</button>` : ''}
        </div>
      </aside>
    </div>
    ${related.length ? `<h2 style="margin-top:52px">Related gigs</h2><div class="grid" style="margin-top:22px">${related.map(gigCard).join('')}</div>` : ''}
  </div></section>`;

  const galleryItems = [
    ...(gig.videoUrl ? [{ type: 'video', src: gig.videoUrl }] : []),
    ...(gig.imageUrl ? [{ type: 'image', src: gig.imageUrl }] : []),
    ...((gig.gallery || []).map(src => ({ type: 'image', src }))),
  ];
  const showGallery = i => {
    galleryVariant = i;
    const item = galleryItems[i];
    $('#galleryMain').innerHTML = !item ? coverSVG(gig)
      : item.type === 'video' ? `<video class="galleryVideo" src="${esc(item.src)}" controls playsinline preload="metadata"></video>`
      : `<img class="coverImg" src="${esc(item.src)}" alt="${esc(gig.title)}">`;
    document.querySelectorAll('[data-gallery]').forEach((x, xi) => x.classList.toggle('active', xi === i));
  };
  $('#galleryThumbs').innerHTML = galleryItems.length > 1 ? galleryItems.map((item, i) =>
    `<button data-gallery="${i}" class="${i === 0 ? 'active' : ''}" aria-label="Show ${item.type} ${i + 1}">${item.type === 'video'
      ? `<span class="thumbVideo">${icon('play')}</span>`
      : `<img class="coverImg" src="${esc(item.src)}" alt="">`}</button>`).join('') : '';
  document.querySelectorAll('[data-gallery]').forEach(b => b.onclick = () => showGallery(Number(b.dataset.gallery)));
  showGallery(0);

  function renderOrder() {
    const p = gig.packages[pkgIndex];
    const isOwn = user && user.id === gig.ownerId;
    $('#orderPanel').innerHTML = `
      <div class="pkgTabs">${gig.packages.map((x, i) => `<button data-pkg="${i}" class="${i === pkgIndex ? 'active' : ''}">${esc(x.name)}</button>`).join('')}</div>
      <div class="pkgPrice"><b>${money(p.price)}</b><span class="level">${esc(p.title)}</span></div>
      <div class="pkgMeta"><span>${p.deliveryDays}-day delivery</span><span>↻ ${p.revisions >= 99 ? 'Unlimited' : p.revisions} revisions</span></div>
      <ul class="checkList">${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      ${(gig.extras||[]).length?`<div class="extras"><h4>Gig extras</h4>${gig.extras.map(x=>`<label class="extraRow"><input type="checkbox" data-extra="${esc(x.id)}" data-price="${x.price}"><span><b>${esc(x.title)}</b><small>${esc(x.description||'')}</small></span><strong>+${money(x.price)}</strong></label>`).join('')}<p class="hint" id="extrasTotal">Extras total: $0</p></div>`:''}
      ${isOwn ? `<a class="btn block" href="#/edit-gig/${gig.id}">Edit your gig</a><p class="hint">This is your gig — buyers see the order form here.</p>`
        : user && user.role === 'seller' ? `<p class="hint">You are in seller mode. Switch to buyer mode to order this gig.</p><button class="btn block ghost" id="switchToBuy">Switch to buying</button>`
        : user && user.role === 'admin' ? `<p class="hint">Admin view — ordering is disabled for admin accounts.</p>`
        : `<form id="orderForm">
            <div class="orderSummary"><span>${esc(p.name)} package</span><b id="orderTotal">${money(p.price)}</b>
            <small>Delivery in ${p.deliveryDays} days · ${p.revisions >= 99 ? 'Unlimited' : p.revisions} revisions · price set by seller</small></div>
            <label>Tell the seller about your project</label>
            <textarea id="oMsg" placeholder="Goals, references, deadline, anything the seller should know…" required></textarea>
            <div id="orderError"></div>
            <button class="btn block" type="submit" style="margin-top:18px">${user ? 'Send order request' : 'Sign in to order'}</button>
            <p class="hint">The seller accepts or declines. On accept, a contract with milestones is created automatically.</p>${paymentsNote}
          </form>`}`;
    document.querySelectorAll('[data-pkg]').forEach(b => b.onclick = () => { pkgIndex = Number(b.dataset.pkg); renderOrder(); });
    const form = $('#orderForm');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!user) { toast('Sign in as a Buyer to place an order.'); location.hash = '#/login'; return; }
      try {
        await api('/api/proposals', { method: 'POST', body: {
          gigId: gig.id, packageName: p.name,
          message: $('#oMsg').value.trim(), extraIds:[...document.querySelectorAll('[data-extra]:checked')].map(x=>x.dataset.extra),
        } });
        toast('Order request sent! Track it in My Orders.');
        location.hash = '#/orders';
      } catch (err) { $('#orderError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
    });
  }
  renderOrder();
  const stb = $('#switchToBuy'); if (stb) stb.onclick = switchRole;
  $('#orderPanel').addEventListener('change', e => {
    if (!e.target.matches('[data-extra]')) return;
    const total = [...document.querySelectorAll('[data-extra]:checked')].reduce((a,x)=>a+Number(x.dataset.price||0),0);
    const el = $('#extrasTotal'); if (el) el.textContent = 'Extras total: ' + money(total);
    const ot = $('#orderTotal'); if (ot) ot.textContent = money(gig.packages[pkgIndex].price + total);
  });
  const shareBtn = $('#shareGig');
  if (shareBtn) shareBtn.onclick = async () => {
    const url = location.origin + location.pathname + '#/gig/' + gig.id;
    try { if (navigator.share) await navigator.share({ title: gig.title, url }); else { await navigator.clipboard.writeText(url); toast('Gig link copied.'); } }
    catch {}
  };
  const reportBtn = $('#reportGig');
  if (reportBtn) reportBtn.onclick = async () => {
    const reason = prompt('Why are you reporting this gig? (spam, copied work, misleading, contact outside WorkNest…)');
    if (!reason) return;
    try { await api('/api/gigs/' + gig.id + '/report', { method: 'POST', body: { reason } }); toast('Report sent. Admin will review this gig.'); }
    catch (err) { toast(err.message); }
  };
}

/* ---------- seller profile ---------- */
async function viewSeller(id) {
  const { seller, gigs, reviews } = await api('/api/sellers/' + id);
  setPageMeta(seller.name + ' — ' + (seller.headline || 'Freelancer') + ' — WorkNest', String(seller.bio || '').slice(0, 155));
  app.innerHTML = `<section class="section"><div class="wrap">
    <div class="profileCover">${seller.coverUrl ? `<img class="coverImg" src="${esc(seller.coverUrl)}" alt="${esc(seller.name)} cover">` : '<div class="profileCoverPlain"></div>'}</div>
    ${seller.isDemo ? '<div class="note" style="margin:16px 0"><b>Demo profile.</b> This sample seller is shown to demonstrate WorkNest and does not receive real orders.</div>' : ''}
    <div class="profileHead">${avatar(seller, 'lg')}
      <div class="who"><h2>${esc(seller.name)} ${seller.sellerLevel ? `<span class="level">${esc(seller.sellerLevel)}</span>` : ''}</h2>
      <p class="lead" style="font-size:17px;margin:4px 0">${esc(seller.headline || 'Freelancer')}</p>
      <div>${stars(seller.rating, seller.reviewCount)} <span class="meta" style="display:inline">· ${esc(seller.location || 'Remote')} · Responds ${esc(seller.responseTime || 'within a day')}</span></div></div>
      ${user && user.id === seller.id ? '<a class="btn" style="margin-left:auto" href="#/profile">Edit profile</a>'
        : `<button class="btn ghost" style="margin-left:auto" data-follow="${seller.id}">Follow seller</button>`}
      ${seller.vacationMode ? '<span class="level">On vacation — not taking orders</span>' : ''}
    </div>
    <div class="profileGrid">
      <div>
        <div class="panel" style="margin-top:0"><h3>About</h3><p>${esc(seller.bio || 'This seller has not added a bio yet.')}</p>
          <div class="factList">
            <div><span>Member since</span><b>${memberSince(seller.createdAt)}</b></div>
            <div><span>Languages</span><b>${esc((seller.languages || ['English']).join(', '))}</b></div>
            <div><span>Completed jobs</span><b>${seller.completedJobs}</b></div>
            <div><span>Active gigs</span><b>${seller.activeGigs}</b></div>
            <div><span>Response time</span><b>${esc(seller.responseTime || 'within a day')}</b></div>
          </div></div>
        ${seller.videoUrl ? `<div class="panel"><h3>Introduction video</h3><video class="profileVideo" src="${esc(seller.videoUrl)}" controls playsinline preload="metadata"></video></div>` : ''}
        ${(seller.certifications || []).length || seller.education ? `<div class="panel"><h3>Education & certifications</h3>
          ${seller.education ? `<p>${esc(seller.education)}</p>` : ''}
          ${(seller.certifications || []).map(c => `<div class="note">${esc(c)}</div>`).join('')}</div>` : ''}
        <div class="panel"><h3>Skills</h3><div class="tags">${(seller.skills || []).map(s => `<span>${esc(s)}</span>`).join('') || '<p>No skills listed yet.</p>'}</div></div>
      </div>
      <div>
        <div class="panel" style="margin-top:0"><h3>Portfolio</h3>
          ${(seller.portfolio || []).length ? `<div class="portfolioGrid">${seller.portfolio.map((p, i) => `
            <div class="portfolioItem"><div class="thumb">${portfolioSVG(p, i)}</div>
            <div><b>${esc(p.title)}</b><br><small>${esc(p.category)}</small>${p.description ? `<p class="hint">${esc(p.description)}</p>` : ''}</div></div>`).join('')}</div>`
            : '<p>No portfolio items yet.</p>'}
        </div>
        <h3 style="font-size:22px;margin:28px 0 16px">Gigs by ${esc(seller.name.split(' ')[0])}</h3>
        ${gigs.length ? `<div class="grid">${gigs.map(gigCard).join('')}</div>` : emptyState('No live gigs', 'This seller has not published any gigs yet.')}
        <div class="panel"><h3>Reviews (${reviews.length})</h3>
          ${reviews.length ? reviews.map(r => `<div class="review">
            <span class="avatar sm" style="background:hsl(${(r.buyerName.length * 47) % 360},45%,38%)">${esc(initials(r.buyerName))}</span>
            <div><b>${esc(r.buyerName)}</b> ${stars(r.rating)} <small>· ${fmtDate(r.createdAt)}</small><p>${esc(r.comment)}</p>
            ${r.sellerReply ? `<div class="sellerReply"><b>Seller reply</b><p>${esc(r.sellerReply)}</p></div>` : ''}
            ${user && user.id === r.sellerId && !r.sellerReply ? `<form class="replyForm" data-review="${r.id}"><input placeholder="Reply to this review" required><button class="btn small ghost" type="submit">Reply</button></form>` : ''}
            </div></div>`).join('')
            : '<p>No reviews yet.</p>'}
        </div>
      </div>
    </div>
  </div></section>`;
}

async function viewRequests(){
  const {requests}=await api('/api/requests');
  app.innerHTML=`<section class="section"><div class="wrap"><p class="eyebrow">Buyer requests</p><h2>Post a brief, get custom offers</h2>
  <p class="lead" style="margin-bottom:26px">Buyers describe the work once. Sellers reply with a price, delivery time and plan.</p>
  ${user&&user.role==='buyer'?`<form class="panel" id="requestForm" style="margin:0 0 26px"><h3>Post a new request</h3>
    <label>Title</label><input id="rTitle" placeholder="Need a landing page for my SaaS product" required>
    <div class="formRow"><div><label>Category</label><select id="rCat">${CATEGORIES.map(c=>`<option>${c}</option>`).join('')}</select></div>
    <div><label>Budget (USD)</label><input id="rBudget" type="number" min="5" value="250" required></div></div>
    <label>Delivery days</label><input id="rDays" type="number" min="1" max="90" value="7" required>
    <label>Description</label><textarea id="rDesc" placeholder="Goals, references, must-have features and deadline…" required></textarea>
    <div id="requestError"></div><button class="btn" style="margin-top:18px">Publish request</button></form>`
    :`<div class="panel" style="margin:0 0 26px"><h3>${user?'Sellers can send custom offers below':'Join as a Buyer to post a brief'}</h3><p>${user?'Open a request and explain your plan, price and delivery time.':'Create a Buyer account, post your brief, and compare seller offers.'}</p>${user?'':'<a class="btn" href="#/register">Join as Buyer</a>'}</div>`}
  <div class="list">${requests.length?requests.map(r=>`<article class="rowCard"><div class="top"><div><span class="level">${esc(r.category)}</span><h3 style="margin-top:10px">${esc(r.title)}</h3><p>${esc(r.description)}</p><div class="meta"><span>Buyer: <b>${esc(r.buyer?r.buyer.name:'Buyer')}</b></span><span>Budget <b>${money(r.budget)}</b></span><span>${r.deliveryDays} days</span><span>${r.offers} offer${r.offers===1?'':'s'}</span></div></div>${statusPill(r.status)}</div>
    ${user&&user.role==='seller'?`<form class="offerForm" data-request="${r.id}"><div class="formRow"><div><label>Your price</label><input name="price" type="number" min="5" value="${r.budget}"></div><div><label>Delivery days</label><input name="days" type="number" min="1" max="90" value="${r.deliveryDays}"></div></div><label>Custom offer</label><textarea name="message" placeholder="I can deliver this by… My process is… Relevant samples: …"></textarea><button class="btn small" style="margin-top:14px">Send custom offer</button></form>`:''}
    ${user&&user.role==='buyer'&&r.buyerId===user.id?`<div class="actions"><button class="btn small ghost" data-offers="${r.id}">View offers</button></div><div id="offers-${r.id}"></div>`:''}
  </article>`).join(''):emptyState('No open requests','Buyer briefs will appear here.')}</div></div></section>`;
  const form=$('#requestForm'); if(form) form.onsubmit=async e=>{e.preventDefault();try{await api('/api/requests',{method:'POST',body:{title:$('#rTitle').value,category:$('#rCat').value,budget:Number($('#rBudget').value),deliveryDays:Number($('#rDays').value),description:$('#rDesc').value}});toast('Request published. Sellers can now send offers.');router();}catch(err){$('#requestError').innerHTML=`<div class="errorBox">${esc(err.message)}</div>`;}};
  document.querySelectorAll('.offerForm').forEach(f=>f.onsubmit=async e=>{e.preventDefault();try{await api('/api/requests/'+f.dataset.request+'/offers',{method:'POST',body:{price:Number(f.price.value),deliveryDays:Number(f.days.value),message:f.message.value}});toast('Custom offer sent to buyer.');router();}catch(err){toast(err.message);}});
  document.querySelectorAll('[data-offers]').forEach(b=>b.onclick=async()=>{const d=await api('/api/requests/'+b.dataset.offers+'/offers');$('#offers-'+b.dataset.offers).innerHTML=d.offers.length?d.offers.map(o=>`<div class="note offerCard"><div><b>${esc(o.seller?o.seller.name:'Seller')}</b> ${o.seller?stars(o.seller.rating,o.seller.reviewCount):''} · ${money(o.price)} · ${o.deliveryDays} days ${statusPill(o.status)}<br>${esc(o.message)}</div>${o.status==='pending'?`<button class="btn small" data-accept-offer="${b.dataset.offers}:${o.id}">Accept offer</button>`:''}</div>`).join(''):'<p class="hint">No offers yet.</p>';
    document.querySelectorAll('[data-accept-offer]').forEach(btn=>btn.onclick=async()=>{const [rid,oid]=btn.dataset.acceptOffer.split(':');if(!confirm('Accept this offer? A contract with a milestone will be created.'))return;try{const r=await api('/api/requests/'+rid+'/offers/'+oid+'/accept',{method:'POST'});toast('Offer accepted — contract created.');location.hash='#/contract/'+r.contract.id;}catch(err){toast(err.message);}});});
}

/* ---------- how it works ---------- */
function viewHow() {
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="eyebrow">How WorkNest works</p><h2>Two account types, one clear workflow</h2>
    <p class="lead" style="margin-bottom:32px">One account works in buyer mode and seller mode. Switch any time from your profile menu. Admins moderate the marketplace separately.</p>
    <div class="howGrid">
      <div class="howCard"><div class="catIcon">${icon('search')}</div><h3>For Buyers</h3>
        <ol><li>Browse gigs and compare Basic / Standard / Premium packages.</li>
        <li>Send an order request with your budget and project details.</li>
        <li>When the seller accepts, a contract with milestones is created.</li>
        <li>Chat in the contract, approve submitted work, release milestones.</li>
        <li>Complete the contract and leave a star review.</li></ol>
        <a class="btn" href="#/register">Join as Buyer</a></div>
      <div class="howCard"><div class="catIcon">${icon('briefcase')}</div><h3>For Sellers</h3>
        <ol><li>Add a profile photo, cover, introduction video, skills and portfolio.</li>
        <li>Publish gigs with a thumbnail, gallery, video and three priced packages.</li>
        <li>Receive order requests — accept or decline from your dashboard.</li>
        <li>Submit milestone work and handle revisions on approval.</li>
        <li>Track earnings, orders and reviews in your seller dashboard.</li></ol>
        <a class="btn accent" href="#/register">Become a Seller</a></div>
    </div>
    <div class="panel"><h3>Milestones</h3>
      <p>Every contract is split into milestones with amounts and due dates. The seller submits work, the buyer approves or requests a revision with notes. Progress is visible to both sides at all times.</p>${paymentsNote}</div>
  </div></section>`;
}

/* ---------- auth ---------- */
function viewLogin() {
  if (user) { location.hash = '#/dashboard'; return; }
  app.innerHTML = `<section class="section"><div class="wrap authWrap">
    <p class="eyebrow">Welcome back</p><h2>Sign in to WorkNest</h2>
    <div class="panel"><form id="loginForm">
      <label>Email</label><input type="email" id="lEmail" required placeholder="you@example.com">
      <label>Password</label><input type="password" id="lPass" required placeholder="Your password" autocomplete="current-password">
      ${honeypotField}<div id="captchaBox" style="margin-top:14px"></div>
      <div id="authError"></div>
      <button class="btn block" type="submit" style="margin-top:20px">Sign in</button>
      <p class="hint" style="text-align:right;margin-top:10px"><a href="#/forgot-password" style="color:var(--brand2);font-weight:700">Forgot password?</a></p>
      <p class="hint" style="text-align:center;margin-top:16px">New to WorkNest? <a href="#/register" style="color:var(--brand2);font-weight:800">Create an account</a></p>
    </form></div></div></section>`;
  mountCaptcha();
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/login', { method: 'POST', body: { email: $('#lEmail').value.trim(), password: $('#lPass').value, ...(await captchaPayload()) } });
      if (d.mfaRequired) { viewMfaStep(d); return; }
      setSession(d.user); await loadSaved();
      toast(`Welcome back, ${d.user.name.split(' ')[0]}!`);
      location.hash = d.user.role === 'admin' ? '#/admin' : '#/dashboard';
    } catch (err) { $('#authError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}
function viewMfaStep(mfa) {
  app.innerHTML = `<section class="section"><div class="wrap authWrap">
    <p class="eyebrow">Two-factor authentication</p><h2>Enter your code</h2>
    <p class="lead" style="font-size:16px">Open your authenticator app and enter the 6-digit code for WorkNest.</p>
    <div class="panel"><form id="mfaForm">
      <label>6-digit code</label><input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="123456">
      <div id="authError"></div>
      <button class="btn block" type="submit" style="margin-top:20px">Verify and sign in</button>
      <p class="hint" style="text-align:center;margin-top:16px"><a href="#/login" style="color:var(--brand2);font-weight:700">Back to sign in</a></p>
    </form></div></div></section>`;
  $('#mfaForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/mfa/verify', { method: 'POST', token: mfa.token,
        body: { factorId: mfa.factorId, challengeId: mfa.challengeId, code: $('#mfaCode').value.trim() } });
      setSession(d.user); await loadSaved();
      toast(`Welcome back, ${d.user.name.split(' ')[0]}!`);
      location.hash = d.user.role === 'admin' ? '#/admin' : '#/dashboard';
    } catch (err) { $('#authError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}
function viewForgot() {
  app.innerHTML = `<section class="section"><div class="wrap authWrap">
    <p class="eyebrow">Account</p><h2>Forgot your password?</h2>
    <p class="lead" style="font-size:16px">Enter the email you registered with and we will send a reset link.</p>
    <div class="panel"><form id="forgotForm">
      <label>Email</label><input type="email" id="fEmail" required placeholder="you@example.com">
      ${honeypotField}<div id="captchaBox" style="margin-top:14px"></div>
      <div id="authError"></div>
      <button class="btn block" type="submit" style="margin-top:20px">Send reset link</button>
      <p class="hint" style="text-align:center;margin-top:16px"><a href="#/login" style="color:var(--brand2);font-weight:700">Back to sign in</a></p>
    </form></div></div></section>`;
  mountCaptcha();
  $('#forgotForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/forgot-password', { method: 'POST', body: { email: $('#fEmail').value.trim(), ...(await captchaPayload()) } });
      $('#authError').innerHTML = `<div class="note">${esc(d.message)}</div>`;
      if (d.devResetToken) location.hash = '#/reset-password?token=' + d.devResetToken;
    } catch (err) { $('#authError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}
function viewReset(params) {
  const accessToken = sessionStorage.getItem('wn_recovery') || '';
  const tokenParam = params.get('token') || '';
  app.innerHTML = `<section class="section"><div class="wrap authWrap">
    <p class="eyebrow">Account</p><h2>Set a new password</h2>
    <div class="panel"><form id="resetForm">
      <label>New password</label><input type="password" id="rpPass" required minlength="8" placeholder="At least 8 characters">
      <label>Confirm new password</label><input type="password" id="rpPass2" required minlength="8" placeholder="Repeat the new password">
      <div id="authError"></div>
      <button class="btn block" type="submit" style="margin-top:20px">Update password</button>
      <p class="hint" style="text-align:center;margin-top:16px">Link expired? <a href="#/forgot-password" style="color:var(--brand2);font-weight:700">Request a new one</a></p>
    </form></div></div></section>`;
  $('#resetForm').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('#rpPass').value !== $('#rpPass2').value) { $('#authError').innerHTML = '<div class="errorBox">Passwords do not match.</div>'; return; }
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { accessToken, token: tokenParam, newPassword: $('#rpPass').value } });
      sessionStorage.removeItem('wn_recovery');
      toast('Password updated. Sign in with your new password.');
      location.hash = '#/login';
    } catch (err) { $('#authError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}
function viewRegister() {
  if (user) { location.hash = '#/dashboard'; return; }
  let role = 'buyer';
  app.innerHTML = `<section class="section"><div class="wrap authWrap">
    <p class="eyebrow">Join WorkNest</p><h2>Create your account</h2>
    <p class="lead" style="font-size:16px">Choose your starting mode. You can switch between buying and selling later from your profile menu.</p>
    <div class="panel">
      <label style="margin-top:0">I am joining as a…</label>
      <div class="rolePick">
        <button type="button" class="roleCard active" data-role="buyer"><span class="ico">${icon('search')}</span><b>Buyer</b>
          <p>I want to hire freelancers, place orders and manage contracts.</p></button>
        <button type="button" class="roleCard" data-role="seller"><span class="ico">${icon('briefcase')}</span><b>Seller</b>
          <p>I want to publish gigs, receive orders and earn from my skills.</p></button>
      </div>
      <form id="regForm">
        <div class="formRow"><div><label>Full name</label><input id="rName" required placeholder="Your name"></div>
        <div><label>Location</label><input id="rLoc" placeholder="City, Country"></div></div>
        <label>Email</label><input type="email" id="rEmail" required placeholder="you@example.com">
        <label>Password</label><input type="password" id="rPass" required minlength="8" placeholder="At least 8 characters">
        <div id="sellerFields" class="hidden">
          <label>Professional headline</label><input id="rHeadline" placeholder="e.g. React Developer & UI Designer">
          <label>Skills (comma separated)</label><input id="rSkills" placeholder="React, Node.js, Figma">
        </div>
        <label>About you</label><textarea id="rBio" placeholder="A short introduction buyers or sellers will see on your profile."></textarea>
        <label class="checkPill" style="margin-top:14px"><input type="checkbox" id="rTerms" required> I agree to the <a href="/terms.html" target="_blank" rel="noopener">Terms</a>, <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="/refund.html" target="_blank" rel="noopener">Refund Policy</a></label>
        ${honeypotField}<div id="captchaBox" style="margin-top:14px"></div>
        <div id="authError"></div>
        <button class="btn block" type="submit" style="margin-top:20px" id="regBtn">Create Buyer account</button>
        <p class="hint" style="text-align:center;margin-top:16px">Already have an account? <a href="#/login" style="color:var(--brand2);font-weight:800">Sign in</a></p>
      </form>
    </div></div></section>`;
  mountCaptcha();
  document.querySelectorAll('[data-role]').forEach(b => b.onclick = () => {
    role = b.dataset.role;
    document.querySelectorAll('[data-role]').forEach(x => x.classList.toggle('active', x === b));
    $('#sellerFields').classList.toggle('hidden', role !== 'seller');
    $('#regBtn').textContent = role === 'seller' ? 'Create Seller account' : 'Create Buyer account';
  });
  $('#regForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/register', { method: 'POST', body: {
        name: $('#rName').value.trim(), email: $('#rEmail').value.trim(), password: $('#rPass').value,
        role, location: $('#rLoc').value.trim(), bio: $('#rBio').value.trim(),
        headline: role === 'seller' ? $('#rHeadline').value.trim() : '',
        skills: role === 'seller' ? $('#rSkills').value.split(',').map(s => s.trim()).filter(Boolean) : [],
        ...(await captchaPayload()),
      } });
      if (d.needsEmailConfirmation) { toast(d.message || 'Please confirm your email, then sign in.'); location.hash = '#/login'; return; }
      setSession(d.user); await loadSaved();
      toast(role === 'seller' ? 'Seller account created — publish your first gig!' : 'Buyer account created — start browsing gigs!');
      location.hash = role === 'seller' ? '#/create-gig' : '#/gigs';
    } catch (err) { $('#authError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}

/* ---------- dashboard shell ---------- */
function dashShell(active, title, subtitle, content) {
  const links = [
    ['dashboard', '#/dashboard', 'home', 'Dashboard'],
    ['orders', '#/orders', 'box', user.role === 'seller' ? 'Orders & requests' : 'My orders'],
    ...(user.role === 'seller' ? [['mygigs', '#/my-gigs', 'target', 'My gigs'], ['earnings', '#/earnings', 'wallet', 'Earnings']] : []),
    ['saved', '#/saved', 'heart', 'Saved gigs'],
    ['notifications', '#/notifications', 'bell', 'Notifications'],
    ['profile', '#/profile', 'user', 'Profile'],
    ...(user.role === 'admin' ? [['admin', '#/admin', 'shield', 'Admin']] : []),
  ];
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="eyebrow">${esc(user.role)} account</p><h2>${esc(title)}</h2>
    <p class="lead" style="font-size:16px;margin-bottom:28px">${esc(subtitle)}</p>
    <div class="dashLayout">
      <aside class="sideNav">${links.map(([k, href, ico, label]) => `<a href="${href}" class="${k === active ? 'active' : ''}">${icon(ico,'icoSm')} ${label}</a>`).join('')}
        ${user.role !== 'admin' ? `<a href="#" id="switchLink">${icon('swap','icoSm')} Switch to ${user.role === 'seller' ? 'buying' : 'selling'}</a>` : ''}
        <a href="#" id="logoutLink">${icon('logout','icoSm')} Sign out</a></aside>
      <div id="dashContent">${content}</div>
    </div></div></section>`;
  $('#logoutLink').addEventListener('click', e => { e.preventDefault(); signOut(); });
  const switchLink = $('#switchLink');
  if (switchLink) switchLink.addEventListener('click', e => { e.preventDefault(); switchRole(); });
}
function requireAuth() {
  if (!user) { toast('Please sign in to continue.'); location.hash = '#/login'; return false; }
  return true;
}

async function viewDashboard() {
  if (!requireAuth()) return;
  if (user.role === 'admin') { location.hash = '#/admin'; return; }
  const [dash, proposals, contracts] = await Promise.all([
    api('/api/dashboard'), api('/api/proposals'), api('/api/contracts')]);
  const s = dash.stats;
  const pending = proposals.proposals.filter(p => p.status === 'pending');
  const active = contracts.contracts.filter(c => c.status === 'active');
  dashShell('dashboard', `Welcome, ${user.name.split(' ')[0]}`,
    user.role === 'seller' ? 'Your seller hub: earnings, order requests, gigs and active contracts.'
      : 'Your buyer hub: orders, contracts, milestones and saved gigs.', `
    <div class="statGrid">
      ${user.role === 'seller' ? `
        <div class="statCard"><span>Earnings released</span><b>${money(s.released)}</b><small>from approved milestones</small></div>
        <div class="statCard"><span>Pending in contracts</span><b>${money(s.pending)}</b><small>awaiting submission / approval</small></div>
        <div class="statCard"><span>Order requests</span><b>${s.pendingProposals}</b><small>waiting for your decision</small></div>
        <div class="statCard"><span>Live gigs</span><b>${s.gigs}</b><small><a href="#/create-gig" style="color:var(--brand2);font-weight:800">Publish another →</a></small></div>`
      : `
        <div class="statCard"><span>Active contracts</span><b>${s.activeContracts}</b><small>in progress now</small></div>
        <div class="statCard"><span>Completed</span><b>${s.completedContracts}</b><small>finished projects</small></div>
        <div class="statCard"><span>Paid out</span><b>${money(s.released)}</b><small>released milestones</small></div>
        <div class="statCard"><span>Saved gigs</span><b>${s.saved}</b><small><a href="#/saved" style="color:var(--brand2);font-weight:800">View wishlist →</a></small></div>`}
    </div>
    <h3 style="font-size:21px;margin-bottom:14px">${user.role === 'seller' ? 'Order requests needing action' : 'Pending order requests'}</h3>
    <div class="list" style="margin-bottom:30px">${pending.length ? pending.slice(0, 4).map(p => proposalCard(p)).join('')
      : emptyState('Nothing pending', user.role === 'seller' ? 'New buyer requests will appear here.' : 'Browse gigs and send your first order request.',
          user.role === 'buyer' ? '<a class="btn" href="#/gigs">Browse gigs</a>' : '')}</div>
    <h3 style="font-size:21px;margin-bottom:14px">Active contracts</h3>
    <div class="list">${active.length ? active.map(contractCard).join('')
      : emptyState('No active contracts', 'Accepted proposals automatically become contracts with milestones.')}</div>`);
  bindProposalActions();
}
function proposalCard(p) {
  const other = user.id === p.sellerId ? p.buyer : p.seller;
  return `<div class="rowCard"><div class="top">
      <div><b>${esc(p.gigTitle)}</b>
        <div class="meta"><span>${user.id === p.sellerId ? 'From buyer' : 'Seller'}: <b>${esc(other ? other.name : '')}</b></span>
        <span>Package: ${esc(p.packageName)}</span><span>Budget: <b>${money(p.budget)}</b></span>
        <span>Delivery: ${p.deliveryDays} days</span><span>${fmtDate(p.createdAt)}</span></div></div>
      ${statusPill(p.status)}</div>
    <p>${esc(p.message)}</p>
    <div class="actions">
      ${p.status === 'pending' && user.id === p.sellerId ? `
        <button class="btn small" data-proposal="${p.id}" data-action="accept">Accept & create contract</button>
        <button class="btn small danger" data-proposal="${p.id}" data-action="decline">Decline</button>` : ''}
      ${p.status === 'pending' && user.id === p.buyerId ? `
        <button class="btn small danger" data-proposal="${p.id}" data-action="withdraw">Withdraw request</button>` : ''}
      <button class="btn small ghost" data-chat="${p.id}">Message</button>
    </div>
    <div id="chat-${p.id}" class="hidden" style="margin-top:16px"></div>
  </div>`;
}
function contractCard(c) {
  const other = user.id === c.sellerId ? c.buyer : c.seller;
  return `<div class="rowCard"><div class="top">
      <div><b><a href="#/contract/${c.id}">${esc(c.gigTitle)}</a></b>
        <div class="meta"><span>${user.id === c.sellerId ? 'Buyer' : 'Seller'}: <b>${esc(other ? other.name : '')}</b></span>
        <span>Package: ${esc(c.packageName)}</span><span>Amount: <b>${money(c.amount)}</b></span>
        <span>Released: <b>${money(c.releasedAmount)}</b></span><span>Started ${fmtDate(c.createdAt)}</span></div></div>
      ${statusPill(c.status)}</div>
    <div class="progress"><i style="width:${c.progress}%"></i></div>
    <div class="meta"><span>${c.progress}% of milestones released</span>
      <span>${c.milestones.filter(m => m.status === 'released').length}/${c.milestones.length} milestones</span></div>
    <div class="actions"><a class="btn small" href="#/contract/${c.id}">Open contract</a></div>
  </div>`;
}
function bindProposalActions() {
  document.querySelectorAll('[data-proposal]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      const d = await api('/api/proposals/' + b.dataset.proposal, { method: 'PATCH', body: { action: b.dataset.action } });
      if (d.contract) { toast('Proposal accepted — contract created with milestones!'); location.hash = '#/contract/' + d.contract.id; }
      else { toast('Proposal ' + d.proposal.status + '.'); router(); }
    } catch (err) { toast(err.message); b.disabled = false; }
  });
  document.querySelectorAll('[data-chat]').forEach(b => b.onclick = async () => {
    const box = document.getElementById('chat-' + b.dataset.chat);
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = '<div class="loading">Loading messages…</div>';
    try {
      const { messages } = await api(`/api/proposals/${b.dataset.chat}/messages`);
      box.innerHTML = `<div class="chat">${messages.length ? messages.map(m => msgHTML(m)).join('') : '<p class="meta">No messages yet — say hello.</p>'}</div>
        <form class="chatForm" data-chat-form="${b.dataset.chat}"><input placeholder="Write a message…" required><button class="btn small" type="submit">Send</button></form>`;
      box.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const input = e.target.querySelector('input');
        try {
          await api(`/api/proposals/${b.dataset.chat}/messages`, { method: 'POST', body: { text: input.value.trim() } });
          b.click(); b.click();
        } catch (err) { toast(err.message); }
      });
    } catch (err) { box.innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}
const msgHTML = m => `<div class="msg ${user && m.senderId === user.id ? 'mine' : ''}">
  <small>${esc(m.senderName)} · ${fmtDate(m.createdAt)}</small>${esc(m.text || '')}
  ${m.attachmentUrl ? (/\.(png|jpe?g|webp|gif)$/i.test(m.attachmentName || '')
    ? `<a href="${esc(m.attachmentUrl)}" target="_blank" rel="noopener"><img class="msgImg" src="${esc(m.attachmentUrl)}" alt="${esc(m.attachmentName || 'attachment')}"></a>`
    : `<a class="attachLink" href="${esc(m.attachmentUrl)}" download>${icon('paperclip','icoSm')} ${esc(m.attachmentName || 'Download attachment')}</a>`) : ''}</div>`;

async function viewOrders() {
  if (!requireAuth()) return;
  const [proposals, contracts] = await Promise.all([api('/api/proposals'), api('/api/contracts')]);
  dashShell('orders', user.role === 'seller' ? 'Orders & requests' : 'My orders',
    'Order requests, contracts and milestone progress in one place.', `
    <h3 style="font-size:21px;margin-bottom:14px">Contracts (${contracts.contracts.length})</h3>
    <div class="list" style="margin-bottom:32px">${contracts.contracts.length ? contracts.contracts.map(contractCard).join('')
      : emptyState('No contracts yet', 'When a proposal is accepted, the contract appears here automatically.')}</div>
    <h3 style="font-size:21px;margin-bottom:14px">${user.role === 'seller' ? 'Order requests received' : 'Order requests sent'} (${proposals.proposals.length})</h3>
    <div class="list">${proposals.proposals.length ? proposals.proposals.map(proposalCard).join('')
      : emptyState('No order requests yet', user.role === 'buyer' ? 'Find a gig you like and send an order request.' : 'Publish gigs so buyers can send you requests.',
          user.role === 'buyer' ? '<a class="btn" href="#/gigs">Browse gigs</a>' : '<a class="btn" href="#/create-gig">Publish a gig</a>')}</div>`);
  bindProposalActions();
}
async function viewMyGigs() {
  if (!requireAuth()) return;
  if (user.role !== 'seller') { toast('My Gigs is for Seller accounts.'); location.hash = '#/dashboard'; return; }
  const { gigs, totals } = await api('/api/my/gigs');
  const t = totals || { views:0, orders:0, revenue:0, live:0, paused:0 };
  dashShell('mygigs', 'My gigs', 'Publish, pause, duplicate and track every gig — views, orders, conversion and revenue.', `
    <div class="statGrid">
      <div class="statCard"><span>Live gigs</span><b>${t.live}</b><small>${t.paused} paused</small></div>
      <div class="statCard"><span>Total views</span><b>${t.views.toLocaleString()}</b><small>unique-ish hourly views</small></div>
      <div class="statCard"><span>Total orders</span><b>${t.orders}</b><small>accepted order requests</small></div>
      <div class="statCard"><span>Revenue released</span><b>${money(t.revenue)}</b><small>from approved milestones</small></div>
    </div>
    <div style="margin-bottom:20px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn accent" href="#/create-gig">+ Publish new gig</a>
    <a class="btn ghost" href="#/requests">Find buyer requests</a></div>
    ${gigs.length ? `<div class="list">${gigs.map(g => `<div class="rowCard gigRow"><div class="top">
      <div class="gigRowMain"><div class="gigRowCover">${coverSVG(g)}</div>
      <div><b><a href="#/gig/${g.id}">${esc(g.title)}</a></b>
      <div class="meta"><span>${esc(g.category)}${g.subcategory ? ' · ' + esc(g.subcategory) : ''}</span><span>From <b>${money(g.price)}</b></span>
      <span>${g.views || 0} views</span><span>${g.orders || 0} orders</span><span>${g.conversion || 0}% conversion</span>
      <span>${money(g.revenue || 0)} revenue</span>${g.pendingOrders ? `<span class="pendingBadge">${g.pendingOrders} pending order${g.pendingOrders===1?'':'s'}</span>` : ''}
      <span>${stars(g.rating, g.reviewCount)}</span></div></div></div>
      ${statusPill(g.status === 'approved' ? 'live' : g.status)}</div>
      <div class="actions"><a class="btn small ghost" href="#/gig/${g.id}">View</a>
      <a class="btn small" href="#/edit-gig/${g.id}">Edit gig</a>
      ${g.status === 'approved'
        ? `<button class="btn small ghost" data-gig-toggle="${g.id}" data-next="paused">Pause</button>`
        : g.status === 'paused' ? `<button class="btn small" data-gig-toggle="${g.id}" data-next="approved">Resume</button>` : ''}
      <button class="btn small ghost" data-duplicate-gig="${g.id}">Duplicate</button>
      <button class="btn small danger" data-delete-gig="${g.id}">Delete</button></div></div>`).join('')}</div>`
      : emptyState('No gigs yet', 'Publish your first gig with Basic, Standard and Premium packages, extras and FAQs.', '<a class="btn accent" href="#/create-gig">Publish a gig</a>')}`);
  document.querySelectorAll('[data-delete-gig]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this gig permanently? Pause it instead if you may relaunch later.')) return;
    try { await api('/api/gigs/' + b.dataset.deleteGig, { method: 'DELETE' }); toast('Gig deleted.'); router(); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-gig-toggle]').forEach(b => b.onclick = async () => {
    try { await api('/api/gigs/' + b.dataset.gigToggle + '/status', { method: 'PATCH', body: { status: b.dataset.next } });
      toast(b.dataset.next === 'paused' ? 'Gig paused — hidden from buyers.' : 'Gig is live again.'); router(); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-duplicate-gig]').forEach(b => b.onclick = async () => {
    try { const d = await api('/api/gigs/' + b.dataset.duplicateGig + '/duplicate', { method: 'POST' });
      toast('Gig duplicated as paused copy — edit and resume when ready.'); location.hash = '#/edit-gig/' + d.gig.id; }
    catch (err) { toast(err.message); }
  });
}
async function viewEarnings() {
  if (!requireAuth()) return;
  if (user.role !== 'seller') { toast('Earnings is for Seller accounts.'); location.hash = '#/dashboard'; return; }
  const [dash, contracts] = await Promise.all([api('/api/dashboard'), api('/api/contracts')]);
  const s = dash.stats;
  const max = Math.max(1, ...dash.earningsByMonth.map(m => m.amount));
  dashShell('earnings', 'Earnings', 'Released milestone value, pending contract value and monthly history.', `${paymentsNote}
    <div class="statGrid">
      <div class="statCard"><span>Total released</span><b>${money(s.released)}</b><small>approved by buyers</small></div>
      <div class="statCard"><span>Pending in contracts</span><b>${money(s.pending)}</b><small>not yet released</small></div>
      <div class="statCard"><span>Completed contracts</span><b>${s.completedContracts}</b><small>finished projects</small></div>
      <div class="statCard"><span>Active contracts</span><b>${s.activeContracts}</b><small>in progress</small></div>
    </div>
    <div class="panel" style="margin-top:0"><h3>Earnings by month</h3>
      ${dash.earningsByMonth.length ? `<div class="bars">${dash.earningsByMonth.map(m => `
        <div><b>${money(m.amount)}</b><i style="height:${Math.max(8, m.amount / max * 105)}px"></i><small>${esc(m.month)}</small></div>`).join('')}</div>`
        : '<p>No released earnings yet. Complete milestones and buyers release payment on approval.</p>'}
    </div>
    <h3 style="font-size:21px;margin:28px 0 14px">Contract income</h3>
    <div class="list">${contracts.contracts.length ? contracts.contracts.map(contractCard).join('')
      : emptyState('No contracts yet', 'Accept an order request to start earning.')}</div>`);
}
async function viewSaved() {
  if (!requireAuth()) return;
  const { gigs } = await api('/api/favorites');
  dashShell('saved', 'Saved gigs', 'Your wishlist — gigs you bookmarked for later.', `
    ${gigs.length ? `<div class="grid">${gigs.map(gigCard).join('')}</div>`
      : emptyState('No saved gigs yet', 'Tap the heart on any gig to save it here.', '<a class="btn" href="#/gigs">Browse gigs</a>')}`);
}
async function viewNotifications() {
  if (!requireAuth()) return;
  const { notifications } = await api('/api/notifications');
  dashShell('notifications', 'Notifications', 'Order requests, milestone updates, messages and reviews.', `
    ${notifications.length ? `<div style="margin-bottom:16px"><button class="btn small ghost" id="markRead">Mark all as read</button></div>
    <div class="list">${notifications.map(n => `<a class="rowCard" href="${esc(n.link || '#/dashboard')}" style="${n.read ? 'opacity:.72' : 'border-color:#bfe3d2'}">
      <div class="top"><div><b>${n.read ? '' : '● '}${esc(n.text)}</b><div class="meta"><span>${fmtDate(n.createdAt)}</span></div></div></div></a>`).join('')}</div>`
      : emptyState('No notifications', 'Updates about your orders and contracts will appear here.')}`);
  const btn = $('#markRead');
  if (btn) btn.onclick = async () => { await api('/api/notifications/read', { method: 'PATCH' }); renderAuth(); router(); };
}

/* ---------- contract detail: milestones + chat + review ---------- */
async function viewContract(id) {
  if (!requireAuth()) return;
  const { contract: c, messages } = await api('/api/contracts/' + id);
  const isBuyer = user.id === c.buyerId, isSeller = user.id === c.sellerId;
  const other = isSeller ? c.buyer : c.seller;
  dashShell('orders', 'Contract', c.gigTitle, `
    <div class="rowCard"><div class="top">
      <div><b style="font-size:19px">${esc(c.gigTitle)}</b>
        <div class="meta"><span>${isSeller ? 'Buyer' : 'Seller'}: <b>${esc(other ? other.name : '')}</b></span>
        <span>Package: ${esc(c.packageName)}</span><span>Contract amount: <b>${money(c.amount)}</b></span>
        <span>Released: <b>${money(c.releasedAmount)}</b></span><span>Started ${fmtDate(c.createdAt)}</span></div></div>
      ${statusPill(c.status)}</div>
      <div class="progress"><i style="width:${c.progress}%"></i></div>
      <div class="meta"><span>${c.progress}% complete</span>
      <span>${c.milestones.filter(m => m.status === 'released').length} of ${c.milestones.length} milestones released</span></div>
      <div class="actions">
        ${isBuyer && c.status === 'active' ? '<button class="btn small" id="completeBtn">Complete contract</button>' : ''}
        ${c.status === 'active' && (isBuyer || isSeller) ? '<button class="btn small danger" id="cancelBtn">Cancel contract</button><button class="btn small ghost" id="disputeBtn">Open dispute</button>' : ''}
        <a class="btn small ghost" href="#/gig/${c.gigId}">View gig</a>
      </div>
      <div id="contractError"></div>
    </div>

    <div class="panel"><h3>Milestones</h3>
      ${c.milestones.map(m => milestoneHTML(m, c, isBuyer, isSeller)).join('') || '<p>No milestones yet.</p>'}
      ${isBuyer && c.status === 'active' ? `<form id="addMilestone" style="margin-top:22px;border-top:1px dashed var(--line);padding-top:8px">
        <h4>Add a milestone</h4>
        <div class="formRow"><div><label>Title</label><input id="mTitle" placeholder="e.g. Homepage design" required></div>
        <div><label>Amount (USD)</label><input type="number" id="mAmount" min="1" placeholder="100" required></div></div>
        <label>Due date</label><input type="date" id="mDue">
        <button class="btn small" type="submit" style="margin-top:16px">Add milestone</button></form>` : ''}
    </div>

    ${c.status === 'completed' ? `<div class="panel"><h3>Review</h3>
      ${c.review ? `<div class="review"><span class="avatar sm" style="background:hsl(160,45%,32%)">${esc(initials(c.review.buyerName))}</span>
        <div><b>${esc(c.review.buyerName)}</b> ${stars(c.review.rating)} <small>· ${fmtDate(c.review.createdAt)}</small>
        <p>${esc(c.review.comment)}</p></div></div>`
      : isBuyer ? `<form id="reviewForm"><label>Your rating</label>
          <select id="rRating"><option value="5">★★★★★ Excellent</option><option value="4">★★★★ Very good</option>
          <option value="3">★★★ Good</option><option value="2">★★ Fair</option><option value="1">★ Poor</option></select>
          <label>Comment</label><textarea id="rComment" placeholder="How was working with this seller?" required></textarea>
          <button class="btn" type="submit" style="margin-top:16px">Publish review</button></form>`
      : '<p>Waiting for the buyer to leave a review.</p>'}
    </div>` : ''}

    <div class="panel"><h3>Messages with ${esc(other ? other.name : '')}</h3>
      <div class="chat" id="chatBox">${messages.length ? messages.map(msgHTML).join('') : '<p class="meta">No messages yet — start the conversation.</p>'}</div>
      <form class="chatForm" id="chatForm"><input id="chatInput" placeholder="Write a message…">
        <label class="btn ghost attachBtn" title="Attach image or PDF (max 5MB)">${icon('paperclip')}<input type="file" id="chatFile" accept="image/png,image/jpeg,image/webp,application/pdf" hidden></label>
        <button class="btn" type="submit">Send</button></form>
      <p class="hint" id="chatFileState"></p>
    </div>`);

  const chatBox = $('#chatBox'); chatBox.scrollTop = chatBox.scrollHeight;
  $('#chatFile').addEventListener('change', e => {
    $('#chatFileState').textContent = e.target.files[0] ? 'Attached: ' + e.target.files[0].name : '';
  });
  const disputeBtn = $('#disputeBtn');
  if (disputeBtn) disputeBtn.onclick = async () => {
    const reason = prompt('Describe the problem. Admin will review this contract and both sides will be notified.');
    if (!reason) return;
    try { await api('/api/contracts/' + c.id, { method: 'PATCH', body: { action: 'dispute', reason } }); toast('Dispute opened. Admin will review it.'); router(); }
    catch (err) { toast(err.message); }
  };
  $('#chatForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      let attachment = {};
      const file = $('#chatFile').files[0];
      if (file) { const up = await uploadFile(file, 'document'); attachment = { attachmentUrl: up.url, attachmentName: up.name }; }
      if (!$('#chatInput').value.trim() && !file) return;
      const d = await api(`/api/contracts/${c.id}/messages`, { method: 'POST', body: { text: $('#chatInput').value.trim(), ...attachment } });
      if (chatBox.querySelector('.meta')) chatBox.innerHTML = '';
      chatBox.insertAdjacentHTML('beforeend', msgHTML(d.message));
      chatBox.scrollTop = chatBox.scrollHeight;
      $('#chatInput').value = ''; $('#chatFile').value = ''; $('#chatFileState').textContent = '';
    } catch (err) { toast(err.message); }
  });
  const completeBtn = $('#completeBtn');
  if (completeBtn) completeBtn.onclick = async () => {
    try { await api('/api/contracts/' + c.id, { method: 'PATCH', body: { action: 'complete' } });
      toast('Contract completed! You can now leave a review.'); router(); }
    catch (err) { $('#contractError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  };
  const cancelBtn = $('#cancelBtn');
  if (cancelBtn) cancelBtn.onclick = async () => {
    if (!confirm('Cancel this contract?')) return;
    try { await api('/api/contracts/' + c.id, { method: 'PATCH', body: { action: 'cancel' } });
      toast('Contract cancelled.'); router(); }
    catch (err) { toast(err.message); }
  };
  const addForm = $('#addMilestone');
  if (addForm) addForm.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api(`/api/contracts/${c.id}/milestones`, { method: 'POST', body: {
        title: $('#mTitle').value.trim(), amount: Number($('#mAmount').value), dueDate: $('#mDue').value } });
      toast('Milestone added.'); router();
    } catch (err) { toast(err.message); }
  });
  const reviewForm = $('#reviewForm');
  if (reviewForm) reviewForm.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api(`/api/contracts/${c.id}/review`, { method: 'POST', body: {
        rating: Number($('#rRating').value), comment: $('#rComment').value.trim() } });
      toast('Review published. Thank you!'); router();
    } catch (err) { toast(err.message); }
  });
  bindMilestoneActions(c);
}
function milestoneHTML(m, c, isBuyer, isSeller) {
  const overdue = m.dueDate && m.status !== 'released' && new Date(m.dueDate) < new Date();
  return `<div class="milestone"><div class="top">
      <div><b>${esc(m.title)}</b>
        <div class="meta"><span>Amount: <b>${money(m.amount)}</b></span>
        <span>Due: ${fmtDate(m.dueDate)}${overdue ? ' <b style="color:var(--danger)">(overdue)</b>' : ''}</span>
        ${m.releasedAt ? `<span>Released ${fmtDate(m.releasedAt)}</span>` : ''}</div></div>
      ${statusPill(m.status)}</div>
    ${m.submissionNote ? `<div class="note"><b>Seller submission:</b> ${esc(m.submissionNote)}
      ${m.attachmentUrl ? `<br><a class="attachLink" href="${esc(m.attachmentUrl)}" download>${icon('paperclip','icoSm')} ${esc(m.attachmentName || 'Download delivery file')}</a>` : ''}</div>` : ''}
    ${m.status === 'revision' && m.revisionNote ? `<div class="note revision"><b>Revision requested:</b> ${esc(m.revisionNote)}</div>` : ''}
    <div class="actions">
      ${isSeller && ['pending', 'revision'].includes(m.status) && c.status === 'active'
        ? `<button class="btn small" data-ms-submit="${m.id}">Submit work</button>` : ''}
      ${isBuyer && m.status === 'submitted' ? `
        <button class="btn small" data-ms-approve="${m.id}">Approve & release ${money(m.amount)}</button>
        <button class="btn small ghost" data-ms-revision="${m.id}">Request revision</button>` : ''}
      ${isBuyer && m.status === 'pending' && c.status === 'active' ? `
        <button class="btn small ghost" data-ms-edit="${m.id}">Edit</button>
        <button class="btn small danger" data-ms-delete="${m.id}">Delete</button>` : ''}
    </div>
    <div id="ms-form-${m.id}"></div>
  </div>`;
}
function bindMilestoneActions(c) {
  const inlineForm = (mid, label, placeholder, onSubmit) => {
    const box = document.getElementById('ms-form-' + mid);
    box.innerHTML = `<form style="margin-top:14px"><label>${label}</label>
      <textarea required placeholder="${placeholder}"></textarea>
      <div class="actions"><button class="btn small" type="submit">Confirm</button>
      <button class="btn small ghost" type="button" data-cancel>Cancel</button></div></form>`;
    box.querySelector('[data-cancel]').onclick = () => { box.innerHTML = ''; };
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      try { await onSubmit(box.querySelector('textarea').value.trim()); router(); }
      catch (err) { toast(err.message); }
    });
  };
  document.querySelectorAll('[data-ms-submit]').forEach(b => b.onclick = () => {
    const box = document.getElementById('ms-form-' + b.dataset.msSubmit);
    box.innerHTML = `<form style="margin-top:14px"><label>Submission note — what you delivered</label>
      <textarea required placeholder="e.g. Homepage delivered. Preview is attached; source files included."></textarea>
      ${uploadField('msFile' + b.dataset.msSubmit, 'Delivery file (optional, PDF or image, max 5MB)', 'image/png,image/jpeg,image/webp,application/pdf', 'No file chosen')}
      <div class="actions"><button class="btn small" type="submit">Submit work</button>
      <button class="btn small ghost" type="button" data-cancel>Cancel</button></div></form>`;
    box.querySelector('[data-cancel]').onclick = () => { box.innerHTML = ''; };
    const fileInput = box.querySelector('input[type=file]');
    fileInput.addEventListener('change', () => {
      box.querySelector('#msFile' + b.dataset.msSubmit + 'State').textContent = fileInput.files[0] ? fileInput.files[0].name : 'No file chosen';
    });
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        let attachment = {};
        if (fileInput.files[0]) { const up = await uploadFile(fileInput.files[0], 'document'); attachment = { attachmentUrl: up.url, attachmentName: up.name }; }
        await api(`/api/milestones/${b.dataset.msSubmit}/submit`, { method: 'POST', body: { note: box.querySelector('textarea').value.trim(), ...attachment } });
        toast('Work submitted for buyer approval.'); router();
      } catch (err) { toast(err.message); }
    });
  });
  document.querySelectorAll('[data-ms-revision]').forEach(b => b.onclick = () =>
    inlineForm(b.dataset.msRevision, 'What needs to change?', 'Describe the changes clearly so the seller can fix them in one round.',
      async note => { await api(`/api/milestones/${b.dataset.msRevision}/revision`, { method: 'POST', body: { note } }); toast('Revision requested.'); }));
  document.querySelectorAll('[data-ms-approve]').forEach(b => b.onclick = async () => {
    if (!confirm('Approve this milestone? The amount will be marked released in WorkNest tracking. No real payment moves through the platform yet.')) return;
    try { await api(`/api/milestones/${b.dataset.msApprove}/approve`, { method: 'POST', body: {} });
      toast('Milestone approved — value marked released (tracking only).'); router(); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-ms-delete]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this milestone?')) return;
    try { await api('/api/milestones/' + b.dataset.msDelete, { method: 'DELETE' }); toast('Milestone deleted.'); router(); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-ms-edit]').forEach(b => b.onclick = () => {
    const m = c.milestones.find(x => x.id === b.dataset.msEdit);
    const box = document.getElementById('ms-form-' + m.id);
    box.innerHTML = `<form style="margin-top:14px">
      <div class="formRow"><div><label>Title</label><input id="eTitle" value="${esc(m.title)}"></div>
      <div><label>Amount (USD)</label><input type="number" id="eAmount" min="1" value="${m.amount}"></div></div>
      <label>Due date</label><input type="date" id="eDue" value="${esc(m.dueDate || '')}">
      <div class="actions"><button class="btn small" type="submit">Save milestone</button>
      <button class="btn small ghost" type="button" data-cancel>Cancel</button></div></form>`;
    box.querySelector('[data-cancel]').onclick = () => { box.innerHTML = ''; };
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await api('/api/milestones/' + m.id, { method: 'PATCH', body: {
          title: box.querySelector('#eTitle').value.trim(),
          amount: Number(box.querySelector('#eAmount').value),
          dueDate: box.querySelector('#eDue').value } });
        toast('Milestone updated.'); router();
      } catch (err) { toast(err.message); }
    });
  });
}

/* ---------- profile edit ---------- */
async function viewProfile() {
  if (!requireAuth()) return;
  const { user: me } = await api('/api/auth/me');
  user = me; localStorage.setItem('wn_user', JSON.stringify(me));
  let portfolioItems = (me.portfolio || []).map(p => ({ ...p }));
  let avatarUrl = me.avatarUrl || '', coverUrl = me.coverUrl || '', videoUrl = me.videoUrl || '';
  const completeness = Math.round([
    me.name, me.location, me.headline, me.bio && me.bio.length > 40,
    me.role !== 'seller' || (me.skills && me.skills.length >= 3),
    me.role !== 'seller' || (me.portfolio && me.portfolio.length),
    me.languages && me.languages.length, me.avatarUrl,
  ].filter(Boolean).length / 8 * 100);
  dashShell('profile', 'My profile', 'This is what buyers and sellers see about you on WorkNest.', `
    <div class="panel completeness" style="margin-top:0">
      <div class="top" style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap"><b>Profile completeness</b><span class="level">${completeness}%</span></div>
      <div class="progress"><i style="width:${completeness}%"></i></div>
      <p class="hint">${completeness >= 100 ? 'Your profile is complete.' : 'Add a profile photo, headline, location, a fuller bio, 3+ skills and portfolio items to reach 100%.'}</p>
      ${me.role === 'seller' ? `<label class="checkPill" style="margin-top:10px"><input type="checkbox" id="pOnline" ${me.online ? 'checked' : ''}> Show me as online / available for work</label>
      <label class="checkPill" style="margin-top:8px"><input type="checkbox" id="pVacation" ${me.vacationMode ? 'checked' : ''}> Vacation mode — pause new orders</label>` : ''}
    </div>
    <div class="panel">
      <div class="sellerLine">${avatar(me)}<div><b>${esc(me.name)}</b><small>${esc(me.email)} · ${esc(me.role)} account · member since ${memberSince(me.createdAt)}</small></div>
      ${me.role === 'seller' ? `<a class="btn small ghost" style="margin-left:auto" href="#/seller/${me.id}">View public profile</a>` : ''}</div>
      <div class="mediaGrid">
        <div class="mediaBox"><b>Profile photo</b>
          <div id="avatarPreview">${avatar(me, 'lg')}</div>
          ${uploadField('pAvatar', 'Upload photo', 'image/png,image/jpeg,image/webp', 'PNG, JPG or WebP, max 3MB')}
        </div>
        <div class="mediaBox"><b>Profile cover</b>
          <div id="coverPreview">${coverUrl ? `<img class="mediaPreview" src="${esc(coverUrl)}" alt="Profile cover">` : '<div class="mediaEmpty">No cover image</div>'}</div>
          ${uploadField('pCover', 'Upload cover', 'image/png,image/jpeg,image/webp', 'Wide image works best, max 3MB')}
        </div>
        ${me.role === 'seller' ? `<div class="mediaBox"><b>Introduction video</b>
          <div id="videoPreview">${videoUrl ? `<video class="mediaPreview" src="${esc(videoUrl)}" controls playsinline preload="metadata"></video>` : '<div class="mediaEmpty">No introduction video</div>'}</div>
          ${uploadField('pVideo', 'Upload video', 'video/mp4,video/webm', 'MP4 or WebM, max 8MB')}
        </div>` : ''}
      </div>
      <form id="profileForm">
        <div class="formRow"><div><label>Full name</label><input id="pName" value="${esc(me.name)}" required></div>
        <div><label>Location</label><input id="pLoc" value="${esc(me.location || '')}" placeholder="City, Country"></div></div>
        <label>Headline</label><input id="pHeadline" value="${esc(me.headline || '')}" placeholder="${me.role === 'seller' ? 'e.g. Full Stack Developer' : 'e.g. Startup Founder'}">
        <label>Bio</label><textarea id="pBio" placeholder="Tell people about your experience and what you are looking for.">${esc(me.bio || '')}</textarea>
        ${me.role === 'seller' ? `
        <label>Skills (comma separated)</label><input id="pSkills" value="${esc((me.skills || []).join(', '))}" placeholder="React, Node.js, Figma">
        <div class="formRow"><div><label>Languages (comma separated)</label><input id="pLangs" value="${esc((me.languages || ['English']).join(', '))}"></div>
        <div><label>Response time</label><select id="pResp">
          ${['within an hour', 'within a few hours', 'within a day', 'within 2 days'].map(r => `<option ${r === me.responseTime ? 'selected' : ''}>${r}</option>`).join('')}
        </select></div></div>
        <label>Education</label><input id="pEducation" value="${esc(me.education || '')}" placeholder="e.g. BS Computer Science, University of Balochistan">
        <label>Certifications (comma separated)</label><input id="pCerts" value="${esc((me.certifications || []).join(', '))}" placeholder="e.g. Meta Front-End Developer, Google UX Design">
        <div class="studioSub"><div><h4>Portfolio</h4><p>Work samples with images. Buyers check these before ordering.</p></div>
        <button type="button" class="btn small ghost" id="addPortfolio">Add portfolio item</button></div>
        <div id="portfolioList"></div>` : ''}
        <div id="profileError"></div>
        <button class="btn" type="submit" style="margin-top:20px">Save profile</button>
      </form>
    </div>
    <div class="panel"><h3>Notifications</h3>
      <label class="checkPill"><input type="checkbox" id="pEmailNotif" ${me.emailNotifications !== false ? 'checked' : ''}> Email me about orders, messages, milestones and reviews</label>
      <p class="hint">In-app notifications always stay on. Email delivery needs the platform email service to be configured.</p>
    </div>
    <div class="panel"><h3>Two-factor authentication</h3><div id="mfaPanel"><p class="hint">Checking status…</p></div></div>
    <div class="panel"><h3>Change password</h3>
      <form id="passwordForm">
        <div class="formRow"><div><label>Current password</label><input type="password" id="pwCurrent" autocomplete="current-password" required></div>
        <div><label>New password</label><input type="password" id="pwNew" autocomplete="new-password" minlength="8" required></div></div>
        <div id="passwordError"></div>
        <button class="btn ghost" type="submit" style="margin-top:16px">Update password</button>
      </form>
    </div>`);
  $('#profileForm').addEventListener('submit', async e => {
    e.preventDefault();
    const body = { name: $('#pName').value.trim(), location: $('#pLoc').value.trim(),
      headline: $('#pHeadline').value.trim(), bio: $('#pBio').value.trim() };
    body.avatarUrl = avatarUrl; body.coverUrl = coverUrl;
    body.emailNotifications = !!($('#pEmailNotif') && $('#pEmailNotif').checked);
    if (me.role === 'seller') {
      body.videoUrl = videoUrl;
      body.online = !!($('#pOnline') && $('#pOnline').checked);
      body.vacationMode = !!($('#pVacation') && $('#pVacation').checked);
      body.education = $('#pEducation').value.trim();
      body.certifications = $('#pCerts').value.split(',').map(x => x.trim()).filter(Boolean);
      body.portfolio = portfolioItems.filter(p => p.title.trim());
      body.skills = $('#pSkills').value.split(',').map(s => s.trim()).filter(Boolean);
      body.languages = $('#pLangs').value.split(',').map(s => s.trim()).filter(Boolean);
      body.responseTime = $('#pResp').value;
    }
    try {
      const d = await api('/api/profile', { method: 'PATCH', body });
      user = d.user; localStorage.setItem('wn_user', JSON.stringify(d.user)); renderAuth();
      toast('Profile saved.');
    } catch (err) { $('#profileError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
  const bindMedia = (inputId, kind, apply) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('change', async () => {
      const file = input.files[0]; if (!file) return;
      const state = document.getElementById(inputId + 'State');
      state.textContent = 'Uploading ' + file.name + '…';
      try { const up = await uploadFile(file, kind); apply(up); state.textContent = 'Uploaded: ' + up.name; }
      catch (err) { state.textContent = err.message; toast(err.message); }
    });
  };
  bindMedia('pAvatar', 'image', up => { avatarUrl = up.url; $('#avatarPreview').innerHTML = `<img class="avatar lg avatarImg" src="${esc(up.url)}" alt="Profile photo">`; });
  bindMedia('pCover', 'image', up => { coverUrl = up.url; $('#coverPreview').innerHTML = `<img class="mediaPreview" src="${esc(up.url)}" alt="Profile cover">`; });
  bindMedia('pVideo', 'video', up => { videoUrl = up.url; $('#videoPreview').innerHTML = `<video class="mediaPreview" src="${esc(up.url)}" controls playsinline></video>`; });
  function renderPortfolio() {
    const list = $('#portfolioList'); if (!list) return;
    list.innerHTML = portfolioItems.map((item, i) => `
      <div class="extraEditor">
        <div class="portfolioRow">
          <div class="portfolioThumb">${item.imageUrl ? `<img class="coverImg" src="${esc(item.imageUrl)}" alt="">` : '<span>No image</span>'}</div>
          <div class="grow">
            <label>Title</label><input data-pf-title="${i}" value="${esc(item.title)}" placeholder="e.g. SaaS analytics dashboard">
            <div class="formRow"><div><label>Category</label><select data-pf-cat="${i}">${CATEGORIES.map(c => `<option ${c === item.category ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
            <div><label>Image</label><label class="btn small ghost uploadBtn">${icon('upload','icoSm')} Upload image<input type="file" data-pf-file="${i}" accept="image/png,image/jpeg,image/webp" hidden></label></div></div>
            <label>Description</label><input data-pf-desc="${i}" value="${esc(item.description || '')}" placeholder="What you built and the result">
          </div>
        </div>
        <button type="button" class="btn small danger" data-pf-remove="${i}">Remove item</button>
      </div>`).join('') || '<p class="hint">No portfolio items yet.</p>';
    list.querySelectorAll('[data-pf-title]').forEach(el => el.oninput = () => { portfolioItems[Number(el.dataset.pfTitle)].title = el.value; });
    list.querySelectorAll('[data-pf-cat]').forEach(el => el.onchange = () => { portfolioItems[Number(el.dataset.pfCat)].category = el.value; });
    list.querySelectorAll('[data-pf-desc]').forEach(el => el.oninput = () => { portfolioItems[Number(el.dataset.pfDesc)].description = el.value; });
    list.querySelectorAll('[data-pf-remove]').forEach(el => el.onclick = () => { portfolioItems.splice(Number(el.dataset.pfRemove), 1); renderPortfolio(); });
    list.querySelectorAll('[data-pf-file]').forEach(el => el.onchange = async () => {
      const file = el.files[0]; if (!file) return;
      try { const up = await uploadFile(file, 'image'); portfolioItems[Number(el.dataset.pfFile)].imageUrl = up.url; renderPortfolio(); toast('Portfolio image uploaded.'); }
      catch (err) { toast(err.message); }
    });
  }
  renderPortfolio();
  const addPf = $('#addPortfolio');
  if (addPf) addPf.onclick = () => { if (portfolioItems.length >= 12) return toast('Maximum 12 portfolio items.'); portfolioItems.push({ title: '', category: 'Development', imageUrl: '', description: '' }); renderPortfolio(); };
  bindMfaPanel();
  const pwForm = $('#passwordForm');
  if (pwForm) pwForm.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: $('#pwCurrent').value, newPassword: $('#pwNew').value } });
      pwForm.reset(); toast('Password updated.');
    } catch (err) { $('#passwordError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
  });
}

async function bindMfaPanel() {
  const box = document.getElementById('mfaPanel');
  if (!box) return;
  try {
    const d = await api('/api/auth/mfa');
    if (!d.available) { box.innerHTML = `<p class="hint">${esc(d.reason || 'Two-factor authentication is not available for this account.')}</p>`; return; }
    if (d.enabled) {
      const f = d.factors.find(x => x.status === 'verified');
      box.innerHTML = `<p><b>On.</b> A 6-digit authenticator code is required after your password.</p>
        <button class="btn small danger" id="mfaOff" style="margin-top:12px">Turn off two-factor</button><div id="mfaError"></div>`;
      $('#mfaOff').onclick = async () => {
        if (!confirm('Turn off two-factor authentication for your account?')) return;
        try { await api('/api/auth/mfa/' + f.id, { method: 'DELETE' }); toast('Two-factor turned off.'); bindMfaPanel(); }
        catch (err) { $('#mfaError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
      };
      return;
    }
    box.innerHTML = `<p class="hint">Protect your account with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy).</p>
      <button class="btn small" id="mfaOn" style="margin-top:10px">Set up two-factor</button><div id="mfaSetup"></div>`;
    $('#mfaOn').onclick = async () => {
      try {
        const en = await api('/api/auth/mfa/enroll', { method: 'POST', body: {} });
        $('#mfaSetup').innerHTML = `<div class="note" style="margin-top:14px">
          <b>1.</b> In your authenticator app choose “Enter a setup key”, account name <b>WorkNest</b>, and paste this key:<br>
          <code style="word-break:break-all;font-size:15px">${esc(en.secret || '')}</code><br>
          <b>2.</b> Enter the 6-digit code the app shows:</div>
          <form id="mfaEnrollForm"><label>6-digit code</label>
          <input id="mfaEnrollCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="123456">
          <div id="mfaError"></div>
          <button class="btn small" type="submit" style="margin-top:14px">Verify and turn on</button></form>`;
        $('#mfaEnrollForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            const v = await api('/api/auth/mfa/verify', { method: 'POST', body: { factorId: en.factorId, code: $('#mfaEnrollCode').value.trim() } });
            if (v.user) setSession(v.user);
            toast('Two-factor authentication is on.');
            bindMfaPanel();
          } catch (err) { $('#mfaError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
        });
      } catch (err) { $('#mfaSetup').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
    };
  } catch { box.innerHTML = '<p class="hint">Two-factor status could not be loaded.</p>'; }
}

/* ---------- gig create / edit studio (premium multi-step) ---------- */
async function viewGigEditor(editId) {
  if (!requireAuth()) return;
  if (user.role !== 'seller') { toast('Switch to seller mode to publish gigs.'); location.hash = '#/dashboard'; return; }
  let gig = null;
  if (editId) {
    const data = await api('/api/gigs/' + editId);
    gig = data.gig;
    if (gig.ownerId !== user.id) { toast('You can only edit your own gigs.'); location.hash = '#/my-gigs'; return; }
  }
  const blankDraft = () => ({
    title: '', category: 'Development', subcategory: '', description: '', tags: '',
    requirements: 'Please share your goals, reference links, brand assets (logo/colours) and your deadline.',
    hue: 160, coverStyle: 0, imageUrl: '', gallery: [], videoUrl: '',
    packages: [
      { name: 'Basic', title: 'Starter', price: 50, deliveryDays: 3, revisions: 2, features: 'Core deliverable\nSource files\n2 revisions' },
      { name: 'Standard', title: 'Growth', price: 100, deliveryDays: 5, revisions: 4, features: 'Everything in Basic\nPriority support\n4 revisions\nHandover call' },
      { name: 'Premium', title: 'Complete', price: 200, deliveryDays: 7, revisions: 99, features: 'Everything in Standard\nUnlimited revisions\n30 days support\nFull documentation' },
    ],
    extras: [
      { title: 'Extra-fast delivery', description: 'Priority queue and faster delivery', price: 30, extraDays: -1 },
      { title: '30 days priority support', description: 'Fast fixes and guidance after delivery', price: 40, extraDays: 0 },
    ],
    faqs: [
      { q: 'What do you need to start?', a: 'Your goals, references, brand assets and deadline. I confirm scope before work begins.' },
      { q: 'What if I need changes?', a: 'Your package includes revisions, and milestone feedback keeps changes clear and tracked.' },
    ],
  });
  let draft = blankDraft();
  if (gig) {
    draft = {
      title: gig.title, category: gig.category, subcategory: gig.subcategory || '',
      description: gig.description, tags: (gig.tags || []).join(', '),
      requirements: gig.requirements, hue: gig.hue == null ? 160 : gig.hue, coverStyle: gig.coverStyle || 0,
      imageUrl: gig.imageUrl || '', gallery: gig.gallery || [], videoUrl: gig.videoUrl || '',
      packages: gig.packages.map(p => ({ ...p, features: (p.features || []).join('\n') })),
      extras: (gig.extras || []).map(x => ({ title: x.title, description: x.description || '', price: x.price, extraDays: x.extraDays || 0 })),
      faqs: (gig.faqs || []).map(f => ({ q: f.q, a: f.a })),
    };
  } else {
    try {
      const saved = JSON.parse(localStorage.getItem('wn_gig_draft') || 'null');
      if (saved && saved.title) draft = { ...blankDraft(), ...saved };
    } catch {}
  }
  let step = 1;
  const steps = ['Overview', 'Packages & extras', 'Requirements & FAQ', 'Review & publish'];
  dashShell('mygigs', editId ? 'Edit gig' : 'Publish a gig',
    'Title, media, packages, extras and FAQs. The preview on the right is what buyers see.',
    '<div id="wizard"></div>');

  const tagList = () => draft.tags.split(',').map(t => t.trim()).filter(Boolean);
  function quality() {
    const checks = [
      ['Title starts with “I will” and is specific', /^i will/i.test(draft.title) && draft.title.length >= 30],
      ['Description explains deliverables (300+ chars)', draft.description.length >= 300],
      ['At least 3 search tags', tagList().length >= 3],
      ['Subcategory added', draft.subcategory.trim().length >= 3],
      ['All packages have features', draft.packages.every(p => String(p.features).split('\n').filter(Boolean).length >= 2)],
      ['Package prices increase Basic → Premium', draft.packages[0].price <= draft.packages[1].price && draft.packages[1].price <= draft.packages[2].price],
      ['At least one gig extra', draft.extras.some(x => x.title && x.price >= 5)],
      ['At least 2 FAQs', draft.faqs.filter(f => f.q && f.a).length >= 2],
      ['Clear buyer requirements', draft.requirements.trim().length >= 60],
      ['Gig thumbnail uploaded', !!draft.imageUrl],
    ];
    return { checks, score: Math.round(checks.filter(c => c[1]).length / checks.length * 100) };
  }
  function autosave() {
    if (editId) return;
    try { localStorage.setItem('wn_gig_draft', JSON.stringify(draft)); } catch {}
    const el = $('#draftState'); if (el) el.textContent = 'Draft autosaved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  function previewHTML() {
    const q = quality();
    const pg = { title: draft.title || 'I will describe the service you offer', category: draft.category,
      imageUrl: draft.imageUrl, tags: tagList() };
    return `<div class="previewCard">
      <div class="previewCover">${coverSVG(pg)}</div>
      <div class="previewBody">
        <div class="sellerLine">${avatar(user)}<div><b>${esc(user.name)}</b><small>${esc(user.headline || 'Seller')}</small></div>
        <span class="level">${esc(user.sellerLevel || 'Seller')}</span></div>
        <b class="previewTitle">${esc(pg.title)}</b>
        <div class="meta"><span>${esc(draft.category)}${draft.subcategory ? ' · ' + esc(draft.subcategory) : ''}</span>
        <span>New gig</span></div>
        <div class="tags">${tagList().slice(0,4).map(t => `<span>${esc(t)}</span>`).join('') || '<span>Add tags</span>'}</div>
        <div class="gigFoot"><div><small>Starting at</small><span class="price">${money(draft.packages[0].price || 0)}</span></div>
        <span class="meta">${draft.packages[0].deliveryDays || 0}-day delivery</span></div>
      </div></div>
    <div class="qualityCard">
      <div class="top"><b>Gig quality</b><span class="qualityScore ${q.score >= 80 ? 'good' : q.score >= 50 ? 'mid' : 'low'}">${q.score}%</span></div>
      <div class="progress"><i style="width:${q.score}%"></i></div>
      <ul class="qualityList">${q.checks.map(([label, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${esc(label)}</li>`).join('')}</ul>
      <p class="hint" id="draftState">${editId ? 'Editing live gig — changes apply on save.' : 'Draft autosaves on this device.'}</p>
    </div>`;
  }
  function refreshPreview() { const el = $('#wizardPreview'); if (el) el.innerHTML = previewHTML(); }
  function collect() {
    const q = s => document.querySelector(s);
    if (step === 1 && q('#wTitle')) {
      draft.title = 'I will ' + q('#wTitle').value.trim().replace(/^i will\s*/i,''); draft.category = q('#wCat').value;
      draft.subcategory = q('#wSub').value.trim(); draft.description = q('#wDesc').value.trim();
      draft.tags = q('#wTags').value.trim();
    } else if (step === 2 && q('#pkgPrice0')) {
      draft.packages = draft.packages.map((p, i) => ({
        name: p.name, title: q(`#pkgTitle${i}`).value.trim(),
        price: Number(q(`#pkgPrice${i}`).value), deliveryDays: Number(q(`#pkgDays${i}`).value),
        revisions: Number(q(`#pkgRev${i}`).value), features: q(`#pkgFeat${i}`).value,
      }));
      draft.extras = draft.extras.map((x, i) => q(`#extraTitle${i}`) ? {
        title: q(`#extraTitle${i}`).value.trim(), description: q(`#extraDesc${i}`).value.trim(),
        price: Number(q(`#extraPrice${i}`).value), extraDays: Number(q(`#extraDays${i}`).value),
      } : x).filter(x => x.title || x.price);
    } else if (step === 3 && q('#wReq')) {
      draft.requirements = q('#wReq').value.trim();
      draft.faqs = draft.faqs.map((f, i) => q(`#faqQ${i}`) ? {
        q: q(`#faqQ${i}`).value.trim(), a: q(`#faqA${i}`).value.trim(),
      } : f).filter(f => f.q || f.a);
    }
    autosave();
  }
  function validateStep() {
    if (step === 1) {
      if (draft.title.length < 12) return 'Title must be at least 12 characters — start with “I will…”.';
      if (draft.description.length < 120) return 'Description must be at least 120 characters — explain deliverables, process and what buyers get.';
      if (!tagList().length) return 'Add at least one search tag so buyers can find this gig.';
    }
    if (step === 2) {
      for (const p of draft.packages) {
        if (!(p.price >= 5)) return `${p.name} package price must be at least $5.`;
        if (!(p.deliveryDays >= 1)) return `${p.name} package needs delivery days.`;
        if (!String(p.features).split('\n').filter(Boolean).length) return `${p.name} package needs at least one included feature.`;
      }
      if (!(draft.packages[0].price <= draft.packages[1].price && draft.packages[1].price <= draft.packages[2].price))
        return 'Package prices should increase from Basic to Premium.';
      for (const x of draft.extras) if (x.title && !(x.price >= 5)) return `Extra “${x.title}” needs a price of at least $5.`;
    }
    if (step === 3 && draft.requirements.trim().length < 20)
      return 'Requirements must explain what the buyer should send (at least 20 characters).';
    return '';
  }
  const counter = (id, max) => `<span class="charCount" id="count-${id}"></span>`;
  function render() {
    let body = '';
    if (step === 1) body = `
      <div class="studioHead"><span class="stepBadge">Step 1 of 4</span><h3>Overview</h3>
      <p>Write a specific title, choose the category, and upload a thumbnail buyers will recognise in search results.</p></div>
      <label>Gig title ${counter('wTitle',140)}</label>
      <div class="titleWrap"><span>I will</span><input id="wTitle" maxlength="140" placeholder="build a modern responsive React website for your business" value="${esc(draft.title.replace(/^i will\s*/i,''))}"></div>
      <p class="hint">Say exactly what the buyer gets. Example: “I will design a memorable logo and complete brand identity”.</p>
      <label>Category</label>
      <div class="catPick">${CATEGORIES.map(c => `<button type="button" data-cat="${esc(c)}" class="${c===draft.category?'active':''}">
        <span>${icon(CAT_ICON_NAMES[c]||'layers')}</span>${esc(c)}</button>`).join('')}</div>
      <input type="hidden" id="wCat" value="${esc(draft.category)}">
      <div class="formRow"><div><label>Subcategory</label><input id="wSub" maxlength="60" placeholder="e.g. Landing Pages, Logo Design, SEO Articles" value="${esc(draft.subcategory)}"></div>
      <div><label>Search tags (comma separated, max 8)</label><input id="wTags" placeholder="React, Landing Page, UI Design" value="${esc(draft.tags)}"></div></div>
      <div class="tagPreview" id="tagPreview"></div>
      <label>Description ${counter('wDesc',4000)}</label>
      <div class="templateRow"><span>Insert section:</span>
        ${['What you get','My process','Why choose me','Deliverables'].map(t => `<button type="button" class="chipBtn" data-template="${t}">+ ${t}</button>`).join('')}</div>
      <textarea id="wDesc" rows="9" maxlength="4000" placeholder="What is included, your process, experience, and what makes this gig worth ordering…">${esc(draft.description)}</textarea>
      <div class="studioSub"><div><h4>Gig media</h4><p>Upload your own thumbnail, gallery images and a short video. Without a thumbnail, a plain title card is generated.</p></div></div>
      <div class="mediaGrid">
        <div class="mediaBox"><b>Thumbnail</b>
          <div id="thumbPreview">${draft.imageUrl ? `<img class="mediaPreview" src="${esc(draft.imageUrl)}" alt="Gig thumbnail">` : '<div class="mediaEmpty">No thumbnail uploaded</div>'}</div>
          ${uploadField('wThumb', 'Upload thumbnail', 'image/png,image/jpeg,image/webp', '1280 x 769 recommended, max 3MB')}
          ${draft.imageUrl ? '<button type="button" class="btn small danger" id="wThumbRemove">Remove thumbnail</button>' : ''}
        </div>
        <div class="mediaBox"><b>Gallery images (up to 3)</b>
          <div class="galleryUploads">${[0,1,2].map(i => `<div class="gallerySlot">
            ${draft.gallery[i] ? `<img class="mediaPreview" src="${esc(draft.gallery[i])}" alt="Gallery image ${i+1}">` : '<div class="mediaEmpty">Empty</div>'}
            <label class="btn small ghost uploadBtn">${icon('upload','icoSm')} ${draft.gallery[i] ? 'Replace' : 'Upload'}<input type="file" data-gallery-file="${i}" accept="image/png,image/jpeg,image/webp" hidden></label>
            ${draft.gallery[i] ? `<button type="button" class="btn small danger" data-gallery-remove="${i}">Remove</button>` : ''}
          </div>`).join('')}</div>
          <p class="hint">PNG, JPG or WebP, max 3MB each.</p>
        </div>
        <div class="mediaBox"><b>Gig video</b>
          <div id="gigVideoPreview">${draft.videoUrl ? `<video class="mediaPreview" src="${esc(draft.videoUrl)}" controls playsinline preload="metadata"></video>` : '<div class="mediaEmpty">No video uploaded</div>'}</div>
          ${uploadField('wVideo', 'Upload video', 'video/mp4,video/webm', 'MP4 or WebM, max 8MB, under 60 seconds works best')}
          ${draft.videoUrl ? '<button type="button" class="btn small danger" id="wVideoRemove">Remove video</button>' : ''}
        </div>
      </div>`;
    else if (step === 2) body = `
      <div class="studioHead"><span class="stepBadge">Step 2 of 4</span><h3>Packages and extras</h3>
      <p>Set three package levels. Standard is shown first on the gig page.</p></div>
      <div class="pkgGrid">${draft.packages.map((p, i) => `
      <div class="pkgEditor ${i===1?'featured':''}">${i===1?'<span class="pkgBadge">Most popular</span>':''}
        <h4>${esc(p.name)}</h4>
        <label>Package name</label><input id="pkgTitle${i}" value="${esc(p.title)}" placeholder="Starter">
        <label>Price (USD)</label>
        <div class="moneyWrap"><span>$</span><input type="number" id="pkgPrice${i}" min="5" step="1" value="${p.price}"></div>
        <p class="hint earnHint" id="earn${i}"></p>
        <div class="formRow"><div><label>Delivery days</label><input type="number" id="pkgDays${i}" min="1" max="90" value="${p.deliveryDays}"></div>
        <div><label>Revisions</label><select id="pkgRev${i}">${[0,1,2,3,4,5,99].map(r=>`<option value="${r}" ${Number(p.revisions)===r?'selected':''}>${r===99?'Unlimited':r}</option>`).join('')}</select></div></div>
        <label>Included features (one per line)</label>
        <textarea id="pkgFeat${i}" rows="5" placeholder="Core deliverable&#10;Source files&#10;Handover call">${esc(p.features)}</textarea>
      </div>`).join('')}</div>
      <div class="studioSub"><div><h4>Gig extras</h4><p>Optional add-ons buyers can tick when ordering.</p></div>
      <button type="button" class="btn small ghost" id="addExtra">+ Add extra</button></div>
      <div id="extrasList">${draft.extras.map((x, i) => `
        <div class="extraEditor">
          <div class="formRow"><div><label>Extra title</label><input id="extraTitle${i}" value="${esc(x.title)}" placeholder="Extra-fast delivery"></div>
          <div><label>Price (USD)</label><div class="moneyWrap"><span>$</span><input type="number" id="extraPrice${i}" min="5" value="${x.price}"></div></div></div>
          <div class="formRow"><div><label>Description</label><input id="extraDesc${i}" value="${esc(x.description)}" placeholder="What the buyer gets"></div>
          <div><label>Delivery change (days)</label><input type="number" id="extraDays${i}" min="-7" max="30" value="${x.extraDays}">
          <p class="hint">Negative = faster delivery.</p></div></div>
          <button type="button" class="btn small danger" data-remove-extra="${i}">Remove extra</button>
        </div>`).join('') || '<p class="hint">No extras yet — add one to increase order value.</p>'}</div>`;
    else if (step === 3) body = `
      <div class="studioHead"><span class="stepBadge">Step 3 of 4</span><h3>Requirements and FAQ</h3>
      <p>List what the buyer must send before you start, and answer common questions.</p></div>
      <label>What do you need from the buyer before starting? ${counter('wReq',1000)}</label>
      <div class="templateRow"><span>Quick add:</span>
        ${['Brand assets (logo/colours)','Reference links you like','Your deadline','Login/access details if needed','Target audience'].map(t => `<button type="button" class="chipBtn" data-req-add="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>
      <textarea id="wReq" rows="6" maxlength="1000" placeholder="Goals, reference links, brand assets, deadline…">${esc(draft.requirements)}</textarea>
      <div class="studioSub"><div><h4>Frequently asked questions</h4><p>Answers shown on the gig page.</p></div>
      <button type="button" class="btn small ghost" id="addFaq">+ Add FAQ</button></div>
      <div id="faqList">${draft.faqs.map((f, i) => `
        <div class="extraEditor">
          <label>Question</label><input id="faqQ${i}" value="${esc(f.q)}" placeholder="Can you match my brand style?">
          <label>Answer</label><textarea id="faqA${i}" rows="3" placeholder="Yes — share your logo, colours and examples…">${esc(f.a)}</textarea>
          <button type="button" class="btn small danger" data-remove-faq="${i}">Remove FAQ</button>
        </div>`).join('') || '<p class="hint">No FAQs yet.</p>'}</div>`;
    else {
      const q = quality();
      body = `
      <div class="studioHead"><span class="stepBadge">Step 4 of 4</span><h3>Review & publish</h3>
      <p>Check the details before publishing. Checklist: <b>${q.score}%</b> complete.</p></div>
      <h3 style="font-size:23px">${esc(draft.title)}</h3>
      <div class="meta"><span>${esc(draft.category)}${draft.subcategory ? ' · ' + esc(draft.subcategory) : ''}</span><span>Tags: ${esc(draft.tags || '—')}</span></div>
      <p style="line-height:1.75;color:#3d4f45;white-space:pre-line;margin:16px 0">${esc(draft.description)}</p>
      <div style="overflow-x:auto"><table class="compareTable">
        <tr><th></th>${draft.packages.map(p => `<th>${esc(p.name)}<br><small>${esc(p.title)}</small></th>`).join('')}</tr>
        <tr><td><b>Price</b></td>${draft.packages.map(p => `<td><b>${money(p.price)}</b></td>`).join('')}</tr>
        <tr><td><b>You earn*</b></td>${draft.packages.map(p => `<td>${money(Math.round(p.price * 0.8))}</td>`).join('')}</tr>
        <tr><td><b>Delivery</b></td>${draft.packages.map(p => `<td>${p.deliveryDays} days</td>`).join('')}</tr>
        <tr><td><b>Revisions</b></td>${draft.packages.map(p => `<td>${p.revisions >= 99 ? 'Unlimited' : p.revisions}</td>`).join('')}</tr>
        <tr><td><b>Includes</b></td>${draft.packages.map(p => `<td style="text-align:left">${String(p.features).split('\n').filter(Boolean).map(f => '✓ ' + esc(f.trim())).join('<br>')}</td>`).join('')}</tr>
      </table></div>
      <p class="hint">*Estimated after a 20% platform service fee, for planning only. Payments currently release as milestone tracking.</p>
      ${draft.extras.filter(x=>x.title).length ? `<h4 style="margin-top:20px">Extras</h4>${draft.extras.filter(x=>x.title).map(x=>`<div class="note"><b>${esc(x.title)}</b> · +${money(x.price)}<br>${esc(x.description)}</div>`).join('')}` : ''}
      ${draft.faqs.filter(f=>f.q).length ? `<h4 style="margin-top:20px">FAQs</h4>${draft.faqs.filter(f=>f.q).map(f=>`<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}` : ''}
      <p class="hint" style="margin-top:16px"><b>Requirements:</b> ${esc(draft.requirements)}</p>
      <label class="checkPill" style="margin-top:16px"><input type="checkbox" id="publishConfirm"> I confirm this is my own work, pricing is honest, and I will deliver as described.</label>`;
    }
    $('#wizard').innerHTML = `
      <div class="stepsBar studioSteps">${steps.map((s, i) => `<button type="button" data-step="${i+1}" class="${i + 1 <= step ? 'on' : ''} ${i+1===step?'current':''}"><i></i>${i + 1}. ${s}</button>`).join('')}</div>
      <div class="studioGrid">
        <div class="panel studioPanel">${body}<div id="wizardError"></div>
          <div class="actions studioActions">
            ${step > 1 ? '<button class="btn ghost" id="wBack">← Back</button>' : '<span></span>'}
            ${!editId ? '<button class="btn ghost" id="wClearDraft">Clear draft</button>' : ''}
            ${step < 4 ? '<button class="btn" id="wNext">Continue →</button>'
              : `<button class="btn accent" id="wPublish">${editId ? 'Save changes' : 'Publish gig'}</button>`}
          </div></div>
        <aside class="studioPreview"><p class="eyebrow">Live preview</p><div id="wizardPreview"></div></aside>
      </div>`;
    refreshPreview();
    bindStep();
  }
  function bindStep() {
    const q = s => document.querySelector(s);
    document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
      const target = Number(b.dataset.step);
      collect();
      if (target > step) { const problem = validateStep(); if (problem) { $('#wizardError').innerHTML = `<div class="errorBox">${esc(problem)}</div>`; return; } }
      step = target; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const back = $('#wBack'), next = $('#wNext'), pub = $('#wPublish'), clear = $('#wClearDraft');
    if (back) back.onclick = () => { collect(); step--; render(); };
    if (next) next.onclick = () => {
      collect();
      const problem = validateStep();
      if (problem) { $('#wizardError').innerHTML = `<div class="errorBox">${esc(problem)}</div>`; return; }
      step++; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (clear) clear.onclick = () => {
      if (!confirm('Clear the saved draft and start again?')) return;
      localStorage.removeItem('wn_gig_draft'); draft = blankDraft(); step = 1; render();
    };
    if (pub) pub.onclick = async () => {
      if (!$('#publishConfirm').checked) {
        $('#wizardError').innerHTML = '<div class="errorBox">Please confirm the gig is your own work and pricing is honest.</div>'; return;
      }
      pub.disabled = true; pub.textContent = 'Publishing…';
      const payload = { title: draft.title, category: draft.category, subcategory: draft.subcategory,
        description: draft.description, hue: draft.hue, coverStyle: draft.coverStyle,
        imageUrl: draft.imageUrl, gallery: draft.gallery.filter(Boolean), videoUrl: draft.videoUrl,
        tags: tagList(), requirements: draft.requirements,
        extras: draft.extras.filter(x => x.title && x.price >= 5),
        faqs: draft.faqs.filter(f => f.q && f.a),
        packages: draft.packages.map(p => ({ ...p, features: String(p.features).split('\n').map(f => f.trim()).filter(Boolean) })) };
      try {
        const d = editId
          ? await api('/api/gigs/' + editId, { method: 'PATCH', body: payload })
          : await api('/api/gigs', { method: 'POST', body: payload });
        if (!editId) localStorage.removeItem('wn_gig_draft');
        toast(editId ? 'Gig updated.' : 'Gig published — it is live now!');
        location.hash = '#/gig/' + d.gig.id;
      } catch (err) {
        $('#wizardError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`;
        pub.disabled = false; pub.textContent = editId ? 'Save changes' : 'Publish gig';
      }
    };
    // live updates
    const live = () => { collect(); refreshPreview(); updateCounts(); };
    document.querySelectorAll('#wizard input, #wizard textarea, #wizard select').forEach(el => {
      el.addEventListener('input', live); el.addEventListener('change', live);
    });
    function updateCounts() {
      [['wTitle',140],['wDesc',4000],['wReq',1000]].forEach(([id,max]) => {
        const input = document.getElementById(id), el = document.getElementById('count-' + id);
        if (input && el) el.textContent = input.value.length + ' / ' + max;
      });
      const tp = $('#tagPreview');
      if (tp) tp.innerHTML = tagList().map(t => `<span>${esc(t)}</span>`).join('');
      draft.packages.forEach((p,i) => { const el = document.getElementById('earn'+i);
        if (el) el.textContent = 'You earn ≈ ' + money(Math.round((p.price||0)*0.8)) + ' after 20% service fee'; });
    }
    updateCounts();
    document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => {
      collect(); draft.category = b.dataset.cat; render();
    });
    const bindGigMedia = (inputId, kind, apply) => {
      const input = document.getElementById(inputId);
      if (!input) return;
      input.addEventListener('change', async () => {
        const file = input.files[0]; if (!file) return;
        const state = document.getElementById(inputId + 'State');
        if (state) state.textContent = 'Uploading ' + file.name + '…';
        try { const up = await uploadFile(file, kind); collect(); apply(up); autosave(); render(); toast('Uploaded: ' + up.name); }
        catch (err) { if (state) state.textContent = err.message; toast(err.message); }
      });
    };
    bindGigMedia('wThumb', 'image', up => { draft.imageUrl = up.url; });
    bindGigMedia('wVideo', 'video', up => { draft.videoUrl = up.url; });
    const thumbRemove = $('#wThumbRemove');
    if (thumbRemove) thumbRemove.onclick = () => { collect(); draft.imageUrl = ''; autosave(); render(); };
    const videoRemove = $('#wVideoRemove');
    if (videoRemove) videoRemove.onclick = () => { collect(); draft.videoUrl = ''; autosave(); render(); };
    document.querySelectorAll('[data-gallery-file]').forEach(input => input.addEventListener('change', async () => {
      const file = input.files[0]; if (!file) return;
      try { const up = await uploadFile(file, 'image'); collect(); draft.gallery[Number(input.dataset.galleryFile)] = up.url; autosave(); render(); toast('Gallery image uploaded.'); }
      catch (err) { toast(err.message); }
    }));
    document.querySelectorAll('[data-gallery-remove]').forEach(b => b.onclick = () => { collect(); draft.gallery.splice(Number(b.dataset.galleryRemove), 1); autosave(); render(); });
    document.querySelectorAll('[data-template]').forEach(b => b.onclick = () => {
      const ta = $('#wDesc'); if (!ta) return;
      const sections = {
        'What you get': '\n\nWHAT YOU GET\n• \n• \n• ',
        'My process': '\n\nMY PROCESS\n1. Discovery — we agree goals and references\n2. First draft — you review and comment\n3. Refinement — revisions until it is right\n4. Delivery — final files plus handover notes',
        'Why choose me': '\n\nWHY CHOOSE ME\n• Clear communication and fast replies\n• Milestone-tracked delivery on WorkNest\n• Revisions included in every package',
        'Deliverables': '\n\nDELIVERABLES\n• Final files in agreed formats\n• Source files (Standard/Premium)\n• Handover notes',
      };
      ta.value = (ta.value.trim() + (sections[b.dataset.template] || '')).trim();
      live(); ta.focus();
    });
    document.querySelectorAll('[data-req-add]').forEach(b => b.onclick = () => {
      const ta = $('#wReq'); if (!ta) return;
      if (!ta.value.includes(b.dataset.reqAdd)) ta.value = (ta.value.trim() + '\n• ' + b.dataset.reqAdd).trim();
      live();
    });
    const addExtra = $('#addExtra');
    if (addExtra) addExtra.onclick = () => { collect(); if (draft.extras.length >= 6) return toast('Maximum 6 extras.'); draft.extras.push({ title:'', description:'', price:25, extraDays:0 }); render(); };
    document.querySelectorAll('[data-remove-extra]').forEach(b => b.onclick = () => { collect(); draft.extras.splice(Number(b.dataset.removeExtra),1); render(); });
    const addFaq = $('#addFaq');
    if (addFaq) addFaq.onclick = () => { collect(); if (draft.faqs.length >= 8) return toast('Maximum 8 FAQs.'); draft.faqs.push({ q:'', a:'' }); render(); };
    document.querySelectorAll('[data-remove-faq]').forEach(b => b.onclick = () => { collect(); draft.faqs.splice(Number(b.dataset.removeFaq),1); render(); });
  }
  render();
}

/* ---------- admin ---------- */
async function viewAdmin(tab = 'overview') {
  if (!requireAuth()) return;
  if (user.role !== 'admin') { toast('Admin dashboard is for admin accounts only.'); location.hash = '#/dashboard'; return; }
  const { stats } = await api('/api/admin/stats');
  dashShell('admin', 'Admin dashboard', `Platform overview · database mode: ${stats.dbMode}`, `
    <div class="tabs">${[['overview', 'Overview'], ['users', 'Users'], ['gigs', 'Gig moderation'], ['reports', 'Reports' + (stats.openReports ? ' (' + stats.openReports + ')' : '')], ['proposals', 'Proposals'], ['contracts', 'Contracts']]
      .map(([k, l]) => `<button data-admin-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>
    <div id="adminContent"><div class="loading">Loading…</div></div>`);
  document.querySelectorAll('[data-admin-tab]').forEach(b => b.onclick = () => viewAdmin(b.dataset.adminTab));
  const box = $('#adminContent');
  if (tab === 'overview') {
    box.innerHTML = `<div class="statGrid">
      <div class="statCard"><span>Buyers</span><b>${stats.buyers}</b></div>
      <div class="statCard"><span>Sellers</span><b>${stats.sellers}</b></div>
      <div class="statCard"><span>Suspended</span><b>${stats.suspended}</b></div>
      <div class="statCard"><span>Gigs</span><b>${stats.gigs}</b><small>${stats.approvedGigs} approved / live</small></div>
      <div class="statCard"><span>Proposals</span><b>${stats.proposals}</b></div>
      <div class="statCard"><span>Contracts</span><b>${stats.contracts}</b><small>${stats.activeContracts} active · ${stats.completedContracts} completed</small></div>
      <div class="statCard"><span>Revenue volume</span><b>${money(stats.revenueVolume)}</b><small>released milestone value</small></div>
      <div class="statCard"><span>Reviews</span><b>${stats.reviews}</b></div>
      <div class="statCard"><span>Open reports</span><b>${stats.openReports || 0}</b><small>gigs reported by users</small></div>
      <div class="statCard"><span>Database</span><b style="font-size:21px">${esc(stats.dbMode)}</b><small>${stats.dbMode === 'postgres' ? 'permanent storage' : 'demo memory — set DATABASE_URL for permanence'}</small></div>
      <div class="statCard"><span>Demo data</span><b>${stats.demoUsers || 0} users</b><small>${stats.demoGigs || 0} demo gigs, labelled in the marketplace</small></div>
      <div class="statCard"><span>Upload storage</span><b style="font-size:19px">${esc(stats.storageMode || 'postgres')}</b><small>${stats.storageMode === 'supabase-storage' ? 'Supabase Storage bucket' : 'set SUPABASE_SERVICE_ROLE_KEY to use Supabase Storage'}</small></div>
      <div class="statCard"><span>Email</span><b style="font-size:19px">${esc(stats.emailMode || 'off')}</b><small>${stats.emailMode === 'resend' ? 'Resend notifications on' : 'set RESEND_API_KEY + EMAIL_FROM to enable'}</small></div>
      <div class="statCard"><span>Captcha</span><b style="font-size:17px">${esc(stats.captchaMode || '')}</b><small>auth form protection</small></div>
      <div class="statCard"><span>Payments</span><b style="font-size:19px">tracking-only</b><small>merchant account required for real payments</small></div>
    </div>
    ${(stats.demoUsers || stats.demoGigs) ? `<div class="panel"><h3>Remove demo data</h3>
      <p>Deletes sample sellers, buyers, gigs, reviews and requests. Real accounts and their data are kept. This cannot be undone, and the marketplace will look empty until real sellers publish gigs.</p>
      <button class="btn danger" id="purgeDemo" style="margin-top:14px">Remove all demo data</button><div id="purgeError"></div></div>` : ''}`;
    const purgeBtn = $('#purgeDemo');
    if (purgeBtn) purgeBtn.onclick = async () => {
      const typed = prompt('Type PURGE DEMO to permanently remove all demo data.');
      if (typed !== 'PURGE DEMO') return;
      try { const r = await api('/api/admin/purge-demo', { method: 'POST', body: { confirm: typed } });
        toast('Demo data removed.'); viewAdmin('overview'); }
      catch (err) { $('#purgeError').innerHTML = `<div class="errorBox">${esc(err.message)}</div>`; }
    };
  } else if (tab === 'users') {
    const { users } = await api('/api/admin/users');
    box.innerHTML = `<div class="tableWrap"><table class="data">
      <tr><th>User</th><th>Role</th><th>Location</th><th>Gigs</th><th>Rating</th><th>Status</th><th>Joined</th><th>Action</th></tr>
      ${users.map(u => `<tr><td><b>${esc(u.name)}</b><br><small>${esc(u.email)}</small></td>
        <td style="text-transform:capitalize">${esc(u.role)}</td><td>${esc(u.location || '—')}</td>
        <td>${u.activeGigs}</td><td>${u.rating ? u.rating.toFixed(1) + ' ★' : '—'}</td>
        <td>${statusPill(u.status)}</td><td>${fmtDate(u.createdAt)}</td>
        <td>${u.role === 'admin' ? '<small>—</small>' : u.status === 'active'
          ? `<button class="btn small danger" data-user-status="${u.id}" data-status="suspended">Suspend</button>`
          : `<button class="btn small" data-user-status="${u.id}" data-status="active">Activate</button>`}</td></tr>`).join('')}
      </table></div>`;
    document.querySelectorAll('[data-user-status]').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/users/' + b.dataset.userStatus, { method: 'PATCH', body: { status: b.dataset.status } });
        toast('User ' + b.dataset.status + '.'); viewAdmin('users'); }
      catch (err) { toast(err.message); }
    });
  } else if (tab === 'gigs') {
    const { gigs } = await api('/api/admin/gigs');
    box.innerHTML = `<div class="tableWrap"><table class="data">
      <tr><th>Gig</th><th>Seller</th><th>Category</th><th>From</th><th>Orders</th><th>Status</th><th>Moderate</th></tr>
      ${gigs.map(g => `<tr><td><b><a href="#/gig/${g.id}">${esc(g.title)}</a></b></td>
        <td>${esc(g.seller ? g.seller.name : '')}</td><td>${esc(g.category)}</td><td>${money(g.price)}</td>
        <td>${g.orders || 0}</td><td>${statusPill(g.status)}</td>
        <td><div style="display:flex;gap:6px;flex-wrap:wrap">
          ${g.status !== 'approved' ? `<button class="btn small" data-gig-status="${g.id}" data-status="approved">Approve</button>` : ''}
          ${g.status === 'approved' ? `<button class="btn small ghost" data-gig-status="${g.id}" data-status="pending">Hold</button>` : ''}
          ${g.status !== 'removed' ? `<button class="btn small danger" data-gig-status="${g.id}" data-status="removed">Remove</button>` : ''}
        </div></td></tr>`).join('')}
      </table></div>`;
    document.querySelectorAll('[data-gig-status]').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/gigs/' + b.dataset.gigStatus, { method: 'PATCH', body: { status: b.dataset.status } });
        toast('Gig is now ' + b.dataset.status + '.'); viewAdmin('gigs'); }
      catch (err) { toast(err.message); }
    });
  } else if (tab === 'reports') {
    const { reports } = await api('/api/admin/reports');
    box.innerHTML = reports.length ? `<div class="list">${reports.map(r => `<div class="rowCard"><div class="top">
      <div><b><a href="#/gig/${r.gigId}">${esc(r.gigTitle)}</a></b>
      <p>${esc(r.reason)}</p><div class="meta"><span>Reported by ${esc(r.reporterName)}</span><span>${fmtDate(r.createdAt)}</span></div></div>
      ${statusPill(r.status)}</div>
      ${r.status === 'open' ? `<div class="actions"><button class="btn small" data-report="${r.id}" data-status="resolved">Resolve</button>
      <button class="btn small ghost" data-report="${r.id}" data-status="dismissed">Dismiss</button></div>` : ''}
      </div>`).join('')}</div>`
      : emptyState('No reports', 'User-reported gigs will appear here for moderation.');
    document.querySelectorAll('[data-report]').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/reports/' + b.dataset.report, { method: 'PATCH', body: { status: b.dataset.status } });
        toast('Report ' + b.dataset.status + '.'); viewAdmin('reports'); }
      catch (err) { toast(err.message); }
    });
  } else if (tab === 'proposals') {
    const { proposals } = await api('/api/admin/proposals');
    box.innerHTML = proposals.length ? `<div class="tableWrap"><table class="data">
      <tr><th>Gig</th><th>Buyer</th><th>Seller</th><th>Package</th><th>Budget</th><th>Status</th><th>Date</th></tr>
      ${proposals.map(p => `<tr><td><b>${esc(p.gigTitle)}</b></td><td>${esc(p.buyerName || '')}</td>
        <td>${esc(p.sellerName || '')}</td><td>${esc(p.packageName)}</td><td>${money(p.budget)}</td>
        <td>${statusPill(p.status)}</td><td>${fmtDate(p.createdAt)}</td></tr>`).join('')}</table></div>`
      : emptyState('No proposals yet', 'Buyer order requests will appear here.');
  } else if (tab === 'contracts') {
    const { contracts } = await api('/api/admin/contracts');
    box.innerHTML = contracts.length ? `<div class="tableWrap"><table class="data">
      <tr><th>Contract</th><th>Buyer</th><th>Seller</th><th>Amount</th><th>Released</th><th>Progress</th><th>Status</th></tr>
      ${contracts.map(c => `<tr><td><b>${esc(c.gigTitle)}</b></td><td>${esc(c.buyer ? c.buyer.name : '')}</td>
        <td>${esc(c.seller ? c.seller.name : '')}</td><td>${money(c.amount)}</td><td>${money(c.releasedAmount)}</td>
        <td>${c.progress}%</td><td>${statusPill(c.status)}</td></tr>`).join('')}</table></div>`
      : emptyState('No contracts yet', 'Accepted proposals become contracts here.');
  }
}

/* ---------- router ---------- */
const ROUTE_TITLES = { '': 'WorkNest — Hire Freelancers, Publish Gigs, Get Work Done',
  gigs: 'Find Freelance Services — WorkNest', sellers: 'Freelancers — WorkNest',
  requests: 'Buyer Requests — WorkNest', how: 'How WorkNest Works',
  login: 'Sign In — WorkNest', register: 'Join WorkNest — Buyer or Seller Account',
  dashboard: 'Dashboard — WorkNest', orders: 'Orders — WorkNest', earnings: 'Earnings — WorkNest',
  profile: 'My Profile — WorkNest', admin: 'Admin — WorkNest' };
function setPageMeta(title, description) {
  document.title = title;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && description) meta.setAttribute('content', description);
}
async function router() {
  const hash = location.hash || '#/';
  const [pathPart, queryPart] = hash.slice(1).split('?');
  const params = new URLSearchParams(queryPart || '');
  const seg = pathPart.split('/').filter(Boolean);
  setPageMeta(ROUTE_TITLES[seg[0] || ''] || 'WorkNest — Freelancing Marketplace');
  window.scrollTo({ top: 0 });
  try {
    if (seg.length === 0) return await viewHome();
    if (seg[0] === 'gigs') return await viewGigs(params);
    if (seg[0] === 'gig') return await viewGig(seg[1]);
    if (seg[0] === 'sellers') return await viewSellers(params);
    if (seg[0] === 'seller') return await viewSeller(seg[1]);
    if (seg[0] === 'requests') return await viewRequests();
    if (seg[0] === 'how') return viewHow();
    if (seg[0] === 'login') return viewLogin();
    if (seg[0] === 'forgot-password') return viewForgot();
    if (seg[0] === 'reset-password') return viewReset(params);
    if (seg[0] === 'register') return viewRegister();
    if (seg[0] === 'dashboard') return await viewDashboard();
    if (seg[0] === 'orders') return await viewOrders();
    if (seg[0] === 'my-gigs') return await viewMyGigs();
    if (seg[0] === 'earnings') return await viewEarnings();
    if (seg[0] === 'saved') return await viewSaved();
    if (seg[0] === 'notifications') return await viewNotifications();
    if (seg[0] === 'profile') return await viewProfile();
    if (seg[0] === 'contract') return await viewContract(seg[1]);
    if (seg[0] === 'create-gig') return await viewGigEditor(null);
    if (seg[0] === 'edit-gig') return await viewGigEditor(seg[1]);
    if (seg[0] === 'admin') return await viewAdmin();
    app.innerHTML = errorState('That page does not exist.');
  } catch (err) {
    if (/sign in/i.test(err.message) && user) { setSession(null); }
    app.innerHTML = errorState(err.message);
  }
}
window.addEventListener('hashchange', router);
// Supabase password-recovery links land with #access_token=...&type=recovery
if (location.hash.includes('type=recovery')) {
  const hp = new URLSearchParams(location.hash.slice(1));
  if (hp.get('access_token')) sessionStorage.setItem('wn_recovery', hp.get('access_token'));
  location.hash = '#/reset-password';
}
renderAuth();
router();
(async () => {
  try { const d = await api('/api/auth/me'); user = d.user; localStorage.setItem('wn_user', JSON.stringify(user)); }
  catch { if (user) setSession(null); }
  await loadSaved();
  renderAuth();
})();

/* reveal-on-scroll + mobile nav active state */
const revealIO = ('IntersectionObserver' in window) ? new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');revealIO.unobserve(e.target)}}),{threshold:.08}) : null;
function enhancePage(){
  document.querySelectorAll('.gigCard,.sellerCard,.catCard,.stepCard,.reviewCard,.recentCard').forEach((el,i)=>{el.classList.add('reveal');el.style.transitionDelay=Math.min(i%6,5)*45+'ms'; if(revealIO) revealIO.observe(el); else el.classList.add('in');});
  const h=location.hash||'#/';
  document.querySelectorAll('.bottomNav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')===h || (h.startsWith('#/gig')&&a.getAttribute('href')==='#/gigs')));
}
new MutationObserver(()=>enhancePage()).observe(app,{childList:true});
