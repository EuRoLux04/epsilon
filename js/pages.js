/* ============================================================
   BLEACH — публичные страницы (v8)
   Главная, Клан, Статистика, Соревнования (+ детальная),
   Новости, Дополнительно, Вступление, 404
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  if (!B) return;
  const esc = B.esc, fmt = B.fmt, fmtDate = B.fmtDate;

  const COMP_STATUS = {
    current: { label: 'Активно', cls: 'badge badge--ok' },
    pending: { label: 'Предстоящее', cls: 'badge badge--info' },
    done: { label: 'Завершено', cls: 'badge badge--muted' }
  };
  const compStatus = (s) => COMP_STATUS[s] || COMP_STATUS.current;

  function sortMembers(list) {
    return list.slice().sort((a, b) => {
      const ra = B.RANK_ORDER[a.rank] === undefined ? 9 : B.RANK_ORDER[a.rank];
      const rb = B.RANK_ORDER[b.rank] === undefined ? 9 : B.RANK_ORDER[b.rank];
      return ra - rb || String(a.nick).localeCompare(String(b.nick), 'ru');
    });
  }
  function publishedNews(db) { return db.news.filter((n) => n.status !== 'draft'); }
  function newsSorted(list) {
    return list.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
  }
  function excerpt(text, n) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n).trimEnd() + '…' : s;
  }
  function percentOf(stats) {
    const exp = Number(stats.exp) || 0, to = Number(stats.expToNext) || 0;
    return exp + to > 0 ? Math.min(100, Math.round((exp / (exp + to)) * 100)) : 0;
  }
  function statCard(label, value, opts) {
    opts = opts || {};
    const empty = value === null || value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value));
    return '<article class="card stat-card">' +
      '<div class="stat-card__label">' + esc(label) + '</div>' +
      (empty ? '<div class="stat-card__value is-empty">Нет данных</div>' : '<div class="stat-card__value' + (opts.accent ? ' accent' : '') + '">' + esc(value) + '</div>') +
      (opts.sub ? '<div class="stat-card__delta">' + esc(opts.sub) + '</div>' : '') +
      (opts.extra || '') + '</article>';
  }
  function sectionHead(eyebrow, title, lead, linkHref, linkLabel) {
    return '<div class="section-head"><div>' + (eyebrow ? '<span class="eyebrow">' + esc(eyebrow) + '</span>' : '') + '<h2>' + esc(title) + '</h2>' +
      (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + '</div>' +
      (linkHref ? '<a class="btn btn--ghost btn--small" href="' + esc(linkHref) + '">' + esc(linkLabel || 'Подробнее') + '</a>' : '') + '</div>';
  }
  function memberCard(m) {
    const cls = m.leader ? ' leader' : '';
    return '<article class="card member-card' + cls + '">' + B.avatarHtml(m.nick, '', 64) +
      '<div class="grow"><div class="member-card__nick">' + esc(m.nick) + '</div>' +
      '<span class="member-card__role" data-role="' + esc(m.rank) + '">' + esc(B.roleLabel(m.rank)) + '</span>' +
      '<div class="member-card__meta">' +
      (m.name ? 'Имя: ' + esc(m.name) + '<br>' : '') +
      (m.joinedAt ? 'В клане с ' + esc(fmtDate(m.joinedAt)) : '') +
      (m.note ? '<br>' + esc(m.note) : '') +
      '</div>' +
      ((m.achievements && m.achievements.length) ? '<div class="flex-wrap mt-8">' + m.achievements.map((a) => '<span class="tag">' + esc(a) + '</span>').join('') + '</div>' : '') +
      '<div class="flex-wrap mt-8"><button class="btn btn--ghost btn--xs" type="button" data-copy-nick="' + esc(m.nick) + '">Скопировать ник</button></div>' +
      '</div></article>';
  }
  function bindCopy(root) {
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-nick]');
      if (!btn) return;
      const text = btn.getAttribute('data-copy-nick') || '';
      const done = () => B.toast('Ник скопирован: ' + text, 'success');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => B.toast('Не удалось скопировать ник', 'error'));
      } else {
        try { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch (err) { B.toast('Не удалось скопировать ник', 'error'); }
      }
    });
  }

  /* ======================= ГЛАВНАЯ ======================= */
  function initHome(root) {
    const render = () => {
      const db = B.s.db, st = db.settings, clan = db.clan, stats = db.stats, blocks = st.blocks;
      const news = newsSorted(publishedNews(db)).slice(0, 3);
      const leaders = sortMembers(db.members.filter((m) => m.leader));
      const top = sortMembers(db.members).slice(0, 6);
      const pct = percentOf(stats);

      let html = '<section class="hero"><div class="container hero__inner">' +
        '<div class="hero__copy">' +
        '<span class="eyebrow">Клан Minecraft · ' + esc(clan.server || 'MagicWorld') + '</span>' +
        '<div class="hero__motto">' + esc(clan.motto || st.motto) + '</div>' +
        '<h1>BLEACH — <span class="accent">один клан</span>, одна цель.</h1>' +
        '<p class="lead">' + esc(st.description) + '</p>' +
        '<div class="hero__cta"><a class="btn btn--primary" href="join.html">Вступить в клан</a><a class="btn btn--ghost" href="stats.html">Статистика клана</a></div>' +
        '<div class="hero__meta"><span>Основатель: <strong>' + esc(clan.founder || '—') + '</strong></span><span>Позиция: <strong>' + esc(clan.position || '—') + '</strong></span><span>Сервер: <strong>' + esc(clan.server || '—') + '</strong></span></div>' +
        '</div>' +
        '<div class="hero__panel"><div class="hero__panel-grid" aria-hidden="true"></div>' +
        '<div class="hero__panel-card"><span>Цель клана</span><b>' + esc(clan.goal || 'Цель пока не указана') + '</b><p>' + esc(clan.name || 'BLEACH') + ' · ' + esc(clan.server || 'MagicWorld') + '</p></div>' +
        '<div class="flex-wrap" style="justify-content:space-between;align-items:flex-end;"><img class="hero__panel-logo" src="assets/logo-mark.svg" alt="Логотип BLEACH" width="168" height="168"><div class="hero__mark" aria-hidden="true">BLEACH</div></div>' +
        '</div></div></section>';

      if (blocks.stats !== false) {
        const expSub = stats.expToNext !== null && stats.expToNext !== undefined ? 'До следующего уровня: ' + fmt(stats.expToNext) + ' XP' : '';
        html += '<section class="section section--muted"><div class="container">' +
          sectionHead('Статистика', 'Клан в цифрах', 'Живые данные из базы клана. Если показатель ещё не заполнен, карточка честно сообщает об этом.', 'stats.html', 'Подробная статистика') +
          '<div class="grid grid--4">' +
          statCard('Место в рейтинге', stats.ranking ? '#' + stats.ranking : null, { accent: true, sub: stats.ranking ? (clan.position || 'Позиция в рейтинге сервера') : 'Показатель ещё не заполнен' }) +
          statCard('Уровень клана', stats.level !== null && stats.level !== undefined ? stats.level : null, { sub: stats.level !== null && stats.level !== undefined ? 'Текущий уровень прокачки' : 'Показатель ещё не заполнен' }) +
          statCard('Опыт клана', stats.exp !== null && stats.exp !== undefined ? fmt(stats.exp) + ' XP' : null, {
            sub: stats.exp !== null && stats.exp !== undefined ? (stats.expToNext !== null && stats.expToNext !== undefined ? 'До следующего уровня: ' + fmt(stats.expToNext) + ' XP' : 'Суммарный опыт клана') : 'Показатель ещё не заполнен',
            extra: stats.exp !== null && stats.exp !== undefined ? '<div class="progress" style="margin-top:14px;" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Прогресс до следующего уровня"><div class="progress__fill" style="width:' + pct + '%"></div></div>' : ''
          }) +
          statCard('Состав клана', stats.members !== null && stats.members !== undefined ? fmt(stats.members) : null, { sub: stats.active !== null && stats.active !== undefined ? 'Активных: ' + fmt(stats.active) : (stats.members !== null && stats.members !== undefined ? 'Участников в составе' : 'Показатель ещё не заполнен') }) +
          '</div></div></section>';
      }

      if (blocks.leadership !== false) {
        html += '<section class="section"><div class="container">' +
          sectionHead('Руководство', 'Руководство клана', 'Люди, которые ведут BLEACH вперёд и принимают ключевые решения.', 'clan.html', 'Весь состав') +
          (leaders.length ? '<div class="grid grid--3">' + leaders.map(memberCard).join('') + '</div>' : B.emptyState('Руководство пока не назначено', 'Как только в составе появятся лидеры, они отобразятся здесь.')) +
          '</div></section>';
      }

      if (blocks.news !== false) {
        html += '<section class="section section--muted"><div class="container">' +
          sectionHead('Новости', 'Последние новости', 'События, объявления и результаты клана BLEACH.', 'news.html', 'Все новости') +
          (news.length ? '<div class="grid grid--3">' + news.map((n) => {
            const img = B.safeImage(n.image);
            return '<article class="card card--hover news-card">' + (img ? '<img class="news-card__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
              '<div class="news-card__meta">' + B.newsBadge(n.type) + '<span>' + esc(fmtDate(n.date)) + '</span></div>' +
              '<h3 class="news-card__title">' + esc(n.title) + '</h3><p class="news-card__text">' + esc(excerpt(n.text, 170)) + '</p>' +
              '<div class="news-card__actions"><a class="btn btn--soft btn--small" href="news.html?id=' + encodeURIComponent(n.id) + '">Читать полностью</a></div></article>';
          }).join('') + '</div>' : B.emptyState('Новостей пока нет', 'Опубликованные новости клана появятся здесь.')) +
          '</div></section>';
      }

      if (blocks.top !== false) {
        html += '<section class="section"><div class="container">' +
          sectionHead('Состав', 'Участники клана', 'Сильнейшие и активные игроки BLEACH.', 'clan.html', 'Смотреть всех') +
          (top.length ? '<div class="grid grid--3">' + top.map(memberCard).join('') + '</div>' : B.emptyState('Состав пока пуст', 'Участники появятся после добавления в панели управления.')) +
          '</div></section>';
      }

      if (blocks.joinCta !== false) {
        html += '<section class="section section--muted"><div class="container"><div class="card" style="padding:32px;">' +
          '<div class="section-head" style="margin-bottom:0;"><div><span class="eyebrow">Вступление</span><h2>Готов присоединиться к BLEACH?</h2>' +
          '<p class="lead">Заполни анкету, дождись решения руководства и заходи в Discord клана.</p></div>' +
          '<div class="hero__cta" style="margin-top:0;"><a class="btn btn--primary" href="join.html">Подать заявку</a><a class="btn btn--ghost" href="' + esc(st.discord) + '" target="_blank" rel="noopener">Discord</a></div></div>' +
          '</div></div></section>';
      }

      root.innerHTML = html;
    };
    render();
    B.on('state', render);
  }

  /* ======================= КЛАН ======================= */
  function initClan(root) {
    const view = { q: '', role: 'all', sort: 'rank' };
    const render = () => {
      const db = B.s.db, clan = db.clan, st = db.settings;
      const ranksPresent = Array.from(new Set(db.members.map((m) => m.rank)));
      const roleOrder = ['head', 'deputy', 'developer', 'moderator', 'member'].filter((r) => ranksPresent.indexOf(r) !== -1);
      if (view.role !== 'all' && roleOrder.indexOf(view.role) === -1) view.role = 'all';

      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Клан' }],
        eyebrow: 'Клан', title: 'BLEACH — состав и руководство',
        lead: 'История, цели и люди клана ' + (clan.name || 'BLEACH') + '.'
      });

      const infoCards = '<div class="grid grid--4">' +
        statCard('Клан', clan.name || 'BLEACH', { accent: true, sub: 'Сервер: ' + (clan.server || '—') }) +
        statCard('Основатель', clan.founder || null, { sub: 'Основатель клана' }) +
        statCard('Позиция', clan.position || null, { sub: 'Позиция в рейтинге' }) +
        statCard('Участников', B.s.db.stats.members !== null && B.s.db.stats.members !== undefined ? fmt(B.s.db.stats.members) : db.members.length, { sub: 'В составе клана' }) +
        '</div>' +
        '<div class="grid grid--2">' +
        '<article class="card"><span class="eyebrow">Девиз</span><h3 class="card__title">' + esc(clan.motto || st.motto) + '</h3><p class="card__text">' + esc(st.description) + '</p></article>' +
        '<article class="card"><span class="eyebrow">Цель</span><h3 class="card__title">Наша цель</h3><p class="card__text">' + esc(clan.goal || 'Цель клана пока не указана.') + '</p></article>' +
        '</div>';

      const leaders = sortMembers(db.members.filter((m) => m.leader));
      const leaderSection = '<div class="section-head mt-28"><div><span class="eyebrow">Руководство</span><h2>Руководство клана</h2></div></div>' +
        (leaders.length ? '<div class="grid grid--3">' + leaders.map(memberCard).join('') + '</div>' : B.emptyState('Руководство пока не назначено', 'Лидеры клана появятся здесь.'));

      const directory = '<div class="section-head mt-28"><div><span class="eyebrow">Состав</span><h2>Все участники</h2></div><span class="muted" id="clan-count"></span></div>' +
        '<div class="toolbar" role="search">' +
        '<div class="field field--grow"><label for="clan-search">Поиск по нику или имени</label><input id="clan-search" type="search" placeholder="Например, kv1nsi" autocomplete="off" value="' + esc(view.q) + '"></div>' +
        '<div class="field"><label for="clan-sort">Сортировка</label><select id="clan-sort">' +
        '<option value="rank"' + (view.sort === 'rank' ? ' selected' : '') + '>По роли</option>' +
        '<option value="nick"' + (view.sort === 'nick' ? ' selected' : '') + '>По нику (А–Я)</option>' +
        '<option value="new"' + (view.sort === 'new' ? ' selected' : '') + '>Сначала новые</option>' +
        '</select></div></div>' +
        '<div class="chips mt-14" id="clan-roles" role="tablist" aria-label="Фильтр по ролям">' +
        '<button class="chip' + (view.role === 'all' ? ' is-active' : '') + '" type="button" data-role="all">Все<span class="chip__count">' + db.members.length + '</span></button>' +
        roleOrder.map((r) => '<button class="chip' + (view.role === r ? ' is-active' : '') + '" type="button" data-role="' + r + '">' + esc(B.roleLabel(r)) + '<span class="chip__count">' + db.members.filter((m) => m.rank === r).length + '</span></button>').join('') +
        '</div>' +
        '<div class="grid grid--3" id="clan-grid"></div>';

      root.innerHTML = head + '<section class="section"><div class="container">' + infoCards + leaderSection + directory + '</div></section>';

      const grid = root.querySelector('#clan-grid');
      const count = root.querySelector('#clan-count');
      const search = root.querySelector('#clan-search');
      const sortSel = root.querySelector('#clan-sort');
      const roles = root.querySelector('#clan-roles');

      const renderList = () => {
        const q = view.q.trim().toLowerCase();
        let list = db.members.filter((m) => {
          if (view.role !== 'all' && m.rank !== view.role) return false;
          if (!q) return true;
          return String(m.nick).toLowerCase().includes(q) || String(m.name || '').toLowerCase().includes(q);
        });
        if (view.sort === 'nick') list.sort((a, b) => String(a.nick).localeCompare(String(b.nick), 'ru'));
        else if (view.sort === 'new') list.sort((a, b) => String(b.joinedAt || '').localeCompare(String(a.joinedAt || '')) || String(a.nick).localeCompare(String(b.nick), 'ru'));
        else list = sortMembers(list);
        if (count) count.textContent = 'Показано: ' + list.length + ' из ' + db.members.length;
        grid.innerHTML = list.length ? list.map(memberCard).join('') : B.emptyState('Ничего не найдено', 'Попробуйте изменить запрос или выбрать другую роль.');
      };
      renderList();

      search.addEventListener('input', B.debounce(() => { view.q = search.value; renderList(); }, 120));
      sortSel.addEventListener('change', () => { view.sort = sortSel.value; renderList(); });
      roles.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-role]');
        if (!btn) return;
        view.role = btn.getAttribute('data-role') || 'all';
        roles.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c === btn));
        renderList();
      });
    };
    render();
    bindCopy(root);
    B.on('state', () => {
      // сохраняем введённый поиск при обновлении состояния из облака
      const s = root.querySelector('#clan-search');
      if (s) view.q = s.value;
      render();
    });
  }

  /* ======================= СТАТИСТИКА ======================= */
  function historyChart(history) {
    const rows = history.filter((h) => B.parseDate(h.date)).sort((a, b) => B.parseDate(a.date) - B.parseDate(b.date));
    if (!rows.length) {
      return B.emptyState('История статистики ещё не добавлена', 'График строится только по реальным записям. Руководство может добавить записи в панели управления → Статистика.');
    }
    const W = 760, H = 270, L = 58, R = 18, T = 18, BO = 38;
    const exps = rows.map((r) => Number(r.exp) || 0);
    const min = Math.min.apply(null, exps), max = Math.max.apply(null, exps);
    const span = Math.max(1, max - min);
    const iw = W - L - R, ih = H - T - BO;
    const pts = rows.map((r, i) => {
      const x = rows.length === 1 ? L + iw / 2 : L + iw * i / (rows.length - 1);
      const y = T + ih - ((Number(r.exp) || 0) - min) / span * ih;
      return { x: x, y: y, r: r };
    });
    const line = pts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    const area = 'M ' + pts[0].x.toFixed(1) + ' ' + (T + ih) + ' L ' + pts.map((p) => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' L ') + ' L ' + pts[pts.length - 1].x.toFixed(1) + ' ' + (T + ih) + ' Z';
    const gid = 'blchart' + Math.random().toString(36).slice(2, 8);
    let grid = '';
    for (let i = 0; i < 4; i++) {
      const v = min + span * i / 3, y = T + ih - ih * i / 3;
      grid += '<line class="chart-grid" x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '"/>' +
        '<text x="' + (L - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + esc(fmt(Math.round(v))) + '</text>';
    }
    let idxs = rows.length <= 4 ? rows.map((_, i) => i) : [0, Math.floor((rows.length - 1) / 3), Math.floor(2 * (rows.length - 1) / 3), rows.length - 1];
    idxs = Array.from(new Set(idxs));
    const xlabels = idxs.map((i) => '<text x="' + pts[i].x.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + esc(fmtDate(rows[i].date).slice(0, 5)) + '</text>').join('');
    const dots = pts.map((p) => '<circle class="chart-dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4"><title>' + esc(fmtDate(p.r.date) + ': ' + fmt(p.r.exp) + ' XP, уровень ' + p.r.level) + '</title></circle>').join('');
    return '<div class="chart-box card"><div class="section-head" style="margin-bottom:6px;"><div><h3 class="card__title">Динамика опыта</h3><p class="card__text">Только реальные записи из истории статистики клана.</p></div></div>' +
      '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="График опыта клана по записям истории">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:var(--accent);stop-opacity:.42"/><stop offset="100%" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>' +
      grid + xlabels +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<polyline class="chart-line" points="' + line + '" fill="none"/>' + dots +
      '</svg><div class="chart-legend"><span><i></i>Опыт клана (XP)</span><span>Записей: ' + rows.length + '</span></div></div>';
  }

  function initStats(root) {
    const render = () => {
      const db = B.s.db, stats = db.stats;
      const hasExp = stats.exp !== null && stats.exp !== undefined;
      const hasNext = stats.expToNext !== null && stats.expToNext !== undefined;
      const pct = percentOf(stats);
      const hist = db.history.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Статистика' }],
        eyebrow: 'Статистика', title: 'Статистика клана BLEACH',
        lead: 'Уровень, опыт, позиция в рейтинге и история изменений. Данные синхронизируются с базой клана.'
      });

      const cards = '<div class="grid grid--4">' +
        statCard('Уровень клана', stats.level !== null && stats.level !== undefined ? stats.level : null, { accent: true, sub: stats.level !== null && stats.level !== undefined ? 'Текущий уровень' : 'Показатель ещё не заполнен' }) +
        statCard('Опыт клана', hasExp ? fmt(stats.exp) + ' XP' : null, { sub: hasExp ? 'Суммарный опыт' : 'Показатель ещё не заполнен' }) +
        statCard('До следующего уровня', hasNext ? fmt(stats.expToNext) + ' XP' : null, { sub: hasNext ? 'Осталось набрать' : 'Показатель ещё не заполнен' }) +
        statCard('Место в рейтинге', stats.ranking ? '#' + stats.ranking : null, { sub: stats.ranking ? 'Позиция на сервере' : 'Показатель ещё не заполнен' }) +
        statCard('Участников', stats.members !== null && stats.members !== undefined ? fmt(stats.members) : null, { sub: stats.members !== null && stats.members !== undefined ? 'Всего в составе' : 'Показатель ещё не заполнен' }) +
        statCard('Активных', stats.active !== null && stats.active !== undefined ? fmt(stats.active) : null, { sub: stats.active !== null && stats.active !== undefined ? 'Играют регулярно' : 'Показатель ещё не заполнен' }) +
        statCard('Записей в истории', fmt(hist.length), { sub: hist.length ? 'Реальные изменения статистики' : 'История ещё не ведётся' }) +
        statCard('Цель клана', db.clan.goal || null, { sub: db.clan.position ? 'Позиция: ' + db.clan.position : '' }) +
        '</div>';

      const progress = '<div class="card mt-28"><div class="card__head"><div><h3 class="card__title">Прогресс до следующего уровня</h3><p class="card__text">' +
        (hasExp && hasNext ? 'Текущий опыт: ' + fmt(stats.exp) + ' XP · осталось ' + fmt(stats.expToNext) + ' XP' : 'Недостаточно данных для расчёта прогресса') + '</p></div>' +
        '<span class="badge">' + (hasExp && hasNext ? pct + '%' : 'Нет данных') + '</span></div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Прогресс до следующего уровня"><div class="progress__fill" style="width:' + pct + '%"></div></div></div>';

      const chart = '<div class="mt-28">' + historyChart(db.history) + '</div>';

      const table = '<div class="section-head mt-28"><div><span class="eyebrow">История</span><h2>История статистики</h2></div></div>' +
        (hist.length ? '<div class="table-wrap"><table><thead><tr><th>Дата</th><th>Уровень</th><th>Опыт</th><th>Комментарий</th></tr></thead><tbody>' +
          hist.map((h) => '<tr><td class="nowrap">' + esc(fmtDate(h.date)) + '</td><td>' + esc(h.level) + '</td><td>' + esc(fmt(h.exp)) + ' XP</td><td>' + esc(h.note || '—') + '</td></tr>').join('') +
          '</tbody></table></div>' : B.emptyState('Записей пока нет', 'История статистики появится после добавления записей руководством клана.'));

      root.innerHTML = head + '<section class="section"><div class="container">' + cards + progress + chart + table + '</div></section>';
    };
    render();
    B.on('state', render);
    B.on('theme', render);
  }

  /* ======================= СОРЕВНОВАНИЯ ======================= */
  function competitionCard(c) {
    const st = compStatus(c.status);
    const img = B.safeImage(c.image);
    return '<article class="card card--hover comp-card">' +
      (img ? '<img class="news-card__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
      '<div class="card__head"><span class="' + st.cls + '">' + esc(st.label) + '</span>' + (c.date ? '<span class="comp-card__place">' + esc(fmtDate(c.date)) + '</span>' : '') + '</div>' +
      '<h3 class="news-card__title">' + esc(c.name) + '</h3>' +
      '<div class="comp-card__meta">' +
      '<span>Приз: <b>' + esc(c.prize || '—') + '</b></span>' +
      (c.result ? '<span>Результат: <b>' + esc(c.result) + '</b></span>' : '<span>Результат: <b>пока не подведён</b></span>') +
      '</div>' +
      '<div class="news-card__actions"><a class="btn btn--soft btn--small" href="competition.html?id=' + encodeURIComponent(c.id) + '">Подробнее</a></div>' +
      '</article>';
  }
  function initCompetitions(root) {
    let filter = 'all';
    const render = () => {
      const db = B.s.db;
      const all = db.competitions.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const counts = { all: all.length, current: 0, pending: 0, done: 0 };
      all.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
      const list = filter === 'all' ? all : all.filter((c) => c.status === filter);
      const tabs = [['all', 'Все'], ['current', 'Активные'], ['pending', 'Предстоящие'], ['done', 'Завершённые']];

      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Соревнования' }],
        eyebrow: 'Соревнования', title: 'Турниры и соревнования BLEACH',
        lead: 'Активные, предстоящие и завершённые соревнования клана: призы, участники, результаты и победители.'
      });

      root.innerHTML = head + '<section class="section"><div class="container">' +
        '<div class="chips" role="tablist" aria-label="Фильтр соревнований">' +
        tabs.map(([k, label]) => '<button class="chip' + (filter === k ? ' is-active' : '') + '" type="button" data-comp-filter="' + k + '">' + label + '<span class="chip__count">' + (counts[k] || 0) + '</span></button>').join('') +
        '</div>' +
        '<div class="grid grid--3 mt-20" id="comp-grid">' +
        (list.length ? list.map(competitionCard).join('') : B.emptyState('В этом разделе пока пусто', 'Соревнования появятся, когда руководство добавит их в панели управления.')) +
        '</div></div></section>';

      root.querySelectorAll('[data-comp-filter]').forEach((btn) => btn.addEventListener('click', () => {
        filter = btn.getAttribute('data-comp-filter') || 'all';
        render();
      }));
    };
    render();
    B.on('state', render);
  }

  function initCompetitionDetail(root) {
    let currentId = '';
    const render = () => {
      const params = new URLSearchParams(location.search);
      const id = params.get('id') || currentId;
      currentId = id;
      const db = B.s.db;
      const c = db.competitions.find((x) => String(x.id) === String(id));
      if (!c) {
        root.innerHTML = B.pageHero({ crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Соревнования', href: 'competitions.html' }, { label: 'Не найдено' }], eyebrow: 'Соревнования', title: 'Соревнование не найдено', lead: 'Возможно, ссылка устарела или соревнование было удалено.' }) +
          '<section class="section"><div class="container">' + B.emptyState('Запись отсутствует', 'Вернитесь к списку соревнований и выберите другое.') +
          '<div class="form-actions"><a class="btn btn--primary" href="competitions.html">К соревнованиям</a></div></div></section>';
        return;
      }
      const st = compStatus(c.status);
      const img = B.safeImage(c.image);
      const winners = c.winners.slice().sort((a, b) => a.place - b.place).slice(0, 3);
      const parts = c.participants || [];

      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Соревнования', href: 'competitions.html' }, { label: c.name }],
        eyebrow: 'Соревнование', title: c.name,
        lead: c.description ? excerpt(c.description, 180) : 'Подробности соревнования, участники и результаты.',
        extra: '<div class="flex-wrap mt-14"><span class="' + st.cls + '">' + esc(st.label) + '</span>' + (c.date ? '<span class="tag">' + esc(fmtDate(c.date)) + '</span>' : '') + '</div>'
      });

      const facts = '<div class="comp-detail__grid">' +
        '<div class="comp-detail__fact"><span>Статус</span><b>' + esc(st.label) + '</b></div>' +
        '<div class="comp-detail__fact"><span>Дата</span><b>' + esc(c.date ? fmtDate(c.date) : 'Не указана') + '</b></div>' +
        '<div class="comp-detail__fact"><span>Приз</span><b>' + esc(c.prize || '—') + '</b></div>' +
        '<div class="comp-detail__fact"><span>Результат</span><b>' + esc(c.result || 'Пока не подведён') + '</b></div>' +
        '<div class="comp-detail__fact"><span>Участников</span><b>' + esc(parts.length || (winners.length ? '—' : '0')) + '</b></div>' +
        '<div class="comp-detail__fact"><span>Победителей</span><b>' + esc(winners.length) + '</b></div>' +
        '</div>';

      const desc = c.description ? '<div class="card mt-20"><span class="eyebrow">Описание</span><p class="card__text" style="white-space:pre-line;font-size:15px;">' + esc(c.description) + '</p></div>' : '';

      const prizes = c.prizes && c.prizes.length ? '<div class="section-head mt-28"><div><span class="eyebrow">Призовой фонд</span><h2>Призы</h2></div></div><div class="grid grid--3">' +
        c.prizes.slice().sort((a, b) => a.place - b.place).map((p) => '<div class="card"><span class="badge">' + esc(p.place) + ' место</span><p class="card__text mt-8" style="font-size:15px;color:var(--text);">' + esc(p.label) + '</p></div>').join('') + '</div>' : '';

      const podium = '<div class="section-head mt-28"><div><span class="eyebrow">Результаты</span><h2>Победители</h2></div></div>' +
        (winners.length ? '<div class="podium">' + winners.map((w) => '<div class="podium__item' + (w.place === 1 ? ' podium__item--1' : '') + '"><div class="podium__place">#' + esc(w.place) + '</div><div class="podium__nick">' + esc(w.nick) + '</div><div class="podium__meta">' + esc(w.prize || '') + '</div></div>').join('') + '</div>'
          : B.emptyState('Победители ещё не определены', 'Как только соревнование завершится, руководство добавит результаты.'));
      const otherWinners = c.winners.length > 3 ? '<div class="account-list mt-14">' + c.winners.slice().sort((a, b) => a.place - b.place).slice(3).map((w) => '<div class="account-item"><div class="account-item__main">#' + esc(w.place) + ' · ' + esc(w.nick) + '</div><div class="account-item__meta">' + esc(w.prize || '') + '</div></div>').join('') + '</div>' : '';

      const participants = '<div class="section-head mt-28"><div><span class="eyebrow">Участники</span><h2>Список участников</h2></div></div>' +
        (parts.length ? '<div class="table-wrap"><table><thead><tr><th>#</th><th>Игрок</th><th>Место</th><th>Приз</th><th>Заметка</th></tr></thead><tbody>' +
          parts.map((p, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(p.nick) + '</b></td><td>' + (p.place ? '#' + esc(p.place) : '—') + '</td><td>' + esc(p.prize || '—') + '</td><td>' + esc(p.note || '—') + '</td></tr>').join('') +
          '</tbody></table></div>' : B.emptyState('Список участников пока не заполнен', 'Руководство может добавить участников в панели управления.'));

      root.innerHTML = head + '<section class="section"><div class="container">' +
        (img ? '<img class="comp-detail__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
        facts + desc + prizes + podium + otherWinners + participants +
        '<div class="form-actions"><a class="btn btn--ghost" href="competitions.html">← Все соревнования</a></div>' +
        '</div></section>';
    };
    render();
    B.on('state', render);
  }

  /* ======================= НОВОСТИ ======================= */
  function initNews(root) {
    const view = { cat: 'all', q: '' };
    const render = () => {
      const db = B.s.db;
      const params = new URLSearchParams(location.search);
      const id = params.get('id');
      const cats = Object.keys(B.NEWS_CATEGORIES);

      if (id) {
        const n = db.news.find((x) => String(x.id) === String(id) && x.status !== 'draft');
        if (!n) {
          root.innerHTML = B.pageHero({ crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Новости', href: 'news.html' }, { label: 'Не найдено' }], eyebrow: 'Новости', title: 'Новость не найдена', lead: 'Возможно, публикация удалена или ещё не опубликована.' }) +
            '<section class="section"><div class="container">' + B.emptyState('Публикация недоступна', 'Вернитесь к списку новостей и выберите другую запись.') +
            '<div class="form-actions"><a class="btn btn--primary" href="news.html">Все новости</a></div></div></section>';
          return;
        }
        const img = B.safeImage(n.image);
        root.innerHTML = B.pageHero({
          crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Новости', href: 'news.html' }, { label: n.title }],
          eyebrow: 'Новость', title: n.title,
          extra: '<div class="news-card__meta mt-14">' + B.newsBadge(n.type) + '<span>' + esc(fmtDate(n.date)) + '</span></div>'
        }) + '<section class="section"><div class="container" style="max-width:900px;">' +
          (img ? '<img class="comp-detail__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
          '<article class="card"><p class="card__text" style="white-space:pre-line;font-size:15.5px;color:var(--text);">' + esc(n.text) + '</p></article>' +
          '<div class="form-actions"><a class="btn btn--ghost" href="news.html">← Все новости</a></div></div></section>';
        return;
      }

      const pub = newsSorted(publishedNews(db));
      const counts = { all: pub.length };
      cats.forEach((c) => { counts[c] = pub.filter((n) => n.type === c).length; });
      const q = view.q.trim().toLowerCase();
      const list = pub.filter((n) => {
        if (view.cat !== 'all' && n.type !== view.cat) return false;
        if (!q) return true;
        return String(n.title).toLowerCase().includes(q) || String(n.text).toLowerCase().includes(q);
      });

      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Новости' }],
        eyebrow: 'Новости', title: 'Новости клана BLEACH',
        lead: 'События, объявления, набор и результаты. Черновики видны только руководству в панели управления.'
      });

      root.innerHTML = head + '<section class="section"><div class="container">' +
        '<div class="toolbar" style="margin-top:0;">' +
        '<div class="field field--grow"><label for="news-search">Поиск по новостям</label><input id="news-search" type="search" placeholder="Заголовок или текст" autocomplete="off" value="' + esc(view.q) + '"></div></div>' +
        '<div class="chips mt-14" role="tablist" aria-label="Категории новостей">' +
        '<button class="chip' + (view.cat === 'all' ? ' is-active' : '') + '" type="button" data-news-cat="all">Все<span class="chip__count">' + counts.all + '</span></button>' +
        cats.map((c) => '<button class="chip' + (view.cat === c ? ' is-active' : '') + '" type="button" data-news-cat="' + c + '">' + esc(B.NEWS_CATEGORIES[c].label) + '<span class="chip__count">' + counts[c] + '</span></button>').join('') +
        '</div>' +
        '<div class="grid grid--3 mt-20" id="news-grid">' +
        (list.length ? list.map((n) => {
          const img = B.safeImage(n.image);
          return '<article class="card card--hover news-card">' + (img ? '<img class="news-card__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
            '<div class="news-card__meta">' + B.newsBadge(n.type) + '<span>' + esc(fmtDate(n.date)) + '</span></div>' +
            '<h3 class="news-card__title">' + esc(n.title) + '</h3>' +
            '<p class="news-card__text">' + esc(excerpt(n.text, 210)) + '</p>' +
            '<div class="news-card__actions"><a class="btn btn--soft btn--small" href="news.html?id=' + encodeURIComponent(n.id) + '">Читать полностью</a></div></article>';
        }).join('') : B.emptyState('Новостей не найдено', pub.length ? 'Попробуйте изменить запрос или выбрать другую категорию.' : 'Опубликованные новости появятся здесь.')) +
        '</div></div></section>';

      const search = root.querySelector('#news-search');
      search.addEventListener('input', B.debounce(() => { view.q = search.value; render(); const s = root.querySelector('#news-search'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 250));
      root.querySelectorAll('[data-news-cat]').forEach((btn) => btn.addEventListener('click', () => { view.cat = btn.getAttribute('data-news-cat') || 'all'; render(); }));
    };
    render();
    B.on('state', render);
  }

  /* ======================= ДОПОЛНИТЕЛЬНО ======================= */
  function initExtras(root) {
    const render = () => {
      const db = B.s.db;
      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Дополнительно' }],
        eyebrow: 'Дополнительно', title: 'Достижения, история и дипломатия',
        lead: 'Всё, чем живёт клан BLEACH за пределами турнирной таблицы. Разделы редактируются руководством в панели управления.'
      });

      const ach = '<section class="section" style="padding-top:44px;"><div class="container">' +
        sectionHead('Достижения', 'Достижения клана', 'Награды и важные вехи BLEACH.') +
        (db.achievements.length ? '<div class="grid grid--3">' + db.achievements.map((a) => '<article class="card card--hover"><div class="card__head"><span class="badge">Достижение</span>' + (a.date ? '<span class="muted" style="font-size:12px;">' + esc(fmtDate(a.date)) + '</span>' : '') + '</div><h3 class="card__title">' + esc(a.name) + '</h3><p class="card__text">' + esc(a.description || 'Описание пока не добавлено.') + '</p></article>').join('') + '</div>' : B.emptyState('Достижений пока нет', 'Руководство ещё не добавило достижения клана.')) +
        '</div></section>';

      const hist = db.history.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const history = '<section class="section section--muted" style="padding:56px 0;"><div class="container">' +
        sectionHead('История', 'История клана', 'Хронология роста: уровни, опыт и ключевые события.') +
        (hist.length ? '<div class="account-list">' + hist.map((h) => '<div class="account-item"><div><div class="account-item__main">' + esc(h.note || 'Изменение статистики') + '</div><div class="account-item__meta">' + esc(fmtDate(h.date)) + ' · Уровень ' + esc(h.level) + ' · ' + esc(fmt(h.exp)) + ' XP</div></div><div class="account-item__side"><span class="tag">Ур. ' + esc(h.level) + '</span></div></div>').join('') + '</div>' : B.emptyState('История пока пуста', 'Записи истории клана появятся здесь.')) +
        '</div></section>';

      const wipes = '<section class="section" style="padding:56px 0;"><div class="container">' +
        sectionHead('Вайпы', 'История вайпов', 'Когда и по какой причине сервер уходил в вайп, сколько участников осталось в клане.') +
        (db.wipes.length ? '<div class="table-wrap"><table><thead><tr><th>Дата</th><th>Причина</th><th>Осталось в клане</th></tr></thead><tbody>' +
          db.wipes.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map((w) => '<tr><td class="nowrap">' + esc(fmtDate(w.date)) + '</td><td>' + esc(w.reason || '—') + '</td><td>' + esc(w.left || '—') + '</td></tr>').join('') +
          '</tbody></table></div>' : B.emptyState('Вайпов не было', 'Записи о вайпах появятся здесь.')) +
        '</div></section>';

      const groups = { ally: [], neutral: [], hostile: [] };
      db.diplomacy.forEach((d) => { (groups[d.status] || groups.neutral).push(d); });
      const order = ['ally', 'neutral', 'hostile'];
      const diplo = '<section class="section section--muted" style="padding:56px 0;"><div class="container">' +
        sectionHead('Дипломатия', 'Дипломатия клана', 'Союзники, нейтральные кланы и противники BLEACH.') +
        (db.diplomacy.length ? '<div class="grid grid--3">' + order.map((k) => {
          const meta = B.DIPLOMACY_STATUS[k];
          return '<article class="card"><div class="card__head"><span class="' + meta.cls + '">' + esc(meta.label) + '</span><span class="muted" style="font-size:12px;">' + groups[k].length + '</span></div>' +
            (groups[k].length ? '<div class="flex-wrap">' + groups[k].map((d) => '<span class="tag">' + esc(d.clan) + '</span>').join('') + '</div>' : '<p class="card__text">Кланов в этой категории нет.</p>') + '</article>';
        }).join('') + '</div>' : B.emptyState('Дипломатических связей пока нет', 'Информация о союзниках, нейтралитете и противниках появится здесь.')) +
        '</div></section>';

      const honor = '<section class="section" style="padding:56px 0;"><div class="container">' +
        sectionHead('Доска почёта', 'Доска почёта', 'Участники, которые внесли особый вклад в BLEACH.') +
        (db.honor.length ? '<div class="grid grid--3">' + db.honor.map((h) => '<article class="card card--hover"><div class="member-card">' + B.avatarHtml(h.nick, '', 56) + '<div class="grow"><div class="member-card__nick">' + esc(h.nick || 'Игрок') + '</div><p class="card__text" style="margin-top:6px;">' + esc(h.text || '') + '</p></div></div></article>').join('') + '</div>' : B.emptyState('Доска почёта пока пуста', 'Здесь появятся игроки, которых отметило руководство.')) +
        '<div class="card mt-28" style="display:flex;gap:18px;justify-content:space-between;align-items:center;flex-wrap:wrap;"><div><span class="eyebrow">Идеи</span><h3 class="card__title">Есть предложение для клана?</h3><p class="card__text">Поделитесь идеей на форуме «Предложки» — руководство увидит её и ответит.</p></div><a class="btn btn--primary" href="suggestions.html">Открыть Предложки</a></div>' +
        '</div></section>';

      root.innerHTML = head + ach + history + wipes + diplo + honor;
    };
    render();
    B.on('state', render);
  }

  /* ======================= ВСТУПЛЕНИЕ ======================= */
  function answersHtml(a) {
    const rows = [
      ['1. Игровой ник', a.nick], ['2. Возраст', a.age], ['3. Сервер / проект', a.server], ['4. PvP-навыки', a.pvp ? a.pvp + ' / 10' : ''],
      ['5. Время в игре', a.time], ['6. Discord', a.discord], ['7. Почему хочешь вступить', a.why], ['8. Командная работа', a.team],
      ['9. Что нам нужно знать о тебе', a.info], ['10. Рекомендации из клана', a.friends], ['11. Поведение при конфликте', a.conflict]
    ];
    return '<div class="app-answers">' + rows.map(([k, v]) => '<div class="app-answers__row"><span>' + esc(k) + '</span><b>' + esc(v === null || v === undefined || v === '' ? '—' : v) + '</b></div>').join('') + '</div>';
  }
  const JOIN_FIELDS = ['epsilon-nick', 'epsilon-age', 'epsilon-server', 'epsilon-pvp', 'epsilon-time', 'epsilon-discord', 'epsilon-why', 'epsilon-team', 'epsilon-conflict'];

  function initJoin(root) {
    let apps = [], loading = true, loadedFor = null, loadError = '', submitting = false;
    const getVal = (id) => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };

    const requirements = (st) => '<div class="grid grid--3">' +
      '<article class="card"><span class="eyebrow">Шаг 1</span><h3 class="card__title">Требования</h3><ul class="join-req-list">' + (st.joinRequirements || []).map((r) => '<li>' + esc(r) + '</li>').join('') + '</ul></article>' +
      '<article class="card"><span class="eyebrow">Шаг 2</span><h3 class="card__title">Анкета</h3><p class="card__text">Ответьте на 11 вопросов анкеты. Обязательные поля нужно заполнить полностью, а согласие с правилами подтвердить отдельно.</p></article>' +
      '<article class="card"><span class="eyebrow">Шаг 3</span><h3 class="card__title">Рассмотрение</h3><p class="card__text">Заявка получает статус «Новая» и рассматривается руководством BLEACH. Статус виден здесь и в разделе «Мои заявки» личного кабинета.</p></article>' +
      '</div>';

    const statusCard = (a, justSubmitted) => {
      const st = B.s.db.settings;
      const discord = B.safeUrl(st.discord) || 'https://discord.gg/EG3N5yzGGe';
      return '<div class="card status-card" id="join-status-card">' +
        '<div class="status-card__head"><div><span class="eyebrow">Ваша заявка</span><h2 class="status-card__title">' + (justSubmitted ? 'Заявка отправлена' : 'Статус заявки') + '</h2></div>' + B.statusBadge(a.status) + '</div>' +
        '<p class="card__text">' + (justSubmitted ? 'Спасибо! Заявка отправлена руководству BLEACH.' : 'Актуальный статус вашей заявки в клан BLEACH.') + '</p>' +
        '<div class="status-meta">' +
        '<div class="status-meta__item"><span>Игровой ник</span><b>' + esc(a.nick || '—') + '</b></div>' +
        '<div class="status-meta__item"><span>Дата отправки</span><b>' + esc(B.fmtDateTime(a.created_at)) + '</b></div>' +
        '</div>' +
        '<div class="discord-gate is-unlocked" id="discord-gate">' +
        '<div class="discord-gate__title" id="discord-gate-title">Discord доступен</div>' +
        '<p class="discord-gate__text" id="discord-gate-text">Анкета отправлена. Теперь можно перейти в Discord BLEACH — там общаются участники и руководство.</p>' +
        '<div class="discord-gate__actions"><a class="btn btn--primary btn--small" id="discord-gate-link" href="' + esc(discord) + '" target="_blank" rel="noopener">Открыть Discord</a>' +
        '<a class="btn btn--ghost btn--small" href="account.html">Мои заявки</a></div></div>' +
        '<details class="adm-details mt-20"><summary>Ответы на анкету</summary>' + answersHtml(a) + '</details>' +
        (a.status === 'new' || a.status === 'review' ? '<p class="form-note mt-14">Повторная заявка станет доступна только после решения руководства, если текущая заявка будет отклонена.</p>' : '') +
        (a.status === 'accepted' ? '<p class="form-note mt-14">Поздравляем, вы приняты в BLEACH! Свяжитесь с руководством в Discord.</p>' : '') +
        '</div>';
    };

    const formHtml = (prefill) => '<form class="card" id="epsilon-join-form" novalidate style="margin-top:24px;">' +
      '<span class="eyebrow">Анкета</span><h2 style="font-size:28px;margin-bottom:16px;">Анкета на вступление</h2>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="epsilon-nick">1. Ваш игровой ник</label><input id="epsilon-nick" name="nick" type="text" placeholder="Ваш ник" minlength="3" maxlength="32" required value="' + esc(prefill || '') + '"></div>' +
      '<div class="field"><label for="epsilon-age">2. Сколько тебе лет?</label><input id="epsilon-age" name="age" type="number" min="8" max="99" placeholder="Например, 16" required></div>' +
      '<div class="field"><label for="epsilon-server">3. На каком сервере/проекте играешь?</label><input id="epsilon-server" name="server" type="text" placeholder="MagicWorld / другое" required></div>' +
      '<div class="field"><label for="epsilon-pvp">4. Оцени свои PvP-навыки (от 1 до 10)</label><input id="epsilon-pvp" name="pvp" type="number" min="1" max="10" placeholder="1-10" required></div>' +
      '<div class="field"><label for="epsilon-time">5. Сколько времени готов уделять игре в клане?</label><input id="epsilon-time" name="time" type="text" placeholder="Например, 2-3 часа в день" required></div>' +
      '<div class="field"><label for="epsilon-discord">6. Твой Discord (ник#0000 или @ник)</label><input id="epsilon-discord" name="discord" type="text" placeholder="username" required></div>' +
      '<div class="field field--full"><label for="epsilon-why">7. Почему хочешь вступить в наш клан?</label><textarea id="epsilon-why" name="why" rows="3" required></textarea></div>' +
      '<div class="field field--full"><label for="epsilon-team">8. Умеешь работать в команде? Приведи пример.</label><textarea id="epsilon-team" name="team" rows="3" required></textarea></div>' +
      '<div class="field field--full"><label for="epsilon-info">9. Что хочешь узнать от нас / что нам нужно знать о тебе?</label><textarea id="epsilon-info" name="info" rows="3"></textarea></div>' +
      '<div class="field field--full"><label for="epsilon-friends">10. Кто из клана может тебя порекомендовать? (если есть)</label><input id="epsilon-friends" name="friends" type="text" placeholder="Ники или —"></div>' +
      '<div class="field field--full"><label for="epsilon-conflict">11. Как поступишь, если возникнет конфликт в клане?</label><textarea id="epsilon-conflict" name="conflict" rows="3" required></textarea></div>' +
      '</div>' +
      '<label class="check" style="margin-top:16px;"><input id="epsilon-consent" name="consent" type="checkbox" required><span>Я согласен соблюдать правила клана BLEACH и уважать участников.</span></label>' +
      '<div class="form-actions"><button class="btn btn--primary" type="submit" id="join-submit">Отправить заявку</button><p class="form-note">После отправки заявка сохранится, и появится доступ к Discord.</p></div>' +
      '<div class="status-line" id="join-form-status" role="status" aria-live="polite"></div>' +
      '</form>';

    const render = () => {
      const st = B.s.db.settings;
      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Вступление' }],
        eyebrow: 'Вступление', title: 'Заявка в BLEACH', lead: st.joinIntro || 'Заполните анкету. После отправки заявка попадёт руководству, а доступ к Discord откроется сразу после отправки.'
      });
      let body = '';
      const user = B.s.user;

      if (!B.s.ready) {
        body = requirements(st) + '<div class="mt-28">' + B.skeletonBlock(220) + '</div>';
      } else if (!user) {
        body = requirements(st) +
          '<div class="card mt-28" id="join-auth-required"><h3 class="card__title">Нужен аккаунт</h3>' +
          '<p class="card__text">Чтобы подать заявку и отслеживать её статус, сначала войдите или зарегистрируйтесь. Регистрация подтверждается кодом из письма.</p>' +
          '<div class="form-actions"><a class="btn btn--primary" href="auth.html?next=join.html">Войти / Зарегистрироваться</a></div></div>';
      } else if (!B.isConfirmed()) {
        body = requirements(st) +
          '<div class="notice notice--warn mt-28"><strong>Подтвердите email.</strong><p style="margin-top:6px;">Аккаунт создан, но email ещё не подтверждён. Заявки и другие защищённые функции недоступны до подтверждения адреса.</p>' +
          '<div class="form-actions"><a class="btn btn--primary btn--small" href="auth.html?next=join.html">Ввести код подтверждения</a></div></div>';
      } else if (B.isBlocked()) {
        body = requirements(st) +
          '<div class="notice notice--danger mt-28"><strong>Аккаунт заблокирован.</strong><p style="margin-top:6px;">Подача заявок и другие защищённые действия недоступны. Обратитесь к руководству клана в Discord.</p></div>';
      } else if (loading || loadedFor !== user.id) {
        body = requirements(st) + '<div class="mt-28">' + B.skeletonBlock(200) + '</div>';
      } else if (loadError) {
        body = requirements(st) + '<div class="notice notice--danger mt-28"><strong>Не удалось загрузить ваши заявки.</strong><p style="margin-top:6px;">' + esc(loadError) + '</p>' +
          '<div class="form-actions"><button class="btn btn--primary btn--small" type="button" id="join-retry">Повторить</button></div></div>';
      } else {
        const active = apps.find((a) => ['new', 'review', 'accepted'].indexOf(a.status) !== -1);
        const lastDeclined = apps.find((a) => a.status === 'declined');
        if (active) {
          body = requirements(st) + '<div class="mt-28">' + statusCard(active, false) + '</div>';
        } else {
          body = requirements(st) +
            (lastDeclined ? '<div class="notice notice--info mt-28"><strong>Предыдущая заявка отклонена.</strong><p style="margin-top:6px;">Вы можете подать новую заявку — заполните анкету заново.</p></div>' : '') +
            '<div id="join-form-wrap" class="mt-20">' + formHtml(B.nick()) + '</div>';
        }
      }
      root.innerHTML = head + '<section class="section"><div class="container">' + body + '</div></section>';
      bind();
    };

    const reloadApps = async (force) => {
      const user = B.s.user;
      if (!user || !B.canUseProtected()) { loading = false; loadedFor = null; return; }
      if (!force && loadedFor === user.id) return;
      loading = true; loadError = '';
      render();
      try {
        apps = await B.loadApplications();
        loadedFor = user.id;
      } catch (e) {
        apps = []; loadError = B.errText(e);
      }
      loading = false;
      render();
    };

    const bind = () => {
      const retry = document.getElementById('join-retry');
      if (retry) retry.addEventListener('click', () => reloadApps(true));
      const form = document.getElementById('epsilon-join-form');
      if (!form) return;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (submitting) return;
        const statusEl = document.getElementById('join-form-status');
        const setErr = (msg) => { if (statusEl) { statusEl.textContent = msg; statusEl.className = 'status-line is-error'; } };
        const data = {
          nick: getVal('epsilon-nick'), age: getVal('epsilon-age'), server: getVal('epsilon-server'), pvp: getVal('epsilon-pvp'),
          time: getVal('epsilon-time'), discord: getVal('epsilon-discord'), why: getVal('epsilon-why'), team: getVal('epsilon-team'),
          info: getVal('epsilon-info'), friends: getVal('epsilon-friends'), conflict: getVal('epsilon-conflict')
        };
        const consentEl = document.getElementById('epsilon-consent');
        const checks = {
          'epsilon-nick': [data.nick.length >= 3 && data.nick.length <= 32, 'Укажите игровой ник (от 3 до 32 символов).'],
          'epsilon-age': [+data.age >= 8 && +data.age <= 99, 'Укажите возраст от 8 до 99 лет.'],
          'epsilon-server': [data.server.length >= 2, 'Укажите сервер или проект.'],
          'epsilon-pvp': [+data.pvp >= 1 && +data.pvp <= 10, 'Оцените PvP-навыки от 1 до 10.'],
          'epsilon-time': [data.time.length >= 2, 'Укажите, сколько времени готовы уделять игре.'],
          'epsilon-discord': [data.discord.length >= 2, 'Укажите Discord для связи.'],
          'epsilon-why': [data.why.length >= 5, 'Ответьте, почему хотите вступить в клан.'],
          'epsilon-team': [data.team.length >= 5, 'Расскажите о командной работе и приведите пример.'],
          'epsilon-conflict': [data.conflict.length >= 5, 'Опишите, как поступите при конфликте.']
        };
        form.querySelectorAll('.field').forEach((f) => f.classList.remove('has-error'));
        for (const id of JOIN_FIELDS) {
          const ok = checks[id] ? checks[id][0] : true;
          if (!ok) {
            const el = document.getElementById(id);
            if (el) { const field = el.closest('.field'); if (field) field.classList.add('has-error'); el.focus(); }
            setErr(checks[id][1]);
            return;
          }
        }
        if (!consentEl || !consentEl.checked) { setErr('Подтвердите согласие с правилами клана BLEACH.'); if (consentEl) consentEl.focus(); return; }
        if (!B.canUseProtected()) { setErr('Нужен подтверждённый аккаунт.'); return; }
        const btn = document.getElementById('join-submit');
        submitting = true;
        if (btn) { btn.disabled = true; btn.classList.add('is-loading'); btn.textContent = 'Отправляем...'; }
        if (statusEl) { statusEl.textContent = 'Отправляем заявку...'; statusEl.className = 'status-line'; }
        try {
          const supa = B.s.supabase;
          if (!supa) throw new Error('Supabase недоступен');
          const payload = {
            id: B.uid('app'), user_id: B.s.user.id, nick: data.nick, age: +data.age, server: data.server, pvp: +data.pvp, time: data.time,
            discord: data.discord, why: data.why, team: data.team, info: data.info || null, friends: data.friends || null, conflict: data.conflict,
            consent: true, status: 'new'
          };
          const { error } = await supa.from('epsilon_applications').insert(payload);
          if (error) throw error;
          B.toast('Заявка отправлена', 'success');
          submitting = false;
          loadedFor = null;
          await reloadApps(true);
          const card = document.getElementById('join-status-card');
          if (card) { card.setAttribute('data-just-submitted', '1'); const t = card.querySelector('.status-card__title'); if (t) t.textContent = 'Заявка отправлена'; card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
          return;
        } catch (err) {
          const msg = String((err && (err.message || err.details)) || err);
          if ((err && err.code === '23505') || /duplicate key|уже есть активная/i.test(msg)) {
            B.toast('У вас уже есть активная заявка', 'error');
            loadedFor = null;
            submitting = false;
            await reloadApps(true);
            return;
          }
          setErr('Не удалось отправить заявку: ' + B.errText(err));
          B.toast('Не удалось отправить заявку', 'error');
        } finally {
          submitting = false;
          const b2 = document.getElementById('join-submit');
          if (b2) { b2.disabled = false; b2.classList.remove('is-loading'); b2.textContent = 'Отправить заявку'; }
        }
      });
    };

    render();
    reloadApps(false);
    B.on('session', () => {
      const user = B.s.user;
      if (!user) { loadedFor = null; apps = []; loading = false; render(); return; }
      if (loadedFor !== user.id) { render(); reloadApps(true); }
      else render();
    });
    B.on('ready', () => reloadApps(false));
  }

  /* ======================= 404 ======================= */
  function init404(root) {
    root.innerHTML = '<section class="error-page"><div class="container">' +
      '<div class="error-code">404</div><h1>Страница не найдена</h1>' +
      '<p>Такой страницы нет или она была перемещена. Проверьте адрес или вернитесь на главную BLEACH.</p>' +
      '<div class="hero__cta" style="justify-content:center;"><a class="btn btn--primary" href="index.html">На главную</a><a class="btn btn--ghost" href="competitions.html">Соревнования</a></div>' +
      '</div></section>';
  }

  B.registerPage('index', initHome);
  B.registerPage('clan', initClan);
  B.registerPage('stats', initStats);
  B.registerPage('competitions', initCompetitions);
  B.registerPage('competition', initCompetitionDetail);
  B.registerPage('news', initNews);
  B.registerPage('extras', initExtras);
  B.registerPage('join', initJoin);
  B.registerPage('404', init404);
})();
