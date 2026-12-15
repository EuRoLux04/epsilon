/* ============================================================
   Bleach — сайт клана
   • Многостраничный сайт
   • Данные клана, новости, заявки, история — localStorage (демо-режим)
   • Админка: защита паролем, роли, журнал действий
   • Discord / Supabase — точки интеграции
   ============================================================ */
(() => {
  'use strict';

  const DB_KEY = 'bleach_site_db_v1';
  const ADMIN_SESSION_KEY = 'bleach_admin_session';
  const ADMIN_ACCESS_CODE = 'bleach-admin';
  const APPLICATION_STORAGE_KEY = 'bleach_join_application_v1';
  const DISCORD_INVITE = 'https://discord.gg/EG3N5yzGGe';

  /* ---------- Облако Supabase ---------- */
  const SUPABASE_URL = String(window.SUPABASE_URL || '').trim();
  const SUPABASE_KEY = String(window.SUPABASE_PUBLISHABLE_KEY || window.SUPABASE_ANON_KEY || '').trim();
  const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY && window.supabase && typeof window.supabase.createClient === 'function');
  const supabaseClient = cloudEnabled ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
  let cloudUser = null;
  let cloudProfile = null;
  let cloudProfileList = [];
  let cloudSaveTimer = null;

  /* ---------- Toast ---------- */
  const toast = document.getElementById('toast');
  let toastTimer;
  const showToast = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3000);
  };

  /* ---------- Utils ---------- */
  const escapeHtml = (str) => String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const readJSON = (key, fallback) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  };
  const saveJSON = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error(e); } };
  const fmt = (n) => Number(n || 0).toLocaleString('ru-RU');
  const formatDate = (value) => {
    if (!value) return '';
    const d = new Date(`${value}T00:00:00`);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const dateTime = (iso) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  /* ---------- Демо-данные клана (контент для демо-режима) ---------- */
  const DEFAULT_DB = () => ({
    clan: {
      name: 'Bleach',
      server: 'MagicWorld',
      founder: 'kv1nsi',
      motto: 'ОДИН КЛАН. ОДНА ЦЕЛЬ. ОДНО ИМЯ.',
      goal: 'Стать лучшим кланом и держать первое место.',
      position: 'Топ-1'
    },
    stats: { level: 1, exp: 0, expToNext: 1000, ranking: 1, members: 3, active: 3 },
    members: [
      { id: 'm1', nick: 'kv1nsi', name: '', rank: 'head', leader: true, achievements: ['Глава клана'] },
      { id: 'm2', nick: 'Alsu', name: '', rank: 'deputy', leader: true, achievements: [] },
      { id: 'm3', nick: 'EuRoLux_', name: 'Алексей', rank: 'developer', leader: true, achievements: ['Разработчик сайта'] }
    ],
    competitions: [
      { id: 'c1', name: 'Турнир Bleach', place: 1, prize: '—', status: 'current', result: 'Цель — занять первое место.' }
    ],
    news: [
      { id: 'n1', type: 'announcement', date: '2026-12-14', title: 'Клан Bleach открыт', text: 'Клан Bleach начинает набор участников. Подать заявку можно через сайт.' }
    ],
    applications: [],
    achievements: [
      { id: 'a1', name: 'Основание клана', description: 'Клан Bleach создан и открыт для набора.' }
    ],
    wipes: [],
    diplomacy: [],
    honor: [
      { id: 'h1', nick: 'kv1nsi', text: 'Основатель клана Bleach.' }
    ],
    history: [
      { id: 'h1', date: '2026-12-14', level: 1, exp: 0, note: 'Старт клана Bleach.' }
    ],
    journal: []
  });

  const loadDB = () => {
    const fallback = DEFAULT_DB();
    try { const raw = localStorage.getItem(DB_KEY); if (raw) return { ...fallback, ...JSON.parse(raw) }; } catch (e) { console.error(e); }
    return fallback;
  };
  const publicState = () => {
    const clone = { ...db };
    delete clone.applications;
    delete clone.journal;
    return clone;
  };
    const queueCloudSave = () => {
    if (!cloudEnabled) return;
    const role = (typeof effectiveProfileRole === 'function') ? effectiveProfileRole(cloudProfile) : (cloudProfile && cloudProfile.role);
    if (!ADMIN_ROLES.includes(role)) return;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(async () => {
      try {
        const { error } = await supabaseClient
          .from('epsilon_state')
          .upsert({ id: 1, data: publicState(), updated_at: new Date().toISOString() }, { onConflict: 'id' });
        if (error) {
          console.error('cloud save', error);
          showToast('Не удалось сохранить в Supabase: ' + (error.message || error.details || 'ошибка'));
        }
      } catch (err) {
        console.error(err);
        showToast('Ошибка сохранения в облако: ' + (err.message || err));
      }
    }, 350);
  };
  const saveDB = () => {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { console.error(e); }
    queueCloudSave();
  };
  const LEADER_RANKS = ['head', 'deputy'];
  const RANKS = [
    { key: 'head', label: 'Глава', group: 'head' },
    { key: 'deputy', label: 'Заместитель', group: 'deputy' },
    { key: 'developer', label: 'Разработчик', group: 'developer' },
    { key: 'member', label: 'Участник', group: 'member' }
  ];
  const rankLabel = (key) => (RANKS.find((r) => r.key === key) || { label: key || 'Участник' }).label;
  const rankGroupOf = (rankKey) => {
    const r = RANKS.find((x) => x.key === rankKey);
    return (r && r.group) || 'member';
  };

  /* ---------- Роли админки и права ---------- */
  const ADMIN_ROLES = ['head', 'deputy', 'developer'];
  const ROLE_LABELS = { head: 'Глава', deputy: 'Заместитель', developer: 'Разработчик', member: 'Участник' };
  const TRUSTED_ADMIN_NICKS = {
    kv1nsi: 'head',
    alsu: 'deputy',
    eurolux_: 'developer',
    'eurolux-dev': 'developer'
  };
  const trustedRoleForProfile = (profile) => {
    const nick = String((profile && profile.nick) || (cloudUser?.user_metadata?.nick) || '').trim().toLowerCase();
    if (TRUSTED_ADMIN_NICKS[nick]) return TRUSTED_ADMIN_NICKS[nick];
    const email = String((cloudUser && cloudUser.email) || '').trim().toLowerCase();
    if (email === 'kv1nsi@bleach.gg') return 'head';
    if (email === 'alsu@bleach.gg') return 'deputy';
    if (email === 'eurolux_@bleach.gg' || email === 'eurolux.dev@bleach.gg' || email === 'eurolux_@epsilon.gg') return 'developer';
    return null;
  };
  const effectiveProfileRole = (profile) => {
    if (!profile) return null;
    if (ADMIN_ROLES.includes(profile.role)) return profile.role;
    return trustedRoleForProfile(profile);
  };
  const canAssignRole = (actorRole, targetRank) => {
    if (actorRole === 'head' || actorRole === 'developer') return true;
    if (actorRole === 'deputy') return targetRank !== 'head' && targetRank !== 'developer';
    return false;
  };
  const on = (id, evt, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(evt, fn); };

  const loadAdminSession = () => readJSON(ADMIN_SESSION_KEY, null);
  const saveAdminSession = (s) => { try { if (s) localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) { console.error(e); } };
  const syncAdminSessionFromProfile = () => {
    /* cloud admin rights are derived from cloudProfile dynamically in getAdminSession() */
  };
  const getAdminSession = () => {
    if (cloudEnabled) {
      const role = effectiveProfileRole(cloudProfile) || trustedRoleForProfile(null);
      return role ? { role, code: 'cloud' } : null;
    }
    return adminSession && adminSession.code === ADMIN_ACCESS_CODE ? adminSession : null;
  };

  let db = loadDB();
  let adminSession = loadAdminSession();
  let editingMemberId = null;
  let editingCompetitionId = null;

  /* ---------- Рендер: последние новости в hero ---------- */
  const renderHeroNews = () => {
    const box = document.getElementById('hero-news');
    if (!box) return;
    const news = [...(db.news || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 3);
    box.innerHTML = news.length
      ? news.map((n) => `<li><span class="hero__news-date">${formatDate(n.date)}</span><b>${escapeHtml(n.title)}</b></li>`).join('')
      : '<li>Событий пока нет.</li>';
  };

  /* ---------- Рендер: состав клана ---------- */
  const renderClanList = () => {
    const box = document.getElementById('clan-list');
    if (!box) return;
    box.innerHTML = (db.members || []).map((m) => `
      <div class="admin-item" data-member-id="${m.id}" data-rank-group="${rankGroupOf(m.rank)}">
        <span class="admin-item__main">${escapeHtml(m.nick)}${m.name ? ' · ' + escapeHtml(m.name) : ''} · ${escapeHtml(rankLabel(m.rank))}</span>
        <span class="admin-item__ach">${(m.achievements || []).map((a) => `<span class="tag">${escapeHtml(a)}</span>`).join('')}</span>
      </div>`).join('')
      || '<p class="admin-empty">Состав клана пока пуст.</p>';
  };

  /* ---------- Рендер: руководство ---------- */
  const renderLeadership = () => {
    const box = document.getElementById('clan-leadership');
    if (!box) return;
    const leaders = (db.members || []).filter((m) => m.leader);
    box.innerHTML = leaders.length
      ? leaders.map((m) => `
        <div class="admin-item">
          <span class="admin-item__main">${escapeHtml(m.nick)} · ${escapeHtml(rankLabel(m.rank))}</span>
          <span class="admin-item__ach">${(m.achievements || []).map((a) => `<span class="tag">${escapeHtml(a)}</span>`).join('')}</span>
        </div>`).join('')
      : '<p class="admin-empty">Руководство пока не назначено.</p>';
  };

  /* ---------- Рендер: статистика, история, опыт ---------- */
  const setStatValue = (id, value, counter = true) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = fmt(value);
    if (counter) el.dataset.counter = String(Number(value) || 0);
  };
  const renderStats = () => {
    const stats = db.stats || {};
    setStatValue('stat-level', stats.level);
    setStatValue('stat-exp', stats.exp);
    setStatValue('stat-exp-next', stats.expToNext);
    setStatValue('stat-position', stats.ranking);
    setStatValue('stat-members', stats.members);
    setStatValue('stat-active', stats.active);
    setStatValue('stat-exp-total', stats.exp);
    setStatValue('stat-exp-next-total', stats.expToNext);
    setStatValue('xp-level', stats.level);
    setStatValue('xp-total', stats.exp);
    setStatValue('xp-exp-next', stats.expToNext);
    setStatValue('hero-position', stats.ranking);
    setStatValue('hero-level', stats.level);
    setStatValue('hero-exp', stats.exp);
    setStatValue('hero-members', stats.members);

    const exp = Number(stats.exp) || 0;
    const expToNext = Number(stats.expToNext) || 0;
    const percent = exp + expToNext > 0 ? Math.min(100, Math.round((exp / (exp + expToNext)) * 100)) : 0;
    const fill = document.getElementById('stat-progress-fill');
    if (fill) fill.style.width = `${percent}%`;
    const label = document.getElementById('stat-progress-label');
    if (label) label.textContent = `${percent}% · до следующего уровня`;

    renderHistory();
  };

  const renderHistory = () => {
    const box = document.getElementById('clan-history');
    if (!box) return;
    box.innerHTML = (db.history || []).map((h) => `
      <div class="mini-item">
        <span class="mini-item__label">${formatDate(h.date)} · Уровень ${h.level}</span>
        <span class="mini-item__value">${fmt(h.exp)} XP · ${escapeHtml(h.note || '')}</span>
      </div>`).join('')
      || '<p class="admin-empty">История пока пуста.</p>';
  };

  /* ---------- Рендер: соревнования ---------- */
  const renderCompetitions = () => {
    const box = document.getElementById('competitions-list');
    if (!box) return;
    box.innerHTML = (db.competitions || []).map((c) => `
      <article class="card feature comp-card reveal">
        <span class="feature__num">#${String(c.place || 0).padStart(2, '0')}</span>
        <div class="feature__icon">${c.status === 'done' ? '◈' : '◉'}</div>
        <h3>${escapeHtml(c.name || `Место №${c.place}`)}</h3>
        <p>Призовые: <b>${escapeHtml(c.prize || '')}</b></p>
        <p>${escapeHtml(c.result || '')}</p>
      </article>`).join('')
      || '<p class="admin-empty">Турниров пока нет.</p>';
    observeRevealed();
  };

  /* ---------- Рендер: новости ---------- */
  const NEWS_BADGE = { announcement: '◈', recruitment: '✦', result: '◉', roster: '◎', event: '◈' };
  const NEWS_LABEL = { announcement: 'Объявление', recruitment: 'Набор', result: 'Результат', roster: 'Состав', event: 'Событие' };
  const renderNews = () => {
    const box = document.getElementById('news-grid');
    if (!box) return;
    box.innerHTML = (db.news || []).map((n) => `
      <article class="card feature news-card reveal">
        <span class="badge badge--${n.type || 'announcement'}">${NEWS_LABEL[n.type] || 'Новость'}</span>
        <h3>${escapeHtml(n.title)}</h3>
        <p>${escapeHtml(n.text)}</p>
      </article>`).join('')
      || '<p class="admin-empty">Новостей пока нет.</p>';
    observeRevealed();
  };

  /* ---------- Рендер: достижения / вайпы / дипломатия / почёта ---------- */
  const renderAchievementList = () => {
    const box = document.getElementById('achievement-list');
    if (!box) return;
    box.innerHTML = (db.achievements || []).map((a) => `
      <div class="mini-item">
        <span class="mini-item__label">${escapeHtml(a.name)}</span>
        <span class="mini-item__value">${escapeHtml(a.description || '')}</span>
      </div>`).join('') || '<p class="admin-empty">Достижений пока нет.</p>';
  };
  const renderWipeList = () => {
    const box = document.getElementById('wipe-list');
    if (!box) return;
    box.innerHTML = (db.wipes || []).map((w) => `
      <div class="mini-item">
        <span class="mini-item__label">${formatDate(w.date)} · ${escapeHtml(w.reason || '')}</span>
        <span class="mini-item__value">${escapeHtml(w.left || '—')}</span>
      </div>`).join('') || '<p class="admin-empty">История вайпов пока пуста.</p>';
  };
  const renderDiplomacyList = () => {
    const box = document.getElementById('diplo-list');
    if (!box) return;
    box.innerHTML = (db.diplomacy || []).map((d) => `
      <div class="mini-item">
        <span class="mini-item__label">${escapeHtml(d.clan || '')}</span>
        <span class="mini-item__value">${escapeHtml(d.status || '')}</span>
      </div>`).join('') || '<p class="admin-empty">Дипломатических связей пока нет.</p>';
  };
  const renderHonorList = () => {
    const box = document.getElementById('honor-list');
    if (!box) return;
    box.innerHTML = (db.honor || []).map((h) => `
      <div class="mini-item">
        <span class="mini-item__label">${escapeHtml(h.nick || '')}</span>
        <span class="mini-item__value">${escapeHtml(h.text || '')}</span>
      </div>`).join('') || '<p class="admin-empty">На доске почёта пока пусто.</p>';
  };

  /* ---------- Рендер: админка ---------- */
  const renderAdminMembers = () => {
    const box = document.getElementById('epsilon-admin-members');
    if (!box) return;
    box.innerHTML = (db.members || []).map((m) => `
      <div class="admin-item" data-member-id="${m.id}">
        <span class="admin-item__main">${escapeHtml(m.nick)}${m.name ? ' · ' + escapeHtml(m.name) : ''} · ${escapeHtml(rankLabel(m.rank))}</span>
        <span class="admin-item__ach">${(m.achievements || []).map((a) => `<span class="tag">${escapeHtml(a)}</span>`).join('')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-member="${m.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-member="${m.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Участников пока нет.</p>';
  };

  const renderAdminCompetitions = () => {
    const box = document.getElementById('epsilon-admin-competitions');
    if (!box) return;
    box.innerHTML = (db.competitions || []).map((c) => `
      <div class="admin-item" data-comp-id="${c.id}">
        <span class="admin-item__main">Место №${c.place} — ${escapeHtml(c.prize || '')}</span>
        <span class="admin-item__ach">${escapeHtml(c.result || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-comp="${c.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-comp="${c.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Турниров пока нет.</p>';
  };

  const renderAdminNews = () => {
    const box = document.getElementById('epsilon-admin-news');
    if (!box) return;
    box.innerHTML = (db.news || []).map((n) => `
      <div class="admin-item" data-news-id="${n.id}">
        <span class="admin-item__main">${escapeHtml(n.title)} · ${NEWS_LABEL[n.type] || 'Новость'}</span>
        <span class="admin-item__ach">${formatDate(n.date)}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-del-news="${n.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Новостей пока нет.</p>';
  };

  const APPLICATION_STATUS_LABELS = { new: 'Новая', accepted: 'Одобрена', declined: 'Отклонена' };
  const applicationAnswers = (a) => {
    const rows = [
      ['Возраст', a.age],
      ['Основной сервер', a.server],
      ['PvP-навыки', a.pvp ? `${a.pvp} / 10` : ''],
      ['Время в игре', a.time],
      ['Discord', a.discord],
      ['Почему Bleach', a.why],
      ['Личная выгода или команда', a.team],
      ['Предложение за информацию о базе', a.info],
      ['Уход друзей из клана', a.friends],
      ['Конфликт с руководством', a.conflict],
      ['Сообщение', a.message]
    ];
    return rows.filter(([, value]) => value).map(([label, value]) => `
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>`).join('');
  };
  const renderAdminApplications = () => {
    const box = document.getElementById('epsilon-admin-applications');
    if (!box) return;
    box.innerHTML = (db.applications || []).map((a) => `
      <div class="admin-item" data-application-id="${a.id}">
        <span class="admin-item__main">${escapeHtml(a.nick)} · ${escapeHtml(a.discord || 'Discord не указан')}</span>
        <span class="admin-item__ach">${escapeHtml(APPLICATION_STATUS_LABELS[a.status] || 'Новая')} · ${formatDate(a.date)}</span>
        <details class="application-details">
          <summary>Ответы на анкету</summary>
          <dl>${applicationAnswers(a) || '<dd>Ответы не заполнены.</dd>'}</dl>
        </details>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-approve-application="${a.id}">Одобрить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-application="${a.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Заявок пока нет. Новые анкеты появятся здесь после отправки на странице «Вступление».</p>';
  };

  const renderAdminAchievements = () => {
    const box = document.getElementById('epsilon-admin-achievements');
    if (!box) return;
    box.innerHTML = (db.achievements || []).map((a) => `
      <div class="admin-item" data-achievement-id="${a.id}">
        <span class="admin-item__main">${escapeHtml(a.name)}</span>
        <span class="admin-item__ach">${escapeHtml(a.description || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-del-achievement="${a.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Достижений пока нет.</p>';
  };


  const renderAdminWipes = () => {
    const box = document.getElementById('epsilon-admin-wipes');
    if (!box) return;
    box.innerHTML = (db.wipes || []).map((w) => `
      <div class="admin-item">
        <span class="admin-item__main">${formatDate(w.date)} — ${escapeHtml(w.left || '')}</span>
        <span class="admin-item__ach">${escapeHtml(w.reason || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-wipe="${w.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-wipe="${w.id}">Удалить</button>
        </span>
      </div>`).join('') || '<p class="admin-empty">Вайпов нет.</p>';
  };

  const renderAdminDiplomacy = () => {
    const box = document.getElementById('epsilon-admin-diplomacy');
    if (!box) return;
    box.innerHTML = (db.diplomacy || []).map((d) => `
      <div class="admin-item">
        <span class="admin-item__main">${escapeHtml(d.clan)}</span>
        <span class="admin-item__ach">${escapeHtml(d.status || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-diplomacy="${d.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-diplomacy="${d.id}">Удалить</button>
        </span>
      </div>`).join('') || '<p class="admin-empty">Записей дипломатии нет.</p>';
  };

  const renderAdminHonor = () => {
    const box = document.getElementById('epsilon-admin-honor');
    if (!box) return;
    box.innerHTML = (db.honor || []).map((h) => `
      <div class="admin-item">
        <span class="admin-item__main">${escapeHtml(h.nick)}</span>
        <span class="admin-item__ach">${escapeHtml(h.text || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-honor="${h.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-honor="${h.id}">Удалить</button>
        </span>
      </div>`).join('') || '<p class="admin-empty">Записей нет.</p>';
  };
  const renderAdminHistory = () => {
    const box = document.getElementById('admin-history');
    if (!box) return;
    box.innerHTML = (db.history || []).map((h) => `
      <div class="admin-item" data-history-id="${h.id}">
        <span class="admin-item__main">${formatDate(h.date)} · Уровень ${h.level}</span>
        <span class="admin-item__ach">${fmt(h.exp)} XP · ${escapeHtml(h.note || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-edit-history="${h.id}">Изменить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-history="${h.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">История пока пуста.</p>';
  };

  const JOURNAL_LABELS = {
    'admin.login': 'Авторизация',
    'clan.info': 'Информация клана',
    'stats.update': 'Статистика',
    'member.add': 'Участник добавлен',
    'member.update': 'Участник изменён',
    'member.del': 'Участник удалён',
    'comp.add': 'Соревнование добавлено',
    'comp.update': 'Соревнование изменено',
    'comp.del': 'Соревнование удалено',
    'news.add': 'Новость добавлена',
    'news.del': 'Новость удалена',
    'achievement.add': 'Достижение добавлено',
    'achievement.del': 'Достижение удалено',
    'history.add': 'История добавлена',
    'history.del': 'История удалена',
    'application.add': 'Заявка отправлена',
    'application.approve': 'Заявка одобрена',
    'application.del': 'Заявка удалена'
  };
  const renderJournal = () => {
    const box = document.getElementById('admin-journal');
    if (!box) return;
    box.innerHTML = (db.journal || []).slice(0, 8).map((j) => `
      <div class="admin-item">
        <span>${escapeHtml(JOURNAL_LABELS[j.action] || j.action)} · ${dateTime(j.time)}</span>
        <span>${escapeHtml(j.detail || '')}</span>
      </div>`).join('')
      || '<p class="admin-empty">Журнал пуст.</p>';
  };

  const addJournal = (action, detail) => {
    db.journal = db.journal || [];
    db.journal.unshift({ time: new Date().toISOString(), action, detail });
    if (db.journal.length > 30) db.journal = db.journal.slice(0, 30);
    saveDB();
    renderJournal();
  };

  /* ---------- Облако: данные, аккаунты, заявки ---------- */
  const rerenderAll = () => {
    renderHeroNews();
    renderClanList();
    renderLeadership();
    renderStats();
    renderCompetitions();
    renderNews();
    renderAchievementList();
    renderWipeList();
    renderDiplomacyList();
    renderHonorList();
    renderAdminMembers();
    renderAdminCompetitions();
    renderAdminNews();
    renderAdminApplications();
    renderAdminAchievements();
    renderAdminHistory();
    renderAdminWipes();
    renderAdminDiplomacy();
    renderAdminHonor();
    renderJournal();
    renderRightsList();
    applyAdminAccess();
  };

  const loadCloudState = async () => {
    if (!cloudEnabled) return;
    try {
      const { data, error } = await supabaseClient.from('epsilon_state').select('data').eq('id', 1).maybeSingle();
      if (error) { console.warn('cloud state', error); return; }
      const cloud = data && data.data && typeof data.data === 'object' ? data.data : null;
      const isOldEpsilonState = cloud && cloud.clan && String(cloud.clan.name || '').toUpperCase() === 'EPSILON';
      if (cloud && Object.keys(cloud).length && !isOldEpsilonState) {
        db = { ...DEFAULT_DB(), ...cloud, applications: db.applications || [], journal: db.journal || [] };
        saveJSON(DB_KEY, db);
        rerenderAll();
        try { if (typeof window.__epsRerenderV2 === 'function') window.__epsRerenderV2(); } catch(e) {}
      } else {
        // Старое состояние EPSILON или пустое состояние — используем новые дефолты Bleach.
        db = { ...DEFAULT_DB(), applications: db.applications || [], journal: db.journal || [] };
        saveJSON(DB_KEY, db);
        rerenderAll();
        try { if (typeof window.__epsRerenderV2 === 'function') window.__epsRerenderV2(); } catch(e) {}
        if (getAdminSession()) queueCloudSave();
      }
    } catch (err) { console.error(err); }
  };

  const loadCloudProfiles = async () => {
    if (!cloudEnabled) return;
    const { data, error } = await supabaseClient
      .from('epsilon_profiles')
      .select('id,nick,role,created_at')
      .order('created_at', { ascending: true });
    if (error) { console.warn('cloud profiles', error); return; }
    cloudProfileList = data || [];
  };

  const loadCloudApplications = async () => {
    if (!cloudEnabled || !getAdminSession()) return;
    const { data, error } = await supabaseClient
      .from('epsilon_applications')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) { console.warn('cloud applications', error); return; }
    db.applications = (data || []).map((a) => ({
      id: a.id,
      nick: a.nick,
      discord: a.discord,
      age: a.age,
      server: a.server,
      pvp: a.pvp,
      time: a.time,
      why: a.why,
      team: a.team,
      info: a.info,
      friends: a.friends,
      conflict: a.conflict,
      consent: a.consent,
      date: a.created_at ? String(a.created_at).slice(0, 10) : '',
      status: a.status || 'new'
    }));
    renderAdminApplications();
  };

  const loadMyApplication = async () => {
    if (!cloudEnabled || !cloudUser) return;
    const { data, error } = await supabaseClient
      .from('epsilon_applications')
      .select('id,nick,created_at')
      .eq('user_id', cloudUser.id)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error || !data || !data.length) return;
    const saved = { nick: data[0].nick, id: data[0].id, date: data[0].created_at ? String(data[0].created_at).slice(0, 10) : '' };
    saveJSON(APPLICATION_STORAGE_KEY, saved);
    if (document.getElementById('join-form-wrap')) showApplicationSuccess(saved);
  };

    const updateAccountLink = () => {
    const link = document.getElementById('account-link');
    if (!link) return;
    if (cloudUser) {
      link.textContent = cloudProfile?.nick || cloudUser.email || 'Кабинет';
      link.href = 'account.html';
      link.title = 'Личный кабинет';
      link.classList.add('is-active-user');
    } else {
      link.textContent = 'Войти';
      const page = location.pathname.split('/').pop() || 'index.html';
      link.href = `auth.html?next=${encodeURIComponent(page)}`;
      link.title = 'Вход и регистрация';
      link.classList.remove('is-active-user');
    }
  };

const mountAccountLink = () => {
    if (!cloudEnabled) return;
    const actions = document.querySelector('.header-actions');
    if (!actions || document.getElementById('account-link')) return;
    const link = document.createElement('a');
    link.id = 'account-link';
    link.className = 'btn btn--ghost btn--small';
    link.href = 'account.html';
    actions.appendChild(link);
    updateAccountLink();
  };

  const setAuthStatus = (message, type = 'info') => {
    const el = document.getElementById('auth-status');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('is-error', 'is-success');
    if (type === 'error') el.classList.add('is-error');
    if (type === 'success') el.classList.add('is-success');
  };

  const authRedirect = () => {
    const next = new URLSearchParams(location.search).get('next');
    const safe = next && /^[a-z0-9._-]+\.html$/i.test(next) ? next : 'index.html';
    location.href = safe;
  };

  const applyCloudSession = async (session) => {
    cloudUser = session && session.user ? session.user : null;
    cloudProfile = null;
    cloudProfileList = [];
    if (cloudUser) {
      const { data, error } = await supabaseClient
        .from('epsilon_profiles')
        .select('id,nick,role,created_at')
        .eq('id', cloudUser.id)
        .maybeSingle();
      if (!error) cloudProfile = data;
      if (!cloudProfile) {
        // fallback for old/broken profile rows: keep local admin by trusted nick
        const nick = String(cloudUser.user_metadata?.nick || cloudUser.email?.split('@')[0] || '');
        cloudProfile = { id: cloudUser.id, nick, role: trustedRoleForProfile({ nick, role: 'member' }) || 'member' };
      }
      // ensure admin session is synced before loading cloud data
      syncAdminSessionFromProfile();
      if (getAdminSession()) {
        await loadCloudProfiles();
        await loadCloudApplications();
      }
      await loadMyApplication();
    } else {
      syncAdminSessionFromProfile();
    }
    updateAccountLink();
    applyAdminAccess();
    updateJoinAccess();
    try { window.dispatchEvent(new CustomEvent('eps:session')); if (typeof window.__epsRerenderV2 === 'function') window.__epsRerenderV2(); } catch(e) {}
  };

  const lockDiscord = () => {
    const gate = document.getElementById('discord-gate');
    if (gate) { gate.classList.add('is-locked'); gate.classList.remove('is-unlocked'); }
    const icon = document.getElementById('discord-gate-icon');
    if (icon) icon.textContent = '🔒';
    const title = document.getElementById('discord-gate-title');
    if (title) title.textContent = 'Discord откроется после заявки';
    const text = document.getElementById('discord-gate-text');
    if (text) text.textContent = 'Сначала заполни и отправь обязательную анкету. Ссылка на Discord-сервер Bleach появится здесь сразу после отправки.';
    const link = document.getElementById('discord-gate-link');
    if (link) link.hidden = true;
  };

  const updateJoinAccess = () => {
    const wrap = document.getElementById('join-form-wrap');
    const required = document.getElementById('join-auth-required');
    if (!wrap || !required) return;
    if (!cloudEnabled) { required.hidden = true; return; }
    if (!cloudUser) {
      wrap.hidden = true;
      required.hidden = false;
      const success = document.getElementById('join-success');
      if (success) success.hidden = true;
      lockDiscord();
      return;
    }
    required.hidden = true;
    const saved = readJSON(APPLICATION_STORAGE_KEY, null);
    if (saved && saved.nick) showApplicationSuccess(saved);
    else wrap.hidden = false;
  };

  /* ---------- Доступ и права админки ---------- */
  const toggleAdminCard = (id, allowed) => { const el = document.getElementById(id); if (el) el.hidden = !allowed; };
  const updateNavAdmin = () => {
    const link = document.querySelector('.site-nav a.nav-admin');
    if (link) link.style.display = '';
  };
  const populateAdminForms = () => {
    const setVal = (id, value) => { const el = document.getElementById(id); if (el) el.value = value ?? ''; };
    setVal('clan-motto', db.clan?.motto);
    setVal('clan-goal', db.clan?.goal);
    setVal('clan-founder', db.clan?.founder);
    setVal('admin-stat-level', db.stats?.level);
    setVal('admin-stat-exp', db.stats?.exp);
    setVal('admin-stat-exp-next', db.stats?.expToNext);
    setVal('admin-stat-ranking', db.stats?.ranking);
    setVal('admin-stat-members', db.stats?.members);
    setVal('admin-stat-active', db.stats?.active);
  };
  const renderRightsList = () => {
    const box = document.getElementById('admin-rights-list');
    if (!box) return;
    const s = getAdminSession();
    const actor = s ? s.role : '';
    if (cloudEnabled) {
      box.innerHTML = (cloudProfileList || []).map((p) => {
        const isSelf = cloudUser && p.id === cloudUser.id;
        return `
          <div class="admin-item">
            <span class="admin-item__main">${escapeHtml(p.nick)}${isSelf ? ' (это вы)' : ''}</span>
            <span class="admin-item__ach">${escapeHtml(ROLE_LABELS[effectiveProfileRole(p) || p.role] || 'Участник')}</span>
            <span class="admin-actions">
              <select class="admin-select" data-profile-role="${p.id}" ${isSelf ? 'disabled' : ''}>
                ${RANKS.map((r) => `<option value="${r.key}" ${r.key === (effectiveProfileRole(p) || p.role) ? 'selected' : ''} ${canAssignRole(actor, r.key) ? '' : 'disabled'}>${r.label}</option>`).join('')}
              </select>
              <button class="btn btn--ghost btn--small" type="button" data-profile-save="${p.id}" ${isSelf ? 'disabled' : ''}>Сохранить</button>
            </span>
          </div>`;
      }).join('')
        || '<p class="admin-empty">Зарегистрированных аккаунтов пока нет. После регистрации игроков они появятся здесь.</p>';
      return;
    }
    box.innerHTML = (db.members || []).map((m) => `
      <div class="admin-item">
        <span class="admin-item__main">${escapeHtml(m.nick)}${m.name ? ' · ' + escapeHtml(m.name) : ''}</span>
        <span class="admin-actions">
          <select class="admin-select" data-rights-select="${m.id}">
            ${RANKS.map((r) => `<option value="${r.key}" ${r.key === m.rank ? 'selected' : ''} ${canAssignRole(actor, r.key) ? '' : 'disabled'}>${r.label}</option>`).join('')}
          </select>
          <button class="btn btn--ghost btn--small" type="button" data-rights-save="${m.id}">Сохранить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Участников пока нет.</p>';
  };
  const syncMemberRankOptions = () => {
    const s = getAdminSession();
    const actor = s ? s.role : '';
    document.querySelectorAll('#member-rank option').forEach((o) => { o.disabled = !canAssignRole(actor, o.value); });
  };
  const applyAdminAccess = () => {
    const s = getAdminSession();
    const allowed = Boolean(s) && ADMIN_ROLES.includes(s.role);
    const isHeadOrDeputy = allowed && (s.role === 'head' || s.role === 'deputy');
    toggleAdminCard('admin-clan-card', allowed);
    toggleAdminCard('admin-stats-card', allowed);
    toggleAdminCard('admin-achievements-card', allowed);
    toggleAdminCard('admin-history-card', allowed);
    toggleAdminCard('admin-rights-card', allowed);
    toggleAdminCard('admin-members-card', allowed);
    toggleAdminCard('admin-competitions-card', allowed);
    toggleAdminCard('admin-news-card', allowed);
    toggleAdminCard('admin-applications-card', allowed);
    toggleAdminCard('admin-wipes-card', allowed);
    toggleAdminCard('admin-diplomacy-card', allowed);
    toggleAdminCard('admin-honor-card', allowed);
    const authForm = document.getElementById('admin-auth-form');
    const cloudGate = document.getElementById('admin-cloud-gate');
    const logout = document.getElementById('admin-logout');
    updateNavAdmin();
    const state = document.getElementById('admin-auth-state');
    if (cloudEnabled) {
      if (authForm) authForm.hidden = true;
      if (cloudGate) cloudGate.hidden = allowed;
      if (logout) {
        logout.hidden = !cloudUser;
        logout.textContent = cloudUser ? `Выйти (${cloudProfile?.nick || cloudUser.email})` : 'Выйти из панели';
      }
      if (state) {
        if (allowed) state.textContent = `Статус: ${cloudProfile?.nick || cloudUser.email} · роль: ${ROLE_LABELS[s.role]}`;
        else if (cloudUser) state.textContent = `Статус: аккаунт ${cloudProfile?.nick || cloudUser.email} · роль «${ROLE_LABELS[cloudProfile?.role] || 'Участник'}» — доступ только у руководства`;
        else state.textContent = 'Статус: войдите в аккаунт главы, заместителя или разработчика';
      }
    } else {
      if (authForm) authForm.hidden = Boolean(allowed);
      if (cloudGate) cloudGate.hidden = true;
      if (logout) { logout.hidden = !allowed; logout.textContent = 'Выйти из панели'; }
      if (state) state.textContent = allowed
        ? `Статус: авторизация активна · роль: ${ROLE_LABELS[s.role]}`
        : 'Статус: без авторизации · доступ есть только у главы, и заместителя';
    }
    if (allowed) { populateAdminForms(); renderRightsList(); syncMemberRankOptions(); }
  };

  /* ---------- Админка: авторизация ---------- */
  on('admin-auth-form', 'submit', (e) => {
    e.preventDefault();
    if (cloudEnabled) {
      location.href = 'auth.html?next=admin.html';
      return;
    }
    const password = document.getElementById('admin-password').value;
    const role = document.getElementById('admin-role').value || 'head';
    if (password !== ADMIN_ACCESS_CODE) { showToast('Неверный пароль доступа'); return; }
    if (!ADMIN_ROLES.includes(role)) { showToast('У этой роли нет доступа к панели'); return; }
    adminSession = { code: ADMIN_ACCESS_CODE, role, loggedAt: new Date().toISOString() };
    saveAdminSession(adminSession);
    addJournal('admin.login', `Вход в панель управления · роль: ${ROLE_LABELS[role]}`);
    applyAdminAccess();
    showToast('Доступ к управлению разрешён');
  });

  on('admin-logout', 'click', async () => {
    if (cloudEnabled) {
      await supabaseClient.auth.signOut();
      cloudUser = null;
      cloudProfile = null;
      cloudProfileList = [];
      applyAdminAccess();
      updateAccountLink();
      showToast('Вы вышли из аккаунта');
      return;
    }
    adminSession = null;
    saveAdminSession(null);
    applyAdminAccess();
    showToast('Вы вышли из панели');
  });

  /* ---------- Админка: информация и статистика ---------- */
  on('admin-clan-form', 'submit', (e) => {
    e.preventDefault();
    const motto = document.getElementById('clan-motto').value.trim();
    const goal = document.getElementById('clan-goal').value.trim();
    const founder = document.getElementById('clan-founder').value.trim();
    db.clan = db.clan || {};
    db.clan.motto = motto;
    db.clan.goal = goal;
    db.clan.founder = founder;
    saveDB();
    addJournal('clan.info', `Обновлена информация клана · глава: ${founder || '—'}`);
    const founderEl = document.getElementById('info-founder');
    if (founderEl) founderEl.textContent = founder || '—';
    const positionEl = document.getElementById('info-position');
    if (positionEl) positionEl.textContent = db.clan.position || 'Топ-3';
    showToast('Информация клана обновлена');
  });

    on('admin-stats-form', 'submit', (e) => {
    e.preventDefault();
    const level = Number(document.getElementById('admin-stat-level').value) || 0;
    const exp = Number(document.getElementById('admin-stat-exp').value) || 0;
    const expNext = Number(document.getElementById('admin-stat-exp-next').value) || 0;
    const ranking = Number(document.getElementById('admin-stat-ranking').value) || 0;
    const members = Number(document.getElementById('admin-stat-members').value) || 0;
    const active = Number(document.getElementById('admin-stat-active').value) || 0;
    db.stats = db.stats || {};
    db.stats.level = level;
    db.stats.exp = exp;
    db.stats.expToNext = expNext;
    db.stats.ranking = ranking;
    db.stats.members = members;
    db.stats.active = active;
    saveDB();
    addJournal('stats.update', `Обновлена статистика: уровень ${level}, опыт ${exp}, рейтинг ${ranking}`);
    try { renderStats(); } catch(e) {}
    try { if (typeof window.__epsRerenderV2 === 'function') window.__epsRerenderV2(); } catch(e) {}
    showToast('Статистика сохранена');
  });

  /* ---------- Админка: участники ---------- */

  on('admin-member-form', 'submit', (e) => {
    e.preventDefault();
    const nick = document.getElementById('member-nick').value.trim();
    const rank = document.getElementById('member-rank').value;
    const achievements = document.getElementById('member-achievements').value.split(',').map((s) => s.trim()).filter(Boolean);
    if (!nick) { showToast('Укажите игровой ник'); return; }
    const session = getAdminSession();
    if (!session || !canAssignRole(session.role, rank)) { showToast('Недостаточно прав для назначения этой роли'); return; }
    if (editingMemberId) {
      const m = (db.members || []).find((x) => x.id === editingMemberId);
      if (m) { m.nick = nick; m.rank = rank; m.achievements = achievements; m.leader = LEADER_RANKS.includes(rank); addJournal('member.update', `Обновлён участник ${nick} · ${rankLabel(rank)}`); }
    } else {
      db.members.push({ id: `m${Date.now().toString(36)}`, nick, rank, leader: LEADER_RANKS.includes(rank), achievements });
      addJournal('member.add', `Добавлен участник ${nick} · ${rankLabel(rank)}`);
    }
    const wasEditing = Boolean(editingMemberId);
    editingMemberId = null;
    const form = document.getElementById('admin-member-form');
    if (form) form.reset();
    document.getElementById('member-nick').value = '';
    document.getElementById('member-rank').value = 'member';
    document.getElementById('member-achievements').value = '';
    renderClanList();
    renderAdminMembers();
    renderRightsList();
    showToast(wasEditing ? 'Участник обновлён' : 'Участник добавлен');
  });

  /* ---------- Админка: соревнования ---------- */
  on('admin-competition-form', 'submit', (e) => {
    e.preventDefault();
    const place = Number(document.getElementById('comp-place').value) || 0;
    const prize = document.getElementById('comp-prize').value.trim();
    const status = document.getElementById('comp-status').value;
    const result = document.getElementById('comp-result').value.trim();
    if (!place) { showToast('Укажите место'); return; }
    if (editingCompetitionId) {
      const c = (db.competitions || []).find((x) => x.id === editingCompetitionId);
      if (c) { c.place = place; c.prize = prize; c.status = status; c.result = result; addJournal('comp.update', `Обновлено соревнование · место ${place}`); }
    } else {
      db.competitions.push({ id: `c${Date.now().toString(36)}`, name: 'Турнир Bleach', place, prize, status, result });
      addJournal('comp.add', `Добавлено соревнование · место ${place}`);
    }
    const wasEditing = Boolean(editingCompetitionId);
    editingCompetitionId = null;
    const form = document.getElementById('admin-competition-form');
    if (form) form.reset();
    const editingIdEl = document.getElementById('comp-editing-id');
    if (editingIdEl) editingIdEl.value = '';
    renderCompetitions();
    renderAdminCompetitions();
    showToast(wasEditing ? 'Соревнование обновлено' : 'Соревнование добавлено');
  });

  /* ---------- Админка: новости ---------- */
    let editingNewsId = null;
  on('admin-news-form', 'submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('news-title').value.trim();
    const type = document.getElementById('news-type').value;
    const date = document.getElementById('news-date').value || new Date().toISOString().slice(0, 10);
    const text = document.getElementById('news-text').value.trim();
    if (!title || !text) { showToast('Заполните заголовок и текст новости'); return; }
    if (editingNewsId) {
      const n = (db.news || []).find(x => x.id === editingNewsId);
      if (n) { n.title = title; n.type = type; n.date = date; n.text = text; }
      addJournal('news.update', `Обновлена новость: ${title}`);
      showToast('Новость обновлена');
      editingNewsId = null;
    } else {
      db.news.unshift({ id: `n${Date.now().toString(36)}`, type, date, title, text });
      addJournal('news.add', `Добавлена новость: ${title}`);
      showToast('Новость добавлена');
    }
    saveDB();
    const form = document.getElementById('admin-news-form');
    if (form) form.reset();
    renderNews();
    renderHeroNews();
    renderAdminNews();
  });

  /* ---------- Админка: достижения ---------- */
    let editingAchievementId = null;
  on('admin-achievement-form', 'submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('ach-name').value.trim();
    const description = document.getElementById('ach-desc').value.trim();
    if (!name) { showToast('Введите название достижения'); return; }
    if (editingAchievementId) {
      const a = (db.achievements || []).find(x => x.id === editingAchievementId);
      if (a) { a.name = name; a.description = description; }
      addJournal('achievement.update', `Обновлено достижение: ${name}`);
      showToast('Достижение обновлено');
      editingAchievementId = null;
    } else {
      db.achievements.push({ id: `a${Date.now().toString(36)}`, name, description });
      addJournal('achievement.add', `Добавлено достижение: ${name}`);
      showToast('Достижение добавлено');
    }
    saveDB();
    const form = document.getElementById('admin-achievement-form');
    if (form) form.reset();
    renderAchievementList();
    renderAdminAchievements();
  });


  on('admin-refresh-profiles', 'click', async () => {
    if (!cloudEnabled) { showToast('Облачный режим не включен'); return; }
    await loadCloudProfiles();
    renderRightsList();
    showToast('Список аккаунтов обновлён');
  });

  /* ---------- Админка: вайпы ---------- */
  let editingWipeId = null;
  on('admin-wipe-form', 'submit', (e) => {
    e.preventDefault();
    const date = document.getElementById('wipe-date').value || new Date().toISOString().slice(0,10);
    const left = document.getElementById('wipe-left').value.trim();
    const reason = document.getElementById('wipe-reason').value.trim();
    if (editingWipeId) {
      const w = (db.wipes || []).find(x => x.id === editingWipeId);
      if (w) { w.date = date; w.left = left; w.reason = reason; }
      editingWipeId = null;
    } else {
      db.wipes = db.wipes || [];
      db.wipes.unshift({ id: `w${Date.now().toString(36)}`, date, left, reason });
    }
    saveDB();
    addJournal('wipe.save', `Сохранён вайп: ${date}`);
    const form = document.getElementById('admin-wipe-form'); if (form) form.reset();
    renderWipeList(); renderAdminWipes();
    showToast('Вайп сохранён');
  });

  /* ---------- Админка: дипломатия ---------- */
  let editingDiplomacyId = null;
  on('admin-diplomacy-form', 'submit', (e) => {
    e.preventDefault();
    const clan = document.getElementById('diplomacy-clan').value.trim();
    const status = document.getElementById('diplomacy-status').value.trim();
    if (!clan) { showToast('Введите название клана'); return; }
    if (editingDiplomacyId) {
      const d = (db.diplomacy || []).find(x => x.id === editingDiplomacyId);
      if (d) { d.clan = clan; d.status = status; }
      editingDiplomacyId = null;
    } else {
      db.diplomacy = db.diplomacy || [];
      db.diplomacy.push({ id: `d${Date.now().toString(36)}`, clan, status });
    }
    saveDB();
    addJournal('diplomacy.save', `Сохранена дипломатия: ${clan}`);
    const form = document.getElementById('admin-diplomacy-form'); if (form) form.reset();
    renderDiplomacyList(); renderAdminDiplomacy();
    showToast('Дипломатия сохранена');
  });

  /* ---------- Админка: доска почёта ---------- */
  let editingHonorId = null;
  on('admin-honor-form', 'submit', (e) => {
    e.preventDefault();
    const nick = document.getElementById('honor-nick').value.trim();
    const text = document.getElementById('honor-text').value.trim();
    if (!nick) { showToast('Введите ник'); return; }
    if (editingHonorId) {
      const h = (db.honor || []).find(x => x.id === editingHonorId);
      if (h) { h.nick = nick; h.text = text; }
      editingHonorId = null;
    } else {
      db.honor = db.honor || [];
      db.honor.push({ id: `hn${Date.now().toString(36)}`, nick, text });
    }
    saveDB();
    addJournal('honor.save', `Сохранена запись доски почёта: ${nick}`);
    const form = document.getElementById('admin-honor-form'); if (form) form.reset();
    renderHonorList(); renderAdminHonor();
    showToast('Запись сохранена');
  });
  /* ---------- Админка: история ---------- */
    let editingHistoryId = null;
  on('admin-history-form', 'submit', (e) => {
    e.preventDefault();
    const level = Number(document.getElementById('hist-level').value) || 0;
    const exp = Number(document.getElementById('hist-exp').value) || 0;
    const note = document.getElementById('hist-note').value.trim();
    if (editingHistoryId) {
      const h = (db.history || []).find(x => x.id === editingHistoryId);
      if (h) { h.level = level; h.exp = exp; h.note = note; }
      addJournal('history.update', `Обновлена запись истории на уровень ${level}`);
      showToast('Запись истории обновлена');
      editingHistoryId = null;
    } else {
      db.history.unshift({ id: `h${Date.now().toString(36)}`, date: new Date().toISOString().slice(0, 10), level, exp, note });
      addJournal('history.add', `Добавлена запись истории на уровень ${level}`);
      showToast('Запись истории добавлена');
    }
    saveDB();
    const form = document.getElementById('admin-history-form');
    if (form) form.reset();
    renderHistoryList();
    renderAdminHistory();
  });

  /* ---------- Заявка на вступление ---------- */
  const fieldValue = (id) => {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  };
  const unlockDiscord = () => {
    const gate = document.getElementById('discord-gate');
    if (gate) { gate.classList.remove('is-locked'); gate.classList.add('is-unlocked'); }
    const icon = document.getElementById('discord-gate-icon');
    if (icon) icon.textContent = '🔓';
    const title = document.getElementById('discord-gate-title');
    if (title) title.textContent = 'Discord-сервер Bleach открыт';
    const text = document.getElementById('discord-gate-text');
    if (text) text.textContent = 'Заявка принята. Заходи в Discord-сервер клана — там руководство свяжется с тобой и назначит собеседование.';
    const link = document.getElementById('discord-gate-link');
    if (link) { link.href = DISCORD_INVITE; link.hidden = false; }
  };
  const showApplicationSuccess = (application) => {
    const formWrap = document.getElementById('join-form-wrap');
    if (formWrap) formWrap.hidden = true;
    const success = document.getElementById('join-success');
    if (success) success.hidden = false;
    const nick = document.getElementById('join-success-nick');
    if (nick) nick.textContent = application && application.nick ? application.nick : 'игрок';
    unlockDiscord();
  };
  const resetApplicationView = () => {
    const formWrap = document.getElementById('join-form-wrap');
    if (formWrap) formWrap.hidden = false;
    const success = document.getElementById('join-success');
    if (success) success.hidden = true;
    lockDiscord();
    const form = document.getElementById('epsilon-join-form');
    if (form) form.reset();
    document.getElementById('join-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  on('epsilon-join-form', 'submit', async (e) => {
    e.preventDefault();
    if (cloudEnabled && !cloudUser) {
      showToast('Сначала войдите в аккаунт');
      location.href = 'auth.html?next=join.html';
      return;
    }
    const form = e.currentTarget;
    if (form && typeof form.checkValidity === 'function' && !form.checkValidity()) {
      form.reportValidity();
      showToast('Заполните все обязательные поля анкеты');
      return;
    }
    const nick = fieldValue('epsilon-nick');
    const discord = fieldValue('epsilon-discord');
    if (nick.length < 3) { showToast('Игровой ник должен быть не короче 3 символов'); return; }
    if (!/^[^@#\s]+[@#].+$/.test(discord)) { showToast('Укажите Discord в формате ник#0000'); return; }
    const application = {
      id: `app${Date.now().toString(36)}`,
      nick,
      discord,
      age: fieldValue('epsilon-age'),
      server: fieldValue('epsilon-server'),
      pvp: fieldValue('epsilon-pvp'),
      time: fieldValue('epsilon-time'),
      why: fieldValue('epsilon-why'),
      team: fieldValue('epsilon-team'),
      info: fieldValue('epsilon-info'),
      friends: fieldValue('epsilon-friends'),
      conflict: fieldValue('epsilon-conflict'),
      consent: Boolean(document.getElementById('epsilon-consent')?.checked),
      date: new Date().toISOString().slice(0, 10),
      status: 'new'
    };
    if (cloudEnabled) {
      const { error } = await supabaseClient.from('epsilon_applications').insert({
        id: application.id,
        nick,
        discord,
        age: Number(application.age) || null,
        server: application.server || null,
        pvp: Number(application.pvp) || null,
        time: application.time || null,
        why: application.why || null,
        team: application.team || null,
        info: application.info || null,
        friends: application.friends || null,
        conflict: application.conflict || null,
        consent: application.consent,
        status: 'new',
        user_id: cloudUser.id
      });
      if (error) {
        console.error('application insert', error);
        showToast(`Не удалось отправить заявку: ${error.message}`);
        return;
      }
    }
    db.applications = db.applications || [];
    db.applications.unshift(application);
    saveDB();
    try { localStorage.setItem(APPLICATION_STORAGE_KEY, JSON.stringify({ nick, id: application.id, date: application.date })); } catch (err) { console.error(err); }
    renderAdminApplications();
    addJournal('application.add', `Новая заявка: ${nick}`);
    showApplicationSuccess(application);
    showToast('Заявка отправлена — доступ к Discord открыт');
  });

  /* ---------- Аутентификация (auth.html) ---------- */
  let authFormMode = 'login';
  const setAuthMode = (mode) => {
    authFormMode = mode;
    const nickField = document.getElementById('auth-nick-field');
    if (nickField) nickField.style.display = mode === 'register' ? '' : 'none';
    const submitBtn = document.getElementById('auth-submit');
    if (submitBtn) submitBtn.textContent = mode === 'register' ? 'Зарегистрироваться' : 'Войти';
  };
  const authNextUrl = () => {
    const next = new URLSearchParams(location.search).get('next');
    return (next && /^[a-z0-9._-]+\.html$/i.test(next)) ? next : 'index.html';
  };
  on('auth-switch-login', 'click', () => setAuthMode('login'));
  on('auth-switch-register', 'click', () => setAuthMode('register'));
  on('auth-form', 'submit', async (e) => {
    e.preventDefault();
    if (!cloudEnabled || !supabaseClient) { showToast('Облако Supabase недоступно'); return; }
    const email = fieldValue('auth-email');
    const password = document.getElementById('auth-password')?.value || '';
    if (!email || !password) { showToast('Заполните email и пароль'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showToast('Введите корректный email'); return; }
    if (password.length < 6) { showToast('Пароль должен быть не короче 6 символов'); return; }
    if (authFormMode === 'register') {
      const nick = fieldValue('auth-nick');
      if (!nick || nick.length < 3) { showToast('Игровой ник должен быть не короче 3 символов'); return; }
      const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { data: { nick } } });
      if (error) { setAuthStatus('Ошибка регистрации: ' + (error.message || 'ошибка'), 'error'); return; }
      if (data && data.session) {
        await applyCloudSession(data.session);
        setAuthStatus('Аккаунт создан', 'success');
        location.href = authNextUrl();
      } else {
        setAuthStatus('Письмо с подтверждением отправлено. Зайдите и войдите в аккаунт.', 'info');
      }
      return;
    }
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) { setAuthStatus('Неверный email или пароль', 'error'); return; }
    await applyCloudSession(data.session);
    setAuthStatus('Вход выполнен', 'success');
    location.href = authNextUrl();
  });

  on('join-reset', 'click', () => {
    try { localStorage.removeItem(APPLICATION_STORAGE_KEY); } catch (err) { console.error(err); }
    resetApplicationView();
    showToast('Можно заполнить новую заявку');
  });

  /* ---------- Делегация: кнопки админки и списки ---------- */
  document.addEventListener('click', (e) => {
    const editMemberBtn = e.target.closest('[data-edit-member]');
    const delMemberBtn = e.target.closest('[data-del-member]');
    const rightsSaveBtn = e.target.closest('[data-rights-save]');
    const editCompBtn = e.target.closest('[data-edit-comp]');
    const delCompBtn = e.target.closest('[data-del-comp]');
    const editNewsBtn = e.target.closest('[data-edit-news]');
    const delNewsBtn = e.target.closest('[data-del-news]');
    const approveBtn = e.target.closest('[data-approve-application]');
    const delApplicationBtn = e.target.closest('[data-del-application]');
    const editAchievementBtn = e.target.closest('[data-edit-achievement]');
    const delAchievementBtn = e.target.closest('[data-del-achievement]');
    const editHistoryBtn = e.target.closest('[data-edit-history]');
    const delHistoryBtn = e.target.closest('[data-del-history]');
    const profileSaveBtn = e.target.closest('[data-profile-save]');
    const editWipeBtn = e.target.closest('[data-edit-wipe]');
    const delWipeBtn = e.target.closest('[data-del-wipe]');
    const editDipBtn = e.target.closest('[data-edit-diplomacy]');
    const delDipBtn = e.target.closest('[data-del-diplomacy]');
    const editHonorBtn = e.target.closest('[data-edit-honor]');
    const delHonorBtn = e.target.closest('[data-del-honor]');

    if (profileSaveBtn) {
      const id = profileSaveBtn.dataset.profileSave;
      const select = document.querySelector(`[data-profile-role="${id}"]`);
      if (!select) return;
      const newRole = select.value;
      (async () => {
        try {
          const { error } = await supabaseClient.rpc('epsilon_set_role', { target: id, new_role: newRole });
          if (error) {
            console.error(error);
            const msg = String(error.message || 'ошибка');
            if (/Недостаточно прав|not authorized|permission|JWT|row-level security/i.test(msg)) {
              showToast('Не удалось выдать роль: в Supabase у вашего аккаунта нет прав (нужно выставить роль в БД SQL-ом).');
            } else {
              showToast('Не удалось выдать роль: ' + msg);
            }
            return;
          }
          await loadCloudProfiles();
          renderRightsList();
          showToast('Роль обновлена: ' + (cloudProfileList.find((p) => p.id === id)?.nick || id));
        } catch (err) { console.error(err); }
      })();
      return;
    }
    if (rightsSaveBtn) {
      const id = rightsSaveBtn.dataset.rightsSave;
      const m = (db.members || []).find((x) => x.id === id);
      const select = document.querySelector(`[data-rights-select="${id}"]`);
      if (!m || !select) return;
      const rank = select.value;
      const session = getAdminSession();
      if (!session || !canAssignRole(session.role, rank)) { showToast('Недостаточно прав для назначения этой роли'); return; }
      m.rank = rank;
      m.leader = LEADER_RANKS.includes(rank);
      saveDB();
      addJournal('member.update', `Права участника ${m.nick}: ${rankLabel(rank)}`);
      renderRightsList();
      renderAdminMembers();
      renderClanList();
      renderLeadership();
      showToast(`Права обновлены: ${m.nick} — ${rankLabel(rank)}`);
      return;
    }
    if (editMemberBtn) {
      const m = (db.members || []).find((x) => x.id === editMemberBtn.dataset.editMember);
      if (!m) return;
      editingMemberId = m.id;
      document.getElementById('member-nick').value = m.nick;
      document.getElementById('member-rank').value = m.rank;
      document.getElementById('member-achievements').value = (m.achievements || []).join(', ');
      showToast(`Редактируется участник: ${m.nick}`);
      return;
    }
    if (delMemberBtn) {
      const id = delMemberBtn.dataset.delMember;
      const m = (db.members || []).find((x) => x.id === id);
      const session = getAdminSession();
      if (!session || (m && !canAssignRole(session.role, m.rank))) { showToast('Недостаточно прав для удаления этого участника'); return; }
      db.members = (db.members || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('member.del', `Удалён участник ${m ? m.nick : id}`);
      renderClanList();
      renderAdminMembers();
      renderRightsList();
      return;
    }
    if (editCompBtn) {
      const c = (db.competitions || []).find((x) => x.id === editCompBtn.dataset.editComp);
      if (!c) return;
      editingCompetitionId = c.id;
      document.getElementById('comp-editing-id').value = c.id;
      document.getElementById('comp-place').value = String(c.place || '');
      document.getElementById('comp-prize').value = c.prize || '';
      document.getElementById('comp-status').value = c.status || 'current';
      document.getElementById('comp-result').value = c.result || '';
      showToast(`Редактируется соревнование: место ${c.place}`);
      return;
    }
    if (delCompBtn) {
      const id = delCompBtn.dataset.delComp;
      const c = (db.competitions || []).find((x) => x.id === id);
      db.competitions = (db.competitions || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('comp.del', `Удалено соревнование · место ${c ? c.place : id}`);
      renderCompetitions();
      renderAdminCompetitions();
      return;
    }
    if (delNewsBtn) {
      const id = delNewsBtn.dataset.delNews;
      const n = (db.news || []).find((x) => x.id === id);
      db.news = (db.news || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('news.del', `Удалена новость: ${n ? n.title : id}`);
      renderNews();
      renderHeroNews();
      renderAdminNews();
      return;
    }
    if (approveBtn) {
      const id = approveBtn.dataset.approveApplication;
      const a = (db.applications || []).find((x) => x.id === id);
      if (a) {
        a.status = 'accepted';
        if (cloudEnabled) {
          supabaseClient.from('epsilon_applications').update({ status: 'accepted' }).eq('id', id).then(({ error }) => {
            if (error) { console.error(error); showToast('Не удалось обновить статус заявки'); return; }
            addJournal('application.approve', `Заявка одобрена: ${a.nick}`);
            renderAdminApplications();
            showToast(`Заявка ${a.nick} одобрена`);
          });
        } else {
          addJournal('application.approve', `Заявка одобрена: ${a.nick}`);
          renderAdminApplications();
          showToast(`Заявка ${a.nick} одобрена`);
        }
      }
      return;
    }
    if (delApplicationBtn) {
      const id = delApplicationBtn.dataset.delApplication;
      const a = (db.applications || []).find((x) => x.id === id);
      db.applications = (db.applications || []).filter((x) => x.id !== id);
      saveDB();
      if (cloudEnabled) {
        supabaseClient.from('epsilon_applications').delete().eq('id', id).then(() => {
          addJournal('application.del', `Заявка удалена: ${a ? a.nick : id}`);
          renderAdminApplications();
        }).catch(() => {});
      } else {
        addJournal('application.del', `Заявка удалена: ${a ? a.nick : id}`);
        renderAdminApplications();
      }
      return;
    }
    if (delAchievementBtn) {
      const id = delAchievementBtn.dataset.delAchievement;
      const a = (db.achievements || []).find((x) => x.id === id);
      db.achievements = (db.achievements || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('achievement.del', `Достижение удалено: ${a ? a.name : id}`);
      renderAchievementList();
      renderAdminAchievements();
      return;
    }
    if (delHistoryBtn) {
      const id = delHistoryBtn.dataset.delHistory;
      const h = (db.history || []).find((x) => x.id === id);
      db.history = (db.history || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('history.del', `Запись истории удалена · уровень ${h ? h.level : id}`);
      renderHistory();
      renderAdminHistory();
      return;
    }
    if (editWipeBtn) {
      const w = (db.wipes || []).find(x => x.id === editWipeBtn.dataset.editWipe);
      if (!w) return;
      editingWipeId = w.id;
      const d=document.getElementById('wipe-date'); if(d) d.value = w.date || '';
      const l=document.getElementById('wipe-left'); if(l) l.value = w.left || '';
      const r=document.getElementById('wipe-reason'); if(r) r.value = w.reason || '';
      showToast('Редактирование вайпа');
      return;
    }
    if (delWipeBtn) {
      db.wipes = (db.wipes || []).filter(x => x.id !== delWipeBtn.dataset.delWipe);
      saveDB(); renderWipeList(); renderAdminWipes(); showToast('Вайп удалён'); return;
    }
    if (editDipBtn) {
      const d = (db.diplomacy || []).find(x => x.id === editDipBtn.dataset.editDiplomacy);
      if (!d) return;
      editingDiplomacyId = d.id;
      const c=document.getElementById('diplomacy-clan'); if(c) c.value = d.clan || '';
      const s=document.getElementById('diplomacy-status'); if(s) s.value = d.status || '';
      showToast('Редактирование дипломатии');
      return;
    }
    if (delDipBtn) {
      db.diplomacy = (db.diplomacy || []).filter(x => x.id !== delDipBtn.dataset.delDiplomacy);
      saveDB(); renderDiplomacyList(); renderAdminDiplomacy(); showToast('Запись удалена'); return;
    }
    if (editHonorBtn) {
      const h = (db.honor || []).find(x => x.id === editHonorBtn.dataset.editHonor);
      if (!h) return;
      editingHonorId = h.id;
      const n=document.getElementById('honor-nick'); if(n) n.value = h.nick || '';
      const tx=document.getElementById('honor-text'); if(tx) tx.value = h.text || '';
      showToast('Редактирование записи доски почёта');
      return;
    }
    if (delHonorBtn) {
      db.honor = (db.honor || []).filter(x => x.id !== delHonorBtn.dataset.delHonor);
      saveDB(); renderHonorList(); renderAdminHonor(); showToast('Запись удалена'); return;
    }

  });

  /* ---------- Анимации: reveal / counters ---------- */
  const revealElements = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  revealElements.forEach((el) => revealObserver.observe(el));
  const observeRevealed = () => { document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => revealObserver.observe(el)); };

  const counters = document.querySelectorAll('[data-counter]');
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.counter || 0);
      const duration = 1400;
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const value = target * eased;
        el.textContent = target >= 1000 ? Math.round(value).toLocaleString('ru-RU') : String(Math.round(value));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      counterObserver.unobserve(el);
    });
  }, { threshold: 0.5 });
  counters.forEach((el) => counterObserver.observe(el));

  /* ---------- Плавный скролл ---------- */
  const bindScroll = (selector) => {
    document.querySelectorAll(selector).forEach((el) => {
      el.addEventListener('click', (e) => {
        const hash = el.getAttribute('data-scroll');
        if (!hash) return;
        e.preventDefault();
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };
  bindScroll('[data-scroll]');

  /* ---------- Фильтры клана ---------- */
  const applyClanFilter = (value) => {
    document.querySelectorAll('#clan-filters [data-filter]').forEach((b) => b.classList.toggle('is-active', b.dataset.filter === value));
    document.querySelectorAll('#clan-list .admin-item').forEach((item) => {
      const group = item.dataset.rankGroup || 'member';
      item.classList.toggle('is-hidden', value !== 'all' && group !== value);
    });
  };
  document.querySelectorAll('#clan-filters [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => applyClanFilter(btn.dataset.filter));
  });
  applyClanFilter('all');

  /* ---------- Инициализация ---------- */
  const restoreApplicationState = () => {
    const saved = readJSON(APPLICATION_STORAGE_KEY, null);
    if (saved && saved.nick) showApplicationSuccess(saved);
  };

  window.epsState = {
    get user() { return cloudUser; },
    get profile() { return cloudProfile; },
    get db() { return db; },
    get supabase() { return supabaseClient; },
    applySession: applyCloudSession,
    toast: showToast,
  };

  const init = () => {
    renderHeroNews();
    renderClanList();
    renderLeadership();
    renderStats();
    renderCompetitions();
    renderNews();
    renderAchievementList();
    renderWipeList();
    renderDiplomacyList();
    renderHonorList();
    renderAdminMembers();
    renderAdminCompetitions();
    renderAdminNews();
    renderAdminApplications();
    renderAdminAchievements();
    renderAdminHistory();
    renderJournal();
    renderRightsList();
    applyAdminAccess();
    restoreApplicationState();
    if (!cloudEnabled) updateJoinAccess();
    if (cloudEnabled) {
      mountAccountLink();
      const bootstrapCloud = async () => {
        try {
          const { data } = await supabaseClient.auth.getSession();
          if (data && data.session) await applyCloudSession(data.session);
          await loadCloudState();
          if (getAdminSession()) { await loadCloudProfiles(); await loadCloudApplications(); }
        } catch (err) { console.error(err); }
      };
      bootstrapCloud();
      supabaseClient.auth.onAuthStateChange(async (event, session) => {
        try {
          if (session) {
            await applyCloudSession(session);
            if (getAdminSession()) { await loadCloudProfiles(); await loadCloudApplications(); }
          } else {
            cloudUser = null;
            cloudProfile = null;
            cloudProfileList = [];
            syncAdminSessionFromProfile();
            updateAccountLink();
            applyAdminAccess();
            updateJoinAccess();
            try { window.dispatchEvent(new CustomEvent('eps:session')); if (typeof window.__epsRerenderV2 === 'function') window.__epsRerenderV2(); } catch(e) {}
          }
        } catch (err) { console.error(err); }
      });
    }
  };

  init();

})();


/* BLEACH_V2_OVERRIDES */
(() => {
  const $ = (id) => document.getElementById(id);
  const q = (s, r=document) => r.querySelector(s);
  const qa = (s, r=document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtN = (n) => Number(n||0).toLocaleString('ru-RU');
  const dateRu = (v) => {
    if (!v) return '—';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('ru-RU', {day:'2-digit', month:'2-digit', year:'numeric'});
  };
  const roleLabel = (k) => ({head:'Глава', deputy:'Заместитель главы', developer:'Разработчик', moderator:'Модератор', member:'Участник'})[k] || 'Участник';
  const roleOrder = {head:0, deputy:1, developer:2, moderator:3, member:4};
  const avatar = (nick) => `https://mc-heads.net/avatar/${encodeURIComponent(String(nick||'Steve').trim()||'Steve')}/96`;
  const avatarImg = (nick, cls='member-avatar') => `<img class="${cls}" src="${avatar(nick)}" alt="Аватар ${esc(nick)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><div class="${cls}" style="display:none">${esc(String(nick||'?').slice(0,1).toUpperCase())}</div>`;
  const newsType = (t) => ({announcement:'Объявление', update:'Обновление', result:'Соревнование', roster:'Событие', event:'Событие', important:'Важная информация', recruitment:'Объявление'})[t] || 'Объявление';
  const compStatus = (s) => ({active:'Активное', planned:'Предстоящее', pending:'Предстоящее', done:'Завершённое', finished:'Завершённое'})[s] || 'Предстоящее';
  const getDb = () => {
    try {
      const S = window.epsState;
      if (S && S.db) return S.db;
    } catch(e) {}
    try {
      const raw = localStorage.getItem('bleach_site_db_v1');
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    return {clan:{},stats:{},members:[],news:[],competitions:[],applications:[],achievements:[],history:[],wipes:[],diplomacy:[],honor:[]};
  };
  const getMembers = () => Array.isArray(getDb().members) ? getDb().members : [];
  const getNews = () => Array.isArray(getDb().news) ? getDb().news : [];
  const getComps = () => Array.isArray(getDb().competitions) ? getDb().competitions : [];
  const getApps = () => Array.isArray(getDb().applications) ? getDb().applications : [];
  const toast = (msg) => { try { const S = window.epsState; if (S && typeof S.toast === 'function') return S.toast(msg); } catch(e){} console.log(msg); };
  const copyText = async (text) => { try { await navigator.clipboard.writeText(text); toast('Ник скопирован'); } catch(e){ toast('Не удалось скопировать'); } };

  const byId=(id,v)=>{const el=$(id); if(el) el.textContent=v;};
  function renderHome() {
    const d = getDb();
    const clan = d.clan || {};
    const stats = d.stats || {};
    const members = getMembers();
    const news = getNews().slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    byId('hero-motto', clan.motto || 'ОДИН КЛАН. ОДНА ЦЕЛЬ. ОДНА СИЛА.');
    byId('hero-description', clan.goal ? `BLEACH — клан на сервере MagicWorld. ${clan.goal}` : 'Игровой клан на сервере MagicWorld. Мы строим сильный состав, играем на результат и держим дисциплину в каждой игре.');
    byId('about-text', `BLEACH — игровой клан на сервере MagicWorld. ${clan.goal || 'Мы ценим дисциплину, уважение и командную игру.'}`);
    byId('about-goal', clan.goal || 'Расти как сильный и сплочённый клан MagicWorld.');
    byId('home-rating', stats.ranking ? `#${fmtN(stats.ranking)}` : '—');
    byId('home-members', fmtN(stats.members || members.length || 0));
    byId('home-level', fmtN(stats.level || 0));
    byId('home-exp', fmtN(stats.exp || 0));
    byId('home-active', `Активность: ${stats.active ? fmtN(stats.active) : '—'}`);

    const lead = $('home-leadership');
    if (lead) {
      const leaders = members.filter(m => ['head','deputy','developer'].includes(m.rank)).sort((a,b)=>(roleOrder[a.rank]??9)-(roleOrder[b.rank]??9));
      lead.innerHTML = leaders.length ? leaders.map(m => `
        <article class="card card--hover member-card reveal is-visible">
          ${avatarImg(m.nick)}
          <div>
            <button class="copy-nick member-card__nick" type="button" data-copy-nick="${esc(m.nick)}" title="Нажмите, чтобы скопировать ник">${esc(m.nick)}</button>
            <div><span class="member-card__role">${esc(roleLabel(m.rank))}</span></div>
            <div class="member-card__meta">${esc(m.note || (Array.isArray(m.achievements)&&m.achievements[0]) || 'Участник команды BLEACH')}</div>
          </div>
        </article>`).join('') : '<div class="empty-state">Руководство пока не указано. Добавьте участников в панели управления.</div>';
    }

    const newsBox = $('home-news');
    if (newsBox) {
      const items = news.slice(0,3);
      newsBox.innerHTML = items.length ? items.map(n => `
        <article class="card card--hover reveal is-visible">
          ${n.image ? `<img class="news-card__image" src="${esc(n.image)}" alt="${esc(n.title||'Новость')}" loading="lazy">` : ''}
          <div class="news-card__meta"><span class="badge badge--muted">${esc(newsType(n.type))}</span><span>${esc(dateRu(n.date))}</span></div>
          <h3 class="news-card__title">${esc(n.title || 'Без названия')}</h3>
          <p class="news-card__text">${esc(String(n.text||'').slice(0,140))}${String(n.text||'').length>140?'…':''}</p>
          <div class="news-card__actions"><a class="btn btn--ghost btn--small" href="news.html?id=${encodeURIComponent(n.id)}">Подробнее</a></div>
        </article>`).join('') : '<div class="empty-state">Новостей пока нет.</div>';
    }

    const top = $('home-top-members');
    if (top) {
      const list = members.slice().sort((a,b)=>(roleOrder[a.rank]??9)-(roleOrder[b.rank]??9)||String(a.nick||'').localeCompare(String(b.nick||''), 'ru')).slice(0,4);
      top.innerHTML = list.length ? list.map(m => `
        <article class="card card--hover member-card reveal is-visible">
          ${avatarImg(m.nick)}
          <div>
            <button class="copy-nick member-card__nick" type="button" data-copy-nick="${esc(m.nick)}">${esc(m.nick)}</button>
            <div><span class="member-card__role">${esc(roleLabel(m.rank))}</span></div>
            <div class="member-card__meta">${esc(m.joinedAt ? `В клане с ${dateRu(m.joinedAt)}` : 'Участник BLEACH')}</div>
          </div>
        </article>`).join('') : '<div class="empty-state">Состав пока не заполнен.</div>';
    }
  }

  function renderClanPage() {
    const list = $('clan-page-list');
    if (!list) return;
    const search = $('member-search');
    const sort = $('member-sort');
    const chips = qa('[data-filter]');
    let filter = 'all';
    const draw = () => {
      const term = String(search?.value||'').trim().toLowerCase();
      let items = getMembers().slice();
      if (filter !== 'all') items = items.filter(m => (m.rank||'member') === filter);
      if (term) items = items.filter(m => String(m.nick||'').toLowerCase().includes(term));
      const mode = sort?.value || 'role';
      items.sort((a,b)=>{
        if (mode==='name') return String(a.nick||'').localeCompare(String(b.nick||''),'ru');
        if (mode==='new') return String(b.joinedAt||b.id||'').localeCompare(String(a.joinedAt||a.id||''));
        return (roleOrder[a.rank]??9)-(roleOrder[b.rank]??9) || String(a.nick||'').localeCompare(String(b.nick||''),'ru');
      });
      list.innerHTML = items.map(m => `
        <article class="card card--hover member-card reveal is-visible">
          ${avatarImg(m.nick)}
          <div style="min-width:0;flex:1">
            <button class="copy-nick member-card__nick" type="button" data-copy-nick="${esc(m.nick)}" title="Скопировать ник">${esc(m.nick)}</button>
            <div><span class="member-card__role">${esc(roleLabel(m.rank))}</span></div>
            <div class="member-card__meta">
              ${m.joinedAt ? `<div>В клане с: ${esc(dateRu(m.joinedAt))}</div>` : ''}
              ${m.note ? `<div>${esc(m.note)}</div>` : ''}
              ${Array.isArray(m.achievements) && m.achievements.length ? `<div>Отметки: ${esc(m.achievements.join(', '))}</div>` : ''}
            </div>
          </div>
        </article>`).join('');
      const empty = $('clan-page-empty');
      if (empty) empty.hidden = items.length !== 0;
    };
    chips.forEach(ch => ch.addEventListener('click', () => { chips.forEach(c=>c.classList.remove('is-active')); ch.classList.add('is-active'); filter = ch.dataset.filter || 'all'; draw(); }));
    search?.addEventListener('input', draw);
    sort?.addEventListener('change', draw);
    draw();
  }

  function renderNewsPage() {
    const list = $('news-page-list');
    if (!list) return;
    const items = getNews().slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    const id = new URLSearchParams(location.search).get('id');
    const detail = $('news-detail');
    if (id && detail) {
      const n = items.find(x => String(x.id) === String(id));
      if (n) {
        detail.hidden = false;
        detail.innerHTML = `
          <article class="card">
            ${n.image ? `<img class="news-card__image" src="${esc(n.image)}" alt="${esc(n.title||'Новость')}" style="aspect-ratio:21/9">` : ''}
            <div class="news-card__meta"><span class="badge badge--muted">${esc(newsType(n.type))}</span><span>${esc(dateRu(n.date))}</span></div>
            <h2 style="margin-bottom:14px;">${esc(n.title||'Без названия')}</h2>
            <p class="card__text" style="white-space:pre-line;font-size:16px;">${esc(n.text||'')}</p>
            <div class="news-card__actions"><a class="btn btn--ghost btn--small" href="news.html">← Все новости</a></div>
          </article>`;
      }
    }
    list.innerHTML = items.length ? items.map(n => `
      <article class="card card--hover reveal is-visible">
        ${n.image ? `<img class="news-card__image" src="${esc(n.image)}" alt="${esc(n.title||'Новость')}" loading="lazy">` : ''}
        <div class="news-card__meta"><span class="badge badge--muted">${esc(newsType(n.type))}</span><span>${esc(dateRu(n.date))}</span></div>
        <h3 class="news-card__title">${esc(n.title||'Без названия')}</h3>
        <p class="news-card__text">${esc(String(n.text||'').slice(0,160))}${String(n.text||'').length>160?'…':''}</p>
        <div class="news-card__actions"><a class="btn btn--ghost btn--small" href="news.html?id=${encodeURIComponent(n.id)}">Подробнее</a></div>
      </article>`).join('') : '<div class="empty-state">Новостей пока нет. Публикации появятся здесь после добавления через панель управления.</div>';
  }

  function renderCompetitionsPage() {
    const root = $('competitions-page-list');
    if (!root) return;
    const items = getComps().slice().sort((a,b)=>String(b.date||b.id||'').localeCompare(String(a.date||a.id||'')));
    const groups = [
      {key:'active', title:'Активные соревнования', match:s=>['active','current'].includes(s)},
      {key:'planned', title:'Предстоящие', match:s=>['planned','pending','upcoming',''].includes(s)},
      {key:'done', title:'Завершённые', match:s=>['done','finished','past'].includes(s)},
    ];
    root.innerHTML = groups.map(g => {
      const list = items.filter(c => g.match(String(c.status||'').toLowerCase()));
      return `<div style="margin-top:28px;">
        <div class="section-head"><div><span class="eyebrow">${esc(g.title)}</span><h2>${esc(g.title)}</h2></div></div>
        ${list.length ? `<div class="grid grid--2">${list.map(c => `
          <article class="card card--hover reveal is-visible">
            ${c.image ? `<img class="news-card__image" src="${esc(c.image)}" alt="${esc(c.name||'Соревнование')}" loading="lazy">` : ''}
            <div class="news-card__meta"><span class="badge ${g.key==='active'?'':'badge--muted'}">${esc(compStatus(c.status))}</span><span>${esc(c.date ? dateRu(c.date) : (c.place ? `Место: ${esc(c.place)}` : 'Дата не указана'))}</span></div>
            <h3 class="news-card__title">${esc(c.name||'Соревнование')}</h3>
            <p class="news-card__text">${esc(c.result || c.description || 'Описание будет добавлено.')}</p>
            <div class="member-card__meta" style="margin-top:12px;">
              ${c.prize ? `<div>Призовой фонд: ${esc(c.prize)}</div>` : ''}
              ${c.winner ? `<div>Победитель: ${esc(c.winner)}</div>` : ''}
              ${c.place ? `<div>Место/результат: ${esc(c.place)}</div>` : ''}
            </div>
          </article>`).join('')}</div>` : `<div class="empty-state">В этом разделе пока нет соревнований.</div>`}
      </div>`;
    }).join('');
  }

  function renderStatsPage() {
    const d = getDb(); const stats=d.stats||{}; const members=getMembers();
    const byId=(id,v)=>{const el=$(id); if(el) el.textContent=v;};
    const fmt = (v) => (v === null || v === undefined || v === '' ? '—' : fmtN(v));

    // Main stats page IDs (stats.html)
    byId('stats-rating', stats.ranking ? `#${fmtN(stats.ranking)}` : '—');
    byId('stats-level', fmt(stats.level || 0));
    byId('stats-exp', fmt(stats.exp || 0));
    byId('stats-next', fmt(stats.expToNext || 0));
    byId('stats-members', fmt((stats.members ?? members.length) || 0));
    byId('stats-active', stats.active ? fmt(stats.active) : '—');
    byId('stats-achievements', fmt((d.achievements||[]).length));
    byId('stats-competitions', fmt((d.competitions||[]).length));

    // Legacy/main-page stat IDs fallback (index/other)
    byId('stat-level', fmt(stats.level || 0));
    byId('stat-exp', fmt(stats.exp || 0));
    byId('stat-exp-next', fmt(stats.expToNext || 0));
    byId('stat-position', stats.ranking ? `#${fmtN(stats.ranking)}` : '—');
    byId('stat-members', fmt((stats.members ?? members.length) || 0));
    byId('stat-active', stats.active ? fmt(stats.active) : '—');
    byId('xp-level', fmt(stats.level || 0));
    byId('xp-total', fmt(stats.exp || 0));
    byId('xp-exp-next', fmt(stats.expToNext || 0));
    byId('hero-position', stats.ranking ? `#${fmtN(stats.ranking)}` : '—');
    byId('hero-level', fmt(stats.level || 0));
    byId('hero-exp', fmt(stats.exp || 0));
    byId('hero-members', fmt((stats.members ?? members.length) || 0));

    const exp = Number(stats.exp) || 0;
    const expToNext = Number(stats.expToNext) || 0;
    const total = exp + expToNext;
    const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((exp / total) * 100))) : 0;
    const fill = $('stat-progress-fill'); if (fill) fill.style.width = pct + '%';
    const label = $('stat-progress-label'); if (label) label.textContent = pct + '% до следующего уровня';

    const hist = Array.isArray(d.history) ? d.history.slice().reverse() : [];
    const chart = $('stats-chart');
    if (chart) {
      if (!hist.length) { chart.innerHTML = '<div class="empty-state">Истории рейтинга/опыта пока нет. Добавьте запись в панели управления.</div>'; }
      else {
        const max = Math.max(...hist.map(h=>Number(h.exp||0)), 1);
        const points = hist.map((h,i)=>{
          const x = 40 + (i*(520/Math.max(hist.length-1,1)));
          const y = 180 - ((Number(h.exp||0)/max)*130);
          return `${x},${y}`;
        }).join(' ');
        chart.innerHTML = `<svg viewBox="0 0 600 220" width="100%" height="220" role="img" aria-label="График опыта">
          <line x1="40" y1="20" x2="40" y2="180" stroke="rgba(248,242,242,.25)" />
          <line x1="40" y1="180" x2="580" y2="180" stroke="rgba(248,242,242,.25)" />
          <polyline fill="none" stroke="#D3172A" stroke-width="3" points="${points}" />
          ${hist.map((h,i)=>{const x=40+(i*(520/Math.max(hist.length-1,1))); const y=180-((Number(h.exp||0)/max)*130); return `<circle cx="${x}" cy="${y}" r="4" fill="#F8F2F2"><title>${esc(dateRu(h.date))}: ${esc(fmtN(h.exp))} XP</title></circle>`;}).join('')}
        </svg><div class="muted" style="margin-top:8px;font-size:13px;">График строится по истории опыта/уровня из базы сайта.</div>`;
      }
    }
    const tbody = $('stats-members-body');
    if (tbody) {
      const rows = members.slice().sort((a,b)=>(roleOrder[a.rank]??9)-(roleOrder[b.rank]??9)||String(a.nick||'').localeCompare(String(b.nick||''),'ru'));
      tbody.innerHTML = rows.length ? rows.map((m,i)=>`<tr><td>${i+1}</td><td>${esc(m.nick||'')}</td><td>${esc(roleLabel(m.rank))}</td><td>${esc(m.joinedAt?dateRu(m.joinedAt):'—')}</td><td>${esc(Array.isArray(m.achievements)&&m.achievements.length?m.achievements.join(', '):'—')}</td></tr>`).join('')
        : '<tr><td colspan="5" class="muted">Состав пока пуст.</td></tr>';
    }
  }

  function renderExtrasPage() {
    const d=getDb();
    const mount=(id, items, html, empty)=>{
      const el=$(id); if(!el) return;
      el.innerHTML = items && items.length ? items.map(html).join('') : `<div class="empty-state">${esc(empty)}</div>`;
    };
    mount('extras-achievements', d.achievements||[], a=>`<article class="card reveal is-visible"><div class="news-card__meta"><span class="badge badge--muted">Достижение</span><span>${esc(dateRu(a.date))}</span></div><h3 class="card__title">${esc(a.name||a.title||'Достижение')}</h3><p class="card__text">${esc(a.description||'')}</p></article>`, 'Достижения пока не добавлены.');
    mount('extras-history', d.history||[], h=>`<article class="card reveal is-visible"><div class="news-card__meta"><span class="badge badge--muted">${esc(dateRu(h.date))}</span><span>Уровень ${esc(h.level||'—')}</span></div><h3 class="card__title">${esc(h.note||'Событие клана')}</h3><p class="card__text">Опыт: ${esc(fmtN(h.exp||0))} XP</p></article>`, 'История пока пуста.');
    mount('extras-wipes', d.wipes||[], w=>`<article class="card reveal is-visible"><div class="news-card__meta"><span class="badge badge--muted">Вайп</span><span>${esc(dateRu(w.date))}</span></div><h3 class="card__title">${esc(w.title||'Вайп')}</h3><p class="card__text">${esc(w.note||w.result||w.reason||'Без описания')}</p></article>`, 'Записей о вайпах пока нет.');
    mount('extras-diplomacy', d.diplomacy||[], x=>`<article class="card reveal is-visible"><div class="news-card__meta"><span class="badge ${String(x.status||'').toLowerCase().includes('союз')?'':'badge--muted'}">${esc(x.status||'Нейтралитет')}</span></div><h3 class="card__title">${esc(x.clan||x.name||'Клан')}</h3><p class="card__text">${esc(x.note||x.description||'')}</p></article>`, 'Дипломатические записи пока не добавлены.');
    mount('extras-honor', d.honor||[], h=>`<article class="card reveal is-visible member-card">${avatarImg(h.nick||h.name||'Steve')}<div><div class="member-card__nick">${esc(h.nick||h.name||'Участник')}</div><div class="member-card__meta">${esc(h.note||h.reason||'Заслуга перед кланом')}</div></div></article>`, 'Доска почёта пока пуста.');
  }

  function renderAccountPage() {
    const root = $('account-page');
    if (!root) return;
    const S = window.epsState || {};
    const sessionUser = S.user || null;
    const profile = S.profile || null;
    const dbx = S.db || getDb();
    const supa = S.supabase || window.supabaseClient;
    const gate = $('account-gate');
    const content = $('account-content');
    const status = $('account-status');

    if (!sessionUser) {
      if (gate) gate.hidden = false;
      if (content) content.hidden = true;
      return;
    }
    if (gate) gate.hidden = true;
    if (content) content.hidden = false;

    const nick = profile?.nick || sessionUser.user_metadata?.nick || sessionUser.email?.split('@')[0] || 'Пользователь';
    byId('account-nick', nick);
    byId('account-email', sessionUser.email || '—');
    byId('account-role', roleLabel(profile?.role || 'member'));
    byId('account-created', dateRu(sessionUser.created_at));
    byId('account-status-text', 'Активен');
    const avatarEl = $('account-avatar');
    if (avatarEl) { avatarEl.src = avatar(nick); avatarEl.alt = `Аватар ${nick}`; }

    const apps = Array.isArray(dbx.applications) ? dbx.applications : [];
    const myApps = apps.filter(a => String(a.user_id||'') === String(sessionUser.id));
    const appsBox = $('account-apps');
    if (appsBox) appsBox.innerHTML = myApps.length ? myApps.map(a => `<div class="admin-item"><div><div class="admin-item__main">${esc(a.nick||nick)}</div><div class="admin-item__meta">${esc(dateRu(a.created_at||a.date))}</div></div><span class="badge badge--muted">${esc(({new:'Новая',accepted:'Принята',declined:'Отклонена',review:'На рассмотрении'})[a.status] || 'Новая')}</span></div>`).join('') : '<div class="empty-state">Заявок пока нет.</div>';

    const nickInput = $('account-nick-input');
    if (nickInput && !nickInput.value) nickInput.value = nick;

    const logout = $('account-logout');
    if (logout && !logout.dataset.bound) {
      logout.dataset.bound = '1';
      logout.onclick = async () => {
        try { await supa.auth.signOut(); location.href='index.html'; }
        catch(e){ console.error(e); (S.toast||toast)('Не удалось выйти'); }
      };
    }

    const saveNick = $('account-save-nick');
    if (saveNick && !saveNick.dataset.bound) {
      saveNick.dataset.bound = '1';
      saveNick.onclick = async () => {
        const newNick = $('account-nick-input')?.value?.trim();
        if (!newNick) return (S.toast||toast)('Введите ник');
        try {
          const { error } = await supa.from('epsilon_profiles').update({ nick: newNick }).eq('id', sessionUser.id);
          if (error) throw error;
          (S.toast||toast)('Профиль обновлён');
          const session = (await supa.auth.getSession()).data.session;
          if (S.applySession) await S.applySession(session);
          renderAccountPage();
        } catch(e) { console.error(e); (S.toast||toast)('Не удалось сохранить профиль (проверьте права в Supabase).'); }
      };
    }

    const changePass = $('account-change-pass');
    if (changePass && !changePass.dataset.bound) {
      changePass.dataset.bound = '1';
      changePass.onclick = async () => {
        const pass = $('account-new-password')?.value || '';
        if (pass.length < 6) return (S.toast||toast)('Пароль должен быть не короче 6 символов');
        try {
          const { error } = await supa.auth.updateUser({ password: pass });
          if (error) throw error;
          $('account-new-password').value='';
          (S.toast||toast)('Пароль обновлён');
        } catch(e){ console.error(e); (S.toast||toast)('Не удалось изменить пароль. Возможно, нужно выполнить повторный вход.'); }
      };
    }
    if (status) status.textContent = '';
  }

  function wireCommon() {
    document.addEventListener('click', (e) => {
      const copy = e.target.closest('[data-copy-nick]');
      if (copy) { copyText(copy.getAttribute('data-copy-nick')||''); }
    });
    // password toggles
    qa('[data-toggle-password]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-password');
        const input = $(id);
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        btn.textContent = input.type === 'password' ? 'Показать' : 'Скрыть';
      });
    });
    // auth reset
    const resetBtn = $('auth-reset');
    if (resetBtn) resetBtn.addEventListener('click', async () => {
      if (!window.supabaseClient) return toast('Supabase не подключён');
      const email = $('auth-email')?.value?.trim();
      if (!email) return toast('Введите email для восстановления');
      try {
        const redirectTo = location.origin + location.pathname.replace(/[^/]+$/, '') + 'auth.html?mode=recovery';
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        toast('Письмо для восстановления отправлено (если email существует).');
      } catch(e) { console.error(e); toast('Не удалось отправить письмо восстановления.'); }
    });
    // auth recovery apply
    const recoveryBtn = $('auth-apply-recovery');
    if (recoveryBtn) recoveryBtn.addEventListener('click', async () => {
      const pass = $('auth-new-password')?.value || '';
      if (pass.length < 6) return toast('Пароль должен быть не короче 6 символов');
      try { const { error } = await supabaseClient.auth.updateUser({ password: pass }); if (error) throw error; toast('Пароль обновлён. Теперь можно войти.'); }
      catch(e){ console.error(e); toast('Не удалось обновить пароль.'); }
    });
  }

  function renderDashboard() {
    const d=getDb();
    const by=(id,v)=>{const el=$(id); if(el) el.textContent=v;};
    by('dash-members', fmtN((d.members||[]).length));
    by('dash-apps', fmtN((d.applications||[]).length));
    by('dash-news', fmtN((d.news||[]).length));
    by('dash-comps', fmtN((d.competitions||[]).length));
  }
  function rerenderV2() {
    try { renderHome(); } catch(e){ console.warn('home',e); }
    try { renderClanPage(); } catch(e){ console.warn('clan',e); }
    try { renderNewsPage(); } catch(e){ console.warn('news',e); }
    try { renderCompetitionsPage(); } catch(e){ console.warn('comps',e); }
    try { renderStatsPage(); } catch(e){ console.warn('stats',e); }
    try { renderExtrasPage(); } catch(e){ console.warn('extras',e); }
    try { renderAccountPage(); } catch(e){ console.warn('account',e); }
    try { renderDashboard(); } catch(e){ console.warn('dash',e); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    wireCommon();
    rerenderV2();
    setTimeout(rerenderV2, 600);
    setTimeout(rerenderV2, 1800);
  });
  window.addEventListener('load', rerenderV2);
  window.__epsRerenderV2 = rerenderV2;
})();

/* BLEACH_SUGGESTIONS_FORUM */
(() => {
  const listEl = document.getElementById('suggestions-list');
  if (!listEl) return;

  const CATEGORY_LABELS = { events: 'Ивенты', site: 'Сайт', clan: 'Клан', other: 'Другое' };
  const STATUS_LABELS = { new: 'Новая', review: 'На рассмотрении', accepted: 'Принята', declined: 'Отклонена', done: 'Реализована' };
  const STATUS_BADGES = { new: 'badge', review: 'badge badge--warn', accepted: 'badge badge--ok', declined: 'badge badge--danger', done: 'badge badge--ok' };
  const STAFF_ROLES = ['head', 'deputy', 'developer'];
  const TRUSTED_ROLES = { kv1nsi: 'head', alsu: 'deputy', eurolux_: 'developer', 'eurolux-dev': 'developer' };

  const $ = (id) => document.getElementById(id);
  const state = () => window.epsState || {};
  const supa = () => state().supabase || window.supabaseClient || null;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmtDate = (v) => {
    if (!v) return '—';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };
  const avatarUrl = (nick) => 'https://mc-heads.net/avatar/' + encodeURIComponent(String(nick || 'Steve').trim() || 'Steve') + '/48';
  const toast = (msg) => {
    try {
      const t = state().toast;
      if (typeof t === 'function') return t(msg);
    } catch (e) {}
    console.log(msg);
  };
  const setStatus = (id, msg, type) => {
    const el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.classList.remove('is-error', 'is-success');
    if (type === 'error') el.classList.add('is-error');
    if (type === 'success') el.classList.add('is-success');
  };
  const currentUser = () => state().user || null;
  const currentProfile = () => state().profile || null;
  const nickOf = (user, profile) => String(
    (profile && profile.nick) ||
    (user && user.user_metadata && user.user_metadata.nick) ||
    (user && user.email ? user.email.split('@')[0] : '') ||
    'Игрок'
  ).trim() || 'Игрок';
  const roleOf = () => {
    const p = currentProfile();
    if (p && STAFF_ROLES.includes(p.role)) return p.role;
    const u = currentUser();
    const nick = String((p && p.nick) || (u && u.user_metadata && u.user_metadata.nick) || (u && u.email ? u.email.split('@')[0] : '')).trim().toLowerCase();
    if (TRUSTED_ROLES[nick]) return TRUSTED_ROLES[nick];
    return (p && p.role) || 'member';
  };
  const isStaff = () => STAFF_ROLES.includes(roleOf());

  let suggestions = [];
  let repliesBySuggestion = new Map();
  let activeFilter = 'all';
  const expanded = new Set();
  let isLoading = false;

  const updateAuthUI = () => {
    const user = currentUser();
    const form = $('suggestion-form');
    const cta = $('suggestion-auth-cta');
    const note = $('suggestion-author-note');
    if (!form || !cta) return;
    if (user) {
      form.hidden = false;
      cta.hidden = true;
      if (note) note.textContent = 'Публикация от имени: ' + nickOf(user, currentProfile());
    } else {
      form.hidden = true;
      cta.hidden = false;
      if (note) note.textContent = '';
    }
  };

  const renderList = () => {
    const user = currentUser();
    const staff = isStaff();
    const filtered = suggestions.filter((s) => activeFilter === 'all' || s.category === activeFilter);
    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-state">' + (suggestions.length
        ? 'В этой категории пока нет предложений.'
        : 'Пока нет предложений. Станьте первым, кто предложит идею для клана!') + '</div>';
      return;
    }

    listEl.innerHTML = filtered.map((s) => {
      const replies = repliesBySuggestion.get(s.id) || [];
      const isOpen = expanded.has(s.id);
      const canDelete = staff || (user && s.author_id === user.id);
      const status = STATUS_LABELS[s.status] ? s.status : 'new';
      const category = CATEGORY_LABELS[s.category] ? s.category : 'other';
      const repliesHtml = replies.map((r) => {
        const canDeleteReply = staff || (user && r.author_id === user.id);
        return '<div class="forum-reply" data-reply-id="' + esc(r.id) + '">' +
          '<div class="forum-reply__head"><span><span class="forum-reply__nick">' + esc(r.author_nick || 'Игрок') + '</span> · ' + esc(fmtDate(r.created_at)) + '</span>' +
          (canDeleteReply ? '<button class="btn btn--danger btn--small" type="button" data-reply-delete="' + esc(r.id) + '">Удалить</button>' : '') +
          '</div><div class="forum-reply__body">' + esc(r.body || '') + '</div></div>';
      }).join('');
      const replyForm = user
        ? '<form class="forum-reply-form" data-reply-form="' + esc(s.id) + '">' +
          '<textarea class="forum-reply-input" data-reply-input="' + esc(s.id) + '" rows="2" maxlength="2000" placeholder="Написать ответ..." required></textarea>' +
          '<div><button class="btn btn--primary btn--small" type="submit">Ответить</button></div></form>'
        : '<p class="forum-reply-login">Чтобы ответить, <a href="auth.html?next=suggestions.html">войдите в аккаунт</a>.</p>';
      const staffControls = staff
        ? '<select class="forum-status-select" data-suggestion-status="' + esc(s.id) + '" aria-label="Статус предложения">' +
          Object.keys(STATUS_LABELS).map((k) => '<option value="' + k + '"' + (k === status ? ' selected' : '') + '>' + esc(STATUS_LABELS[k]) + '</option>').join('') +
          '</select><button class="btn btn--ghost btn--small" type="button" data-suggestion-save-status="' + esc(s.id) + '">Сохранить статус</button>'
        : '';
      const deleteBtn = canDelete
        ? '<button class="btn btn--danger btn--small" type="button" data-suggestion-delete="' + esc(s.id) + '">Удалить</button>'
        : '';
      return '<article class="card forum-item" data-id="' + esc(s.id) + '" data-category="' + category + '" data-status="' + status + '">' +
        '<div class="forum-item__head"><div class="forum-item__author">' +
        '<img class="forum-avatar" src="' + esc(avatarUrl(s.author_nick)) + '" alt="" loading="lazy">' +
        '<div><div class="forum-item__nick">' + esc(s.author_nick || 'Игрок') + '</div>' +
        '<div class="forum-item__meta"><span>' + esc(fmtDate(s.created_at)) + '</span><span>·</span><span>' + esc(CATEGORY_LABELS[category]) + '</span></div></div></div>' +
        '<span class="' + STATUS_BADGES[status] + '">' + esc(STATUS_LABELS[status]) + '</span></div>' +
        '<h3 class="forum-item__title">' + esc(s.title || '') + '</h3>' +
        '<div class="forum-item__body">' + esc(s.body || '') + '</div>' +
        '<div class="forum-item__footer">' +
        '<button class="btn btn--ghost btn--small" type="button" data-suggestion-replies="' + esc(s.id) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">Ответы (' + replies.length + ')</button>' +
        '<div class="forum-item__actions">' + staffControls + deleteBtn + '</div></div>' +
        '<div class="forum-replies" data-replies-for="' + esc(s.id) + '"' + (isOpen ? '' : ' hidden') + '>' +
        '<div class="forum-replies__list">' + (repliesHtml || '<div class="forum-reply-login">Ответов пока нет.</div>') + '</div>' + replyForm + '</div>' +
        '</article>';
    }).join('');
  };

  const loadForum = async (options = {}) => {
    const silent = Boolean(options.silent);
    const client = supa();
    if (!client) {
      setStatus('suggestions-status', 'Supabase недоступен — проверьте подключение и обновите страницу.', 'error');
      listEl.innerHTML = '<div class="empty-state">Не удалось подключиться к базе.</div>';
      return;
    }
    if (isLoading) return;
    isLoading = true;
    if (!silent) setStatus('suggestions-status', 'Загрузка предложений...', '');
    try {
      const [sRes, rRes] = await Promise.all([
        client.from('epsilon_suggestions').select('*').order('created_at', { ascending: false }),
        client.from('epsilon_suggestion_replies').select('*').order('created_at', { ascending: true })
      ]);
      if (sRes.error) throw sRes.error;
      if (rRes.error) throw rRes.error;
      suggestions = Array.isArray(sRes.data) ? sRes.data : [];
      repliesBySuggestion = new Map();
      for (const r of (rRes.data || [])) {
        if (!repliesBySuggestion.has(r.suggestion_id)) repliesBySuggestion.set(r.suggestion_id, []);
        repliesBySuggestion.get(r.suggestion_id).push(r);
      }
      setStatus('suggestions-status', '', '');
      renderList();
    } catch (err) {
      console.error('suggestions load', err);
      const msg = (err && (err.message || err.details)) || String(err);
      setStatus('suggestions-status', 'Не удалось загрузить предложки: ' + msg, 'error');
      listEl.innerHTML = '<div class="empty-state">Ошибка загрузки предложений. Попробуйте обновить страницу.</div>';
    } finally {
      isLoading = false;
    }
  };

  const form = $('suggestion-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const user = currentUser();
      if (!user) { toast('Войдите в аккаунт, чтобы предложить идею'); return; }
      const titleEl = $('suggestion-title');
      const categoryEl = $('suggestion-category');
      const bodyEl = $('suggestion-body');
      const title = (titleEl && titleEl.value || '').trim();
      const body = (bodyEl && bodyEl.value || '').trim();
      const category = (categoryEl && categoryEl.value) || 'other';
      if (title.length < 3) { setStatus('suggestion-form-status', 'Заголовок должен быть не короче 3 символов.', 'error'); return; }
      if (body.length < 5) { setStatus('suggestion-form-status', 'Описание должно быть не короче 5 символов.', 'error'); return; }
      const btn = $('suggestion-submit');
      if (btn) { btn.disabled = true; btn.textContent = 'Публикуем...'; }
      setStatus('suggestion-form-status', 'Отправляем предложение...', '');
      try {
        const client = supa();
        if (!client) throw new Error('Supabase недоступен');
        const nick = nickOf(user, currentProfile());
        const { error } = await client.from('epsilon_suggestions').insert({
          author_id: user.id,
          author_nick: nick,
          title,
          body,
          category
        });
        if (error) throw error;
        if (titleEl) titleEl.value = '';
        if (bodyEl) bodyEl.value = '';
        if (categoryEl) categoryEl.value = 'events';
        setStatus('suggestion-form-status', 'Предложение опубликовано!', 'success');
        toast('Предложение опубликовано');
        await loadForum({ silent: true });
      } catch (err) {
        console.error('suggestion create', err);
        const msg = (err && (err.message || err.details)) || String(err);
        setStatus('suggestion-form-status', 'Не удалось отправить: ' + msg, 'error');
        toast('Не удалось отправить предложение: ' + msg);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Опубликовать'; }
      }
    });
  }

  listEl.addEventListener('click', async (e) => {
    const toggleBtn = e.target.closest('[data-suggestion-replies]');
    if (toggleBtn) {
      const id = toggleBtn.dataset.suggestionReplies;
      if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
      renderList();
      return;
    }

    const saveStatusBtn = e.target.closest('[data-suggestion-save-status]');
    if (saveStatusBtn) {
      const id = saveStatusBtn.dataset.suggestionSaveStatus;
      const select = listEl.querySelector('[data-suggestion-status="' + id + '"]');
      if (!select) return;
      const newStatus = select.value;
      if (!STATUS_LABELS[newStatus]) return;
      saveStatusBtn.disabled = true;
      try {
        const client = supa();
        if (!client) throw new Error('Supabase недоступен');
        const { error } = await client.from('epsilon_suggestions')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
        toast('Статус обновлён: ' + STATUS_LABELS[newStatus]);
        await loadForum({ silent: true });
      } catch (err) {
        console.error('suggestion status', err);
        toast('Не удалось обновить статус: ' + ((err && (err.message || err.details)) || err));
      } finally {
        saveStatusBtn.disabled = false;
      }
      return;
    }

    const deleteSuggestionBtn = e.target.closest('[data-suggestion-delete]');
    if (deleteSuggestionBtn) {
      const id = deleteSuggestionBtn.dataset.suggestionDelete;
      if (!window.confirm('Удалить это предложение и все ответы в нём?')) return;
      deleteSuggestionBtn.disabled = true;
      try {
        const client = supa();
        if (!client) throw new Error('Supabase недоступен');
        const { error } = await client.from('epsilon_suggestions').delete().eq('id', id);
        if (error) throw error;
        expanded.delete(id);
        toast('Предложение удалено');
        await loadForum({ silent: true });
      } catch (err) {
        console.error('suggestion delete', err);
        toast('Не удалось удалить предложение: ' + ((err && (err.message || err.details)) || err));
      } finally {
        deleteSuggestionBtn.disabled = false;
      }
      return;
    }

    const deleteReplyBtn = e.target.closest('[data-reply-delete]');
    if (deleteReplyBtn) {
      const id = deleteReplyBtn.dataset.replyDelete;
      if (!window.confirm('Удалить этот ответ?')) return;
      deleteReplyBtn.disabled = true;
      try {
        const client = supa();
        if (!client) throw new Error('Supabase недоступен');
        const { error } = await client.from('epsilon_suggestion_replies').delete().eq('id', id);
        if (error) throw error;
        toast('Ответ удалён');
        await loadForum({ silent: true });
      } catch (err) {
        console.error('reply delete', err);
        toast('Не удалось удалить ответ: ' + ((err && (err.message || err.details)) || err));
      } finally {
        deleteReplyBtn.disabled = false;
      }
    }
  });

  listEl.addEventListener('submit', async (e) => {
    const replyForm = e.target.closest('form[data-reply-form]');
    if (!replyForm) return;
    e.preventDefault();
    const user = currentUser();
    if (!user) { toast('Войдите в аккаунт, чтобы ответить'); return; }
    const sid = replyForm.dataset.replyForm;
    const input = replyForm.querySelector('[data-reply-input]');
    const body = (input && input.value || '').trim();
    if (body.length < 1) { toast('Напишите текст ответа'); return; }
    const btn = replyForm.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Отправляем...'; }
    try {
      const client = supa();
      if (!client) throw new Error('Supabase недоступен');
      const nick = nickOf(user, currentProfile());
      const { error } = await client.from('epsilon_suggestion_replies').insert({
        suggestion_id: sid,
        author_id: user.id,
        author_nick: nick,
        body
      });
      if (error) throw error;
      if (input) input.value = '';
      expanded.add(sid);
      toast('Ответ отправлен');
      await loadForum({ silent: true });
    } catch (err) {
      console.error('reply create', err);
      toast('Не удалось отправить ответ: ' + ((err && (err.message || err.details)) || err));
      if (btn) { btn.disabled = false; btn.textContent = 'Ответить'; }
    }
  });

  const refreshBtn = $('suggestions-refresh');
  if (refreshBtn) refreshBtn.addEventListener('click', () => { updateAuthUI(); loadForum(); });

  const filtersEl = $('suggestion-filters');
  if (filtersEl) {
    filtersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggestion-filter]');
      if (!btn) return;
      activeFilter = btn.dataset.suggestionFilter || 'all';
      filtersEl.querySelectorAll('[data-suggestion-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderList();
    });
  }

  window.addEventListener('eps:session', () => { updateAuthUI(); renderList(); });

  const boot = () => {
    updateAuthUI();
    loadForum();
    setTimeout(updateAuthUI, 800);
    setTimeout(updateAuthUI, 2000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
