/* ============================================================
   EPSILON — клан MagicWorld / Minecraft Esports
   • SPA: все разделы на одной странице
   • Данные клана, новости, заявки, история — localStorage (демо-режим)
   • Админка: защита паролем, роли, журнал действий
   • Discord / Supabase / MagicWorld API — точки интеграции без фейков
   ============================================================ */
(() => {
  'use strict';

  const DB_KEY = 'epsilon_site_db_v4';
  const ADMIN_SESSION_KEY = 'epsilon_admin_session';
  const ADMIN_ACCESS_CODE = 'epsilon-admin';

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
      name: 'EPSILON',
      server: 'MagicWorld',
      founder: 'EuRoLux_',
      motto: 'ОДИН КЛАН. ОДНА ЦЕЛА. ОДНО ИМЯ.',
      goal: 'Стать крупнейшим и сильнейшим кланом MagicWorld и вернуть первое место в рейтинге.',
      position: 'Топ-3'
    },
    stats: { level: 12, exp: 1843200, expToNext: 420000, ranking: 3, members: 9, active: 6 },
    members: [
      { id: 'm1', nick: 'EuRoLux_', name: 'Алексей', rank: 'head', leader: true, achievements: ['Топ-3 MagicWorld'] },
      { id: 'm2', nick: 'Netwy', name: 'Рома', rank: 'deputy', leader: true, achievements: [] },
      { id: 'm3', nick: '123444rttt', name: 'Виталя', rank: 'moderator', achievements: [] },
      { id: 'm4', nick: 'lalapoko', name: 'Артур', rank: 'member', achievements: [] },
      { id: 'm5', nick: 'ТЫКВА', name: 'Богдан', rank: 'member', achievements: [] },
      { id: 'm6', nick: 'lynatik', rank: 'member', achievements: [] },
      { id: 'm7', nick: 'Its_mail<3', rank: 'member', achievements: [] },
      { id: 'm8', nick: 'Lavv1x', name: 'Андрей', rank: 'member', achievements: [] },
      { id: 'm9', nick: 'Konstant_Gamer', name: 'Слава', rank: 'member', achievements: [], note: 'Состав сервера' }
    ],
    competitions: [
      { id: 'c1', name: 'Турнир EPSILON', place: 1, prize: '5 000 000 монет', status: 'current', result: 'Текущий лидер клана — цель клана вернуть Топ-1.' },
      { id: 'c2', name: 'Турнир EPSILON', place: 2, prize: '3 000 000 монет', status: 'pending', result: 'Следующая цель после победы.' },
      { id: 'c3', name: 'Турнир EPSILON', place: 3, prize: '1 000 000 монет', status: 'done', result: 'Текущая позиция EPSILON в рейтинге.' }
    ],
    news: [
      { id: 'n1', type: 'announcement', date: '2026-12-01', title: 'Набор в EPSILON открыт', text: 'Клан EPSILON объявляет об открытии набора. Подать заявку можно через Discord.' },
      { id: 'n2', type: 'result', date: '2026-11-24', title: 'Итоги турнира EPSILON', text: 'Завершены внутренние соревнования клана, призовые распределены.' },
      { id: 'n3', type: 'roster', date: '2026-11-15', title: 'Изменения состава', text: 'Объявлены изменения в составе клана, переходы участников.' }
    ],
    applications: [],
    achievements: [
      { id: 'a1', name: 'Глава клана', description: 'EuRoLux_ — глава клана EPSILON.' },
      { id: 'a2', name: 'Топ-3 MagicWorld', description: 'Клан стабильно входит в топ-3 сервера.' }
    ],
    wipes: [
      { id: 'w1', date: '2026-09-01', reason: 'Серверная перезагрузка', left: '2 участника' }
    ],
    diplomacy: [
      { id: 'd1', clan: 'Клан «Стальной Альфа»', status: 'Альянс' }
    ],
    honor: [
      { id: 'h1', nick: 'EuRoLux_', text: 'За победу над топ-кланом за сезон.' }
    ],
    history: [
      { id: 'h1', date: '2026-11-01', level: 12, exp: 1843200, note: 'Набор в новый состав.' }
    ],
    journal: []
  });

  const loadDB = () => {
    const fallback = DEFAULT_DB();
    try { const raw = localStorage.getItem(DB_KEY); if (raw) return { ...fallback, ...JSON.parse(raw) }; } catch (e) { console.error(e); }
    return fallback;
  };
  const saveDB = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { console.error(e); } };
  const LEADER_RANKS = ['head', 'deputy'];
  const RANKS = [
    { key: 'head', label: 'Глава', group: 'head' },
    { key: 'deputy', label: 'Заместитель', group: 'deputy' },
    { key: 'moderator', label: 'Модератор', group: 'moderator' },
    { key: 'member', label: 'Участник', group: 'member' }
  ];
  const rankLabel = (key) => (RANKS.find((r) => r.key === key) || { label: key || 'Участник' }).label;
  const rankGroupOf = (rankKey) => {
    const r = RANKS.find((x) => x.key === rankKey);
    return (r && r.group) || 'member';
  };

  /* ---------- Роли админки и права ---------- */
  const ADMIN_ROLES = ['head', 'deputy', 'moderator'];
  const ROLE_LABELS = { head: 'Глава', deputy: 'Заместитель', moderator: 'Модератор' };
  const canAssignRole = (actorRole, targetRank) => {
    if (actorRole === 'head') return true;
    if (actorRole === 'deputy') return targetRank !== 'head';
    if (actorRole === 'moderator') return targetRank === 'moderator' || targetRank === 'member';
    return false;
  };
  const on = (id, evt, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(evt, fn); };

  const loadAdminSession = () => readJSON(ADMIN_SESSION_KEY, null);
  const saveAdminSession = (s) => { try { if (s) localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) { console.error(e); } };
  const getAdminSession = () => (adminSession && adminSession.code === ADMIN_ACCESS_CODE ? adminSession : null);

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
  const renderStats = () => {
    const stats = db.stats || {};
    const levelEl = document.getElementById('stat-level'); if (levelEl) levelEl.textContent = fmt(stats.level);
    const expEl = document.getElementById('stat-exp'); if (expEl) expEl.textContent = fmt(stats.exp);
    const expNextEl = document.getElementById('stat-exp-next'); if (expNextEl) expNextEl.textContent = fmt(stats.expToNext);
    const positionEl = document.getElementById('stat-position'); if (positionEl) positionEl.textContent = String(stats.ranking ?? '—');
    const membersEl = document.getElementById('stat-members'); if (membersEl) membersEl.textContent = fmt(stats.members);
    const activeEl = document.getElementById('stat-active'); if (activeEl) activeEl.textContent = fmt(stats.active);
    const expTotalEl = document.getElementById('stat-exp-total'); if (expTotalEl) expTotalEl.textContent = fmt(stats.exp);
    const expNextTotalEl = document.getElementById('stat-exp-next-total'); if (expNextTotalEl) expNextTotalEl.textContent = fmt(stats.expToNext);
    const xpLevelEl = document.getElementById('xp-level'); if (xpLevelEl) xpLevelEl.textContent = fmt(stats.level);
    const xpTotalEl = document.getElementById('xp-total'); if (xpTotalEl) xpTotalEl.textContent = fmt(stats.exp);
    const xpExpNextEl = document.getElementById('xp-exp-next'); if (xpExpNextEl) xpExpNextEl.textContent = fmt(stats.expToNext);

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

  const renderAdminApplications = () => {
    const box = document.getElementById('epsilon-admin-applications');
    if (!box) return;
    box.innerHTML = (db.applications || []).map((a) => `
      <div class="admin-item" data-application-id="${a.id}">
        <span class="admin-item__main">${escapeHtml(a.nick)} · ${escapeHtml(a.discord)}</span>
        <span class="admin-item__ach">${escapeHtml(a.message || '')}</span>
        <span class="admin-actions">
          <button class="btn btn--ghost btn--small" type="button" data-approve-application="${a.id}">Одобрить</button>
          <button class="btn btn--ghost btn--small" type="button" data-del-application="${a.id}">Удалить</button>
        </span>
      </div>`).join('')
      || '<p class="admin-empty">Заявок пока нет.</p>';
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

  const renderAdminHistory = () => {
    const box = document.getElementById('admin-history');
    if (!box) return;
    box.innerHTML = (db.history || []).map((h) => `
      <div class="admin-item" data-history-id="${h.id}">
        <span class="admin-item__main">${formatDate(h.date)} · Уровень ${h.level}</span>
        <span class="admin-item__ach">${fmt(h.exp)} XP · ${escapeHtml(h.note || '')}</span>
        <span class="admin-actions">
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
    box.innerHTML = (db.members || []).map((m) => `
      <div class="admin-item">
        <span class="admin-item__main">${escapeHtml(m.nick)}${m.name ? ' · ' + escapeHtml(m.name) : ''}</span>
        <span class="admin-actions">
          <select class="admin-select" data-rights-select="${m.id}">
            ${RANKS.map((r) => `<option value="${r.key}" ${r.key === m.rank ? 'selected' : ''} ${canAssignRole(actor, r.key) ? '' : 'disabled'}>${r.label}</option>`).join('')}
          </select>
          <button class="btn btn--ghost btn--small" type="button" data-rights-save="${m.id}">Выдать</button>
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
    toggleAdminCard('admin-clan-card', isHeadOrDeputy);
    toggleAdminCard('admin-stats-card', isHeadOrDeputy);
    toggleAdminCard('admin-achievements-card', isHeadOrDeputy);
    toggleAdminCard('admin-history-card', isHeadOrDeputy);
    toggleAdminCard('admin-rights-card', isHeadOrDeputy);
    toggleAdminCard('admin-members-card', allowed);
    toggleAdminCard('admin-competitions-card', allowed);
    toggleAdminCard('admin-news-card', allowed);
    toggleAdminCard('admin-applications-card', allowed);
    const authForm = document.getElementById('admin-auth-form');
    if (authForm) authForm.hidden = Boolean(allowed);
    const logout = document.getElementById('admin-logout');
    if (logout) logout.hidden = !allowed;
    updateNavAdmin();
    const state = document.getElementById('admin-auth-state');
    if (state) state.textContent = allowed
      ? `Статус: авторизация активна · роль: ${ROLE_LABELS[s.role]}`
      : 'Статус: без авторизации · доступ есть только у главы, заместителя и модератора';
    if (allowed) { populateAdminForms(); renderRightsList(); syncMemberRankOptions(); }
  };

  /* ---------- Админка: авторизация ---------- */
  on('admin-auth-form', 'submit', (e) => {
    e.preventDefault();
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

  on('admin-logout', 'click', () => {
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
    addJournal('stats.update', `Обновлена статистика · уровень ${level}, опыт ${exp}, позиция ${ranking}`);
    renderStats();
    showToast('Статистика обновлена');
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
      db.competitions.push({ id: `c${Date.now().toString(36)}`, name: 'Турнир EPSILON', place, prize, status, result });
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
  on('admin-news-form', 'submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('news-title').value.trim();
    const type = document.getElementById('news-type').value;
    const date = document.getElementById('news-date').value || new Date().toISOString().slice(0, 10);
    const text = document.getElementById('news-text').value.trim();
    if (!title || !text) { showToast('Заголовок и текст обязательны'); return; }
    db.news.unshift({ id: `n${Date.now().toString(36)}`, type, date, title, text });
    saveDB();
    addJournal('news.add', `Добавлена новость: ${title}`);
    const form = document.getElementById('admin-news-form');
    if (form) form.reset();
    renderNews();
    renderHeroNews();
    renderAdminNews();
    showToast('Новость опубликована');
  });

  /* ---------- Админка: достижения ---------- */
  on('admin-achievement-form', 'submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('ach-name').value.trim();
    const description = document.getElementById('ach-desc').value.trim();
    if (!name) { showToast('Укажите название достижения'); return; }
    db.achievements.push({ id: `a${Date.now().toString(36)}`, name, description });
    saveDB();
    addJournal('achievement.add', `Добавлено достижение: ${name}`);
    const form = document.getElementById('admin-achievement-form');
    if (form) form.reset();
    renderAchievementList();
    renderAdminAchievements();
    showToast('Достижение добавлено');
  });

  /* ---------- Админка: история ---------- */
  on('admin-history-form', 'submit', (e) => {
    e.preventDefault();
    const level = Number(document.getElementById('hist-level').value) || 0;
    const exp = Number(document.getElementById('hist-exp').value) || 0;
    const note = document.getElementById('hist-note').value.trim();
    db.history.unshift({ id: `h${Date.now().toString(36)}`, date: new Date().toISOString().slice(0, 10), level, exp, note });
    saveDB();
    addJournal('history.add', `Добавлена запись истории · уровень ${level}`);
    const form = document.getElementById('admin-history-form');
    if (form) form.reset();
    renderHistory();
    renderAdminHistory();
    showToast('Запись истории добавлена');
  });

  /* ---------- Заявка на вступление ---------- */
  on('epsilon-join-form', 'submit', (e) => {
    e.preventDefault();
    const nick = document.getElementById('epsilon-nick').value.trim();
    const discord = document.getElementById('epsilon-discord').value.trim();
    const message = document.getElementById('epsilon-message').value.trim();
    const match = discord.match(/^([^@#]+)[@#](.*)$/);
    if (nick.length < 3) { showToast('Игровой ник должен быть не короче 3 символов'); return; }
    if (!match) { showToast('Укажите Discord: nick#0000'); return; }
    db.applications = db.applications || [];
    db.applications.unshift({ id: `a${Date.now().toString(36)}`, nick, discord, message, date: new Date().toISOString().slice(0, 10), status: 'new' });
    saveDB();
    renderAdminApplications();
    showToast('Заявка на вступление отправлена');
    const form = document.getElementById('epsilon-join-form');
    if (form) form.reset();
  });

  /* ---------- Делегация: кнопки админки и списки ---------- */
  document.addEventListener('click', (e) => {
    const editMemberBtn = e.target.closest('[data-edit-member]');
    const delMemberBtn = e.target.closest('[data-del-member]');
    const rightsSaveBtn = e.target.closest('[data-rights-save]');
    const editCompBtn = e.target.closest('[data-edit-comp]');
    const delCompBtn = e.target.closest('[data-del-comp]');
    const delNewsBtn = e.target.closest('[data-del-news]');
    const approveBtn = e.target.closest('[data-approve-application]');
    const delApplicationBtn = e.target.closest('[data-del-application]');
    const delAchievementBtn = e.target.closest('[data-del-achievement]');
    const delHistoryBtn = e.target.closest('[data-del-history]');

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
      if (a) { a.status = 'accepted'; addJournal('application.approve', `Заявка одобрена: ${a.nick}`); renderAdminApplications(); showToast(`Заявка ${a.nick} одобрена`); }
      return;
    }
    if (delApplicationBtn) {
      const id = delApplicationBtn.dataset.delApplication;
      const a = (db.applications || []).find((x) => x.id === id);
      db.applications = (db.applications || []).filter((x) => x.id !== id);
      saveDB();
      addJournal('application.del', `Заявка удалена: ${a ? a.nick : id}`);
      renderAdminApplications();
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
  bindScroll('.site-nav a[href^="#"]');
  bindScroll('.brand');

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
  };

  init();

})();
