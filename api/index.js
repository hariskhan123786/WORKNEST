'use strict';
/* WorkNest — freelancing marketplace API.
   Roles: buyer (client), seller (freelancer/creator), admin.
   Data: PostgreSQL (Supabase) when DATABASE_URL is set — tables auto-created
   and seeded on boot. Without it, in-memory seeded store (demo mode). */
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; media-src 'self' blob: https://*.supabase.co; connect-src 'self' https://challenges.cloudflare.com https://*.supabase.co; frame-src https://challenges.cloudflare.com; font-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"});next();});
app.use('/api/uploads', express.json({ limit: '11mb' }));
app.use(express.json({ limit: '256kb' }));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Cross-site requests are not allowed.' }); }
    catch { return res.status(403).json({ error: 'Cross-site requests are not allowed.' }); }
  }
  next();
});
app.use((e, req, res, next) => { if (e && (e.type === 'entity.parse.failed' || e.type === 'entity.too.large')) return res.status(e.status || 400).json({ error: e.type === 'entity.too.large' ? 'Request is too large.' : 'Invalid request data.' }); next(e); });
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: 0, etag: true, setHeaders: (res, filePath) => res.setHeader('Cache-Control', filePath.endsWith('logo.svg') ? 'public, max-age=86400, stale-while-revalidate=604800' : 'public, max-age=0, must-revalidate') }));
app.set('etag', 'strong');
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const CATEGORIES = ['Development', 'Design', 'Writing', 'Marketing', 'Data', 'Video & Animation', 'Business', 'Music & Audio'];
const COLLECTIONS = ['users', 'gigs', 'proposals', 'contracts', 'milestones', 'messages', 'reviews', 'notifications', 'favorites', 'requests', 'offers', 'reports', 'media'];
let db = Object.fromEntries(COLLECTIONS.map(c => [c, []]));
let dbMode = 'memory';
let pool = null;
let lastLoadAt = 0;
let refreshPromise = null;
let statsCache = null;
const REFRESH_TTL_MS = 15000;

function hashPassword(p) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(p, salt, 64).toString('hex');
}
function verifyPassword(p, stored) {
  try {
    const [salt, hex] = String(stored).split(':');
    const a = Buffer.from(hex, 'hex');
    const b = crypto.scryptSync(p, salt, 64);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch { return false; }
}
const SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV==='production'||process.env.VERCEL ? crypto.randomBytes(32).toString('hex') : 'worknest-dev-secret');
function signToken(u) {
  const body = Buffer.from(JSON.stringify({ id: u.id, role: u.role, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
}
function readToken(t) {
  try {
    const [body, sig] = String(t).split('.');
    const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    return payload.exp > Date.now() ? payload : null;
  } catch { return null; }
}

/* Session tokens live in httpOnly cookies, never in localStorage.
   Bearer tokens are still accepted for API clients / MFA intermediate step. */
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const cookieSecure = req => !!(process.env.VERCEL || req.secure || req.headers['x-forwarded-proto'] === 'https');
function setAuthCookies(req, res, access, refresh) {
  const base = `Path=/; HttpOnly; SameSite=Lax${cookieSecure(req) ? '; Secure' : ''}`;
  const cookies = [`wn_access=${encodeURIComponent(access)}; ${base}; Max-Age=${7 * 86400}`];
  if (refresh) cookies.push(`wn_refresh=${encodeURIComponent(refresh)}; ${base}; Max-Age=${30 * 86400}`);
  res.setHeader('Set-Cookie', cookies);
}
function clearAuthCookies(req, res) {
  const base = `Path=/; HttpOnly; SameSite=Lax${cookieSecure(req) ? '; Secure' : ''}; Max-Age=0`;
  res.setHeader('Set-Cookie', [`wn_access=; ${base}`, `wn_refresh=; ${base}`]);
}
function requestToken(req) {
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return bearer || parseCookies(req).wn_access || '';
}
function seed() {
  const mkUser = (name, email, role, extra = {}) => {
    const u = Object.assign({
      id: id(), name, email, role, status: 'active', headline: '', bio: '', skills: [],
      languages: ['English', 'Urdu'], location: '', responseTime: 'within a day',
      sellerLevel: role === 'seller' ? 'New Seller' : '', portfolio: [], online: role === 'seller', lastActiveAt: now(), completionRate: role === 'seller' ? 98 : 0, onTimeRate: role === 'seller' ? 97 : 0, repeatClients: role === 'seller' ? 12 : 0,
      avatarHue: Math.floor(Math.random() * 360), isDemo: true,
      password: hashPassword(crypto.randomBytes(24).toString('hex')),
      createdAt: new Date(Date.now() - Math.floor(Math.random() * 400 + 60) * 864e5).toISOString(),
    }, extra);
    db.users.push(u); return u;
  };
  const sellers = [
    mkUser('Ayesha Khan', 'ayesha@worknest.local', 'seller', { headline: 'Frontend Developer & UI Designer', location: 'Lahore, Pakistan', responseTime: 'within an hour', sellerLevel: 'Top Rated', skills: ['React', 'Next.js', 'Tailwind CSS', 'UI Design', 'Figma'], bio: 'I build fast, clean product interfaces for startups. Five years shipping React apps, design systems and landing pages that convert. Every project includes responsive layouts, accessibility checks and a handover call.', portfolio: [{ title: 'SaaS Analytics Dashboard', category: 'Development' }, { title: 'Fintech Mobile App UI', category: 'Design' }, { title: 'E-commerce Storefront', category: 'Development' }] }),
    mkUser('Bilal Ahmed', 'bilal@worknest.local', 'seller', { headline: 'Backend Engineer — Node.js & PostgreSQL', location: 'Karachi, Pakistan', responseTime: 'within a few hours', sellerLevel: 'Level 2', skills: ['Node.js', 'Express', 'PostgreSQL', 'REST APIs', 'Supabase'], bio: 'Backend engineer building secure APIs, auth systems and dashboards. Clean architecture, automated tests and documentation included with every delivery.', portfolio: [{ title: 'Multi-tenant API Platform', category: 'Development' }, { title: 'Booking System Backend', category: 'Development' }] }),
    mkUser('Sara Malik', 'sara@worknest.local', 'seller', { headline: 'Brand Identity Designer', location: 'Islamabad, Pakistan', responseTime: 'within an hour', sellerLevel: 'Top Rated', skills: ['Logo Design', 'Branding', 'Illustration', 'Print Design'], bio: 'Brand identities for startups and creators — memorable logos, colour systems and guidelines you can actually use across print and digital.', portfolio: [{ title: 'Coffee Brand Identity', category: 'Design' }, { title: 'Tech Startup Logo Suite', category: 'Design' }, { title: 'Restaurant Menu Design', category: 'Design' }] }),
    mkUser('Omar Farooq', 'omar@worknest.local', 'seller', { headline: 'Full Stack Developer — Flutter & Web', location: 'Quetta, Pakistan', responseTime: 'within a day', sellerLevel: 'Level 1', skills: ['Flutter', 'React', 'Firebase', 'Node.js'], bio: 'Full stack developer for web and mobile. From MVP to launch: apps, admin panels, deployment and store submission support.', portfolio: [{ title: 'Delivery Tracking App', category: 'Development' }, { title: 'Clinic Booking Website', category: 'Development' }] }),
    mkUser('Zainab Tariq', 'zainab@worknest.local', 'seller', { headline: 'SEO Content Writer & Copywriter', location: 'Faisalabad, Pakistan', responseTime: 'within a few hours', sellerLevel: 'Level 2', skills: ['SEO Writing', 'Blog Writing', 'Copywriting', 'Email Copy'], bio: 'SEO articles and website copy that rank and read like a human wrote them. Research-backed, keyword-targeted and delivered on time.', portfolio: [{ title: 'SaaS Blog Series', category: 'Writing' }, { title: 'Product Landing Copy', category: 'Writing' }] }),
    mkUser('Hassan Raza', 'hassan@worknest.local', 'seller', { headline: 'Video Editor & Motion Designer', location: 'Rawalpindi, Pakistan', responseTime: 'within an hour', sellerLevel: 'Level 1', skills: ['Video Editing', 'Motion Graphics', 'Shorts & Reels', 'Captions'], bio: 'Scroll-stopping short-form edits and motion graphics for creators and brands. Fast turnaround, captions and hooks included.', portfolio: [{ title: 'Creator Shorts Package', category: 'Video & Animation' }, { title: 'Product Promo Animation', category: 'Video & Animation' }] }),
  ];
  const buyers=[mkUser('Demo Buyer', 'buyer@worknest.local', 'buyer', { headline: 'Startup Founder', location: 'Dubai, UAE', languages: ['English'], bio: 'Hiring talented freelancers for product work.' }),
 mkUser('Ahmed Sheikh','ahmed@worknest.local','buyer',{headline:'E-commerce Manager',location:'Karachi, Pakistan'}),
 mkUser('Maria Lopez','maria@worknest.local','buyer',{headline:'Marketing Lead',location:'Madrid, Spain',languages:['English','Spanish']}),
 mkUser('TechNest Team','team@technest.local','buyer',{headline:'Product Team',location:'Remote',languages:['English']})];
  const pkgs = (b, s, p, feat) => ([
    { name: 'Basic', title: 'Starter', price: b, deliveryDays: 3, revisions: 2, features: feat[0] },
    { name: 'Standard', title: 'Growth', price: s, deliveryDays: 5, revisions: 4, features: feat[1] },
    { name: 'Premium', title: 'Complete', price: p, deliveryDays: 7, revisions: 99, features: feat[2] },
  ]);
  const F = [['Core deliverable', 'Source files', '2 revisions'], ['Everything in Basic', 'Priority support', '4 revisions', 'Handover call'], ['Everything in Standard', 'Unlimited revisions', '30 days support', 'Full documentation']];
  const gigSeed = [
    ['I will build a modern responsive React website for your business', 'Development', 180, 320, 550, sellers[0], ['React', 'Tailwind', 'Landing Page'], 'A fast, responsive React website with clean UI, smooth animations and deployment included. Perfect for startups, portfolios and product launches.\n\nYou get a mobile-first layout, SEO basics, contact forms and performance optimisation. I design in Figma first, then build with clean, maintainable code you own.'],
    ['I will design a stunning UI/UX for your web or mobile app', 'Design', 150, 280, 480, sellers[0], ['Figma', 'UI Design', 'UX'], 'Complete Figma design for your app: user research, wireframes, polished screens, an interactive prototype and a reusable design system your developers will love.\n\nIncludes design tokens, components and developer handoff notes.'],
    ['I will build a secure REST API with Node.js and PostgreSQL', 'Development', 220, 380, 650, sellers[1], ['Node.js', 'API', 'PostgreSQL'], 'Production-ready Express API with authentication, input validation, a PostgreSQL schema, rate limiting and full API documentation.\n\nBuilt for scale: clean architecture, environment-based config and deployment guidance for Vercel, Railway or your VPS.'],
    ['I will design a memorable logo and complete brand identity', 'Design', 90, 180, 320, sellers[2], ['Logo', 'Branding', 'Identity'], 'A memorable logo suite with colour palette, typography and brand guidelines. Vector source files for print and digital included.\n\nWe start with concepts, refine together, and finish with a guidelines document so your brand stays consistent everywhere.'],
    ['I will build your e-commerce store with cart and checkout', 'Development', 320, 540, 890, sellers[3], ['E-commerce', 'Next.js', 'Payments'], 'Complete online store: product catalogue, cart, checkout flow, order management and an admin panel to run your business.\n\nMobile-friendly storefront, search and filters, and cash-on-delivery or card payment setup guidance.'],
    ['I will develop a Flutter mobile app for Android and iOS', 'Development', 450, 750, 1200, sellers[3], ['Flutter', 'Mobile App', 'Firebase'], 'Cross-platform Flutter app with clean architecture, Firebase backend, push notifications and store-ready builds.\n\nOne codebase for Android and iOS, with authentication, real-time data and an admin view.'],
    ['I will write SEO blog articles that rank on Google', 'Writing', 60, 120, 220, sellers[4], ['SEO', 'Blog Writing'], 'Research-backed, human-written SEO articles with keyword targeting, internal linking suggestions and meta descriptions included.\n\nEvery article is original, structured with clear headings and written for your reader first.'],
    ['I will write high-converting website and landing page copy', 'Writing', 110, 200, 360, sellers[4], ['Copywriting', 'Landing Page'], 'Clear, persuasive copy for your homepage and landing pages — written around your customer, not buzzwords.\n\nIncludes headline options, benefit-led sections and strong calls to action.'],
    ['I will edit viral short-form videos for TikTok and Reels', 'Video & Animation', 70, 140, 260, sellers[5], ['Shorts', 'Reels', 'Captions'], 'Fast-paced short-form edits with captions, zooms, sound effects and hooks designed to hold attention to the last second.\n\nSend your raw clips; get back ready-to-post vertical videos in 1080x1920.'],
    ['I will create a motion graphics promo video for your product', 'Video & Animation', 160, 300, 520, sellers[5], ['Motion Graphics', 'Promo'], 'A polished animated promo that explains your product in 30–60 seconds, with brand colours, icons and voiceover-ready timing.\n\nPerfect for landing pages, app stores and social ads.'],
    ['I will design and optimise your PostgreSQL database', 'Data', 140, 240, 420, sellers[1], ['SQL', 'Database Design'], 'Schema design, indexing strategy and query optimisation for PostgreSQL or MySQL, with a written performance report.\n\nI find your slow queries, fix the schema and prove the improvement with benchmarks.'],
    ['I will build a 30-day social media marketing plan for your brand', 'Marketing', 130, 250, 450, sellers[4], ['Social Media', 'Marketing Plan'], 'A complete 30-day content and growth plan: content pillars, a posting calendar, captions and hashtag strategy tailored to your audience.\n\nDelivered as an organised document your team can execute immediately.'],
  ];
  gigSeed.forEach(([title, category, b, s, p, owner, tags, description], i) => {
    db.gigs.push({ id: id(), title, category, description, tags, ownerId: owner.id, isDemo: true,
      packages: pkgs(b, s, p, F), price: b, status: 'approved',
      requirements: 'Please share your goals, any reference links, brand assets (logo/colours) and your deadline.',
      extras:[{id:'extra-fast',title:'Extra-fast delivery',description:'Priority queue and delivery 40% faster',price:Math.max(20,Math.round(b*.25)),extraDays:-1},{id:'extra-source',title:'Source files + handover',description:'Organised source files, notes and a handover call',price:Math.max(15,Math.round(b*.18)),extraDays:0},{id:'extra-support',title:'30 days priority support',description:'Fast fixes and guidance after delivery',price:Math.max(25,Math.round(b*.3)),extraDays:0}],
      faqs:[{q:'What do you need to start?',a:'Your goals, references, brand assets and deadline. I confirm scope before work begins.'},{q:'Can you match my brand style?',a:'Yes. Share your logo, colours and examples and the delivery will follow them.'},{q:'What if I need changes?',a:'Each package includes revisions, and milestone revisions keep feedback clear and tracked.'}],
      queue:(i%4)+1, impressions:1200+i*640, clicks:90+i*41,
      hue: (i * 47 + 150) % 360, orders: 12 + i * 7, views: 400 + i * 230,
      createdAt: new Date(Date.now() - (i * 9 + 5) * 864e5).toISOString() });
  });
  const reviewSeed = [
    [sellers[0], 5, 'Delivered ahead of schedule and the UI quality is excellent. Communication was clear throughout.'],
    [sellers[0], 5, 'Our landing page conversion jumped after the redesign. Highly recommended.'],
    [sellers[1], 5, 'Solid API architecture and great documentation. Will hire again for phase two.'],
    [sellers[2], 5, 'The logo suite was exactly on brief. Beautiful guidelines document too.'],
    [sellers[3], 4, 'Good app build — minor delays, but quality and support made up for it.'],
    [sellers[4], 5, 'Articles ranked within weeks and read naturally. A rare combination.'],
    [sellers[5], 5, 'Edits are fast, captions perfect, and views doubled on our channel.'],
  ];
  [['Need a landing page for a new SaaS product','Development',450,7,buyers[0]],['Logo refresh and social media kit for cafe','Design',180,5,buyers[1]],['SEO articles for a fintech blog','Writing',240,10,buyers[2]]].forEach(([title,category,budget,days,buyer],i)=>{
    db.requests.push({id:id(),isDemo:true,buyerId:buyer.id,title,category,description:'Looking for an experienced freelancer. Please share relevant samples, your process and earliest start date.',budget,deliveryDays:days,status:'open',createdAt:new Date(Date.now()-(i+1)*864e5).toISOString()});
  });
  reviewSeed.forEach(([seller, rating, comment], i) => {
    db.reviews.push({ id: id(), isDemo: true, contractId: 'seed-' + i,
      gigId: (db.gigs.find(g => g.ownerId === seller.id) || {}).id || '',
      buyerId: 'seed-buyer', buyerName: ['Ahmed S.', 'Maria L.', 'TechNest', 'Cafe Aroma', 'ShopHub', 'CloudDesk', 'FitLife'][i],
      sellerId: seller.id, rating, comment,
      createdAt: new Date(Date.now() - (i * 6 + 3) * 864e5).toISOString() });
  });
}

async function persist(collection, record) {
  statsCache = null;
  if (!pool) return;
  await pool.query(`INSERT INTO worknest_${collection} (id, data) VALUES ($1, $2::jsonb)
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`, [record.id, JSON.stringify(record)]);
}
async function removeRecord(collection, recordId) {
  statsCache = null;
  if (!pool) return;
  await pool.query(`DELETE FROM worknest_${collection} WHERE id = $1`, [recordId]);
}
async function loadFromPg() {
  const cols = COLLECTIONS.filter(c => c !== 'media'); // media blobs are fetched on demand, never bulk-loaded
  const results = await Promise.all(cols.map(c =>
    pool.query(`SELECT data FROM worknest_${c} ORDER BY created_at ASC`)));
  cols.forEach((c, i) => { db[c] = results[i].rows.map(r => r.data); });
  lastLoadAt = Date.now(); statsCache = null;
}
const isSeedEmail = e => /@(worknest|technest)\.local$/i.test(String(e || ''));
async function dedupeSeedData() {
  // First boot raced across serverless instances and seeded ~11x. Collapse
  // seed duplicates to the earliest record, remap references, delete dup rows.
  const userMap = new Map(), seenEmail = new Map(), deleteIds = {};
  const markDelete = (c, idv) => { (deleteIds[c] = deleteIds[c] || []).push(idv); };
  for (const u of db.users) {
    if (!isSeedEmail(u.email)) continue;
    const key = String(u.email).toLowerCase();
    if (seenEmail.has(key)) { userMap.set(u.id, seenEmail.get(key)); markDelete('users', u.id); }
    else seenEmail.set(key, u.id);
  }
  if (!userMap.size) return 0;
  const remapUser = idv => userMap.get(idv) || idv;
  const changed = [];
  const touch = (c, r, fields) => { let d = false; for (const f of fields) if (r[f] && userMap.has(r[f])) { r[f] = remapUser(r[f]); d = true; } if (d) changed.push([c, r]); };
  db.gigs.forEach(g => touch('gigs', g, ['ownerId']));
  db.requests.forEach(r => touch('requests', r, ['buyerId']));
  db.reviews.forEach(r => touch('reviews', r, ['sellerId', 'buyerId']));
  db.proposals.forEach(r => touch('proposals', r, ['buyerId', 'sellerId']));
  db.contracts.forEach(r => touch('contracts', r, ['buyerId', 'sellerId']));
  db.offers.forEach(r => touch('offers', r, ['sellerId']));
  db.messages.forEach(r => touch('messages', r, ['senderId']));
  db.notifications.forEach(r => touch('notifications', r, ['userId']));
  db.favorites.forEach(r => touch('favorites', r, ['userId']));
  const seedUserIds = new Set(db.users.filter(u => isSeedEmail(u.email)).map(u => u.id));
  const gigMap = new Map(), seenGig = new Map();
  for (const g of db.gigs) {
    if (!seedUserIds.has(g.ownerId)) continue;
    const key = g.ownerId + '|' + String(g.title).toLowerCase();
    if (seenGig.has(key)) { gigMap.set(g.id, seenGig.get(key)); markDelete('gigs', g.id); }
    else seenGig.set(key, g.id);
  }
  const remapGig = idv => gigMap.get(idv) || idv;
  for (const c of ['proposals', 'contracts', 'reviews', 'offers', 'favorites'])
    for (const r of db[c]) if (r.gigId && gigMap.has(r.gigId)) { r.gigId = remapGig(r.gigId); changed.push([c, r]); }
  const seenReview = new Set();
  for (const r of db.reviews) {
    if (!(String(r.contractId || '').startsWith('seed-') || r.buyerId === 'seed-buyer')) continue;
    const key = r.sellerId + '|' + r.comment;
    if (seenReview.has(key)) markDelete('reviews', r.id); else seenReview.add(key);
  }
  const seenReq = new Set();
  for (const r of db.requests) {
    if (!seedUserIds.has(r.buyerId)) continue;
    const key = r.buyerId + '|' + String(r.title).toLowerCase();
    if (seenReq.has(key)) markDelete('requests', r.id); else seenReq.add(key);
  }
  const delSet = Object.fromEntries(Object.entries(deleteIds).map(([c, ids]) => [c, new Set(ids)]));
  for (const c of COLLECTIONS) if (delSet[c]) db[c] = db[c].filter(r => !delSet[c].has(r.id));
  if (pool) {
    await Promise.all(Object.entries(deleteIds).map(([c, ids]) =>
      pool.query(`DELETE FROM worknest_${c} WHERE id = ANY($1::text[])`, [ids])));
    const uniq = [...new Map(changed.filter(([c, r]) => !(delSet[c] && delSet[c].has(r.id))).map(([c, r]) => [c + ':' + r.id, [c, r]])).values()];
    await Promise.all(uniq.map(([c, r]) => persist(c, r)));
  }
  statsCache = null;
  return Object.values(deleteIds).reduce((a, ids) => a + ids.length, 0);
}
async function refreshIfStale() {
  if (!pool || Date.now() - lastLoadAt < REFRESH_TTL_MS) return;
  if (!refreshPromise) refreshPromise = loadFromPg().catch(e => console.error('refresh failed', e.message)).finally(() => { refreshPromise = null; });
  await refreshPromise;
}
const seedDemoEnabled = () => process.env.SEED_DEMO_DATA !== 'false';
async function backfillDemoLabels() {
  const seedIds = new Set(db.users.filter(u => isSeedEmail(u.email)).map(u => u.id));
  const changed = [];
  for (const u of db.users) if (seedIds.has(u.id) && !u.isDemo) { u.isDemo = true; changed.push(['users', u]); }
  for (const g of db.gigs) if (seedIds.has(g.ownerId) && !g.isDemo) { g.isDemo = true; changed.push(['gigs', g]); }
  for (const r of db.requests) if (seedIds.has(r.buyerId) && !r.isDemo) { r.isDemo = true; changed.push(['requests', r]); }
  for (const r of db.reviews) if ((String(r.contractId || '').startsWith('seed-') || r.buyerId === 'seed-buyer') && !r.isDemo) { r.isDemo = true; changed.push(['reviews', r]); }
  for (const [c, r] of changed) await persist(c, r);
  return changed.length;
}
async function backfillMarketplaceFields(){
  let changed=[];
  for(const u of db.users){ let dirty=false;
    // Real sellers start with honest zero stats (computed live in
    // publicUser from actual contracts). Only labelled demo sellers
    // carry sample stats. Also undo the old fake-stat backfill.
    const demoStats = u.isDemo && u.role==='seller';
    for(const [k,v] of Object.entries({online:u.role==='seller',lastActiveAt:now(),completionRate:demoStats?98:0,onTimeRate:demoStats?97:0,repeatClients:demoStats?12:0,portfolio:[],languages:['English']})) if(u[k]==null){u[k]=v;dirty=true;}
    if(!u.isDemo && u.completionRate===98 && u.onTimeRate===97 && u.repeatClients===12 &&
       !db.contracts.some(c=>c.sellerId===u.id && c.status==='completed')){
      u.completionRate=0; u.onTimeRate=0; u.repeatClients=0; dirty=true; }
    if(dirty) changed.push(['users',u]); }
  for(const g of db.gigs){ let dirty=false;
    if(!Array.isArray(g.extras)||!g.extras.length){g.extras=[{id:'extra-fast',title:'Extra-fast delivery',description:'Priority queue and faster delivery',price:Math.max(20,Math.round((g.price||100)*.25)),extraDays:-1},{id:'extra-support',title:'30 days priority support',description:'Fast fixes and guidance after delivery',price:Math.max(25,Math.round((g.price||100)*.3)),extraDays:0}];dirty=true;}
    if(!Array.isArray(g.faqs)||!g.faqs.length){g.faqs=[{q:'What do you need to start?',a:'Your goals, references, brand assets and deadline.'},{q:'What if I need changes?',a:'Your package includes revisions and milestone feedback.'}];dirty=true;}
    for(const [k,v] of Object.entries({queue:1,impressions:1000,clicks:80,orders:0,views:0})) if(g[k]==null){g[k]=v;dirty=true;}
    if(dirty) changed.push(['gigs',g]); }
  for(const [c,r] of changed) await persist(c,r);
}
let initPromise = null;
function init() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (process.env.DATABASE_URL) {
      try {
        const { Pool } = require('pg');
        pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 5, connectionTimeoutMillis: 8000, idleTimeoutMillis: 30000 });
        await Promise.all(COLLECTIONS.map(c => pool.query(`CREATE TABLE IF NOT EXISTS worknest_${c} (
            id TEXT PRIMARY KEY, data JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`)));
        // Deny direct PostgREST/anon access; API connects as table owner.
        await Promise.all(COLLECTIONS.map(c => pool.query(`ALTER TABLE worknest_${c} ENABLE ROW LEVEL SECURITY`)));
        // NOTE: no session advisory lock — Supabase transaction pooler can
        // leak it and block every later instance. Seed claim row instead.
        await pool.query(`CREATE TABLE IF NOT EXISTS worknest_meta (key TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT now())`);
        // Shared across serverless instances: rate-limit buckets and
        // single-use proof-of-work captcha nonces.
        await pool.query(`CREATE TABLE IF NOT EXISTS worknest_rate_limits (key TEXT PRIMARY KEY, count INT NOT NULL, reset_at TIMESTAMPTZ NOT NULL)`);
        await pool.query(`CREATE TABLE IF NOT EXISTS worknest_challenges (nonce TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL)`);
        await pool.query(`ALTER TABLE worknest_rate_limits ENABLE ROW LEVEL SECURITY`);
        await pool.query(`ALTER TABLE worknest_challenges ENABLE ROW LEVEL SECURITY`);
        await loadFromPg();
        dbMode = 'postgres';
        if (!db.users.length && seedDemoEnabled()) {
          const claim = await pool.query(`INSERT INTO worknest_meta (key) VALUES ('seeded') ON CONFLICT (key) DO NOTHING`);
          if (claim.rowCount === 1) {
            seed();
            await Promise.all(COLLECTIONS.flatMap(c => db[c].map(r => persist(c, r))));
          } else {
            await new Promise(r => setTimeout(r, 2500));
            await loadFromPg();
            if (!db.users.length && seedDemoEnabled()) seed();
          }
        } else {
          const removed = await dedupeSeedData();
          if (removed) console.log('Removed duplicate seed records:', removed);
        }
      } catch (e) {
        console.error('Postgres init failed, falling back to memory:', e.message);
        pool = null; dbMode = 'memory-fallback';
        if (!db.users.length && seedDemoEnabled()) seed();
      }
    } else if (!db.users.length && seedDemoEnabled()) seed();
    await backfillDemoLabels();
    await backfillMarketplaceFields();
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      const email = process.env.ADMIN_EMAIL.toLowerCase();
      let admin = db.users.find(u => u.email === email);
      if (!admin) {
        admin = { id: id(), name: 'Platform Admin', email, role: 'admin', status: 'active', headline: '', bio: '', skills: [], languages: ['English'], location: '', responseTime: '', sellerLevel: '', portfolio: [], avatarHue: 210, password: hashPassword(process.env.ADMIN_PASSWORD), createdAt: now() };
        db.users.push(admin); await persist('users', admin);
      } else if (admin.role !== 'admin') { admin.role = 'admin'; await persist('users', admin); }
    }
  })();
  return initPromise;
}
app.use(async (req, res, next) => {
  try {
    await init();
    if (pool && req.path.startsWith('/api/')) await refreshIfStale();
    next();
  } catch (e) { next(e); }
});

const err = (res, status, message) => res.status(status).json({ error: message });
const clean = (v, max = 2000) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };
const byId = (c, rid) => db[c].find(r => r.id === rid);
function userStats() {
  if (statsCache) return statsCache;
  const reviews = {}, jobs = {}, gigs = {}, gigReviews = {};
  for (const r of db.reviews) {
    (reviews[r.sellerId] = reviews[r.sellerId] || []).push(r.rating);
    if (r.gigId) (gigReviews[r.gigId] = gigReviews[r.gigId] || []).push(r.rating);
  }
  for (const c of db.contracts) if (c.status === 'completed') jobs[c.sellerId] = (jobs[c.sellerId] || 0) + 1;
  for (const g of db.gigs) if (g.status === 'approved') gigs[g.ownerId] = (gigs[g.ownerId] || 0) + 1;
  const avg = a => a && a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : 0;
  statsCache = { reviews, jobs, gigs, gigReviews, avg };
  return statsCache;
}
function publicUser(u, includePrivate) {
  if (!u) return null;
  const { password, email, resetTokenHash, resetExpiresAt, ...rest } = u;
  if (includePrivate === true) rest.email = email;
  const st = userStats(), rs = st.reviews[u.id] || [];
  rest.rating = st.avg(rs); rest.reviewCount = rs.length;
  rest.completedJobs = st.jobs[u.id] || 0;
  rest.activeGigs = st.gigs[u.id] || 0;
  if (!u.isDemo) {
    // Honest stats from real contracts only; new sellers show 0 / —
    const mine = db.contracts.filter(c => c.sellerId === u.id);
    const completed = mine.filter(c => c.status === 'completed');
    const cancelled = mine.filter(c => c.status === 'cancelled');
    rest.completionRate = (completed.length + cancelled.length)
      ? Math.round(completed.length / (completed.length + cancelled.length) * 100) : 0;
    const released = db.milestones.filter(m => m.status === 'released' && m.submittedAt &&
      mine.some(c => c.id === m.contractId));
    rest.onTimeRate = released.length
      ? Math.round(released.filter(m => m.submittedAt.slice(0, 10) <= m.dueDate).length / released.length * 100) : 0;
    const perBuyer = {};
    completed.forEach(c => { perBuyer[c.buyerId] = (perBuyer[c.buyerId] || 0) + 1; });
    rest.repeatClients = Object.values(perBuyer).filter(n => n > 1).length;
  }
  return rest;
}
function slimSeller(u) {
  if (!u) return null;
  const st = userStats(), rs = st.reviews[u.id] || [];
  return { id: u.id, name: u.name, headline: u.headline, bio: String(u.bio || '').slice(0, 140), avatarHue: u.avatarHue, avatarUrl: u.avatarUrl || '', coverUrl: u.coverUrl || '',
    sellerLevel: u.sellerLevel, online: !!u.online, location: u.location, isDemo: !!u.isDemo,
    responseTime: u.responseTime, skills: (u.skills || []).slice(0, 4),
    rating: st.avg(rs), reviewCount: rs.length, activeGigs: st.gigs[u.id] || 0 };
}
function gigView(g, fullFlag) {
  const full = fullFlag === true; // .map(gigView) passes index — must not mean full
  const seller = byId('users', g.ownerId);
  const st = userStats(), rs = st.gigReviews[g.id] || [];
  const sellerView = full ? publicUser(seller) : slimSeller(seller);
  const base = full ? { ...g } : (() => { const { description, requirements, extras, faqs, packages, ...rest } = g; return rest; })();
  return { ...base, isDemo: !!(g.isDemo || (seller && seller.isDemo)), deliveryDays: g.packages && g.packages[0] ? g.packages[0].deliveryDays : null, seller: sellerView,
    rating: rs.length ? st.avg(rs) : (sellerView ? sellerView.rating : 0),
    reviewCount: rs.length || (sellerView ? sellerView.reviewCount || 0 : 0) };
}
/* ---------------- email notifications (Resend) ----------------
   Active only when RESEND_API_KEY and EMAIL_FROM (verified domain) are
   set in the server environment. Without them, in-app notifications
   still work and no email is sent. Demo (.local) addresses never email. */
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const EMAIL_FROM = process.env.EMAIL_FROM || '';
const SITE_URL = (process.env.SITE_URL || 'https://worknest-freelance-marketplace.vercel.app').replace(/\/$/, '');
const emailEnabled = () => !!(RESEND_API_KEY && EMAIL_FROM);
async function sendEmail(to, subject, text) {
  if (!emailEnabled() || !to || /\.local$/i.test(to)) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error('Resend email failed', res.status);
    return res.ok;
  } catch (e) { console.error('Resend email error', e.message); return false; }
}
async function notify(userId, text, link = '') {
  const n = { id: id(), userId, text, link, read: false, createdAt: now() };
  db.notifications.push(n); await persist('notifications', n);
  const u = byId('users', userId);
  if (u && !u.isDemo && u.emailNotifications !== false) {
    void sendEmail(u.email, 'WorkNest: ' + text.slice(0, 90),
      text + '\n\nOpen WorkNest: ' + SITE_URL + '/' + (link || '#/notifications') +
      '\n\nYou can turn email notifications off in your WorkNest profile settings.');
  }
}
/* ---------------- Supabase Auth (GoTrue) ----------------
   Enabled when SUPABASE_ANON_KEY is set (SUPABASE_URL optional: derived
   from the pooler DATABASE_URL user postgres.<ref>). Profiles/roles live
   in worknest_users keyed by the Supabase user id. Local scrypt auth is
   the fallback when Supabase Auth is not configured, and existing local
   accounts are migrated on first successful login. */
const SUPABASE_URL = (process.env.SUPABASE_URL || (() => {
  const m = String(process.env.DATABASE_URL || '').match(/postgres\.([a-z0-9]+)[:@]/i);
  return m ? `https://${m[1]}.supabase.co` : '';
})()).replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const supabaseAuthOn = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
async function supaAuth(pathname, { method = 'POST', body, token } = {}) {
  const res = await fetch(SUPABASE_URL + '/auth/v1' + pathname, {
    method, headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
/* ---------------- captcha (Cloudflare Turnstile) ----------------
   Active when TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY are set.
   A honeypot field + rate limits protect auth forms either way. */
const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY || '';
const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY || '';
const captchaEnabled = () => !!(TURNSTILE_SITE_KEY && TURNSTILE_SECRET_KEY);
const captchaMode = () => captchaEnabled() ? 'turnstile' : 'proof-of-work+honeypot+rate-limit';
/* Built-in proof-of-work captcha used when Turnstile keys are not set:
   the browser must find a counter whose SHA-256(nonce:counter) has
   POW_DIFFICULTY leading zero bits. Nonces are single-use and shared
   via Postgres, so replays across instances fail. */
const POW_DIFFICULTY = 16;
const powMemory = new Map();
const powSig = (nonce, exp) => crypto.createHmac('sha256', SECRET).update('pow:' + nonce + ':' + exp).digest('base64url');
function leadingZeroBits(buf) {
  let bits = 0;
  for (const byte of buf) {
    if (byte === 0) { bits += 8; continue; }
    bits += Math.clz32(byte) - 24; break;
  }
  return bits;
}
async function verifyPow(req) {
  const nonce = clean(req.body && req.body.powNonce, 64);
  const exp = Number(req.body && req.body.powExp);
  const sig = clean(req.body && req.body.powSig, 100);
  const counter = clean(req.body && req.body.powCounter, 20);
  if (!/^[0-9a-f]{32}$/.test(nonce) || !Number.isFinite(exp) || exp < Date.now() || exp > Date.now() + 10 * 60 * 1000) return false;
  const expect = powSig(nonce, exp);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return false;
  if (!/^\d{1,12}$/.test(counter)) return false;
  const hash = crypto.createHash('sha256').update(nonce + ':' + counter).digest();
  if (leadingZeroBits(hash) < POW_DIFFICULTY) return false;
  if (pool) {
    try {
      const r = await pool.query('DELETE FROM worknest_challenges WHERE nonce = $1 AND expires_at > now() RETURNING nonce', [nonce]);
      return r.rowCount === 1;
    } catch (e) { console.error('pow consume failed', e.message); return false; }
  }
  const storedExp = powMemory.get(nonce);
  powMemory.delete(nonce);
  return !!storedExp && storedExp > Date.now();
}
async function verifyCaptcha(req) {
  if (clean(req.body && req.body.website, 100)) return false; // honeypot: bots fill it, humans never see it
  if (!captchaEnabled()) return verifyPow(req);
  const token = clean(req.body && req.body.captchaToken, 3000);
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: TURNSTILE_SECRET_KEY, response: token, remoteip: req.ip }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    return !!data.success;
  } catch { return false; }
}
const decodeJwtPayload = t => { try { return JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString()); } catch { return {}; } };
const supaTokenCache = new Map();
async function syncSupabaseProfile(supaUser, fallback = {}) {
  const meta = supaUser.user_metadata || {};
  let u = db.users.find(x => x.id === supaUser.id) || db.users.find(x => x.email === String(supaUser.email||'').toLowerCase());
  const role = ['buyer','seller'].includes(meta.role) ? meta.role : (['buyer','seller'].includes(fallback.role) ? fallback.role : 'buyer');
  if (!u) {
    u = { id: supaUser.id, name: clean(meta.name || fallback.name || 'WorkNest User', 80),
      email: String(supaUser.email || fallback.email || '').toLowerCase(), role, status: 'active',
      headline: clean(fallback.headline,120), bio: clean(fallback.bio,1200),
      skills: Array.isArray(fallback.skills) ? fallback.skills.map(x=>clean(x,40)).filter(Boolean).slice(0,15) : [],
      languages: ['English'], location: clean(fallback.location,80), responseTime: 'within a day',
      sellerLevel: role === 'seller' ? 'New Seller' : '', portfolio: [],
      avatarHue: Math.floor(Math.random()*360), password: '', authProvider: 'supabase', createdAt: now() };
    db.users.push(u); await persist('users', u);
  } else if (u.id !== supaUser.id) {
    // migrate existing local profile onto the Supabase identity
    const oldId = u.id; u.id = supaUser.id; u.authProvider = 'supabase'; u.password = '';
    for (const c of COLLECTIONS) for (const r of db[c]) {
      let dirty = false;
      for (const f of ['ownerId','buyerId','sellerId','senderId','userId']) if (r[f] === oldId) { r[f] = u.id; dirty = true; }
      if (dirty && c !== 'users') await persist(c, r);
    }
    await removeRecord('users', oldId); await persist('users', u);
  }
  return u;
}
async function userFromSupabaseToken(token) {
  const hit = supaTokenCache.get(token);
  if (hit && Date.now() - hit.at < 60000) return hit.user;
  const { ok, data } = await supaAuth('/user', { method: 'GET', token });
  if (!ok || !data.id) return null;
  // If the account has a verified TOTP factor, an aal1 (password-only)
  // session must not access the API until the 2FA code is verified.
  const hasMfa = (data.factors || []).some(f => f.factor_type === 'totp' && f.status === 'verified');
  if (hasMfa && decodeJwtPayload(token).aal !== 'aal2') return null;
  const user = await syncSupabaseProfile(data);
  supaTokenCache.set(token, { at: Date.now(), user });
  if (supaTokenCache.size > 500) supaTokenCache.clear();
  return user;
}
async function auth(req, res, next) {
  const raw = requestToken(req);
  let user = null;
  if (supabaseAuthOn() && raw.split('.').length === 3) {
    try { user = await userFromSupabaseToken(raw); } catch (e) { console.error('supabase auth verify failed', e.message); }
  }
  if (!user) {
    const payload = readToken(raw);
    if (!payload) return err(res, 401, 'Please sign in to continue.');
    user = byId('users', payload.id);
  }
  if (!user) return err(res, 401, 'Account no longer exists.');
  if (user.status === 'suspended') return err(res, 403, 'This account has been suspended. Contact support.');
  req.user = user; next();
}
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : err(res, 403, `This action is for ${roles.join(' / ')} accounts only.`);
const wrap = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => { console.error(e); err(res, 500, 'Something went wrong. Please try again.'); });

/* Rate limiting shared across serverless instances via Postgres
   (atomic upsert per bucket). Keys are hashed — no raw IPs/emails stored.
   In-memory fallback only for local/demo mode without a database. */
const rlBuckets = new Map();
const rlKey = raw => crypto.createHash('sha256').update(raw).digest('hex');
async function rlHit(key, windowMs) {
  if (pool) {
    try {
      const r = await pool.query(
        `INSERT INTO worknest_rate_limits (key, count, reset_at)
         VALUES ($1, 1, now() + ($2 || ' milliseconds')::interval)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN worknest_rate_limits.reset_at <= now() THEN 1 ELSE worknest_rate_limits.count + 1 END,
           reset_at = CASE WHEN worknest_rate_limits.reset_at <= now() THEN now() + ($2 || ' milliseconds')::interval ELSE worknest_rate_limits.reset_at END
         RETURNING count, reset_at`, [key, String(windowMs)]);
      if (Math.random() < 0.01) pool.query('DELETE FROM worknest_rate_limits WHERE reset_at <= now()').catch(() => {});
      return { count: r.rows[0].count, reset: new Date(r.rows[0].reset_at).getTime() };
    } catch (e) { console.error('rate limit store failed, using memory:', e.message); }
  }
  const nowMs = Date.now();
  let b = rlBuckets.get(key);
  if (!b || nowMs > b.reset) { b = { count: 0, reset: nowMs + windowMs }; rlBuckets.set(key, b); }
  return { count: ++b.count, reset: b.reset };
}
function rateLimit(max, windowMs) {
  return async (req, res, next) => {
    try {
      const pathKey = req.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id');
      const buckets = [{ key: rlKey(req.ip + ':' + pathKey), max }];
      const email = clean(req.body && req.body.email, 160).toLowerCase();
      if (email && req.path.startsWith('/auth/')) buckets.push({ key: rlKey('email:' + email + ':' + pathKey), max });
      for (const bucket of buckets) {
        const hit = await rlHit(bucket.key, windowMs);
        if (hit.count > bucket.max) {
          res.set('Retry-After', String(Math.max(1, Math.ceil((hit.reset - Date.now()) / 1000))));
          return err(res, 429, 'Too many attempts. Please wait a few minutes and try again.');
        }
      }
      next();
    } catch (e) { next(e); }
  };
}
setInterval(() => { const n = Date.now(); for (const [k, b] of rlBuckets) if (n > b.reset) rlBuckets.delete(k); }, 60000).unref?.();

const CONTACT_RE = /([\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d\s().-]{8,}\d|whatsapp|telegram|wa\.me|t\.me\/|instagram\.com|facebook\.com)/i;
const hasContactInfo = (...texts) => texts.some(t => CONTACT_RE.test(String(t || '')));
async function optionalViewer(req) {
  const raw = requestToken(req);
  if (!raw) return null;
  if (supabaseAuthOn() && raw.split('.').length === 3) { try { return await userFromSupabaseToken(raw); } catch { return null; } }
  const payload = readToken(raw);
  return payload ? byId('users', payload.id) : null;
}
const MEDIA_URL_RE = /^\/api\/media\/[0-9a-f-]{36}$/i;
const mediaUrl = v => { const t = clean(v, 80); return MEDIA_URL_RE.test(t) ? t : ''; };
const sellerActive = g => { const o = byId('users', g.ownerId); return o && o.status === 'active'; };
/* general write rate limit (auth routes have stricter limits) */
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.path.startsWith('/auth/')) return next();
  return rateLimit(req.path.includes('/messages') ? 60 : 90, 15 * 60 * 1000)(req, res, next);
});
/* ---------------- health / discovery ---------------- */
const storageMode = () => (SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) ? 'supabase-storage' : (pool ? 'postgres' : 'memory');
app.get('/api/health', (req, res) => res.json({
  ok: true, service: 'WorkNest', dbMode, permanent: dbMode === 'postgres', authMode: supabaseAuthOn() ? 'supabase' : 'local',
  storageMode: storageMode(), emailMode: emailEnabled() ? 'resend' : 'off',
  captchaMode: captchaMode(),
  paymentsMode: 'tracking-only', // no merchant account: milestone amounts are tracked, no real money moves
  counts: { users: db.users.length, gigs: db.gigs.length, proposals: db.proposals.length, contracts: db.contracts.length, requests: db.requests.length, reviews: db.reviews.length,
    demoUsers: db.users.filter(u => u.isDemo).length, demoGigs: db.gigs.filter(g => g.isDemo).length },
  time: now(),
}));
app.get('/api/config', (req, res) => res.json({
  turnstileSiteKey: captchaEnabled() ? TURNSTILE_SITE_KEY : '',
  paymentsMode: 'tracking-only',
  demoData: db.gigs.some(g => g.isDemo),
}));
const viewThrottle = new Map();
const publicCache = (req, res, next) => { res.set('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120'); next(); };
app.get('/api/home', publicCache, (req, res) => {
  const approved = db.gigs.filter(g => g.status === 'approved' && sellerActive(g));
  const featured = approved.map(g => gigView(g))
    .sort((a, b) => (b.orders + b.rating * 10) - (a.orders + a.rating * 10)).slice(0, 6);
  const sellers = db.users.filter(u => u.role === 'seller' && u.status === 'active')
    .map(slimSeller).sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  res.json({
    categories: CATEGORIES.map(name => ({ name, gigs: approved.filter(g => g.category === name).length })),
    gigs: featured, sellers: sellers.slice(0, 4),
    counts: { gigs: approved.length, sellers: sellers.length, contracts: db.contracts.length, demoGigs: approved.filter(g => g.isDemo).length, demoSellers: sellers.filter(x => x.isDemo).length },
    reviews: db.reviews.slice().sort((a,b)=>b.rating-a.rating).slice(0,3).map(r=>({buyerName:r.buyerName,rating:r.rating,comment:r.comment,sellerName:(byId('users',r.sellerId)||{}).name||'Seller'})),
    trending: ['React website','Logo design','Flutter app','SEO articles','Short-form video','REST API'],
  });
});
app.get('/api/categories', publicCache, (req, res) => res.json(CATEGORIES.map(name => ({
  name, gigs: db.gigs.filter(g => g.category === name && g.status === 'approved' && sellerActive(g)).length,
}))));
app.get('/api/gigs', publicCache, (req, res) => {
  const q = clean(req.query.q, 120).toLowerCase();
  const category = clean(req.query.category, 60);
  const sellerId = clean(req.query.sellerId, 80);
  const min = num(req.query.min, 0, 1e6), max = num(req.query.max, 0, 1e6);
  const sort = clean(req.query.sort, 30) || 'recommended';
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, parseInt(req.query.limit) || 9));
  const onlineOnly = req.query.online === '1';
  const minRating = num(req.query.rating, 0, 5);
  const maxDelivery = num(req.query.delivery, 1, 90);
  let list = db.gigs.filter(g => g.status === 'approved' && sellerActive(g));
  if (onlineOnly) list = list.filter(g => { const o = byId('users', g.ownerId); return o && o.online; });
  if (maxDelivery != null) list = list.filter(g => g.packages && g.packages[0] && g.packages[0].deliveryDays <= maxDelivery);
  if (category && category !== 'All') list = list.filter(g => g.category === category);
  if (sellerId) list = list.filter(g => g.ownerId === sellerId);
  if (min != null) list = list.filter(g => g.price >= min);
  if (max != null) list = list.filter(g => g.price <= max);
  if (q) list = list.filter(g => (g.title + ' ' + g.description + ' ' + g.tags.join(' ') + ' ' + g.category).toLowerCase().includes(q));
  let views = list.map(gigView);
  if (minRating != null && minRating > 0) views = views.filter(g => g.rating >= minRating);
  if (sort === 'price-low') views.sort((a, b) => a.price - b.price);
  else if (sort === 'price-high') views.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') views.sort((a, b) => b.rating - a.rating);
  else if (sort === 'newest') views.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  else if (sort === 'fastest') views.sort((a, b) => ((a.packages&&a.packages[0]?a.packages[0].deliveryDays:99)) - ((b.packages&&b.packages[0]?b.packages[0].deliveryDays:99)));
  else if (sort === 'orders') views.sort((a, b) => (b.orders||0) - (a.orders||0));
  else views.sort((a, b) => (b.orders + b.rating * 10) - (a.orders + a.rating * 10));
  const total = views.length;
  res.json({ gigs: views.slice((page - 1) * limit, page * limit), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});
app.get('/api/gigs/:id', wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g || g.status === 'removed') return err(res, 404, 'Gig not found.');
  const viewer = await optionalViewer(req);
  const isOwnerOrAdmin = viewer && (viewer.id === g.ownerId || viewer.role === 'admin');
  if ((g.status !== 'approved' || !sellerActive(g)) && !isOwnerOrAdmin) return err(res, 404, 'Gig not found.');
  if (!isOwnerOrAdmin) {
    const vk = req.ip + ':' + g.id, last = viewThrottle.get(vk) || 0;
    if (Date.now() - last > 3600000) { viewThrottle.set(vk, Date.now()); g.views = (g.views || 0) + 1; persist('gigs', g).catch(()=>{}); }
  }
  res.json({ gig: gigView(g, true),
    reviews: db.reviews.filter(r => r.sellerId === g.ownerId).slice(-10).reverse(),
    related: db.gigs.filter(x => x.id !== g.id && x.category === g.category && x.status === 'approved' && sellerActive(x)).slice(0, 3).map(gigView) });
}));
app.get('/api/sellers', publicCache, (req, res) => {
  const q = clean(req.query.q, 120).toLowerCase();
  let list = db.users.filter(u => u.role === 'seller' && u.status === 'active').map(slimSeller);
  if (q) list = list.filter(u => (u.name + ' ' + u.headline + ' ' + u.skills.join(' ')).toLowerCase().includes(q));
  list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  res.json({ sellers: list });
});
app.get('/api/sellers/:id', (req, res) => {
  const u = byId('users', req.params.id);
  if (!u || u.role !== 'seller' || u.status !== 'active') return err(res, 404, 'Seller not found.');
  res.json({ seller: publicUser(u),
    gigs: db.gigs.filter(g => g.ownerId === u.id && g.status === 'approved').map(gigView),
    reviews: db.reviews.filter(r => r.sellerId === u.id).slice().reverse() });
});

/* ---------------- auth & profile ---------------- */
app.get('/api/auth/challenge', rateLimit(120, 15 * 60 * 1000), wrap(async (req, res) => {
  if (captchaEnabled()) return res.json({ captcha: 'turnstile' });
  const nonce = crypto.randomBytes(16).toString('hex');
  const exp = Date.now() + 5 * 60 * 1000;
  if (pool) {
    await pool.query('INSERT INTO worknest_challenges (nonce, expires_at) VALUES ($1, to_timestamp($2 / 1000.0))', [nonce, exp]);
    if (Math.random() < 0.05) pool.query('DELETE FROM worknest_challenges WHERE expires_at <= now()').catch(() => {});
  } else powMemory.set(nonce, exp);
  res.json({ captcha: 'proof-of-work', nonce, exp, difficulty: POW_DIFFICULTY, sig: powSig(nonce, exp) });
}));
app.post('/api/auth/register', rateLimit(10,15*60*1000), wrap(async (req, res) => {
  if (!(await verifyCaptcha(req))) return err(res, 400, 'Please complete the captcha check and try again.');
  const name = clean(req.body.name, 80), email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || ''), role = clean(req.body.role, 20);
  if (name.length < 2) return err(res, 400, 'Please enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, 'Please enter a valid email address.');
  if (password.length < 8 || password.length > 128) return err(res, 400, 'Password must be 8–128 characters.');
  if (!['buyer', 'seller'].includes(role)) return err(res, 400, 'Choose whether you are joining as a Buyer or a Seller.');
  if (supabaseAuthOn()) {
    const { ok, data } = await supaAuth('/signup', { body: { email, password, data: { name, role } } });
    if (!ok) return err(res, data.status === 422 ? 409 : 400, data.msg || data.message || 'Could not create account. If you already registered, please sign in.');
    const supaUser = data.user || data;
    const u = await syncSupabaseProfile({ ...supaUser, email, user_metadata: { name, role } }, { name, email, role, headline: req.body.headline, bio: req.body.bio, skills: req.body.skills, location: req.body.location });
    if (!data.access_token) return res.status(202).json({ needsEmailConfirmation: true, message: 'Account created. Please confirm your email, then sign in.', user: publicUser(u, true) });
    void sendEmail(email, 'Welcome to WorkNest', 'Hi ' + name + ',\n\nYour WorkNest ' + role + ' account is ready. Open WorkNest: ' + SITE_URL + '/#/dashboard');
    setAuthCookies(req, res, data.access_token, data.refresh_token);
    return res.status(201).json({ user: publicUser(u, true), authMode: 'supabase' });
  }
  if (db.users.some(u => u.email === email)) return err(res, 409, 'An account with this email already exists. Please sign in.');
  const u = { id: id(), name, email, role, status: 'active',
    headline: clean(req.body.headline, 120), bio: clean(req.body.bio, 1200),
    skills: Array.isArray(req.body.skills) ? req.body.skills.map(s => clean(s, 40)).filter(Boolean).slice(0, 15) : [],
    languages: ['English'], location: clean(req.body.location, 80),
    responseTime: 'within a day', sellerLevel: role === 'seller' ? 'New Seller' : '',
    portfolio: [], avatarHue: Math.floor(Math.random() * 360),
    password: hashPassword(password), createdAt: now() };
  db.users.push(u); await persist('users', u);
  void sendEmail(email, 'Welcome to WorkNest', 'Hi ' + name + ',\n\nYour WorkNest ' + role + ' account is ready. Open WorkNest: ' + SITE_URL + '/#/dashboard');
  setAuthCookies(req, res, signToken(u));
  res.status(201).json({ user: publicUser(u, true), authMode: 'local' });
}));
app.post('/api/auth/login', rateLimit(15,15*60*1000), wrap(async (req, res) => {
  if (!(await verifyCaptcha(req))) return err(res, 400, 'Please complete the captcha check and try again.');
  const email = clean(req.body.email, 160).toLowerCase();
  const pw = String(req.body.password || '').slice(0,128);
  const local = db.users.find(x => x.email === email);
  const isAdminLogin = local && local.role === 'admin';
  if (supabaseAuthOn() && !isAdminLogin) {
    const { ok, data } = await supaAuth('/token?grant_type=password', { body: { email, password: pw } });
    if (ok && data.access_token) {
      const u = await syncSupabaseProfile(data.user);
      if (u.status === 'suspended') return err(res, 403, 'This account has been suspended. Contact support.');
      const factor = (data.user.factors || []).find(f => f.factor_type === 'totp' && f.status === 'verified');
      if (factor && decodeJwtPayload(data.access_token).aal !== 'aal2') {
        const ch = await supaAuth('/factors/' + factor.id + '/challenge', { token: data.access_token, body: {} });
        if (ch.ok && ch.data.id) return res.json({ mfaRequired: true, factorId: factor.id, challengeId: ch.data.id, token: data.access_token });
        return err(res, 500, 'Two-factor check could not start. Please try again.');
      }
      setAuthCookies(req, res, data.access_token, data.refresh_token);
      return res.json({ user: publicUser(u, true), authMode: 'supabase' });
    }
    // migrate a pre-Supabase local account after proving the old password
    if (local && local.password && verifyPassword(pw, local.password)) {
      const role = ['buyer','seller'].includes(local.role) ? local.role : 'buyer';
      await supaAuth('/signup', { body: { email, password: pw, data: { name: local.name, role } } });
      const retry = await supaAuth('/token?grant_type=password', { body: { email, password: pw } });
      if (retry.ok && retry.data.access_token) {
        const u = await syncSupabaseProfile(retry.data.user, { name: local.name, email, role });
        setAuthCookies(req, res, retry.data.access_token, retry.data.refresh_token);
        return res.json({ user: publicUser(u, true), authMode: 'supabase' });
      }
      return err(res, 401, 'Please confirm your email, then sign in again.');
    }
    return err(res, 401, 'Incorrect email or password.');
  }
  if (!local) { verifyPassword(pw, hashPassword('dummy')); return err(res, 401, 'Incorrect email or password.'); }
  if (!verifyPassword(pw, local.password)) return err(res, 401, 'Incorrect email or password.');
  if (local.status === 'suspended') return err(res, 403, 'This account has been suspended. Contact support.');
  setAuthCookies(req, res, signToken(local));
  res.json({ user: publicUser(local, true), authMode: 'local' });
}));
app.post('/api/auth/refresh', rateLimit(30,15*60*1000), wrap(async (req, res) => {
  if (!supabaseAuthOn()) return err(res, 400, 'Refresh is only available with Supabase Auth.');
  const refreshToken = clean(req.body.refreshToken, 500) || parseCookies(req).wn_refresh || '';
  const { ok, data } = await supaAuth('/token?grant_type=refresh_token', { body: { refresh_token: refreshToken } });
  if (!ok || !data.access_token) { clearAuthCookies(req, res); return err(res, 401, 'Session expired. Please sign in again.'); }
  const u = await syncSupabaseProfile(data.user);
  setAuthCookies(req, res, data.access_token, data.refresh_token);
  res.json({ user: publicUser(u, true) });
}));
app.post('/api/auth/logout', wrap(async (req, res) => {
  const raw = requestToken(req);
  if (supabaseAuthOn() && raw.split('.').length === 3) { supaTokenCache.delete(raw); await supaAuth('/logout', { token: raw }).catch(() => {}); }
  clearAuthCookies(req, res);
  res.json({ ok: true });
}));
app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user, true) }));
app.patch('/api/profile', auth, wrap(async (req, res) => {
  const u = req.user;
  const patch = {};
  if (req.body.name != null) { const n = clean(req.body.name, 80); if (n.length < 2) return err(res, 400, 'Name is too short.'); patch.name = n; }
  ['headline', 'bio', 'location', 'responseTime'].forEach(f => { if (req.body[f] != null) patch[f] = clean(req.body[f], f === 'bio' ? 1500 : 140); });
  if (hasContactInfo(patch.headline != null ? patch.headline : u.headline, patch.bio != null ? patch.bio : u.bio))
    return err(res, 400, 'Please remove email, phone or social handles from your profile — keep contact inside WorkNest.');
  if (Array.isArray(req.body.skills)) patch.skills = req.body.skills.map(x => clean(x, 40)).filter(Boolean).slice(0, 15);
  if (Array.isArray(req.body.languages)) patch.languages = req.body.languages.map(x => clean(x, 40)).filter(Boolean).slice(0, 8);
  if (typeof req.body.online === 'boolean') { patch.online = req.body.online; patch.lastActiveAt = now(); }
  if (Array.isArray(req.body.portfolio)) patch.portfolio = req.body.portfolio.slice(0, 12).map(p => ({ title: clean(p.title, 90), category: CATEGORIES.includes(p.category) ? p.category : 'Development', imageUrl: mediaUrl(p.imageUrl), description: clean(p.description, 300) })).filter(p => p.title);
  if (req.body.avatarUrl != null) patch.avatarUrl = mediaUrl(req.body.avatarUrl);
  if (req.body.coverUrl != null) patch.coverUrl = mediaUrl(req.body.coverUrl);
  if (req.body.videoUrl != null) patch.videoUrl = mediaUrl(req.body.videoUrl);
  if (req.body.education != null) patch.education = clean(req.body.education, 200);
  if (Array.isArray(req.body.certifications)) patch.certifications = req.body.certifications.map(x => clean(x, 120)).filter(Boolean).slice(0, 10);
  if (typeof req.body.emailNotifications === 'boolean') patch.emailNotifications = req.body.emailNotifications;
  if (typeof req.body.vacationMode === 'boolean') { patch.vacationMode = req.body.vacationMode; if (patch.vacationMode) patch.online = false; }
  Object.assign(u, patch); // mutate only after every validation passed
  await persist('users', u);
  res.json({ user: publicUser(u, true) });
}));

app.post('/api/auth/change-password', auth, rateLimit(10,15*60*1000), wrap(async (req, res) => {
  const current = String(req.body.currentPassword || ''), nextPw = String(req.body.newPassword || '');
  if (nextPw.length < 8 || nextPw.length > 128) return err(res, 400, 'New password must be 8–128 characters.');
  if (current === nextPw) return err(res, 400, 'New password must be different from the current one.');
  const raw = requestToken(req);
  if (supabaseAuthOn() && raw.split('.').length === 3) {
    const check = await supaAuth('/token?grant_type=password', { body: { email: req.user.email, password: current } });
    if (!check.ok) return err(res, 401, 'Current password is incorrect.');
    const upd = await supaAuth('/user', { method: 'PUT', token: raw, body: { password: nextPw } });
    if (!upd.ok) return err(res, 400, upd.data.msg || upd.data.message || 'Could not change password.');
    await supaAuth('/logout?scope=others', { token: raw }).catch(() => {}); // revoke other sessions
    return res.json({ ok: true });
  }
  if (!req.user.password || !verifyPassword(current, req.user.password)) return err(res, 401, 'Current password is incorrect.');
  req.user.password = hashPassword(nextPw); await persist('users', req.user);
  res.json({ ok: true });
}));

/* ---------------- two-factor authentication (Supabase TOTP) ---------------- */
const bearer = req => requestToken(req);
app.get('/api/auth/mfa', auth, wrap(async (req, res) => {
  if (!supabaseAuthOn()) return res.json({ available: false, enabled: false, reason: 'Two-factor needs Supabase Auth.' });
  const { ok, data } = await supaAuth('/user', { method: 'GET', token: bearer(req) });
  if (!ok) return res.json({ available: false, enabled: false, reason: 'Sign in again to manage two-factor authentication.' });
  const factors = (data.factors || []).filter(f => f.factor_type === 'totp');
  res.json({ available: true, enabled: factors.some(f => f.status === 'verified'),
    factors: factors.map(f => ({ id: f.id, status: f.status, friendlyName: f.friendly_name || 'Authenticator app' })) });
}));
app.post('/api/auth/mfa/enroll', auth, rateLimit(10, 15 * 60 * 1000), wrap(async (req, res) => {
  if (!supabaseAuthOn()) return err(res, 400, 'Two-factor needs Supabase Auth.');
  const { ok, data } = await supaAuth('/factors', { token: bearer(req),
    body: { factor_type: 'totp', friendly_name: 'WorkNest authenticator', issuer: 'WorkNest' } });
  if (!ok || !data.id) return err(res, 400, data.msg || data.message || 'Could not start two-factor setup. Sign in again and retry.');
  res.status(201).json({ factorId: data.id, secret: data.totp && data.totp.secret, uri: data.totp && data.totp.uri });
}));
app.post('/api/auth/mfa/verify', rateLimit(15, 15 * 60 * 1000), wrap(async (req, res) => {
  if (!supabaseAuthOn()) return err(res, 400, 'Two-factor needs Supabase Auth.');
  const token = bearer(req);
  const factorId = clean(req.body.factorId, 80), code = clean(req.body.code, 12);
  let challengeId = clean(req.body.challengeId, 80);
  if (!token || !factorId || !/^\d{6}$/.test(code)) return err(res, 400, 'Enter the 6-digit code from your authenticator app.');
  if (!challengeId) {
    const ch = await supaAuth('/factors/' + factorId + '/challenge', { token, body: {} });
    if (!ch.ok || !ch.data.id) return err(res, 400, 'Two-factor challenge expired. Please try again.');
    challengeId = ch.data.id;
  }
  const { ok, data } = await supaAuth('/factors/' + factorId + '/verify', { token, body: { challenge_id: challengeId, code } });
  if (!ok || !data.access_token) return err(res, 401, 'That code is not correct or has expired. Check your authenticator app and try again.');
  supaTokenCache.delete(token);
  const u = await syncSupabaseProfile(data.user);
  if (u.status === 'suspended') return err(res, 403, 'This account has been suspended. Contact support.');
  setAuthCookies(req, res, data.access_token, data.refresh_token);
  res.json({ user: publicUser(u, true), authMode: 'supabase' });
}));
app.delete('/api/auth/mfa/:factorId', auth, rateLimit(10, 15 * 60 * 1000), wrap(async (req, res) => {
  if (!supabaseAuthOn()) return err(res, 400, 'Two-factor needs Supabase Auth.');
  const { ok, data } = await supaAuth('/factors/' + clean(req.params.factorId, 80), { method: 'DELETE', token: bearer(req) });
  if (!ok) return err(res, 400, data.msg || data.message || 'Could not turn off two-factor. You may need to sign in with your code first.');
  res.json({ ok: true });
}));

/* ---------------- uploads (profile / gig / video / attachments) ----------------
   Files are validated by magic bytes and served from /api/media/:id.
   Storage order: Supabase Storage bucket (when SUPABASE_SERVICE_ROLE_KEY
   is set server-side) -> Postgres JSONB -> memory (local demo).
   Images are compressed in the browser before upload. Limits:
   image 3MB, video 8MB, document 5MB. */
const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'worknest-media';
let bucketReady = null;
async function storageFetch(pathname, opts = {}) {
  return fetch(SUPABASE_URL + '/storage/v1' + pathname, {
    ...opts,
    headers: { Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY,
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, ...(opts.headers || {}) },
    signal: AbortSignal.timeout(30000),
  });
}
async function ensureStorageBucket() {
  if (!bucketReady) bucketReady = (async () => {
    const res = await storageFetch('/bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: STORAGE_BUCKET, name: STORAGE_BUCKET, public: false, file_size_limit: 8388608 }) });
    if (!res.ok && res.status !== 409) throw new Error('bucket create failed: ' + res.status);
  })().catch(e => { bucketReady = null; throw e; });
  return bucketReady;
}
async function uploadToStorage(record, buf) {
  await ensureStorageBucket();
  const objectPath = record.ownerId + '/' + record.id + '.' + record.name.split('.').pop().replace(/[^a-z0-9]/gi, '').slice(0, 8);
  const res = await storageFetch('/object/' + STORAGE_BUCKET + '/' + objectPath, {
    method: 'POST', headers: { 'Content-Type': record.mime, 'x-upsert': 'false' }, body: buf });
  if (!res.ok) throw new Error('storage upload failed: ' + res.status);
  return objectPath;
}
const memoryMedia = new Map();
const UPLOAD_KINDS = {
  image: { mimes: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }, max: 3 * 1024 * 1024 },
  video: { mimes: { 'video/mp4': 'mp4', 'video/webm': 'webm' }, max: 8 * 1024 * 1024 },
  document: { mimes: { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }, max: 5 * 1024 * 1024 },
};
function sniffMime(buf) {
  if (buf.length > 12 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 3) === 'GIF') return 'image/gif';
  if (buf.length > 12 && buf.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
  if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
  if (buf.length > 5 && buf.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  return '';
}
/* Structural validation beyond magic bytes: truncated/corrupt files and
   renamed files are rejected. */
const CRC_TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function validateFileStructure(buf, mime) {
  try {
    if (mime === 'image/png') {
      let off = 8, first = true;
      while (off + 12 <= buf.length) {
        const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
        if (off + 12 + len > buf.length) return false;
        if (type === 'IHDR' && crc32(buf.subarray(off + 4, off + 8 + len)) !== buf.readUInt32BE(off + 8 + len)) return false;
        if (first && (type !== 'IHDR' || len !== 13)) return false;
        first = false; off += 12 + len;
        if (type === 'IEND') return len === 0 && off === buf.length;
      }
      return false;
    }
    if (mime === 'image/jpeg') {
      if (buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) return false;
      let off = 2, sawSof = false;
      while (off + 4 <= buf.length) {
        if (buf[off] !== 0xff) return false;
        const marker = buf[off + 1];
        if (marker === 0xda) return sawSof; // SOS: entropy data follows, EOI checked above
        if (marker === 0xd9) return sawSof;
        const len = buf.readUInt16BE(off + 2);
        if (len < 2 || off + 2 + len > buf.length) return false;
        if ([0xc0, 0xc1, 0xc2].includes(marker)) sawSof = true;
        off += 2 + len;
      }
      return false;
    }
    if (mime === 'image/webp') {
      if (buf.readUInt32LE(4) !== buf.length - 8) return false;
      const chunk = buf.toString('ascii', 12, 16);
      return ['VP8 ', 'VP8L', 'VP8X'].includes(chunk) && 20 + buf.readUInt32LE(16) <= buf.length;
    }
    if (mime === 'image/gif') {
      return /^GIF8[79]a$/.test(buf.toString('ascii', 0, 6)) && buf.readUInt16LE(6) > 0 &&
        buf.readUInt16LE(8) > 0 && buf[buf.length - 1] === 0x3b;
    }
    if (mime === 'application/pdf') {
      const tail = buf.subarray(Math.max(0, buf.length - 2048)).toString('latin1');
      return tail.includes('%%EOF') && tail.includes('startxref');
    }
    if (mime === 'video/mp4') {
      let off = 0, sawMoov = false, sawMdat = false, first = true;
      while (off + 8 <= buf.length) {
        let size = buf.readUInt32BE(off);
        const type = buf.toString('ascii', off + 4, off + 8);
        if (size === 1) { if (off + 16 > buf.length) return false; size = Number(buf.readBigUInt64BE(off + 8)); }
        else if (size === 0) size = buf.length - off;
        if (size < 8 || off + size > buf.length) return false;
        if (first && type !== 'ftyp') return false;
        first = false;
        if (type === 'moov') sawMoov = true;
        if (type === 'mdat') sawMdat = true;
        off += size;
      }
      return off === buf.length && sawMoov && sawMdat;
    }
    if (mime === 'video/webm') {
      const head = buf.subarray(0, Math.min(buf.length, 4096));
      return head.includes(Buffer.from('webm')) && buf.includes(Buffer.from([0x18, 0x53, 0x80, 0x67]));
    }
    return false;
  } catch { return false; }
}
app.post('/api/uploads', auth, rateLimit(60, 15 * 60 * 1000), wrap(async (req, res) => {
  const kind = clean(req.body.kind, 20);
  const spec = UPLOAD_KINDS[kind];
  if (!spec) return err(res, 400, 'Upload kind must be image, video or document.');
  const m = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.dataUrl || ''));
  if (!m || m[2].length % 4 !== 0) return err(res, 400, 'Please choose a file to upload.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.toString('base64') !== m[2]) return err(res, 400, 'That file upload was corrupted. Please try again.');
  if (!buf.length) return err(res, 400, 'That file appears to be empty.');
  if (buf.length > spec.max) return err(res, 413, `File is too large. ${kind === 'video' ? 'Videos' : kind === 'image' ? 'Images' : 'Documents'} can be up to ${Math.round(spec.max / 1048576)}MB.`);
  const mime = sniffMime(buf);
  if (!mime || !spec.mimes[mime])
    return err(res, 400, kind === 'video' ? 'Please upload an MP4 or WebM video.' : kind === 'image' ? 'Please upload a PNG, JPG, WebP or GIF image.' : 'Please upload a PDF or image file.');
  const declared = m[1].toLowerCase().replace('image/jpg', 'image/jpeg');
  if (Object.values(UPLOAD_KINDS).some(k => k.mimes[declared]) && declared !== mime)
    return err(res, 400, 'That file does not match its type. Please upload the original file.');
  if (!validateFileStructure(buf, mime))
    return err(res, 400, 'That file appears incomplete or corrupted. Please export it again and re-upload.');
  const safeBase = (clean(req.body.name, 100).replace(/[\\/]/g, '').replace(/\.[a-z0-9]+$/i, '') || 'upload').slice(0, 80);
  const record = { id: id(), ownerId: req.user.id, kind, mime,
    visibility: (kind === 'document' || req.body.visibility === 'private') ? 'private' : 'public',
    name: safeBase + '.' + spec.mimes[mime],
    size: buf.length, createdAt: now() };
  let storedIn = pool ? 'postgres' : 'memory';
  if (storageMode() === 'supabase-storage') {
    try { record.storagePath = await uploadToStorage(record, buf); record.storageBucket = STORAGE_BUCKET; storedIn = 'supabase-storage'; }
    catch (e) { console.error('Supabase Storage upload failed, falling back to database:', e.message); }
  }
  if (!record.storagePath) record.data = buf.toString('base64');
  if (pool) await persist('media', record); else memoryMedia.set(record.id, record);
  res.status(201).json({ url: '/api/media/' + record.id, name: record.name, size: record.size, mime, storedIn, visibility: record.visibility });
}));
/* Private files (chat/milestone attachments, documents) need either a
   short-lived signed link handed only to conversation participants, or
   an authenticated owner/participant/admin session. Public profile/gig
   media stays public. */
function mediaToken(mid) {
  const exp = Date.now() + 24 * 3600 * 1000;
  return exp + '.' + crypto.createHmac('sha256', SECRET).update('media:' + mid + ':' + exp).digest('base64url');
}
function validMediaToken(mid, token) {
  const [exp, sig] = String(token || '').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expect = crypto.createHmac('sha256', SECRET).update('media:' + mid + ':' + exp).digest('base64url');
  return sig.length === expect.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect));
}
const signedAttachment = record => {
  if (!record || !record.attachmentUrl) return record;
  const mid = record.attachmentUrl.split('/').pop();
  return { ...record, attachmentUrl: record.attachmentUrl + '?t=' + mediaToken(mid) };
};
const messageView = m => signedAttachment(m);
const milestoneView = m => signedAttachment(m);
async function canAccessPrivateMedia(req, record) {
  if (validMediaToken(record.id, req.query.t)) return true;
  const viewer = await optionalViewer(req);
  if (!viewer) return false;
  if (viewer.id === record.ownerId || viewer.role === 'admin') return true;
  const url = '/api/media/' + record.id;
  for (const m of db.messages) {
    if (m.attachmentUrl !== url) continue;
    const c = m.contractId && byId('contracts', m.contractId);
    if (c && (c.buyerId === viewer.id || c.sellerId === viewer.id)) return true;
    const p = m.proposalId && byId('proposals', m.proposalId);
    if (p && (p.buyerId === viewer.id || p.sellerId === viewer.id)) return true;
  }
  for (const m of db.milestones) {
    if (m.attachmentUrl !== url) continue;
    const c = byId('contracts', m.contractId);
    if (c && (c.buyerId === viewer.id || c.sellerId === viewer.id)) return true;
  }
  return false;
}
app.get('/api/media/:id', wrap(async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return err(res, 404, 'File not found.');
  let record = memoryMedia.get(req.params.id);
  if (!record && pool) {
    const r = await pool.query('SELECT data FROM worknest_media WHERE id = $1', [req.params.id]);
    record = r.rows[0] && r.rows[0].data;
  }
  if (!record) return err(res, 404, 'File not found.');
  const isPrivate = record.visibility === 'private' || record.kind === 'document';
  if (isPrivate && !(await canAccessPrivateMedia(req, record)))
    return err(res, 403, 'This file is private. Sign in as a participant to view it.');
  if (record.storagePath && storageMode() === 'supabase-storage') {
    // Private bucket: hand out a short-lived signed URL so video range
    // requests are served by Supabase Storage, not this function.
    const sign = await storageFetch('/object/sign/' + (record.storageBucket || STORAGE_BUCKET) + '/' + record.storagePath,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: isPrivate ? 600 : 3600 }) });
    const signed = await sign.json().catch(() => ({}));
    if (sign.ok && signed.signedURL) return res.redirect(302, SUPABASE_URL + '/storage/v1' + signed.signedURL);
    console.error('Storage signed URL failed', sign.status);
    return err(res, 502, 'File is temporarily unavailable. Please try again.');
  }
  if (!record.data) return err(res, 404, 'File not found.');
  const buf = Buffer.from(record.data, 'base64');
  res.set({ 'Content-Type': record.mime, 'Content-Length': buf.length,
    'Cache-Control': isPrivate ? 'private, max-age=3600' : 'public, max-age=31536000, immutable',
    'Content-Disposition': (record.kind === 'document' ? 'attachment' : 'inline') + '; filename="' + String(record.name || 'file').replace(/["\r\n]/g, '') + '"' });
  res.send(buf);
}));

/* ---------------- account mode switch (buyer <-> seller) ---------------- */
app.post('/api/profile/switch-role', auth, wrap(async (req, res) => {
  const u = req.user;
  if (u.role === 'admin') return err(res, 403, 'Admin accounts cannot switch mode.');
  const role = clean(req.body.role, 20);
  if (!['buyer', 'seller'].includes(role)) return err(res, 400, 'Choose buyer or seller mode.');
  if (role === u.role) return res.json({ user: publicUser(u, true) });
  u.role = role;
  if (role === 'seller') {
    if (!u.sellerLevel) u.sellerLevel = 'New Seller';
    if (u.online == null) u.online = true;
    if (!Array.isArray(u.skills)) u.skills = [];
    if (!Array.isArray(u.portfolio)) u.portfolio = [];
  }
  await persist('users', u);
  if (!supabaseAuthOn()) setAuthCookies(req, res, signToken(u)); // local token carries the role
  res.json({ user: publicUser(u, true) });
}));

/* ---------------- forgot / reset password ---------------- */
app.post('/api/auth/forgot-password', rateLimit(5, 15 * 60 * 1000), wrap(async (req, res) => {
  if (!(await verifyCaptcha(req))) return err(res, 400, 'Please complete the captcha check and try again.');
  const email = clean(req.body.email, 160).toLowerCase();
  const generic = { ok: true, message: 'If an account exists for that email, a password reset link is on its way. Check your inbox and spam folder.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, 'Please enter a valid email address.');
  if (supabaseAuthOn()) {
    await supaAuth('/recover', { body: { email } }).catch(() => {});
    return res.json(generic);
  }
  const u = db.users.find(x => x.email === email && x.role !== 'admin');
  if (u) {
    const raw = crypto.randomBytes(32).toString('hex');
    u.resetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    u.resetExpiresAt = Date.now() + 60 * 60 * 1000;
    await persist('users', u);
    if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') generic.devResetToken = raw;
  }
  res.json(generic);
}));
app.post('/api/auth/reset-password', rateLimit(10, 15 * 60 * 1000), wrap(async (req, res) => {
  const nextPw = String(req.body.newPassword || '');
  if (nextPw.length < 8 || nextPw.length > 128) return err(res, 400, 'New password must be 8–128 characters.');
  const accessToken = clean(req.body.accessToken, 2000);
  if (supabaseAuthOn() && accessToken) {
    const upd = await supaAuth('/user', { method: 'PUT', token: accessToken, body: { password: nextPw } });
    if (!upd.ok) return err(res, 400, 'This reset link is invalid or has expired. Request a new one.');
    return res.json({ ok: true });
  }
  const raw = clean(req.body.token, 200);
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  const u = db.users.find(x => x.resetTokenHash === hash && x.resetExpiresAt > Date.now());
  if (!u) return err(res, 400, 'This reset link is invalid or has expired. Request a new one.');
  u.password = hashPassword(nextPw); u.resetTokenHash = ''; u.resetExpiresAt = 0;
  await persist('users', u);
  res.json({ ok: true });
}));

/* ---------------- gigs CRUD (seller) ---------------- */
function validateGig(body) {
  const title = clean(body.title, 140), category = clean(body.category, 60);
  const description = clean(body.description, 4000);
  if (title.length < 12) return { error: 'Gig title must be at least 12 characters — describe what you will deliver.' };
  if (!CATEGORIES.includes(category)) return { error: 'Please choose a valid category.' };
  if (description.length < 120) return { error: 'Description must be at least 120 characters — explain deliverables, process and what buyers get.' };
  if (hasContactInfo(title, description, body.requirements)) return { error: 'Please remove email, phone, WhatsApp/Telegram or social links from the gig — keep contact inside WorkNest.' };
  const raw = Array.isArray(body.packages) ? body.packages : [];
  if (raw.length !== 3) return { error: 'Please complete all three packages: Basic, Standard and Premium.' };
  const names = ['Basic', 'Standard', 'Premium'];
  const packages = [];
  for (let i = 0; i < 3; i++) {
    const p = raw[i] || {};
    const price = num(p.price, 5, 100000), days = num(p.deliveryDays, 1, 90), rev = num(p.revisions, 0, 99);
    if (price == null || days == null || rev == null) return { error: `${names[i]} package needs a price (min $5), delivery days and revisions.` };
    const features = (Array.isArray(p.features) ? p.features : []).map(f => clean(f, 90)).filter(Boolean).slice(0, 8);
    if (!features.length) return { error: `${names[i]} package needs at least one included feature.` };
    packages.push({ name: names[i], title: clean(p.title, 60) || names[i], price: Math.round(price), deliveryDays: Math.round(days), revisions: Math.round(rev), features });
  }
  if (!(packages[0].price <= packages[1].price && packages[1].price <= packages[2].price))
    return { error: 'Package prices should increase from Basic to Premium.' };
  const tagsIn = (Array.isArray(body.tags) ? body.tags : []).map(t => clean(t, 30)).filter(Boolean).slice(0, 8);
  if (!tagsIn.length) return { error: 'Add at least one search tag so buyers can find this gig.' };
  if (clean(body.requirements, 1000).length < 20) return { error: 'Requirements must explain what the buyer should send (at least 20 characters).' };
  return { value: { title, category, subcategory: clean(body.subcategory, 60), description, packages, price: packages[0].price,
    hue: Math.round(num(body.hue, 0, 359) ?? 160), coverStyle: Math.round(num(body.coverStyle, 0, 2) ?? 0),
    tags: (Array.isArray(body.tags) ? body.tags : []).map(t => clean(t, 30)).filter(Boolean).slice(0, 8),
    requirements: clean(body.requirements, 1000) || 'Please share your goals, reference links and deadline.',
    extras:(Array.isArray(body.extras)?body.extras:[]).slice(0,6).map((x,i)=>({id:clean(x.id,40)||'extra-'+i,title:clean(x.title,80),description:clean(x.description,180),price:num(x.price,5,100000)||0,extraDays:Math.round(num(x.extraDays,-7,30)||0)})).filter(x=>x.title&&x.price),
    faqs:(Array.isArray(body.faqs)?body.faqs:[]).slice(0,8).map(x=>({q:clean(x.q,160),a:clean(x.a,600)})).filter(x=>x.q&&x.a),
    imageUrl: mediaUrl(body.imageUrl),
    gallery: (Array.isArray(body.gallery) ? body.gallery : []).map(mediaUrl).filter(Boolean).slice(0, 3),
    videoUrl: mediaUrl(body.videoUrl) } };
}
app.post('/api/gigs', auth, requireRole('seller'), wrap(async (req, res) => {
  const { value, error } = validateGig(req.body || {});
  if (error) return err(res, 400, error);
  const g = { id: id(), ...value, ownerId: req.user.id, status: 'approved',
    orders: 0, views: 0, queue: 0, impressions: 0, clicks: 0, createdAt: now() };
  db.gigs.push(g); await persist('gigs', g);
  res.status(201).json({ gig: gigView(g, true) });
}));
app.patch('/api/gigs/:id', auth, requireRole('seller'), wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  if (g.ownerId !== req.user.id) return err(res, 403, 'You can only edit your own gigs.');
  const { value, error } = validateGig(req.body || {});
  if (error) return err(res, 400, error);
  Object.assign(g, value); await persist('gigs', g);
  res.json({ gig: gigView(g, true) });
}));
app.delete('/api/gigs/:id', auth, wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  if (req.user.role !== 'admin' && g.ownerId !== req.user.id) return err(res, 403, 'You can only delete your own gigs.');
  if (db.contracts.some(c => c.gigId === g.id && c.status === 'active') || db.proposals.some(p => p.gigId === g.id && p.status === 'pending'))
    return err(res, 409, 'This gig has pending orders or an active contract. Pause it instead of deleting.');
  db.gigs = db.gigs.filter(x => x.id !== g.id); await removeRecord('gigs', g.id);
  res.json({ ok: true });
}));
app.patch('/api/gigs/:id/status', auth, requireRole('seller'), wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  if (g.ownerId !== req.user.id) return err(res, 403, 'You can only manage your own gigs.');
  const status = clean(req.body.status, 20);
  if (!['approved', 'paused'].includes(status)) return err(res, 400, 'Status must be approved (live) or paused.');
  if (g.status === 'removed') return err(res, 409, 'This gig was removed by admin and cannot be resumed.');
  g.status = status; await persist('gigs', g);
  res.json({ gig: gigView(g, true) });
}));
app.post('/api/gigs/:id/duplicate', auth, requireRole('seller'), wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  if (g.ownerId !== req.user.id) return err(res, 403, 'You can only duplicate your own gigs.');
  const copy = JSON.parse(JSON.stringify(g));
  copy.id = id(); copy.title = (copy.title + ' (copy)').slice(0, 140); copy.status = 'paused';
  copy.orders = 0; copy.views = 0; copy.queue = 0; copy.impressions = 0; copy.clicks = 0; copy.createdAt = now();
  db.gigs.push(copy); await persist('gigs', copy);
  res.status(201).json({ gig: gigView(copy, true) });
}));
app.post('/api/gigs/:id/report', auth, wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  if (g.ownerId === req.user.id) return err(res, 400, 'You cannot report your own gig.');
  const reason = clean(req.body.reason, 500);
  if (reason.length < 8) return err(res, 400, 'Please briefly describe the problem.');
  if (db.reports.some(r => r.gigId === g.id && r.reporterId === req.user.id && r.status === 'open'))
    return err(res, 409, 'You already reported this gig. Admin will review it.');
  const r = { id: id(), gigId: g.id, gigTitle: g.title, reporterId: req.user.id, reporterName: req.user.name, reason, status: 'open', createdAt: now() };
  db.reports.push(r); await persist('reports', r);
  res.status(201).json({ ok: true });
}));
app.get('/api/my/gigs', auth, requireRole('seller'), (req, res) => {
  const gigs = db.gigs.filter(g => g.ownerId === req.user.id).map(g => {
    const contracts = db.contracts.filter(c => c.gigId === g.id);
    const revenue = db.milestones.filter(m => contracts.some(c => c.id === m.contractId) && m.status === 'released').reduce((a,m)=>a+m.amount,0);
    return { ...gigView(g), revenue, conversion: g.views ? Math.round((g.orders||0) / g.views * 1000) / 10 : 0,
      pendingOrders: db.proposals.filter(p => p.gigId === g.id && p.status === 'pending').length };
  });
  res.json({ gigs, totals: { views: gigs.reduce((a,g)=>a+(g.views||0),0), orders: gigs.reduce((a,g)=>a+(g.orders||0),0),
    revenue: gigs.reduce((a,g)=>a+g.revenue,0), live: gigs.filter(g=>g.status==='approved').length, paused: gigs.filter(g=>g.status==='paused').length } });
});

/* ---------------- favorites ---------------- */
app.get('/api/favorites', auth, (req, res) => {
  const ids = db.favorites.filter(f => f.userId === req.user.id).map(f => f.gigId);
  res.json({ gigs: db.gigs.filter(g => ids.includes(g.id) && g.status === 'approved').map(gigView), ids });
});
app.post('/api/favorites/:gigId', auth, wrap(async (req, res) => {
  const g = byId('gigs', req.params.gigId);
  if (!g) return err(res, 404, 'Gig not found.');
  const existing = db.favorites.find(f => f.userId === req.user.id && f.gigId === g.id);
  if (existing) {
    db.favorites = db.favorites.filter(f => f.id !== existing.id);
    await removeRecord('favorites', existing.id);
    return res.json({ saved: false });
  }
  const f = { id: id(), userId: req.user.id, gigId: g.id, createdAt: now() };
  db.favorites.push(f); await persist('favorites', f);
  res.json({ saved: true });
}));

app.post('/api/follow/:sellerId', auth, wrap(async (req, res) => {
  const seller = byId('users', req.params.sellerId);
  if (!seller || seller.role !== 'seller') return err(res, 404, 'Seller not found.');
  if (seller.id === req.user.id) return err(res, 400, 'You cannot follow yourself.');
  const existing = db.favorites.find(f => f.userId === req.user.id && f.sellerId === seller.id);
  if (existing) { db.favorites = db.favorites.filter(f => f.id !== existing.id); await removeRecord('favorites', existing.id); return res.json({ following: false }); }
  const f = { id: id(), userId: req.user.id, sellerId: seller.id, createdAt: now() };
  db.favorites.push(f); await persist('favorites', f);
  await notify(seller.id, `${req.user.name} started following your profile.`, '#/seller/' + seller.id);
  res.json({ following: true });
}));
app.get('/api/following', auth, (req, res) => {
  const ids = db.favorites.filter(f => f.userId === req.user.id && f.sellerId).map(f => f.sellerId);
  res.json({ sellers: db.users.filter(u => ids.includes(u.id)).map(slimSeller), ids });
});

/* ---------------- buyer requests & custom offers ---------------- */
app.get('/api/requests', publicCache, (req,res)=>res.json({requests:db.requests.filter(r=>r.status==='open').slice().reverse().map(r=>({...r,buyer:publicUser(byId('users',r.buyerId)),offers:db.offers.filter(o=>o.requestId===r.id).length}))}));
app.post('/api/requests', auth, requireRole('buyer'), wrap(async(req,res)=>{
  const title=clean(req.body.title,140),category=clean(req.body.category,60),description=clean(req.body.description,2000);
  const budget=num(req.body.budget,5,100000),deliveryDays=Math.round(num(req.body.deliveryDays,1,90)||7);
  if(title.length<12||!CATEGORIES.includes(category)||description.length<30||budget==null) return err(res,400,'Request needs a clear title, category, description and budget.');
  if(hasContactInfo(title,description)) return err(res,400,'Please remove contact details from the request — keep communication inside WorkNest.');
  const r={id:id(),buyerId:req.user.id,title,category,description,budget,deliveryDays,status:'open',createdAt:now()};
  db.requests.push(r);await persist('requests',r);res.status(201).json({request:r});
}));
app.post('/api/requests/:id/offers', auth, requireRole('seller'), wrap(async(req,res)=>{
  const r=byId('requests',req.params.id); if(!r||r.status!=='open') return err(res,404,'Request not found or closed.');
  const gig=db.gigs.find(g=>g.ownerId===req.user.id&&g.status==='approved'&&g.category===r.category)||db.gigs.find(g=>g.ownerId===req.user.id&&g.status==='approved');
  if(!gig) return err(res,409,'Publish an approved gig before sending custom offers.');
  const message=clean(req.body.message,1500),price=num(req.body.price,5,100000)??r.budget,deliveryDays=Math.round(num(req.body.deliveryDays,1,90)||r.deliveryDays);
  if(message.length<20) return err(res,400,'Explain your custom offer in at least 20 characters.');
  if(hasContactInfo(message)) return err(res,400,'Please remove contact details from your offer.');
  if(db.offers.some(o=>o.requestId===r.id&&o.sellerId===req.user.id&&o.status==='pending')) return err(res,409,'You already sent an offer for this request.');
  const o={id:id(),requestId:r.id,sellerId:req.user.id,gigId:gig.id,message,price,deliveryDays,status:'pending',createdAt:now()};
  db.offers.push(o);await persist('offers',o);await notify(r.buyerId,`Custom offer from ${req.user.name} for "${r.title}" ($${price})`,'#/requests');
  res.status(201).json({offer:o});
}));
app.get('/api/requests/:id/offers', auth, (req,res)=>{
  const r=byId('requests',req.params.id); if(!r) return err(res,404,'Request not found.');
  const list=db.offers.filter(o=>o.requestId===r.id&&(r.buyerId===req.user.id||o.sellerId===req.user.id)).map(o=>({...o,seller:publicUser(byId('users',o.sellerId))}));
  res.json({offers:list});
});

app.post('/api/requests/:id/offers/:offerId/accept', auth, requireRole('buyer'), wrap(async (req, res) => {
  const r = byId('requests', req.params.id), o = byId('offers', req.params.offerId);
  if (!r || !o || o.requestId !== r.id) return err(res, 404, 'Offer not found.');
  if (r.buyerId !== req.user.id) return err(res, 403, 'Only the buyer who posted this request can accept an offer.');
  if (r.status !== 'open' || o.status !== 'pending') return err(res, 409, 'This request or offer is no longer open.');
  const gig = byId('gigs', o.gigId);
  r.status = 'closed'; await persist('requests', r);
  for (const x of db.offers.filter(x => x.requestId === r.id)) { x.status = x.id === o.id ? 'accepted' : 'declined'; await persist('offers', x); }
  const contract = { id: id(), proposalId: null, offerId: o.id, gigId: o.gigId, gigTitle: gig ? gig.title : r.title,
    buyerId: r.buyerId, sellerId: o.sellerId, packageName: 'Custom offer', amount: o.price,
    deliveryDays: o.deliveryDays, status: 'active', createdAt: now() };
  db.contracts.push(contract); await persist('contracts', contract);
  const milestone = { id: id(), contractId: contract.id, title: 'Project delivery', amount: o.price,
    dueDate: new Date(Date.now() + o.deliveryDays * 864e5).toISOString().slice(0, 10),
    status: 'pending', submissionNote: '', revisionNote: '', createdAt: now() };
  db.milestones.push(milestone); await persist('milestones', milestone);
  await notify(o.sellerId, `Your custom offer was accepted for "${r.title}". Contract is now active.`, '#/contract/' + contract.id);
  res.status(201).json({ contract: contractView(contract) });
}));
/* ---------------- proposals & contracts ---------------- */
app.post('/api/proposals', auth, requireRole('buyer'), wrap(async (req, res) => {
  const g = byId('gigs', clean(req.body.gigId, 80));
  if (!g || g.status !== 'approved') return err(res, 404, 'Gig not found or no longer available.');
  const pkg = g.packages.find(p => p.name === clean(req.body.packageName, 20)) || g.packages[0];
  const message = clean(req.body.message, 2000);
  if (message.length < 20) return err(res, 400, 'Tell the seller about your project (at least 20 characters).');
  if (!sellerActive(g)) return err(res, 404, 'Gig not found or no longer available.');
  if (hasContactInfo(message)) return err(res, 400, 'Please remove email, phone or social handles — chat inside WorkNest after ordering.');
  if (db.proposals.some(p => p.buyerId === req.user.id && p.gigId === g.id && p.status === 'pending'))
    return err(res, 409, 'You already have a pending order request for this gig. Track it in My Orders.');
  const chosenExtras=(Array.isArray(req.body.extraIds)?req.body.extraIds:[]).map(xid=>(g.extras||[]).find(x=>x.id===xid)).filter(Boolean);
  const extrasTotal=chosenExtras.reduce((a,x)=>a+x.price,0);
  const budget = pkg.price + extrasTotal; // server-priced: buyers cannot underpay a package
  const p = { id: id(), gigId: g.id, gigTitle: g.title, buyerId: req.user.id, sellerId: g.ownerId,
    packageName: pkg.name, extras: chosenExtras, extrasTotal, budget, deliveryDays: Math.max(1, pkg.deliveryDays + chosenExtras.reduce((a,x)=>a+(x.extraDays||0),0)),
    message, status: 'pending', createdAt: now() };
  db.proposals.push(p); await persist('proposals', p);
  await notify(g.ownerId, `New order request from ${req.user.name}: "${g.title}" ($${budget})`, '#/dashboard');
  res.status(201).json({ proposal: p });
}));
app.get('/api/proposals', auth, (req, res) => {
  const mine = db.proposals.filter(p => p.buyerId === req.user.id || p.sellerId === req.user.id)
    .slice().reverse()
    .map(p => ({ ...p, buyer: publicUser(byId('users', p.buyerId)), seller: publicUser(byId('users', p.sellerId)) }));
  res.json({ proposals: mine });
});
app.patch('/api/proposals/:id', auth, wrap(async (req, res) => {
  const p = byId('proposals', req.params.id);
  if (!p) return err(res, 404, 'Proposal not found.');
  const action = clean(req.body.action, 20);
  if (p.status !== 'pending') return err(res, 409, `This proposal is already ${p.status}.`);
  if (action === 'accept') {
    if (req.user.id !== p.sellerId) return err(res, 403, 'Only the seller can accept this proposal.');
    p.status = 'accepted'; await persist('proposals', p);
    const contract = { id: id(), proposalId: p.id, gigId: p.gigId, gigTitle: p.gigTitle,
      buyerId: p.buyerId, sellerId: p.sellerId, packageName: p.packageName,
      amount: p.budget, deliveryDays: p.deliveryDays, status: 'active', createdAt: now() };
    db.contracts.push(contract); await persist('contracts', contract);
    const milestone = { id: id(), contractId: contract.id, title: 'Project delivery', amount: p.budget,
      dueDate: new Date(Date.now() + p.deliveryDays * 864e5).toISOString().slice(0, 10),
      status: 'pending', submissionNote: '', revisionNote: '', createdAt: now() };
    db.milestones.push(milestone); await persist('milestones', milestone);
    const g = byId('gigs', p.gigId); if (g) { g.orders = (g.orders || 0) + 1; await persist('gigs', g); }
    await notify(p.buyerId, `Your order was accepted: "${p.gigTitle}". Contract is now active.`, '#/contract/' + contract.id);
    return res.json({ proposal: p, contract });
  }
  if (action === 'decline') {
    if (req.user.id !== p.sellerId) return err(res, 403, 'Only the seller can decline this proposal.');
    p.status = 'declined'; await persist('proposals', p);
    await notify(p.buyerId, `Your order request for "${p.gigTitle}" was declined.`, '#/orders');
    return res.json({ proposal: p });
  }
  if (action === 'withdraw') {
    if (req.user.id !== p.buyerId) return err(res, 403, 'Only the buyer can withdraw this proposal.');
    p.status = 'withdrawn'; await persist('proposals', p);
    return res.json({ proposal: p });
  }
  return err(res, 400, 'Unknown action.');
}));
function contractView(c) {
  const milestones = db.milestones.filter(m => m.contractId === c.id);
  const released = milestones.filter(m => m.status === 'released').reduce((a, m) => a + m.amount, 0);
  return { ...c, milestones: milestones.map(milestoneView), releasedAmount: released,
    progress: milestones.length ? Math.round(milestones.filter(m => m.status === 'released').length / milestones.length * 100) : 0,
    buyer: publicUser(byId('users', c.buyerId)), seller: publicUser(byId('users', c.sellerId)),
    review: db.reviews.find(r => r.contractId === c.id) || null };
}
const isParty = (c, u) => c.buyerId === u.id || c.sellerId === u.id || u.role === 'admin';
app.get('/api/contracts', auth, (req, res) =>
  res.json({ contracts: db.contracts.filter(c => c.buyerId === req.user.id || c.sellerId === req.user.id).slice().reverse().map(contractView) }));
app.get('/api/contracts/:id', auth, (req, res) => {
  const c = byId('contracts', req.params.id);
  if (!c) return err(res, 404, 'Contract not found.');
  if (!isParty(c, req.user)) return err(res, 403, 'You are not part of this contract.');
  res.json({ contract: contractView(c), messages: db.messages.filter(m => m.contractId === c.id).map(messageView) });
});
app.patch('/api/contracts/:id', auth, wrap(async (req, res) => {
  const c = byId('contracts', req.params.id);
  if (!c) return err(res, 404, 'Contract not found.');
  const action = clean(req.body.action, 20);
  if (action === 'complete') {
    if (req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can complete the contract.');
    const ms = db.milestones.filter(m => m.contractId === c.id);
    if (!ms.length || ms.some(m => m.status !== 'released'))
      return err(res, 409, 'Approve and release all milestones before completing the contract.');
    c.status = 'completed'; c.completedAt = now(); await persist('contracts', c);
    await notify(c.sellerId, `Contract completed: "${c.gigTitle}". Milestone value marked released (payment tracking only).`, '#/contract/' + c.id);
    return res.json({ contract: contractView(c) });
  }
  if (action === 'cancel') {
    if (!isParty(c, req.user) || req.user.role === 'admin') return err(res, 403, 'Only the buyer or seller can cancel.');
    if (c.status !== 'active') return err(res, 409, 'Only active contracts can be cancelled.');
    c.status = 'cancelled'; await persist('contracts', c);
    await notify(req.user.id === c.buyerId ? c.sellerId : c.buyerId, `Contract cancelled: "${c.gigTitle}".`, '#/orders');
    return res.json({ contract: contractView(c) });
  }
  if (action === 'dispute') {
    if (!isParty(c, req.user) || req.user.role === 'admin') return err(res, 403, 'Only the buyer or seller can open a dispute.');
    if (c.status !== 'active') return err(res, 409, 'Only active contracts can be disputed.');
    const reason = clean(req.body.reason, 1000);
    if (reason.length < 10) return err(res, 400, 'Please describe the problem (at least 10 characters).');
    c.status = 'disputed'; c.disputeReason = reason; c.disputedBy = req.user.id; c.disputedAt = now();
    await persist('contracts', c);
    await notify(req.user.id === c.buyerId ? c.sellerId : c.buyerId, `A dispute was opened on "${c.gigTitle}". Admin will review it.`, '#/contract/' + c.id);
    return res.json({ contract: contractView(c) });
  }
  return err(res, 400, 'Unknown action.');
}));

/* ---------------- milestones ---------------- */
app.post('/api/contracts/:id/milestones', auth, wrap(async (req, res) => {
  const c = byId('contracts', req.params.id);
  if (!c) return err(res, 404, 'Contract not found.');
  if (req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can add milestones.');
  if (c.status !== 'active') return err(res, 409, 'Milestones can only be added to active contracts.');
  const title = clean(req.body.title, 120), amount = num(req.body.amount, 1, 100000);
  if (title.length < 3 || amount == null) return err(res, 400, 'Milestone needs a title and an amount of at least $1.');
  const existingTotal = db.milestones.filter(m => m.contractId === c.id).reduce((a,m)=>a+m.amount,0);
  if (existingTotal + amount > c.amount) return err(res, 409, `Milestones cannot exceed the contract amount ($${c.amount}). Already allocated: $${existingTotal}.`);
  const m = { id: id(), contractId: c.id, title, amount,
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(req.body.dueDate || '') ? req.body.dueDate : new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
    status: 'pending', submissionNote: '', revisionNote: '', createdAt: now() };
  db.milestones.push(m); await persist('milestones', m);
  await notify(c.sellerId, `New milestone "${title}" ($${amount}) added to "${c.gigTitle}".`, '#/contract/' + c.id);
  res.status(201).json({ milestone: m });
}));
app.patch('/api/milestones/:id', auth, wrap(async (req, res) => {
  const m = byId('milestones', req.params.id);
  if (!m) return err(res, 404, 'Milestone not found.');
  const c = byId('contracts', m.contractId);
  if (!c || req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can edit milestones.');
  if (m.status !== 'pending') return err(res, 409, 'Only pending milestones can be edited.');
  if (req.body.title != null) m.title = clean(req.body.title, 120) || m.title;
  if (req.body.amount != null) { const a = num(req.body.amount, 1, 100000); if (a == null) return err(res, 400, 'Invalid amount.');
    const others = db.milestones.filter(x => x.contractId === c.id && x.id !== m.id).reduce((s,x)=>s+x.amount,0);
    if (others + a > c.amount) return err(res, 409, `Milestones cannot exceed the contract amount ($${c.amount}).`);
    m.amount = a; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.body.dueDate || '')) m.dueDate = req.body.dueDate;
  await persist('milestones', m);
  res.json({ milestone: m });
}));
app.delete('/api/milestones/:id', auth, wrap(async (req, res) => {
  const m = byId('milestones', req.params.id);
  if (!m) return err(res, 404, 'Milestone not found.');
  const c = byId('contracts', m.contractId);
  if (!c || req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can delete milestones.');
  if (m.status !== 'pending') return err(res, 409, 'Only pending milestones can be deleted.');
  db.milestones = db.milestones.filter(x => x.id !== m.id); await removeRecord('milestones', m.id);
  res.json({ ok: true });
}));
app.post('/api/milestones/:id/:action', auth, wrap(async (req, res) => {
  const m = byId('milestones', req.params.id);
  if (!m) return err(res, 404, 'Milestone not found.');
  const c = byId('contracts', m.contractId);
  if (!c) return err(res, 404, 'Contract not found.');
  const action = req.params.action;
  if (action === 'submit') {
    if (req.user.id !== c.sellerId) return err(res, 403, 'Only the seller can submit work.');
    if (!['pending', 'revision'].includes(m.status)) return err(res, 409, `Milestone is ${m.status}; it cannot be submitted now.`);
    m.status = 'submitted'; m.submissionNote = clean(req.body.note, 1500); m.submittedAt = now(); m.attachmentUrl = mediaUrl(req.body.attachmentUrl); m.attachmentName = clean(req.body.attachmentName, 120);
    await persist('milestones', m);
    await notify(c.buyerId, `Work submitted for milestone "${m.title}" on "${c.gigTitle}".`, '#/contract/' + c.id);
  } else if (action === 'approve') {
    if (req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can approve work.');
    if (m.status !== 'submitted') return err(res, 409, 'Milestone must be submitted before approval.');
    m.status = 'released'; m.releasedAt = now();
    await persist('milestones', m);
    await notify(c.sellerId, `Milestone "${m.title}" approved — $${m.amount} marked released (payment tracking only).`, '#/earnings');
  } else if (action === 'revision') {
    if (req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can request a revision.');
    if (m.status !== 'submitted') return err(res, 409, 'Milestone must be submitted before requesting a revision.');
    const note = clean(req.body.note, 1500);
    if (note.length < 5) return err(res, 400, 'Please describe what needs to change.');
    m.status = 'revision'; m.revisionNote = note;
    await persist('milestones', m);
    await notify(c.sellerId, `Revision requested on "${m.title}": ${note.slice(0, 120)}`, '#/contract/' + c.id);
  } else return err(res, 400, 'Unknown action.');
  res.json({ milestone: milestoneView(m), contract: contractView(c) });
}));

/* ---------------- messages & reviews ---------------- */
async function postMessage(req, res, scope) {
  const text = clean(req.body.text, 2000);
  const attachmentUrl = mediaUrl(req.body.attachmentUrl);
  if (!text && !attachmentUrl) return err(res, 400, 'Message cannot be empty.');
  if (req.user.role === 'admin') return err(res, 403, 'Admins can review conversations but cannot message as a buyer or seller.');
  if (hasContactInfo(text)) return err(res, 400, 'For your safety, keep contact details and payment inside WorkNest.');
  let otherId, link;
  if (scope === 'contract') {
    const c = byId('contracts', req.params.id);
    if (!c) return err(res, 404, 'Contract not found.');
    if (!isParty(c, req.user)) return err(res, 403, 'You are not part of this contract.');
    otherId = req.user.id === c.buyerId ? c.sellerId : c.buyerId;
    link = '#/contract/' + c.id;
  } else {
    const p = byId('proposals', req.params.id);
    if (!p) return err(res, 404, 'Proposal not found.');
    if (p.buyerId !== req.user.id && p.sellerId !== req.user.id) return err(res, 403, 'You are not part of this conversation.');
    otherId = req.user.id === p.buyerId ? p.sellerId : p.buyerId;
    link = '#/orders';
  }
  const m = { id: id(), contractId: scope === 'contract' ? req.params.id : null,
    proposalId: scope === 'proposal' ? req.params.id : null,
    senderId: req.user.id, senderName: req.user.name, text, attachmentUrl, attachmentName: clean(req.body.attachmentName, 120), createdAt: now() };
  db.messages.push(m); await persist('messages', m);
  await notify(otherId, `New message from ${req.user.name}`, link);
  res.status(201).json({ message: messageView(m) });
}
app.post('/api/contracts/:id/messages', auth, wrap((req, res) => postMessage(req, res, 'contract')));
app.post('/api/proposals/:id/messages', auth, wrap((req, res) => postMessage(req, res, 'proposal')));
app.get('/api/proposals/:id/messages', auth, (req, res) => {
  const p = byId('proposals', req.params.id);
  if (!p) return err(res, 404, 'Proposal not found.');
  if (p.buyerId !== req.user.id && p.sellerId !== req.user.id) return err(res, 403, 'You are not part of this conversation.');
  res.json({ messages: db.messages.filter(m => m.proposalId === p.id).map(messageView) });
});
app.post('/api/contracts/:id/review', auth, wrap(async (req, res) => {
  const c = byId('contracts', req.params.id);
  if (!c) return err(res, 404, 'Contract not found.');
  if (req.user.id !== c.buyerId) return err(res, 403, 'Only the buyer can review this contract.');
  if (c.status !== 'completed') return err(res, 409, 'Reviews open after the contract is completed.');
  if (db.reviews.some(r => r.contractId === c.id)) return err(res, 409, 'You already reviewed this contract.');
  const rating = Math.round(num(req.body.rating, 1, 5) ?? 0);
  const comment = clean(req.body.comment, 1000);
  if (!rating || comment.length < 5) return err(res, 400, 'Give a star rating and a short comment.');
  const r = { id: id(), contractId: c.id, gigId: c.gigId, buyerId: c.buyerId, buyerName: req.user.name,
    sellerId: c.sellerId, rating, comment, createdAt: now() };
  db.reviews.push(r); await persist('reviews', r);
  await notify(c.sellerId, `You received a ${rating}-star review for "${c.gigTitle}".`, '#/seller/' + c.sellerId);
  res.status(201).json({ review: r });
}));

app.patch('/api/reviews/:id/reply', auth, wrap(async (req, res) => {
  const r = byId('reviews', req.params.id);
  if (!r) return err(res, 404, 'Review not found.');
  if (r.sellerId !== req.user.id) return err(res, 403, 'Only the reviewed seller can reply.');
  const reply = clean(req.body.reply, 800);
  if (reply.length < 2) return err(res, 400, 'Reply cannot be empty.');
  if (hasContactInfo(reply)) return err(res, 400, 'Keep contact details inside WorkNest.');
  r.sellerReply = reply; r.sellerRepliedAt = now(); await persist('reviews', r);
  res.json({ review: r });
}));

/* ---------------- notifications & dashboard ---------------- */
app.get('/api/notifications', auth, (req, res) =>
  res.json({ notifications: db.notifications.filter(n => n.userId === req.user.id).slice().reverse().slice(0, 50) }));
app.patch('/api/notifications/read', auth, wrap(async (req, res) => {
  for (const n of db.notifications.filter(n => n.userId === req.user.id && !n.read)) {
    n.read = true; await persist('notifications', n);
  }
  res.json({ ok: true });
}));
app.get('/api/dashboard', auth, (req, res) => {
  const u = req.user;
  const myContracts = db.contracts.filter(c => c.buyerId === u.id || c.sellerId === u.id);
  const myMilestones = db.milestones.filter(m => myContracts.some(c => c.id === m.contractId));
  const months = {};
  myMilestones.filter(m => m.status === 'released' && m.releasedAt).forEach(m => {
    const k = m.releasedAt.slice(0, 7); months[k] = (months[k] || 0) + m.amount;
  });
  res.json({ role: u.role, stats: {
      activeContracts: myContracts.filter(c => c.status === 'active').length,
      completedContracts: myContracts.filter(c => c.status === 'completed').length,
      pendingProposals: db.proposals.filter(p => (p.sellerId === u.id || p.buyerId === u.id) && p.status === 'pending').length,
      released: myMilestones.filter(m => m.status === 'released').reduce((a, m) => a + m.amount, 0),
      pending: myMilestones.filter(m => m.status !== 'released').reduce((a, m) => a + m.amount, 0),
      gigs: db.gigs.filter(g => g.ownerId === u.id).length,
      saved: db.favorites.filter(f => f.userId === u.id).length,
      unread: db.notifications.filter(n => n.userId === u.id && !n.read).length,
    },
    earningsByMonth: Object.entries(months).sort().slice(-6).map(([month, amount]) => ({ month, amount })) });
});

/* ---------------- admin ---------------- */
app.post('/api/admin/purge-demo', auth, requireRole('admin'), wrap(async (req, res) => {
  if (clean(req.body.confirm, 40) !== 'PURGE DEMO') return err(res, 400, 'Type PURGE DEMO to confirm removing all demo data.');
  const demoUserIds = new Set(db.users.filter(u => u.isDemo).map(u => u.id));
  const demoGigIds = new Set(db.gigs.filter(g => g.isDemo || demoUserIds.has(g.ownerId)).map(g => g.id));
  const realRefs = [
    ...db.proposals.filter(p => demoGigIds.has(p.gigId) && !demoUserIds.has(p.buyerId)),
    ...db.contracts.filter(c => demoGigIds.has(c.gigId) && !(demoUserIds.has(c.buyerId) && demoUserIds.has(c.sellerId))),
    ...db.offers.filter(o => !demoUserIds.has(o.sellerId) && db.requests.some(r => r.id === o.requestId && demoUserIds.has(r.buyerId))),
  ];
  if (realRefs.length) return err(res, 409, 'Demo data is linked to ' + realRefs.length + ' real order/contract record(s). Resolve those first, then purge.');
  const plan = {
    reviews: db.reviews.filter(r => r.isDemo || demoUserIds.has(r.sellerId)),
    requests: db.requests.filter(r => r.isDemo || demoUserIds.has(r.buyerId)),
    gigs: db.gigs.filter(g => demoGigIds.has(g.id)),
    users: db.users.filter(u => demoUserIds.has(u.id)),
    notifications: db.notifications.filter(n => demoUserIds.has(n.userId)),
    favorites: db.favorites.filter(f => demoUserIds.has(f.userId) || demoGigIds.has(f.gigId) || demoUserIds.has(f.sellerId)),
    reports: db.reports.filter(r => demoGigIds.has(r.gigId) || demoUserIds.has(r.reporterId)),
  };
  const counts = {};
  for (const [c, rows] of Object.entries(plan)) {
    counts[c] = rows.length;
    const ids = new Set(rows.map(r => r.id));
    db[c] = db[c].filter(r => !ids.has(r.id));
    for (const rid of ids) await removeRecord(c, rid);
  }
  statsCache = null;
  res.json({ ok: true, removed: counts, note: 'Demo data removed. Set SEED_DEMO_DATA=false in the server environment so it never re-seeds on a fresh database.' });
}));
app.get('/api/admin/stats', auth, requireRole('admin'), (req, res) => {
  res.json({ stats: {
    buyers: db.users.filter(u => u.role === 'buyer').length,
    sellers: db.users.filter(u => u.role === 'seller').length,
    suspended: db.users.filter(u => u.status === 'suspended').length,
    gigs: db.gigs.length, approvedGigs: db.gigs.filter(g => g.status === 'approved').length,
    proposals: db.proposals.length, contracts: db.contracts.length,
    activeContracts: db.contracts.filter(c => c.status === 'active').length,
    completedContracts: db.contracts.filter(c => c.status === 'completed').length,
    revenueVolume: db.milestones.filter(m => m.status === 'released').reduce((a, m) => a + m.amount, 0),
    reviews: db.reviews.length, openReports: db.reports.filter(r=>r.status==='open').length, dbMode,
    demoUsers: db.users.filter(u=>u.isDemo).length, demoGigs: db.gigs.filter(g=>g.isDemo).length,
    storageMode: storageMode(), emailMode: emailEnabled() ? 'resend' : 'off',
    captchaMode: captchaMode(), paymentsMode: 'tracking-only',
  } });
});
app.get('/api/admin/users', auth, requireRole('admin'), (req, res) =>
  res.json({ users: db.users.map(u=>publicUser(u,true)).slice().reverse() }));
app.patch('/api/admin/users/:id', auth, requireRole('admin'), wrap(async (req, res) => {
  const u = byId('users', req.params.id);
  if (!u) return err(res, 404, 'User not found.');
  if (u.role === 'admin') return err(res, 403, 'Admin accounts cannot be suspended.');
  const status = clean(req.body.status, 20);
  if (!['active', 'suspended'].includes(status)) return err(res, 400, 'Status must be active or suspended.');
  u.status = status; await persist('users', u);
  res.json({ user: publicUser(u,true) });
}));
app.get('/api/admin/gigs', auth, requireRole('admin'), (req, res) =>
  res.json({ gigs: db.gigs.map(gigView).slice().reverse() }));
app.patch('/api/admin/gigs/:id', auth, requireRole('admin'), wrap(async (req, res) => {
  const g = byId('gigs', req.params.id);
  if (!g) return err(res, 404, 'Gig not found.');
  const status = clean(req.body.status, 20);
  if (!['approved', 'pending', 'removed'].includes(status)) return err(res, 400, 'Invalid gig status.');
  g.status = status; await persist('gigs', g);
  await notify(g.ownerId, `Your gig "${g.title}" is now ${status}.`, '#/dashboard');
  res.json({ gig: gigView(g) });
}));
app.get('/api/admin/proposals', auth, requireRole('admin'), (req, res) =>
  res.json({ proposals: db.proposals.slice().reverse().map(p => ({ ...p,
    buyerName: (byId('users', p.buyerId) || {}).name, sellerName: (byId('users', p.sellerId) || {}).name })) }));
app.get('/api/admin/contracts', auth, requireRole('admin'), (req, res) =>
  res.json({ contracts: db.contracts.slice().reverse().map(contractView) }));

app.get('/api/admin/reports', auth, requireRole('admin'), (req, res) =>
  res.json({ reports: db.reports.slice().reverse() }));
app.patch('/api/admin/reports/:id', auth, requireRole('admin'), wrap(async (req, res) => {
  const r = byId('reports', req.params.id);
  if (!r) return err(res, 404, 'Report not found.');
  const status = clean(req.body.status, 20);
  if (!['open','resolved','dismissed'].includes(status)) return err(res, 400, 'Invalid report status.');
  r.status = status; await persist('reports', r);
  res.json({ report: r });
}));
app.use('/api', (req, res) => err(res, 404, 'API route not found.'));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));
if (require.main === module) {
  const port = process.env.PORT || 3000;
  init().then(() => app.listen(port, () => console.log(`WorkNest running on http://localhost:${port} (db: ${dbMode})`)));
}
module.exports = app;
