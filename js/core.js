/* ============================================================
   BLEACH — ядро приложения (v8)
   • Supabase: состояние сайта, сессия, профиль, настройки темы
   • Единая система тем (5 тем, без перезагрузки, без FOUC)
   • Общие компоненты: шапка, подвал, тосты, модалки, confirm
   ============================================================ */
(function () {
  'use strict';
  if (window.BLEACH) return;

  const DISCORD_FALLBACK = 'https://discord.gg/EG3N5yzGGe';
  const STAFF_ROLES = ['head', 'deputy', 'developer'];
  const ROLE_LABELS = { head: 'Глава', deputy: 'Заместитель', developer: 'Разработчик', moderator: 'Модератор', member: 'Участник' };
  const RANK_ORDER = { head: 0, deputy: 1, developer: 2, moderator: 3, member: 4 };
  const APP_STATUS = {
    new: { label: 'Новая', cls: 'badge' },
    review: { label: 'На рассмотрении', cls: 'badge badge--warn' },
    accepted: { label: 'Принята', cls: 'badge badge--ok' },
    declined: { label: 'Отклонена', cls: 'badge badge--danger' }
  };
  const NEWS_CATEGORIES = {
    event: { label: 'Событие', cls: 'badge' },
    announcement: { label: 'Объявление', cls: 'badge badge--info' },
    recruitment: { label: 'Набор', cls: 'badge badge--ok' },
    result: { label: 'Результат', cls: 'badge badge--warn' },
    roster: { label: 'Состав', cls: 'badge badge--muted' }
  };
  const DIPLOMACY_STATUS = {
    ally: { label: 'Союзники', cls: 'badge badge--ok', order: 0 },
    neutral: { label: 'Нейтралитет', cls: 'badge badge--muted', order: 1 },
    hostile: { label: 'Враги', cls: 'badge badge--danger', order: 2 }
  };
  const THEME_KEY = 'bleach_theme_v1';
  const DEFAULT_THEME_KEY = 'bleach_default_theme_v1';
  const THEME_OWNER_KEY = 'bleach_theme_owner_v1';
  const STATE_CACHE_KEY = 'bleach_state_cache_v2';
  const THEMES = [
    { key: 'crimson', name: 'Crimson Dynasty', desc: 'Фирменная тема BLEACH: глубокий бордовый, алый акцент и тёплый светлый текст.', swatches: ['#2D0304', '#47090D', '#D3172A', '#F8F2F2'] },
    { key: 'graphite', name: 'Graphite', desc: 'Графит, сталь и серебро — сдержанный монохром для максимальной концентрации.', swatches: ['#111316', '#1B1F24', '#A9B6C4', '#F2F4F6'] },
    { key: 'amethyst', name: 'Amethyst', desc: 'Тёмный фиолетовый с лавандовыми акцентами и мягким свечением.', swatches: ['#1A0F2E', '#2A1A47', '#9B6BFF', '#F5F0FF'] },
    { key: 'emerald', name: 'Emerald', desc: 'Тёмный изумрудный с зелёными акцентами и спокойными контрастами.', swatches: ['#061F18', '#0E3329', '#2FAE78', '#F0F7F4'] },
    { key: 'ocean', name: 'Ocean', desc: 'Глубокий синий океан с бирюзовыми акцентами и серо-голубыми деталями.', swatches: ['#0A1A2B', '#12304A', '#2BB6C9', '#EEF5FA'] }
  ];
  const THEME_KEYS = THEMES.map((t) => t.key);

  const DEFAULT_SETTINGS = {
    siteName: 'BLEACH',
    motto: 'ОДИН КЛАН. ОДНА ЦЕЛЬ. ОДНО ИМЯ.',
    description: 'Игровой клан Minecraft-сервера MagicWorld. Дисциплина, команда, результат.',
    discord: DISCORD_FALLBACK,
    contacts: '',
    joinIntro: 'Заполните анкету. После отправки заявка попадёт руководству, а доступ к Discord откроется сразу после отправки.',
    joinRequirements: [
      'Адекватность, активность и уважение к участникам клана.',
      'Готовность играть на результат и поддерживать команду.',
      'Без токсичности, читов и конфликтов.',
      'Решения руководства обязательны к исполнению.'
    ],
    blocks: { stats: true, leadership: true, news: true, top: true, joinCta: true },
    seo: { title: 'BLEACH — игровой клан Minecraft (MagicWorld)', description: 'Официальный сайт клана BLEACH: состав, статистика, соревнования, новости и вступление.' },
    socials: { discord: DISCORD_FALLBACK, youtube: '', telegram: '', vk: '' },
    defaultTheme: 'crimson'
  };

  /* ---------- Утилиты ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const clone = (v) => { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } };
  const fmt = (n) => (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) ? '—' : Number(n).toLocaleString('ru-RU');
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');
  const uid = (prefix) => (prefix || 'id') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const parseDate = (value) => {
    if (!value) return null;
    if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
    const s = String(value);
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00') : new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };
  const fmtDate = (value) => { const d = parseDate(value); return d ? d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; };
  const fmtDateTime = (value) => {
    const d = parseDate(value);
    if (!d) return '—';
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const safeUrl = (url) => {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    return '';
  };
  const safeImage = (url) => {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^assets\//i.test(s) || /^[a-z0-9_.-]+\.(png|jpe?g|webp|gif|svg)$/i.test(s)) return s;
    return '';
  };
  const debounce = (fn, ms) => { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms || 200); }; };
  const toInt = (v, fallback) => { if (v === '' || v === null || v === undefined) return fallback; const n = Number(v); return Number.isFinite(n) ? Math.round(n) : fallback; };
  const readJSON = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } };
  const writeJSON = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* quota/private mode */ } };
  const errText = (err) => {
    if (!err) return 'Неизвестная ошибка';
    let msg = err.message || err.error_description || err.details || err.hint || String(err);
    const code = err.code || err.error_code || '';
    const map = {
      invalid_credentials: 'Неверный email или пароль.',
      email_not_confirmed: 'Email ещё не подтверждён. Введите код из письма.',
      user_already_exists: 'Аккаунт с таким email уже существует. Войдите или восстановите пароль.',
      email_exists: 'Аккаунт с таким email уже существует.',
      over_email_send_rate_limit: 'Слишком много писем. Подождите немного и попробуйте снова.',
      over_request_rate_limit: 'Слишком много попыток. Подождите немного и попробуйте снова.',
      otp_expired: 'Код истёк. Запросите новый.',
      invalid_otp: 'Неверный код. Проверьте цифры и попробуйте снова.',
      weak_password: 'Слишком простой пароль. Используйте минимум 8 символов, буквы и цифры.',
      same_password: 'Новый пароль должен отличаться от текущего.',
      email_address_invalid: 'Некорректный email.',
      validation_failed: 'Проверьте правильность введённых данных.',
      signup_disabled: 'Регистрация временно отключена.',
      provider_disabled: 'Вход по email временно отключён.'
    };
    if (map[code]) msg = map[code];
    const low = String(msg).toLowerCase();
    if (low.includes('invalid login credentials')) msg = 'Неверный email или пароль.';
    if (low.includes('email not confirmed')) msg = 'Email ещё не подтверждён. Введите код из письма.';
    if (low.includes('user already registered')) msg = 'Аккаунт с таким email уже существует. Войдите или восстановите пароль.';
    if (low.includes('for security purposes') || low.includes('rate limit')) msg = 'Слишком много попыток. Подождите немного и попробуйте снова.';
    if (low.includes('fetch') || low.includes('network')) msg = 'Нет соединения с сервером. Проверьте интернет и попробуйте снова.';
    return msg;
  };

  /* ---------- Состояние ---------- */
  const LOCAL_HOSTS = ['localhost', '127.0.0.1', ''];
  const PREVIEW = (LOCAL_HOSTS.indexOf(location.hostname) !== -1 || location.protocol === 'file:') && /[?&]preview=/.test(location.search);
  const S = {
    page: document.body ? (document.body.getAttribute('data-page') || '') : '',
    user: null, profile: null, confirmed: false, blocked: false, role: 'member',
    prefs: null, db: null, ready: false, preview: PREVIEW, cloud: false,
    theme: 'crimson', stateUpdatedAt: null, journal: [], profiles: [], users: []
  };

  const SUPABASE_URL = String(window.SUPABASE_URL || '').trim();
  const SUPABASE_KEY = String(window.SUPABASE_PUBLISHABLE_KEY || window.SUPABASE_ANON_KEY || '').trim();
  let supa = null;
  if (!PREVIEW && SUPABASE_URL && SUPABASE_KEY && window.supabase && typeof window.supabase.createClient === 'function') {
    try {
      supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      S.cloud = true;
    } catch (e) { console.error('supabase init', e); }
  }
  S.supabase = supa;

  /* ---------- События ---------- */
  const listeners = {};
  function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return () => off(evt, fn); }
  function off(evt, fn) { if (listeners[evt]) listeners[evt] = listeners[evt].filter((f) => f !== fn); }
  function emit(evt, payload) { (listeners[evt] || []).slice().forEach((fn) => { try { fn(payload); } catch (e) { console.error('listener ' + evt, e); } }); }

  /* ---------- Нормализация состояния ---------- */
  function normalizeSettings(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const out = clone(DEFAULT_SETTINGS);
    ['siteName', 'motto', 'description', 'discord', 'contacts', 'joinIntro', 'defaultTheme'].forEach((k) => {
      if (typeof src[k] === 'string' && src[k].trim() !== '') out[k] = src[k].trim();
    });
    if (src.joinRequirements !== undefined) {
      out.joinRequirements = Array.isArray(src.joinRequirements) ? src.joinRequirements.filter((x) => typeof x === 'string' && x.trim()) : String(src.joinRequirements || '').split('\n').map((s) => s.trim()).filter(Boolean);
    }
    out.blocks = Object.assign({}, DEFAULT_SETTINGS.blocks, (src.blocks && typeof src.blocks === 'object') ? src.blocks : {});
    out.seo = Object.assign({}, DEFAULT_SETTINGS.seo, (src.seo && typeof src.seo === 'object') ? src.seo : {});
    out.socials = Object.assign({}, DEFAULT_SETTINGS.socials, (src.socials && typeof src.socials === 'object') ? src.socials : {});
    if (THEME_KEYS.indexOf(out.defaultTheme) === -1) out.defaultTheme = 'crimson';
    if (!safeUrl(out.discord)) out.discord = DISCORD_FALLBACK;
    return out;
  }

  function normalizeDb(raw) {
    const src = (raw && typeof raw === 'object') ? clone(raw) : {};
    const arr = (v) => Array.isArray(v) ? v : [];
    const clan = Object.assign({ name: 'BLEACH', server: 'MagicWorld', founder: 'kv1nsi', motto: 'ОДИН КЛАН. ОДНА ЦЕЛЬ. ОДНО ИМЯ.', goal: '', position: '' }, (src.clan && typeof src.clan === 'object') ? src.clan : {});
    if (String(clan.name || '').trim().toLowerCase() === 'bleach') clan.name = 'BLEACH';
    const stats = Object.assign({ level: null, exp: null, expToNext: null, ranking: null, members: null, active: null }, (src.stats && typeof src.stats === 'object') ? src.stats : {});
    const members = arr(src.members).filter(Boolean).map((m, i) => ({
      id: String(m.id || ('m' + i)), nick: String(m.nick || '').trim() || 'Игрок', name: String(m.name || '').trim(),
      rank: ROLE_LABELS[m.rank] ? m.rank : 'member', leader: Boolean(m.leader),
      achievements: arr(m.achievements).map((a) => String(a)).filter(Boolean),
      joinedAt: m.joinedAt || '', note: m.note || ''
    }));
    const competitions = arr(src.competitions).filter(Boolean).map((c, i) => ({
      id: String(c.id || ('c' + i)), name: String(c.name || 'Соревнование'), place: c.place === undefined || c.place === '' ? null : toInt(c.place, null),
      prize: String(c.prize || ''), status: ['current', 'pending', 'done'].indexOf(c.status) !== -1 ? c.status : 'current',
      result: String(c.result || ''), date: c.date || '', description: String(c.description || ''), image: String(c.image || ''),
      participants: arr(c.participants).map((p) => ({ nick: String((p && p.nick) || p || '').trim(), place: p && p.place ? toInt(p.place, null) : null, prize: (p && p.prize) || '', note: (p && p.note) || '' })).filter((p) => p.nick),
      winners: arr(c.winners).map((w) => ({ place: toInt(w && w.place, 1), nick: String((w && w.nick) || '').trim(), prize: String((w && w.prize) || '') })).filter((w) => w.nick),
      prizes: arr(c.prizes).map((p) => ({ place: toInt(p && p.place, 1), label: String((p && p.label) || (typeof p === 'string' ? p : '')) })).filter((p) => p.label),
      createdAt: c.createdAt || ''
    }));
    const news = arr(src.news).filter(Boolean).map((n, i) => {
      const type = NEWS_CATEGORIES[n.type] ? n.type : 'announcement';
      return {
        id: String(n.id || ('n' + i)), type, date: n.date || todayISO(), title: String(n.title || 'Без названия'), text: String(n.text || ''),
        image: String(n.image || ''), status: n.status === 'draft' ? 'draft' : 'published', updatedAt: n.updatedAt || ''
      };
    });
    const achievements = arr(src.achievements).filter(Boolean).map((a, i) => ({ id: String(a.id || ('a' + i)), name: String(a.name || ''), description: String(a.description || ''), date: a.date || '' }));
    const history = arr(src.history).filter(Boolean).map((h, i) => ({ id: String(h.id || ('h' + i)), date: h.date || '', level: toInt(h.level, 0), exp: toInt(h.exp, 0), note: String(h.note || '') }));
    const wipes = arr(src.wipes).filter(Boolean).map((w, i) => ({ id: String(w.id || ('w' + i)), date: w.date || '', reason: String(w.reason || ''), left: String(w.left || w.left_count || '') }));
    const diplomacy = arr(src.diplomacy).filter(Boolean).map((d, i) => ({ id: String(d.id || ('d' + i)), clan: String(d.clan || ''), status: normalizeDiplomacyStatus(d.status) }));
    const honor = arr(src.honor).filter(Boolean).map((h, i) => ({ id: String(h.id || ('ho' + i)), nick: String(h.nick || ''), text: String(h.text || '') }));
    return {
      clan, stats, members, competitions, news, achievements, history, wipes, diplomacy, honor,
      settings: normalizeSettings(src.settings)
    };
  }
  function normalizeDiplomacyStatus(value) {
    const s = String(value || '').trim().toLowerCase();
    if (['ally', 'союз', 'союзники', 'альянс', 'дружба'].indexOf(s) !== -1) return 'ally';
    if (['hostile', 'враги', 'враг', 'война', 'вражда'].indexOf(s) !== -1) return 'hostile';
    return 'neutral';
  }
  function stateToCloud(db) {
    return {
      clan: db.clan, stats: db.stats, members: db.members, competitions: db.competitions, news: db.news,
      achievements: db.achievements, history: db.history, wipes: db.wipes, diplomacy: db.diplomacy, honor: db.honor,
      settings: db.settings
    };
  }
  function defaultDb() { return normalizeDb(readJSON(STATE_CACHE_KEY, {})); }
  function cacheState() { writeJSON(STATE_CACHE_KEY, stateToCloud(S.db)); }
  S.db = defaultDb();

  /* ---------- Темы ---------- */
  function defaultTheme() {
    const fromState = S.db && S.db.settings && S.db.settings.defaultTheme;
    if (THEME_KEYS.indexOf(fromState) !== -1) return fromState;
    try { const cached = localStorage.getItem(DEFAULT_THEME_KEY); if (THEME_KEYS.indexOf(cached) !== -1) return cached; } catch (e) {}
    return 'crimson';
  }
  function applyTheme(key, opts) {
    opts = opts || {};
    if (THEME_KEYS.indexOf(key) === -1) key = 'crimson';
    document.documentElement.setAttribute('data-theme', key);
    const meta = document.querySelector('meta[name="theme-color"]');
    const t = THEMES.find((x) => x.key === key);
    if (meta && t) meta.setAttribute('content', t.swatches[0]);
    S.theme = key;
    if (opts.persist !== false) { try { localStorage.setItem(THEME_KEY, key); } catch (e) {} }
  }
  function syncDefaultFromState() {
    const def = defaultTheme();
    try { localStorage.setItem(DEFAULT_THEME_KEY, def); } catch (e) {}
    let hasOwn = false;
    try { hasOwn = Boolean(localStorage.getItem(THEME_KEY)); } catch (e) {}
    if (!hasOwn && !(S.user && S.prefs && THEME_KEYS.indexOf(S.prefs.theme) !== -1)) applyTheme(def, { persist: false });
  }
  async function setTheme(key) {
    if (THEME_KEYS.indexOf(key) === -1) key = 'crimson';
    applyTheme(key, { persist: true });
    try { localStorage.setItem(THEME_OWNER_KEY, S.user ? S.user.id : 'guest'); } catch (e) {}
    emit('theme');
    if (S.user && supa && !S.preview) {
      try {
        const { error } = await supa.from('epsilon_preferences').upsert({ user_id: S.user.id, theme: key, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (error) { console.warn('theme sync', error.message); return { synced: false, error: error.message }; }
        S.prefs = Object.assign({}, S.prefs || {}, { user_id: S.user.id, theme: key });
        return { synced: true };
      } catch (e) { console.warn('theme sync', e); return { synced: false, error: String((e && e.message) || e) }; }
    }
    return { synced: false, guest: !S.user };
  }
  async function resetTheme() {
    const def = defaultTheme();
    let synced = false, error = null;
    if (S.user && supa && !S.preview) {
      try {
        const { error: e } = await supa.from('epsilon_preferences').update({ theme: null, updated_at: new Date().toISOString() }).eq('user_id', S.user.id);
        if (e) { synced = false; error = e.message; } else synced = true;
      } catch (e) { error = String((e && e.message) || e); }
    }
    if (S.prefs) S.prefs = Object.assign({}, S.prefs, { theme: null });
    try { localStorage.removeItem(THEME_KEY); localStorage.setItem(THEME_OWNER_KEY, S.user ? S.user.id : 'guest'); } catch (e) {}
    applyTheme(def, { persist: false });
    emit('theme');
    return { synced, error, theme: def };
  }
  async function saveAvatarPref(url) {
    const clean = url ? safeUrl(url) : '';
    if (url && !clean && !safeImage(url)) return { ok: false, error: 'Укажите ссылку http(s)://… или оставьте поле пустым.' };
    const val = clean || null;
    if (S.user && supa && !S.preview) {
      try {
        const { error } = await supa.from('epsilon_preferences').upsert({ user_id: S.user.id, avatar_url: val, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (error) return { ok: false, error: error.message };
      } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
    }
    S.prefs = Object.assign({}, S.prefs || {}, { user_id: S.user && S.user.id, avatar_url: val });
    emit('theme');
    return { ok: true };
  }

  /* ---------- Сессия ---------- */
  async function fetchProfile(userId) {
    if (!supa) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data, error } = await supa.from('epsilon_profiles').select('*').eq('id', userId).maybeSingle();
        if (!error && data) return data;
        if (error) console.warn('profile load', error.message);
      } catch (e) { console.warn('profile load', e); }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 700));
    }
    return null;
  }
  async function loadUserPrefs(user) {
    S.prefs = null;
    if (!supa || !user) return;
    try {
      const { data, error } = await supa.from('epsilon_preferences').select('*').eq('user_id', user.id).maybeSingle();
      if (!error && data) S.prefs = data;
      else if (error) console.warn('prefs load', error.message);
    } catch (e) { console.warn('prefs load', e); }
  }
  function applyUserTheme() {
    let owner = null;
    try { owner = localStorage.getItem(THEME_OWNER_KEY); } catch (e) {}
    const pref = S.prefs && THEME_KEYS.indexOf(S.prefs.theme) !== -1 ? S.prefs.theme : null;
    if (!S.user) { syncDefaultFromState(); return; }
    if (pref) {
      applyTheme(pref, { persist: false });
      try { localStorage.setItem(THEME_OWNER_KEY, S.user.id); } catch (e) {}
    } else if (owner && owner !== S.user.id) {
      try { localStorage.removeItem(THEME_KEY); localStorage.setItem(THEME_OWNER_KEY, S.user.id); } catch (e) {}
      applyTheme(defaultTheme(), { persist: false });
    } else if (!owner) {
      try { localStorage.setItem(THEME_OWNER_KEY, S.user.id); } catch (e) {}
    }
  }
  let sessionSeq = 0;
  async function setSession(session) {
    const seq = ++sessionSeq;
    const user = session && session.user ? session.user : null;
    let profile = null;
    if (user) profile = await fetchProfile(user.id);
    if (seq !== sessionSeq) return;
    S.user = user || null;
    S.profile = profile;
    S.confirmed = !!(user && (user.email_confirmed_at || user.confirmed_at));
    S.role = (profile && profile.role) || 'member';
    S.blocked = !!(profile && profile.is_blocked);
    if (user) await loadUserPrefs(user); else S.prefs = null;
    if (seq !== sessionSeq) return;
    applyUserTheme();
    emit('session');
    emit('theme');
  }
  async function refreshSession() {
    if (!supa) return;
    try { const { data } = await supa.auth.getSession(); await setSession(data && data.session); } catch (e) { console.warn('refreshSession', e); }
  }
  async function refreshProfile() {
    if (!S.user || !supa) return;
    S.profile = await fetchProfile(S.user.id);
    S.role = (S.profile && S.profile.role) || 'member';
    S.blocked = !!(S.profile && S.profile.is_blocked);
    emit('session');
  }
  async function signOut() {
    if (supa) { try { await supa.auth.signOut(); } catch (e) { console.warn('signOut', e); } }
    S.user = null; S.profile = null; S.prefs = null; S.confirmed = false; S.blocked = false; S.role = 'member';
    applyUserTheme();
    emit('session');
  }
  const isStaff = () => Boolean(S.user && S.confirmed && STAFF_ROLES.indexOf(S.role) !== -1);
  const isConfirmed = () => Boolean(S.user && S.confirmed);
  const isBlocked = () => Boolean(S.user && S.blocked);
  const canUseProtected = () => Boolean(S.user && S.confirmed && !S.blocked);
  const nick = () => String((S.profile && S.profile.nick) || (S.user && S.user.user_metadata && S.user.user_metadata.nick) || (S.user && S.user.email ? S.user.email.split('@')[0] : '') || 'Игрок').trim() || 'Игрок';
  const roleLabel = (r) => ROLE_LABELS[r] || r || 'Участник';
  const avatarUrl = (nickname, size) => {
    const own = S.prefs && S.prefs.avatar_url && S.user && String(nickname || '').toLowerCase() === nick().toLowerCase();
    if (own) return S.prefs.avatar_url;
    return 'https://mc-heads.net/avatar/' + encodeURIComponent(String(nickname || 'Steve').trim() || 'Steve') + '/' + (size || 64);
  };
  function avatarHtml(nickname, cls, size) {
    const s = size || 64;
    const letter = esc(String(nickname || '?').trim().charAt(0).toUpperCase() || '?');
    return '<span class="member-avatar ' + esc(cls || '') + '" aria-hidden="true">' + letter +
      '<img src="' + esc(avatarUrl(nickname, s)) + '" alt="" loading="lazy" onerror="this.remove()"></span>';
  }

  /* ---------- Состояние: загрузка и сохранение ---------- */
  async function loadCloudState() {
    if (!supa) return;
    try {
      const { data, error } = await supa.from('epsilon_state').select('data,updated_at').eq('id', 1).maybeSingle();
      if (error) throw error;
      if (data && data.data && typeof data.data === 'object') {
        S.db = normalizeDb(data.data);
        S.stateUpdatedAt = data.updated_at || null;
        cacheState();
      }
    } catch (e) { console.warn('state load', e); }
  }
  async function reloadState() {
    await loadCloudState();
    syncDefaultFromState();
    emit('state');
    return S.db;
  }
  function canWriteState() { return S.preview || isStaff(); }
  async function saveState(nextDb, journal) {
    if (!canWriteState()) throw new Error('Недостаточно прав для сохранения данных.');
    const before = S.db;
    const normalized = normalizeDb(nextDb);
    S.db = normalized;
    cacheState();
    syncDefaultFromState();
    emit('state');
    if (S.preview) return { ok: true, preview: true };
    if (!supa) { S.db = before; cacheState(); emit('state'); throw new Error('Supabase недоступен.'); }
    try {
      const { error } = await supa.from('epsilon_state').upsert({ id: 1, data: stateToCloud(normalized), updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) throw error;
    } catch (e) {
      S.db = before; cacheState(); emit('state');
      throw e;
    }
    if (journal) await logJournal(journal);
    return { ok: true };
  }
  async function logJournal(entry) {
    if (S.preview) return true;
    if (!supa || !S.user) return false;
    try {
      const payload = {
        id: uid('j'),
        time: new Date().toISOString(),
        action: entry.action || 'update',
        detail: JSON.stringify({ admin: nick(), record: entry.record || '', prev: entry.prev === undefined ? null : entry.prev, next: entry.next === undefined ? null : entry.next }),
        actor: S.user.id
      };
      const { error } = await supa.from('epsilon_journal').insert(payload);
      if (error) { console.warn('journal', error.message); return false; }
      return true;
    } catch (e) { console.warn('journal', e); return false; }
  }
  async function loadJournal() {
    if (!supa || !isStaff()) return [];
    try {
      const { data, error } = await supa.from('epsilon_journal').select('*').order('time', { ascending: false }).limit(500);
      if (error) throw error;
      return (data || []).map(parseJournalRow);
    } catch (e) { console.warn('journal load', e); return []; }
  }
  function parseJournalRow(row) {
    let detail = {};
    try { detail = typeof row.detail === 'string' ? JSON.parse(row.detail) : (row.detail || {}); } catch (e) { detail = { record: String(row.detail || '') }; }
    return {
      id: row.id, time: row.time,
      action: row.action || 'update',
      admin: detail.admin || row.admin || '—',
      record: detail.record || row.record || '',
      prev: detail.prev === undefined ? null : detail.prev,
      next: detail.next === undefined ? null : detail.next,
      actor: row.actor || null
    };
  }
  async function loadApplications() {
    if (!supa || !S.user) return [];
    const { data, error } = await supa.from('epsilon_applications').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }
  async function loadProfiles() {
    if (!supa || !S.user) return [];
    const { data, error } = await supa.from('epsilon_profiles').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  async function loadAdminUsers() {
    if (!supa || !isStaff()) return [];
    try {
      const { data, error } = await supa.rpc('epsilon_admin_list_users');
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('admin users rpc', e && e.message);
      const profiles = await loadProfiles();
      return profiles.map((p) => Object.assign({}, p, { email: null, email_confirmed: null, is_blocked: !!p.is_blocked, last_sign_in_at: null }));
    }
  }
  async function updateOwnNick(newNick) {
    if (!supa || !S.user) throw new Error('Войдите в аккаунт.');
    try {
      const { error } = await supa.rpc('epsilon_update_nick', { p_nick: newNick });
      if (error) throw error;
    } catch (e) {
      const msg = String((e && (e.message || e.details)) || e);
      if (/function .*epsilon_update_nick|schema cache|does not exist|Could not find/i.test(msg)) {
        const { error: e2 } = await supa.from('epsilon_profiles').update({ nick: newNick }).eq('id', S.user.id);
        if (e2) throw e2;
      } else { throw e; }
    }
    await refreshProfile();
  }
  async function loadSuggestions() {
    if (!supa) return { suggestions: [], replies: [] };
    const [sRes, rRes] = await Promise.all([
      supa.from('epsilon_suggestions').select('*').order('created_at', { ascending: false }),
      supa.from('epsilon_suggestion_replies').select('*').order('created_at', { ascending: true })
    ]);
    if (sRes.error) throw sRes.error;
    if (rRes.error) throw rRes.error;
    return { suggestions: sRes.data || [], replies: rRes.data || [] };
  }

  /* ---------- Тосты и модалки ---------- */
  let toastTimer = null;
  function toast(message, type, ms) {
    const el = document.getElementById('toast');
    if (!el) { console.log('[toast]', message); return; }
    el.textContent = String(message || '');
    el.classList.remove('is-visible', 'is-success', 'is-error', 'is-info');
    if (type === 'success' || type === 'error') el.classList.add('is-' + type);
    void el.offsetWidth;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms || (type === 'error' ? 4600 : 3200));
  }

  const modalStack = [];
  function onModalKey(e) {
    if (e.key !== 'Escape' || !modalStack.length) return;
    const top = modalStack[modalStack.length - 1];
    if (top.dismissible !== false) { e.stopImmediatePropagation(); top.close(); }
  }
  document.addEventListener('keydown', onModalKey, true);

  function openModal(opts) {
    opts = opts || {};
    const root = document.getElementById('bleach-modal-root') || document.body;
    const wrap = document.createElement('div');
    wrap.className = 'modal is-open';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    const sizeCls = opts.size === 'sm' ? ' modal__card--sm' : opts.size === 'lg' ? ' modal__card--lg' : '';
    const titleId = uid('mt');
    wrap.setAttribute('aria-labelledby', titleId);
    wrap.innerHTML = '<div class="modal__card' + sizeCls + '" role="document">' +
      '<div class="modal__head"><div><h3 id="' + titleId + '">' + esc(opts.title || '') + '</h3>' +
      (opts.subtitle ? '<div class="modal__sub">' + esc(opts.subtitle) + '</div>' : '') + '</div>' +
      '<button class="icon-btn" type="button" data-modal-close aria-label="Закрыть">✕</button></div>' +
      '<div class="modal__body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="modal__actions">' + opts.footer + '</div>' : '') + '</div>';
    root.appendChild(wrap);
    const prevFocus = document.activeElement;
    const entry = { dismissible: opts.dismissible !== false, close: null };
    const close = () => {
      if (!wrap.parentNode) return;
      wrap.remove();
      const i = modalStack.indexOf(entry); if (i !== -1) modalStack.splice(i, 1);
      if (opts.onClose) { try { opts.onClose(); } catch (e) { console.error(e); } }
      if (prevFocus && typeof prevFocus.focus === 'function') { try { prevFocus.focus(); } catch (e) {} }
    };
    entry.close = close;
    modalStack.push(entry);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && entry.dismissible) close(); });
    wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
    const first = wrap.querySelector('input:not([type="hidden"]), select, textarea, button:not([data-modal-close])');
    if (first) setTimeout(() => { try { first.focus(); } catch (e) {} }, 40);
    return { el: wrap, body: wrap.querySelector('.modal__body'), card: wrap.querySelector('.modal__card'), close };
  }

  function confirmDialog(opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; m.close(); resolve(v); };
      const m = openModal({
        title: opts.title || 'Подтвердите действие',
        size: 'sm',
        body: '<p class="adm-note" style="font-size:14px;line-height:1.7;">' + esc(opts.text || 'Действие нельзя отменить.') + '</p>',
        footer: '<button class="btn btn--ghost" type="button" data-cancel>' + esc(opts.cancelText || 'Отмена') + '</button>' +
          '<button class="btn ' + (opts.danger === false ? 'btn--primary' : 'btn--danger-solid') + '" type="button" data-confirm>' + esc(opts.confirmText || 'Удалить') + '</button>',
        onClose: () => { if (!done) { done = true; resolve(false); } }
      });
      m.el.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
      m.el.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
      setTimeout(() => { const c = m.el.querySelector('[data-confirm]'); if (c) c.focus(); }, 50);
    });
  }

  /* ---------- Шапка и подвал ---------- */
  const NAV = [
    ['index', 'index.html', 'Главная'], ['clan', 'clan.html', 'Клан'], ['stats', 'stats.html', 'Статистика'],
    ['competitions', 'competitions.html', 'Соревнования'], ['join', 'join.html', 'Вступление'], ['news', 'news.html', 'Новости'],
    ['extras', 'extras.html', 'Дополнительно']
  ];
  function updateChromeSession() {
    const adminLink = document.getElementById('nav-admin-link');
    const showAdmin = isStaff() && !S.blocked;
    if (adminLink) adminLink.hidden = !showAdmin;
    const acc = document.getElementById('nav-account-link');
    if (acc) {
      acc.textContent = S.user ? 'Личный кабинет' : 'Личный кабинет';
      acc.classList.toggle('is-active-user', Boolean(S.user));
    }
    const cta = document.getElementById('header-cta');
    if (cta) cta.textContent = S.user && S.confirmed ? 'Личный кабинет' : 'Вступить';
    if (cta) cta.setAttribute('href', S.user && S.confirmed ? 'account.html' : 'join.html');
  }
  function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;
    const st = S.db.settings;
    const year = new Date().getFullYear();
    const socials = st.socials || {};
    const socialLinks = [['Discord', socials.discord || st.discord], ['YouTube', socials.youtube], ['Telegram', socials.telegram], ['VK', socials.vk]]
      .filter(([, u]) => safeUrl(u)).map(([label, u]) => '<a href="' + esc(safeUrl(u)) + '" target="_blank" rel="noopener">' + esc(label) + '</a>').join('');
    footer.className = 'site-footer';
    footer.innerHTML = '<div class="container footer__inner">' +
      '<div class="footer__brand"><a class="brand brand--footer" href="index.html"><img class="brand__logo" src="assets/logo.svg" alt="BLEACH" width="180" height="40"></a><p>' + esc(st.description) + '</p></div>' +
      '<div class="footer__cols">' +
      '<div class="footer__col"><span class="footer__title">Навигация</span><a href="index.html">Главная</a><a href="clan.html">Клан</a><a href="stats.html">Статистика</a><a href="news.html">Новости</a></div>' +
      '<div class="footer__col"><span class="footer__title">Разделы</span><a href="competitions.html">Соревнования</a><a href="join.html">Вступление</a><a href="extras.html">Дополнительно</a><a href="suggestions.html">Предложки</a><a href="account.html">Личный кабинет</a></div>' +
      '<div class="footer__col"><span class="footer__title">Контакты</span>' + (socialLinks || '<a href="' + esc(st.discord) + '" target="_blank" rel="noopener">Discord</a>') +
      '<span class="footer__muted">Сервер: ' + esc((S.db.clan && S.db.clan.server) || 'MagicWorld') + '</span><span class="footer__muted">Клан: BLEACH</span>' +
      (st.contacts ? '<span class="footer__muted">' + esc(st.contacts) + '</span>' : '') + '</div>' +
      '</div></div>' +
      '<div class="container footer__bottom"><span>© ' + year + ' BLEACH. MagicWorld.</span><span class="footer__muted">Сделано для команды.</span></div>';
  }
  function mountChrome() {
    const header = document.getElementById('site-header');
    if (header) {
      const active = S.page === 'competition' ? 'competitions' : S.page;
      header.className = 'site-header';
      header.id = 'top';
      header.innerHTML =
        '<a class="brand" href="index.html" aria-label="BLEACH — на главную"><img class="brand__logo" src="assets/logo.svg" alt="BLEACH" width="189" height="42"></a>' +
        '<button class="nav-toggle" id="nav-toggle" type="button" aria-label="Открыть меню" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span></button>' +
        '<nav class="site-nav" id="site-nav" aria-label="Основная навигация">' +
        NAV.map(([k, href, label]) => '<a href="' + href + '" data-nav="' + k + '"' + (active === k ? ' class="is-active" aria-current="page"' : '') + '>' + label + '</a>').join('') +
        '<a href="account.html" data-nav="account" id="nav-account-link" class="nav-account' + (active === 'account' ? ' is-active' : '') + '">Личный кабинет</a>' +
        '<a href="admin.html" data-nav="admin" id="nav-admin-link" class="nav-admin" hidden>Панель управления</a>' +
        '</nav>' +
        '<div class="header-actions"><a class="btn btn--primary btn--small" id="header-cta" href="join.html">Вступить</a></div>';
      const toggle = document.getElementById('nav-toggle');
      const nav = document.getElementById('site-nav');
      if (toggle && nav) {
        toggle.addEventListener('click', () => {
          const open = nav.classList.toggle('is-open');
          toggle.classList.toggle('is-open', open);
          toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
          toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
        });
        nav.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('is-open'); toggle.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); } });
      }
    }
    renderFooter();
    updateChromeSession();
  }

  /* ---------- Общие фрагменты разметки ---------- */
  function pageHero(o) {
    o = o || {};
    const crumbs = Array.isArray(o.crumbs) ? o.crumbs : [];
    const crumbHtml = crumbs.length ? '<nav class="breadcrumbs" aria-label="Хлебные крошки">' + crumbs.map((c, i) => (i ? '<span>/</span>' : '') + (c.href ? '<a href="' + esc(c.href) + '">' + esc(c.label) + '</a>' : '<span aria-current="page">' + esc(c.label) + '</span>')).join('') + '</nav>' : '';
    return '<section class="page-hero"><div class="container">' + crumbHtml +
      (o.eyebrow ? '<span class="eyebrow">' + esc(o.eyebrow) + '</span>' : '') +
      '<h1>' + esc(o.title || '') + '</h1>' +
      (o.lead ? '<p class="lead">' + esc(o.lead) + '</p>' : '') +
      (o.extra || '') + '</div></section>';
  }
  function errorState(title, text) {
    return '<div class="empty-state"><strong>' + esc(title || 'Не удалось загрузить раздел') + '</strong>' + esc(text || 'Обновите страницу и попробуйте снова.') + '</div>';
  }
  function statusBadge(status) {
    const st = APP_STATUS[status] || APP_STATUS.new;
    return '<span class="' + st.cls + '">' + esc(st.label) + '</span>';
  }
  function newsBadge(type) {
    const c = NEWS_CATEGORIES[type] || NEWS_CATEGORIES.announcement;
    return '<span class="' + c.cls + '">' + esc(c.label) + '</span>';
  }
  function emptyState(title, text) {
    return '<div class="empty-state"><strong>' + esc(title) + '</strong>' + esc(text || '') + '</div>';
  }
  function skeletonBlock(height) {
    return '<div class="skeleton" style="height:' + (height || 120) + 'px"></div>';
  }
  function normalizeNext(raw) {
    const s = String(raw || '').trim();
    const allowed = ['index.html', 'clan.html', 'stats.html', 'competitions.html', 'competition.html', 'join.html', 'news.html', 'extras.html', 'suggestions.html', 'account.html', 'admin.html'];
    if (allowed.indexOf(s) !== -1) return s;
    return '';
  }
  const appStatus = APP_STATUS;
  const newsCategories = NEWS_CATEGORIES;
  const diplomacyStatus = DIPLOMACY_STATUS;

  /* ---------- Предпросмотр (только localhost, тестовые данные) ---------- */
  function previewDb() {
    const d = new Date();
    const iso = (offset) => { const x = new Date(d.getTime() - (offset || 0) * 86400000); return x.getFullYear() + '-' + pad2(x.getMonth() + 1) + '-' + pad2(x.getDate()); };
    return normalizeDb({
      clan: { name: 'BLEACH', server: 'MagicWorld', founder: 'kv1nsi', motto: 'ОДИН КЛАН. ОДНА ЦЕЛЬ. ОДНО ИМЯ.', goal: 'Стать лучшим кланом и держать первое место.', position: 'Топ-1' },
      stats: { level: 53, exp: 26916, expToNext: 100, ranking: 1, members: 32, active: 27 },
      members: [
        { id: 'm1', nick: 'kv1nsi', name: '', rank: 'head', leader: true, achievements: ['Глава клана'], joinedAt: '2026-09-01' },
        { id: 'm2', nick: 'Alsu', name: '', rank: 'deputy', leader: true, achievements: ['Заместитель главы'], joinedAt: '2026-09-02' },
        { id: 'm3', nick: 'EuRoLux_', name: 'Алексей', rank: 'developer', leader: true, achievements: ['Разработчик сайта'], joinedAt: '2026-09-02' },
        { id: 'm4', nick: '123444rttt_1', name: '', rank: 'member', leader: false, achievements: ['Соклан'], joinedAt: '2026-10-11' },
        { id: 'm5', nick: 'Xx_deadforyou_xX', name: '', rank: 'member', leader: false, achievements: ['Соклан'], joinedAt: '2026-10-14' },
        { id: 'm6', nick: 'lalopoko', name: '', rank: 'member', leader: false, achievements: ['Соклан'], joinedAt: '2026-11-03' },
        { id: 'm7', nick: 'Saibier', name: '', rank: 'member', leader: false, achievements: ['Соклан'], joinedAt: '2026-11-20' }
      ],
      competitions: [
        { id: 'c1', name: 'Турнир BLEACH', place: 1, prize: '5 000 000 монет', status: 'current', result: 'Цель — занять первое место.', date: iso(2), description: 'Внутренний турнир клана на арене MagicWorld.', participants: [{ nick: 'kv1nsi', place: 1 }, { nick: 'Alsu', place: 2 }, { nick: 'EuRoLux_', place: 3 }], winners: [], prizes: [{ place: 1, label: '5 000 000 монет' }] },
        { id: 'c2', name: 'Кубок MagicWorld', place: 2, prize: '3 000 000 монет', status: 'pending', result: '', date: iso(-12), description: 'Межклановый кубок сервера.', participants: [], winners: [], prizes: [] },
        { id: 'c3', name: 'Зимний замес', place: 1, prize: '2 000 000 монет', status: 'done', result: 'Победа BLEACH.', date: iso(40), description: '', participants: [{ nick: 'kv1nsi' }], winners: [{ place: 1, nick: 'kv1nsi', prize: '2 000 000 монет' }, { place: 2, nick: 'Alsu', prize: '' }, { place: 3, nick: 'Saibier', prize: '' }], prizes: [] }
      ],
      news: [
        { id: 'n1', type: 'event', date: iso(1), title: 'Бункер', text: 'BLEACH — субботний ивент. В 19:00 по МСК официальный онлайн-конкурс.', status: 'published' },
        { id: 'n2', type: 'announcement', date: iso(6), title: 'Клан BLEACH открыт', text: 'Клан BLEACH начинает набор участников. Подать заявку можно через сайт.', status: 'published' },
        { id: 'n3', type: 'roster', date: iso(15), title: 'Изменения в составе', text: 'Состав пополнился новыми игроками.', status: 'draft' }
      ],
      achievements: [{ id: 'a1', name: 'Основание клана', description: 'Клан BLEACH создан и открыт для набора.' }, { id: 'a2', name: 'Топ-1 MagicWorld', description: 'Клан держит первое место в рейтинге сервера.' }],
      history: [
        { id: 'h1', date: iso(30), level: 49, exp: 21000, note: 'Подъём на 49 уровень' },
        { id: 'h2', date: iso(20), level: 51, exp: 23800, note: 'Победа в турнире' },
        { id: 'h3', date: iso(10), level: 52, exp: 25200, note: 'Набор новичков' },
        { id: 'h4', date: iso(2), level: 53, exp: 26916, note: 'Текущий уровень' }
      ],
      wipes: [{ id: 'w1', date: iso(45), reason: 'Серверная перезагрузка', left: '2 участника' }],
      diplomacy: [{ id: 'd1', clan: 'EPSILON', status: 'Союз' }, { id: 'd2', clan: 'ESPADA', status: 'Враги' }, { id: 'd3', clan: 'NOVA', status: 'Нейтралитет' }],
      honor: [{ id: 'h1', nick: 'kv1nsi', text: 'Основатель клана BLEACH.' }, { id: 'h2', nick: 'Alsu', text: 'Зам. Главы клана.' }],
      settings: {}
    });
  }

  /* ---------- Запуск ---------- */
  const pages = {};
  function registerPage(name, fn) { pages[name] = fn; }
  function runPage(name) {
    const root = document.getElementById('page-root');
    if (!root) return;
    if (name === 'admin') document.body.classList.add('adm-body');
    const fn = pages[name];
    if (typeof fn === 'function') {
      try { fn(root); } catch (e) {
        console.error('page init ' + name, e);
        root.innerHTML = '<section class="section"><div class="container">' + errorState('Не удалось отобразить страницу', errText(e)) + '</div></section>';
      }
    }
  }

  async function boot() {
    S.page = document.body.getAttribute('data-page') || '';
    mountChrome();
    if (S.preview) {
      S.db = previewDb();
      S.user = { id: 'preview', email: 'preview@localhost', email_confirmed_at: new Date().toISOString(), created_at: new Date().toISOString() };
      S.profile = { id: 'preview', nick: 'EuRoLux_', role: 'head', created_at: new Date().toISOString(), is_blocked: false };
      S.confirmed = true; S.role = 'head';
      S.prefs = { user_id: 'preview', theme: null, avatar_url: null };
      updateChromeSession(); renderFooter();
      S.ready = true;
      emit('state'); emit('session'); emit('ready');
      runPage(S.page);
      return;
    }
    if (supa) {
      supa.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
        if (event === 'PASSWORD_RECOVERY') {
          emit('recovery', session);
          setTimeout(() => { setSession(session); }, 0);
          return;
        }
        setTimeout(() => {
          if (event === 'SIGNED_OUT') setSession(null);
          else setSession(session);
        }, 0);
      });
    }
    await loadCloudState();
    syncDefaultFromState();
    if (supa) {
      try { const { data } = await supa.auth.getSession(); await setSession(data && data.session); }
      catch (e) { console.warn('session boot', e); }
    }
    S.ready = true;
    emit('state');
    emit('ready');
    runPage(S.page);
  }

  on('state', () => { renderFooter(); });
  on('session', () => { updateChromeSession(); });

  const api = {
    s: S, on: on, off: off, emit: emit, registerPage: registerPage,
    esc: esc, clone: clone, fmt: fmt, fmtDate: fmtDate, fmtDateTime: fmtDateTime, parseDate: parseDate, todayISO: todayISO,
    safeUrl: safeUrl, safeImage: safeImage, debounce: debounce, toInt: toInt, uid: uid, errText: errText,
    normalizeDb: normalizeDb, normalizeSettings: normalizeSettings, normalizeDiplomacyStatus: normalizeDiplomacyStatus,
    stateToCloud: stateToCloud, reloadState: reloadState, saveState: saveState, canWriteState: canWriteState,
    logJournal: logJournal, loadJournal: loadJournal, loadApplications: loadApplications, loadProfiles: loadProfiles, loadAdminUsers: loadAdminUsers,
    updateOwnNick: updateOwnNick, loadSuggestions: loadSuggestions, refreshProfile: refreshProfile, refreshSession: refreshSession, signOut: signOut,
    THEMES: THEMES, THEME_KEYS: THEME_KEYS, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    defaultTheme: defaultTheme, applyTheme: applyTheme, setTheme: setTheme, resetTheme: resetTheme, saveAvatarPref: saveAvatarPref,
    STAFF_ROLES: STAFF_ROLES, ROLE_LABELS: ROLE_LABELS, RANK_ORDER: RANK_ORDER, APP_STATUS: APP_STATUS,
    NEWS_CATEGORIES: NEWS_CATEGORIES, DIPLOMACY_STATUS: DIPLOMACY_STATUS,
    isStaff: isStaff, isConfirmed: isConfirmed, isBlocked: isBlocked, canUseProtected: canUseProtected, nick: nick, roleLabel: roleLabel,
    avatarUrl: avatarUrl, avatarHtml: avatarHtml,
    toast: toast, openModal: openModal, confirmDialog: confirmDialog,
    pageHero: pageHero, errorState: errorState, emptyState: emptyState, statusBadge: statusBadge, newsBadge: newsBadge, skeletonBlock: skeletonBlock,
    normalizeNext: normalizeNext, appStatus: APP_STATUS, newsCategories: NEWS_CATEGORIES, diplomacyStatus: DIPLOMACY_STATUS
  };
  window.BLEACH = api;
  window.epsState = {
    get user() { return S.user; }, get profile() { return S.profile; }, get db() { return S.db; },
    supabase: supa, toast: toast, applySession: refreshSession
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
