/* ============================================================
   BLEACH — панель управления (v8), часть 1:
   namespace ADM, иконки, общие помощники, оболочка V40
   (rail + sidebar + topbar + workspace), роутер по hash, дашборд.
   Остальные разделы подключаются файлами admin-community.js,
   admin-content.js, admin-system.js и регистрируются в ADM.
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  if (!B) return;
  const esc = B.esc, fmt = B.fmt, fmtDate = B.fmtDate, fmtDateTime = B.fmtDateTime;
  const s = B.s;

  const ADM = window.__bleachAdmin = window.__bleachAdmin || {};
  ADM.sections = ADM.sections || {};
  ADM.actions = ADM.actions || {};
  ADM.forms = ADM.forms || {};
  ADM.open = ADM.open || {};
  ADM.ui = {};
  ADM.data = { apps: [], profiles: [], users: [], journal: [], loaded: false, errors: {} };
  ADM.state = { section: 'dashboard', booted: false, range: 30, sideOpen: false, collapsed: false };
  ADM.listFn = null;
  ADM.pageFn = null;
  ADM.root = null;

  /* ---------- Иконки (stroke 24x24) ---------- */
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2V8h2"/><path d="M10 6h8M10 10h8M10 14h5"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    sparkles: '<path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 18.5l1.9-5.9 6.1-1.9-6.1-1.9L12 3z"/><path d="M5 2v4M3 4h4M19 16v4M17 18h4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    log: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5M8 9h2"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 6h16M4 12h10M4 18h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/><path d="M3 21v-5h5"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>'
  };
  function ic(name, extra) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (extra ? ' ' + extra : '') + '>' + (ICONS[name] || ICONS.grid) + '</svg>';
  }

  /* ---------- Метаданные разделов ---------- */
  const SECTIONS = {
    dashboard: { title: 'Дашборд', group: 'Обзор', icon: 'grid', crumb: 'Обзор', sub: 'Сводка по клану, аккаунтам и контенту' },
    users: { title: 'Пользователи', group: 'Сообщество', icon: 'users', crumb: 'Сообщество', sub: 'Аккаунты, роли, подтверждение email и блокировки' },
    members: { title: 'Участники', group: 'Сообщество', icon: 'shield', crumb: 'Сообщество', sub: 'Состав клана BLEACH: роли, лидеры, достижения' },
    applications: { title: 'Заявки', group: 'Сообщество', icon: 'inbox', crumb: 'Сообщество', sub: 'Анкеты на вступление в клан и их статусы' },
    news: { title: 'Новости', group: 'Контент', icon: 'news', crumb: 'Контент', sub: 'Публикации, черновики, обложки и категории' },
    competitions: { title: 'Соревнования', group: 'Контент', icon: 'trophy', crumb: 'Контент', sub: 'Турниры, участники, призы, результаты и победители' },
    extras: { title: 'Дополнительно', group: 'Контент', icon: 'sparkles', crumb: 'Контент', sub: 'Достижения, история, вайпы, дипломатия, доска почёта' },
    stats: { title: 'Статистика', group: 'Клан', icon: 'chart', crumb: 'Клан', sub: 'Текущие показатели клана и история изменений' },
    settings: { title: 'Настройки сайта', group: 'Система', icon: 'settings', crumb: 'Система', sub: 'Тексты, блоки главной, контакты, SEO и тема по умолчанию' },
    journal: { title: 'Журнал действий', group: 'Система', icon: 'log', crumb: 'Система', sub: 'Неизменяемая история действий руководства' }
  };
  const GROUPS = [['Обзор', ['dashboard']], ['Сообщество', ['users', 'members', 'applications']], ['Контент', ['news', 'competitions', 'extras']], ['Клан', ['stats']], ['Система', ['settings', 'journal']]];

  const COMP_STATUS = { current: { label: 'Активно', cls: 'badge badge--ok' }, pending: { label: 'Предстоящее', cls: 'badge badge--info' }, done: { label: 'Завершено', cls: 'badge badge--muted' } };
  const ACTION_LABELS = {
    'member.create': 'Создан участник', 'member.update': 'Изменён участник', 'member.delete': 'Удалён участник',
    'user.role': 'Изменена роль пользователя', 'user.block': 'Пользователь заблокирован', 'user.unblock': 'Пользователь разблокирован',
    'application.status': 'Изменён статус заявки', 'application.delete': 'Удалена заявка',
    'news.create': 'Создана новость', 'news.update': 'Изменена новость', 'news.publish': 'Новость опубликована', 'news.unpublish': 'Новость снята с публикации', 'news.delete': 'Удалена новость',
    'competition.create': 'Создано соревнование', 'competition.update': 'Изменено соревнование', 'competition.delete': 'Удалено соревнование',
    'achievement.create': 'Создано достижение', 'achievement.update': 'Изменено достижение', 'achievement.delete': 'Удалено достижение',
    'history.create': 'Добавлена запись истории', 'history.update': 'Изменена запись истории', 'history.delete': 'Удалена запись истории',
    'wipe.create': 'Добавлен вайп', 'wipe.update': 'Изменён вайп', 'wipe.delete': 'Удалён вайп',
    'diplomacy.create': 'Добавлен клан в дипломатию', 'diplomacy.update': 'Изменена дипломатия', 'diplomacy.delete': 'Удалена запись дипломатии',
    'honor.create': 'Добавлена запись на доску почёта', 'honor.update': 'Изменена запись доски почёта', 'honor.delete': 'Удалена запись доски почёта',
    'stats.update': 'Обновлена статистика клана', 'settings.update': 'Изменены настройки сайта',
    'suggestion.status': 'Изменён статус предложки', 'suggestion.delete': 'Удалена предложка'
  };
  ADM.SECTIONS = SECTIONS; ADM.GROUPS = GROUPS; ADM.COMP_STATUS = COMP_STATUS;
  ADM.h = { esc: esc, fmt: fmt, fmtDate: fmtDate, fmtDateTime: fmtDateTime };
  ADM.ic = ic;
  ADM.compStatus = (st) => COMP_STATUS[st] || COMP_STATUS.current;
  ADM.actionLabel = (a) => ACTION_LABELS[a] || a || 'Действие';

  /* ---------- Общие помощники ---------- */
  ADM.errText = function (err) {
    if (!err) return 'Неизвестная ошибка';
    const raw = String(err.message || err.details || err.hint || err);
    const code = err.code || '';
    if (code === '23505' || /duplicate key|unique constraint/i.test(raw)) return 'Такая запись уже существует (дубликат).';
    if (code === '23514' || /check constraint/i.test(raw)) return 'Значение не проходит проверку базы данных. Для новых статусов заявок примените миграцию 004.';
    if (code === '42501' || /row-level security|permission denied|not authorized/i.test(raw)) return 'Недостаточно прав для этого действия.';
    if (code === 'PGRST202' || /could not find the function|schema cache/i.test(raw)) return 'Функция ещё не создана в базе — примените миграцию 004.';
    if (code === '42P01' || /relation .* does not exist/i.test(raw)) return 'Таблица ещё не создана в базе — примените миграцию 004.';
    if (/cannot change own role/i.test(raw)) return 'Нельзя изменить собственную роль.';
    if (/insufficient permissions/i.test(raw)) return 'Недостаточно прав для назначения этой роли.';
    if (/invalid role/i.test(raw)) return 'Неизвестная роль.';
    if (/Failed to fetch|NetworkError|network/i.test(raw)) return 'Нет соединения с сервером. Проверьте интернет.';
    return raw;
  };
  ADM.field = function (label, control, hint) {
    return '<label class="adm-field"><span>' + esc(label) + '</span>' + control + (hint ? '<span class="adm__field-hint adm-field__hint">' + esc(hint) + '</span>' : '') + '</label>';
  };
  ADM.hint = (text) => '<span class="adm-field__hint" style="display:block;margin-top:-6px;">' + esc(text) + '</span>';
  ADM.panel = function (title, sub, body, actions, cls) {
    return '<section class="adm-panel' + (cls ? ' ' + cls : '') + '">' +
      ((title || actions) ? '<div class="adm-panel__head"><div><div class="adm-panel__title">' + esc(title || '') + '</div>' + (sub ? '<div class="adm-panel__sub">' + esc(sub) + '</div>' : '') + '</div>' + (actions ? '<div class="adm__head-actions">' + actions + '</div>' : '') + '</div>' : '') +
      body + '</section>';
  };
  ADM.empty = (title, text) => '<div class="adm-empty"><strong>' + esc(title) + '</strong>' + esc(text || '') + '</div>';
  ADM.loader = (text) => '<div class="adm-loader"><span class="spinner"></span>' + esc(text || 'Загрузка данных...') + '</div>';
  ADM.paginate = function (list, page, per) {
    const pages = Math.max(1, Math.ceil(list.length / per));
    const p = Math.min(Math.max(1, page || 1), pages);
    return { slice: list.slice((p - 1) * per, p * per), page: p, pages: pages, total: list.length, from: list.length ? (p - 1) * per + 1 : 0, to: Math.min(list.length, p * per) };
  };
  ADM.paginationHtml = function (r) {
    if (!r.total) return '';
    let btns = '<button type="button" data-adm-page="' + (r.page - 1) + '"' + (r.page <= 1 ? ' disabled' : '') + ' aria-label="Предыдущая страница">←</button>';
    const start = Math.max(1, Math.min(r.page - 2, r.pages - 4)), end = Math.min(r.pages, start + 4);
    for (let i = start; i <= end; i++) btns += '<button type="button" data-adm-page="' + i + '"' + (i === r.page ? ' class="is-active" aria-current="page"' : '') + '>' + i + '</button>';
    btns += '<button type="button" data-adm-page="' + (r.page + 1) + '"' + (r.page >= r.pages ? ' disabled' : '') + ' aria-label="Следующая страница">→</button>';
    return '<div class="pagination"><span class="pagination__info">Показано ' + r.from + '–' + r.to + ' из ' + r.total + ' · стр. ' + r.page + ' из ' + r.pages + '</span>' + btns + '</div>';
  };
  ADM.go = function (sec) {
    if (SECTIONS[sec] && location.hash !== '#/' + sec) location.hash = '#/' + sec;
    else ADM.setSection(sec, true);
  };
  ADM.uiFor = function (sec, defaults) {
    if (!ADM.ui[sec]) ADM.ui[sec] = Object.assign({ q: '', page: 1, per: 10 }, defaults || {});
    return ADM.ui[sec];
  };
  ADM.journalEntry = (action, record, prev, next) => ({ action: action, record: record || '', prev: prev === undefined ? null : prev, next: next === undefined ? null : next });
  ADM.pushJournal = function (entry) {
    if (!entry || !entry.action) return;
    ADM.data.journal = ADM.data.journal || [];
    ADM.data.journal.unshift({
      id: 'loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      time: new Date().toISOString(),
      action: entry.action || 'update',
      admin: B.nick() || '—',
      record: entry.record || '',
      prev: entry.prev === undefined ? null : entry.prev,
      next: entry.next === undefined ? null : entry.next,
      actor: s.user ? s.user.id : null
    });
  };
  ADM.log = async function (entry) {
    if (!entry) return false;
    let ok = false;
    try { ok = await B.logJournal(entry); } catch (e) { console.warn('journal', e); }
    if (ok) ADM.pushJournal(entry);
    return ok;
  };
  ADM.mutate = async function (fn, entry) {
    const next = B.clone(s.db);
    fn(next);
    await B.saveState(next, entry || null);
    if (entry) ADM.pushJournal(entry);
  };
  ADM.onPage = function (fn) { ADM.pageFn = fn; };
  ADM.humanValue = function (v) {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'string') return v;
    return JSON.stringify(v, null, 2);
  };

  /* Повторяемые строки в формах (призы, участники, победители) */
  ADM.repeatRow = function (def, values) {
    values = values || {};
    return '<div class="adm-repeat__row' + (def.rowCls ? ' ' + def.rowCls : '') + '" data-repeat-row>' + def.fields.map((f) => {
      const v = values[f.k] === null || values[f.k] === undefined ? '' : values[f.k];
      return '<input data-k="' + f.k + '" type="' + (f.type || 'text') + '" placeholder="' + esc(f.ph || f.k) + '" aria-label="' + esc(f.ph || f.k) + '" value="' + esc(v) + '"' + (f.type === 'number' ? ' min="' + (f.min === undefined ? 0 : f.min) + '"' + (f.max !== undefined ? ' max="' + f.max + '"' : '') + ' step="1"' : '') + '>';
    }).join('') + '<button type="button" class="adm-repeat__remove" data-repeat-remove aria-label="Удалить строку" title="Удалить строку">✕</button></div>';
  };
  ADM.repeatBlock = function (name, def, rows) {
    return '<div class="adm-repeat" data-repeat="' + name + '">' + (rows && rows.length ? rows.map((r) => ADM.repeatRow(def, r)).join('') : '') +
      '<button type="button" class="btn btn--ghost btn--small adm-repeat__add" data-repeat-add="' + name + '">+ ' + esc(def.addLabel || 'Добавить строку') + '</button></div>';
  };
  ADM.readRepeat = function (formEl, name, def) {
    return Array.from(formEl.querySelectorAll('[data-repeat="' + name + '"] [data-repeat-row]')).map((row) => {
      const o = {};
      def.fields.forEach((f) => {
        const i = row.querySelector('[data-k="' + f.k + '"]');
        let v = i ? i.value.trim() : '';
        if (f.type === 'number') v = v === '' ? null : Math.round(Number(v));
        o[f.k] = v;
      });
      return o;
    }).filter((o) => def.fields.some((f) => o[f.k] !== '' && o[f.k] !== null && o[f.k] !== undefined));
  };
  ADM.REPEATS = {
    prizes: { addLabel: 'Добавить приз', rowCls: 'adm-repeat__row--prize', fields: [{ k: 'place', ph: 'Место', type: 'number', min: 1 }, { k: 'label', ph: 'Приз (что получает победитель)' }], empty: () => ({ place: 1, label: '' }) },
    participants: { addLabel: 'Добавить участника', rowCls: '', fields: [{ k: 'place', ph: 'Место', type: 'number', min: 1 }, { k: 'nick', ph: 'Ник игрока' }, { k: 'prize', ph: 'Приз' }, { k: 'note', ph: 'Заметка' }], empty: () => ({}) },
    winners: { addLabel: 'Добавить победителя', rowCls: 'adm-repeat__row--3', fields: [{ k: 'place', ph: 'Место', type: 'number', min: 1 }, { k: 'nick', ph: 'Ник победителя' }, { k: 'prize', ph: 'Приз' }], empty: () => ({ place: 1 }) }
  };

  /* Универсальная модалка с формой */
  ADM.modalForm = function (opts) {
    const m = B.openModal({
      title: opts.title, subtitle: opts.subtitle || '', size: opts.size || 'md',
      body: '<form class="adm-form" id="adm-form" novalidate>' + opts.body + '<div class="status-line" id="adm-form-status" role="status" aria-live="polite"></div></form>',
      footer: '<button class="btn btn--ghost" type="button" data-modal-close>Отмена</button><button class="btn btn--primary" type="submit" form="adm-form" id="adm-form-save">' + esc(opts.submitText || 'Сохранить') + '</button>'
    });
    const form = m.el.querySelector('#adm-form');
    const saveBtn = m.el.querySelector('#adm-form-save');
    const statusEl = m.el.querySelector('#adm-form-status');
    const setError = (msg) => { if (statusEl) { statusEl.textContent = msg || ''; statusEl.className = 'status-line' + (msg ? ' is-error' : ''); } };
    m.el.addEventListener('click', (e) => {
      const add = e.target.closest('[data-repeat-add]');
      if (add) {
        const name = add.getAttribute('data-repeat-add');
        const def = ADM.REPEATS[name];
        const wrap = form.querySelector('[data-repeat="' + name + '"]');
        if (def && wrap) {
          const row = document.createElement('div');
          row.innerHTML = ADM.repeatRow(def, def.empty());
          const el = row.firstChild;
          wrap.insertBefore(el, add);
          const first = el.querySelector('input'); if (first) first.focus();
        }
        return;
      }
      const rem = e.target.closest('[data-repeat-remove]');
      if (rem) { const row = rem.closest('[data-repeat-row]'); if (row) row.remove(); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (saveBtn.disabled) return;
      saveBtn.disabled = true; saveBtn.classList.add('is-loading');
      setError('');
      try {
        const res = await opts.onSubmit({ form: form, setError: setError, close: m.close });
        if (res !== false) m.close();
      } catch (err) {
        console.error('admin form', err);
        setError(ADM.errText(err));
      } finally {
        if (saveBtn.isConnected) { saveBtn.disabled = false; saveBtn.classList.remove('is-loading'); }
      }
    });
    return { m: m, form: form, setError: setError, close: m.close };
  };
  ADM.formVal = (form, name) => { const el = form.querySelector('[name="' + name + '"]'); return el ? String(el.value || '').trim() : ''; };

  /* Пользователи: объединение профилей и RPC-списка */
  ADM.userRows = function () {
    const profiles = ADM.data.profiles || [];
    const byId = {};
    profiles.forEach((p) => { byId[p.id] = p; });
    if (ADM.data.users && ADM.data.users.length) {
      return ADM.data.users.map((u) => Object.assign({ role: 'member', created_at: '' }, byId[u.id] || {}, u));
    }
    return profiles.map((p) => ({ id: p.id, nick: p.nick, role: p.role || 'member', created_at: p.created_at || '', email: null, email_confirmed: null, is_blocked: !!p.is_blocked, last_sign_in_at: null }));
  };

  /* ---------- Загрузка данных ---------- */
  function loadPreviewFixture() {
    const db = s.db, now = Date.now();
    const iso = (d) => new Date(now - d * 86400000).toISOString();
    const users = [], profiles = [], apps = [], journal = [];
    db.members.forEach((m, i) => {
      const id = 'pv-' + m.id;
      const role = B.ROLE_LABELS[m.rank] ? m.rank : 'member';
      users.push({ id: id, nick: m.nick, role: role, email: m.nick.toLowerCase().replace(/[^a-z0-9]/g, '') + '@example.com', email_confirmed: true, is_blocked: false, created_at: iso(45 - i * 3), last_sign_in_at: iso(i) });
      profiles.push({ id: id, nick: m.nick, role: role, created_at: iso(45 - i * 3) });
    });
    [{ id: 'pv-u1', nick: 'ShadowKnight', role: 'member', email: 'shadow@example.com', email_confirmed: false, is_blocked: false, created_at: iso(2), last_sign_in_at: null },
      { id: 'pv-u2', nick: 'ToxicPlayer', role: 'member', email: 'toxic@example.com', email_confirmed: true, is_blocked: true, created_at: iso(16), last_sign_in_at: iso(9) },
      { id: 'pv-u3', nick: 'NightRaid', role: 'member', email: 'nightraid@example.com', email_confirmed: true, is_blocked: false, created_at: iso(5), last_sign_in_at: iso(1) }
    ].forEach((u) => { users.push(u); profiles.push({ id: u.id, nick: u.nick, role: u.role, created_at: u.created_at }); });
    const app = (o) => Object.assign({ age: 17, server: 'MagicWorld', pvp: 7, time: '2–3 часа в день', why: 'Хочу расти вместе с сильным кланом.', team: 'Играл в командах, слышу приказы и помогаю новичкам.', info: 'Быстро учусь, играю вечерами.', friends: null, conflict: 'Спокойно обсужу ситуацию с руководством.', consent: true, user_id: null }, o);
    apps.push(app({ id: 'pv-a1', nick: 'ShadowKnight', discord: 'shadow#0001', status: 'new', created_at: iso(0.2) }));
    apps.push(app({ id: 'pv-a2', nick: 'NightRaid', discord: '@nightraid', status: 'new', created_at: iso(1), pvp: 8 }));
    apps.push(app({ id: 'pv-a3', nick: 'lalopoko', discord: 'lalopoko', status: 'review', created_at: iso(3), pvp: 6 }));
    apps.push(app({ id: 'pv-a4', nick: 'Saibier', discord: 'saibier#1234', status: 'accepted', created_at: iso(12), pvp: 9 }));
    apps.push(app({ id: 'pv-a5', nick: 'ToxicPlayer', discord: 'toxic', status: 'declined', created_at: iso(15), pvp: 2, why: 'Просто так.' }));
    const j = (d, a, r, prev, next) => journal.push({ id: 'pv-j' + journal.length, time: iso(d), action: a, admin: 'EuRoLux_', record: r, prev: prev, next: next, actor: 'pv-preview' });
    db.news.forEach((n, i) => j(i * 0.4 + 0.1, 'news.update', 'Новость: ' + n.title, { status: 'draft' }, { status: n.status, title: n.title }));
    db.members.slice(0, 3).forEach((m, i) => j(2 + i, 'member.update', 'Участник: ' + m.nick, { rank: 'member' }, { rank: m.rank }));
    j(4, 'stats.update', 'Статистика клана', { level: 51, exp: 23800 }, { level: db.stats.level, exp: db.stats.exp });
    j(6, 'settings.update', 'Настройки сайта', { defaultTheme: 'graphite' }, { defaultTheme: db.settings.defaultTheme });
    j(9, 'application.status', 'Заявка: ToxicPlayer', { status: 'new' }, { status: 'declined' });
    ADM.data.users = users;
    ADM.data.profiles = profiles;
    ADM.data.apps = apps;
    ADM.data.journal = journal;
    ADM.data.loaded = true;
    ADM.data.errors = {};
  }

  ADM.refreshData = async function (opts) {
    opts = opts || {};
    ADM.state.preview = Boolean(s.preview);
    if (s.preview) { loadPreviewFixture(); if (!opts.silent) ADM.renderCurrent(); return; }
    if (!s.supabase || !B.isStaff()) return;
    const errs = {};
    const run = async (key, fn) => { try { ADM.data[key] = await fn(); } catch (e) { errs[key] = B.errText(e); console.warn('admin load ' + key, e); } };
    await Promise.all([
      run('profiles', () => B.loadProfiles()),
      run('users', () => B.loadAdminUsers()),
      run('apps', () => B.loadApplications()),
      run('journal', () => B.loadJournal())
    ]);
    ADM.data.errors = errs;
    ADM.data.loaded = true;
    if (!opts.silent) ADM.renderCurrent();
  };

  /* ---------- Sparkline (SVG, только CSS-переменные) ---------- */
  ADM.sparkline = function (points, opts) {
    opts = opts || {};
    const W = opts.w || 600, H = opts.h || 132, padX = 4, padTop = opts.mini ? 4 : 14, padBottom = opts.mini ? 4 : 10;
    let pts = points.filter((p) => p && Number.isFinite(Number(p.value)));
    if (!pts.length) return '';
    if (pts.length === 1) pts = [pts[0], pts[0]];
    const vals = pts.map((p) => Number(p.value));
    const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), span = max - min;
    const coords = pts.map((p, i) => ({
      x: padX + (W - padX * 2) * i / (pts.length - 1),
      y: span === 0 ? H / 2 : padTop + (H - padTop - padBottom) * (1 - (vals[i] - min) / span)
    }));
    let d = 'M ' + coords[0].x.toFixed(1) + ' ' + coords[0].y.toFixed(1);
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i - 1] || coords[i], p1 = coords[i], p2 = coords[i + 1], p3 = coords[i + 2] || p2;
      d += ' C ' + (p1.x + (p2.x - p0.x) / 6).toFixed(1) + ' ' + (p1.y + (p2.y - p0.y) / 6).toFixed(1) + ', ' +
        (p2.x - (p3.x - p1.x) / 6).toFixed(1) + ' ' + (p2.y - (p3.y - p1.y) / 6).toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    const area = d + ' L ' + coords[coords.length - 1].x.toFixed(1) + ' ' + H + ' L ' + coords[0].x.toFixed(1) + ' ' + H + ' Z';
    const gid = 'admg' + Math.random().toString(36).slice(2, 8);
    let grid = '';
    if (!opts.mini) {
      for (let i = 0; i < 3; i++) { const gy = padTop + (H - padTop - padBottom) * i / 2; grid += '<line class="spark-grid" x1="0" y1="' + gy.toFixed(1) + '" x2="' + W + '" y2="' + gy.toFixed(1) + '"/>'; }
    }
    const last = coords[coords.length - 1];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(opts.label || 'График') + '">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:var(--accent);stop-opacity:.42"/><stop offset="100%" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>' +
      grid + '<path class="spark-area" d="' + area + '" fill="url(#' + gid + ')"/><path class="spark-line" d="' + d + '"/>' +
      (opts.mini ? '' : '<circle class="spark-dot" cx="' + last.x.toFixed(1) + '" cy="' + last.y.toFixed(1) + '" r="4.5"/>') + '</svg>';
  };

  /* ---------- Доступ ---------- */
  function gateHtml() {
    const u = s.user;
    const head = '<img src="assets/logo-mark.svg" alt="BLEACH" width="64" height="64"><span class="eyebrow">Панель управления</span>';
    if (!u) {
      return '<div class="adm-gate adm-panel">' + head + '<h1>Вход для руководства</h1><p>Панель управления доступна только руководству клана BLEACH: главе, заместителю и разработчику. Войдите в аккаунт, чтобы продолжить.</p><div class="form-actions" style="justify-content:center;"><a class="btn btn--primary" href="auth.html?next=admin.html">Войти в аккаунт</a><a class="btn btn--ghost" href="index.html">На главную</a></div></div>';
    }
    if (!B.isConfirmed()) {
      return '<div class="adm-gate adm-panel">' + head + '<h1>Подтвердите email</h1><p>Аккаунт создан, но адрес электронной почты ещё не подтверждён. Доступ к панели управления откроется после ввода 6-значного кода из письма.</p><div class="form-actions" style="justify-content:center;"><a class="btn btn--primary" href="auth.html?next=admin.html">Ввести код подтверждения</a><a class="btn btn--ghost" href="account.html">Личный кабинет</a></div></div>';
    }
    if (B.isBlocked()) {
      return '<div class="adm-gate adm-panel">' + head + '<h1>Аккаунт заблокирован</h1><p>Доступ к панели управления и защищённым функциям сайта ограничен. Если вы считаете это ошибкой — обратитесь к главе клана в Discord.</p><div class="form-actions" style="justify-content:center;"><a class="btn btn--ghost" href="index.html">На главную</a></div></div>';
    }
    return '<div class="adm-gate adm-panel">' + head + '<h1>Недостаточно прав</h1><p>Ваш аккаунт <b>' + esc(B.nick()) + '</b> имеет роль «' + esc(B.roleLabel(s.role)) + '». Панель управления доступна только ролям «Глава», «Заместитель» и «Разработчик». Роли назначаются в базе данных, а не в браузере.</p><div class="form-actions" style="justify-content:center;"><a class="btn btn--primary" href="account.html">Личный кабинет</a><a class="btn btn--ghost" href="index.html">На главную</a></div></div>';
  }
  ADM.renderGate = function () {
    const root = ADM.root || document.getElementById('page-root');
    if (!root) return;
    document.body.classList.remove('adm-body');
    root.innerHTML = '<div class="container" style="padding-top:20px;padding-bottom:60px;">' + gateHtml() + '</div>';
  };

  /* ---------- Оболочка ---------- */
  ADM.navCounts = function () {
    const db = s.db;
    const newApps = (ADM.data.apps || []).filter((a) => a.status === 'new').length;
    const drafts = db.news.filter((n) => n.status === 'draft').length;
    return { applications: newApps, news: drafts };
  };
  function navHtml() {
    const counts = ADM.navCounts();
    return GROUPS.map(([g, keys]) => '<div class="adm__nav-group">' + esc(g) + '</div>' +
      keys.map((k) => {
        const sec = SECTIONS[k];
        const cnt = counts[k] || 0;
        return '<a href="#/' + k + '" data-nav="' + k + '">' + ic(sec.icon) + '<span>' + esc(sec.title) + '</span>' + (cnt ? '<span class="adm__count">' + cnt + '</span>' : '') + '</a>';
      }).join('')).join('');
  }
  function railHtml() {
    const railKeys = ['dashboard', 'users', 'members', 'applications', 'news', 'competitions', 'stats', 'settings'];
    return '<a class="adm__rail-logo" href="#/dashboard" aria-label="BLEACH — дашборд"><img src="assets/logo-mark.svg" alt="" width="42" height="42"></a>' +
      railKeys.map((k) => '<button type="button" class="adm__rail-btn" data-rail="' + k + '" title="' + esc(SECTIONS[k].title) + '" aria-label="' + esc(SECTIONS[k].title) + '">' + ic(SECTIONS[k].icon) + '</button>').join('') +
      '<div class="adm__rail-spacer"></div>' +
      '<a class="adm__rail-btn" href="index.html" title="Открыть сайт" aria-label="Открыть сайт">' + ic('external') + '</a>' +
      '<a class="adm__rail-avatar" href="account.html" title="Личный кабинет" aria-label="Личный кабинет"><img src="' + esc(B.avatarUrl(B.nick(), 64)) + '" alt="" onerror="this.remove()"></a>';
  }
  function sideHtml() {
    const db = s.db, stats = db.stats;
    const exp = Number(stats.exp) || 0, to = Number(stats.expToNext) || 0;
    const pct = exp + to > 0 ? Math.min(100, Math.round(exp / (exp + to) * 100)) : 0;
    return '<div class="adm__side-card">' +
      '<div class="adm__side-brand"><img src="assets/logo-mark.svg" alt="" width="34" height="34"><div><b>BLEACH</b><span>ADMIN PANEL</span></div></div>' +
      '<div class="adm__search">' + ic('search') + '<input type="search" id="adm-side-search" placeholder="Поиск по разделам…" aria-label="Поиск по разделам" autocomplete="off"></div>' +
      '<nav class="adm__nav" id="adm-nav" aria-label="Разделы панели управления">' + navHtml() + '</nav>' +
      '<div class="adm__side-spacer"></div>' +
      '<div class="adm__plan"><div class="adm__plan-icon">' + esc(stats.level === null || stats.level === undefined ? '—' : stats.level) + '</div><div class="grow"><b>Уровень клана</b><span>' + (exp + to > 0 ? pct + '% до следующего уровня' : 'Статистика не заполнена') + '</span><div class="progress" style="height:6px;margin-top:7px;"><div class="progress__fill" style="width:' + pct + '%"></div></div></div></div>' +
      '<a class="adm__side-user" href="account.html"><img src="' + esc(B.avatarUrl(B.nick(), 64)) + '" alt="" onerror="this.remove()"><div class="grow"><b>' + esc(B.nick()) + '</b><span>' + esc(B.roleLabel(s.role)) + ' · Личный кабинет</span></div></a>' +
      '</div>';
  }
  ADM.PRIMARY = {
    dashboard: { label: 'Новая новость', act: 'new-news' },
    users: { label: 'Обновить', act: 'refresh' },
    members: { label: 'Добавить участника', act: 'new-member' },
    applications: { label: 'Обновить', act: 'refresh' },
    news: { label: 'Новая новость', act: 'new-news' },
    competitions: { label: 'Новое соревнование', act: 'new-competition' },
    extras: { label: 'Добавить запись', act: 'new-extra' },
    stats: { label: 'Запись в историю', act: 'new-history' },
    settings: { label: 'Сохранить настройки', act: 'save-settings' },
    journal: { label: 'Обновить', act: 'refresh' }
  };
  function shellHtml() {
    return '<div class="adm' + (ADM.state.collapsed ? ' is-collapsed' : '') + '" id="adm-shell">' +
      '<aside class="adm__rail" aria-label="Быстрая навигация">' + railHtml() + '</aside>' +
      '<aside class="adm__side" id="adm-side" aria-label="Меню разделов">' + sideHtml() + '</aside>' +
      '<div class="adm__main">' +
      '<header class="adm__topbar">' +
      '<button class="adm__burger" type="button" id="adm-burger" aria-label="Свернуть или развернуть меню" aria-controls="adm-side">' + ic('menu') + '</button>' +
      '<div class="adm__crumbs"><span id="adm-crumb">Панель управления</span><b id="adm-title">Дашборд</b></div>' +
      '<div class="adm__top-search">' + ic('search') + '<input type="search" id="adm-palette-input" placeholder="Поиск по разделам и записям…" aria-label="Быстрый поиск" autocomplete="off"><kbd>Ctrl K</kbd><div class="adm__popover adm__palette" id="adm-palette" hidden></div></div>' +
      '<div class="adm__top-actions">' +
      '<button class="adm__pill adm__pill--primary" type="button" id="adm-primary" data-adm-act="primary">' + ic('plus') + '<span class="adm__pill-label" id="adm-primary-label">Действие</span></button>' +
      '<div class="adm__notif-wrap"><button class="adm__pill adm__pill--icon" type="button" id="adm-notif-btn" aria-label="Уведомления" aria-expanded="false">' + ic('bell') + '<i class="adm__dot" id="adm-notif-dot"></i></button><div class="adm__popover" id="adm-notif-pop" hidden></div></div>' +
      '<a class="adm__top-user" href="account.html" title="Личный кабинет"><img src="' + esc(B.avatarUrl(B.nick(), 64)) + '" alt="" onerror="this.remove()"><span>' + esc(B.nick()) + '</span></a>' +
      '</div></header>' +
      '<div class="adm__workspace" id="adm-workspace" aria-live="polite"></div>' +
      '</div>' +
      '<div class="adm-overlay" id="adm-overlay"></div>' +
      '</div>';
  }

  function buildShell() {
    const root = ADM.root;
    root.innerHTML = shellHtml();
    const shell = root.querySelector('#adm-shell');
    const ws = root.querySelector('#adm-workspace');
    const overlay = root.querySelector('#adm-overlay');
    const closeSide = () => { shell.classList.remove('is-side-open'); overlay.classList.remove('is-open'); ADM.state.sideOpen = false; };
    const openSide = () => { shell.classList.add('is-side-open'); overlay.classList.add('is-open'); ADM.state.sideOpen = true; };

    root.querySelector('#adm-burger').addEventListener('click', () => {
      if (window.innerWidth <= 820) { if (ADM.state.sideOpen) closeSide(); else openSide(); }
      else { ADM.state.collapsed = !ADM.state.collapsed; shell.classList.toggle('is-collapsed', ADM.state.collapsed); }
    });
    overlay.addEventListener('click', closeSide);
    root.querySelector('#adm-side').addEventListener('click', (e) => {
      if (e.target.closest('.adm__nav a') && window.innerWidth <= 820) closeSide();
      if (e.target.closest('.adm__rail-logo')) { /* hash навигация */ }
    });
    root.querySelector('#adm-nav').addEventListener('click', (e) => {
      const a = e.target.closest('a[data-nav]');
      if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); ADM.setSection(a.getAttribute('data-nav'), true); }
    });
    const sideSearch = root.querySelector('#adm-side-search');
    sideSearch.addEventListener('input', () => {
      const q = sideSearch.value.trim().toLowerCase();
      root.querySelectorAll('#adm-nav a[data-nav]').forEach((a) => {
        const sec = SECTIONS[a.getAttribute('data-nav')];
        a.style.display = (!q || sec.title.toLowerCase().includes(q) || sec.group.toLowerCase().includes(q)) ? '' : 'none';
      });
    });

    /* Rail */
    root.querySelector('.adm__rail').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rail]');
      if (btn) ADM.go(btn.getAttribute('data-rail'));
    });

    /* Topbar: primary + notifications + palette */
    root.querySelector('#adm-primary').addEventListener('click', () => {
      const p = ADM.PRIMARY[ADM.state.section];
      if (!p || !ADM.actions[p.act]) return;
      if (p.act === 'save-settings') { const f = ws.querySelector('#adm-settings-form'); if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); return; }
      ADM.actions[p.act]();
    });
    const notifBtn = root.querySelector('#adm-notif-btn');
    const notifPop = root.querySelector('#adm-notif-pop');
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = notifPop.hidden;
      notifPop.hidden = !willOpen;
      notifBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) notifPop.innerHTML = ADM.notifHtml();
    });
    document.addEventListener('click', (e) => {
      if (!notifPop.hidden && !e.target.closest('#adm-notif-pop') && !e.target.closest('#adm-notif-btn')) { notifPop.hidden = true; notifBtn.setAttribute('aria-expanded', 'false'); }
      const pal = root.querySelector('#adm-palette');
      if (pal && !pal.hidden && !e.target.closest('.adm__top-search')) pal.hidden = true;
    });
    const palInput = root.querySelector('#adm-palette-input');
    const palPop = root.querySelector('#adm-palette');
    const renderPalette = () => {
      const results = paletteResults(palInput.value);
      if (!palInput.value.trim()) { palPop.hidden = true; return; }
      palPop.hidden = false;
      palPop.innerHTML = results.length ? results.map((r, i) => '<button type="button" class="adm__popover-item adm__pal-result" data-pal="' + i + '" style="display:block;width:100%;text-align:left;cursor:pointer;color:inherit;"><span class="tag" style="margin-right:6px;">' + esc(r.type) + '</span><b style="display:inline;">' + esc(r.label) + '</b>' + (r.sub ? '<span style="display:block;margin-top:3px;">' + esc(r.sub) + '</span>' : '') + '</button>').join('') : '<div class="adm__popover-item"><b>Ничего не найдено</b><span>Попробуйте изменить запрос.</span></div>';
      palPop._results = results;
    };
    palInput.addEventListener('input', B.debounce(renderPalette, 120));
    palInput.addEventListener('focus', renderPalette);
    palInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { palPop.hidden = true; palInput.blur(); }
      if (e.key === 'Enter') { const r = (palPop._results || [])[0]; if (r) { e.preventDefault(); pickPalette(r); } }
    });
    function pickPalette(r) {
      palPop.hidden = true; palInput.value = '';
      const sec = r.go.replace('#/', '');
      if (r.q && SECTIONS[sec]) { const ui = ADM.uiFor(sec); ui.q = r.q; ui.page = 1; }
      ADM.go(sec);
    }
    palPop.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pal]');
      if (!btn) return;
      const r = (palPop._results || [])[Number(btn.getAttribute('data-pal'))];
      if (r) pickPalette(r);
    });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        if (!ADM.root || !ADM.root.querySelector('#adm-shell')) return;
        e.preventDefault(); palInput.focus(); palInput.select();
      }
    });

    /* Делегированные события рабочей области */
    ws.addEventListener('click', (e) => {
      const pageBtn = e.target.closest('[data-adm-page]');
      if (pageBtn) { if (!pageBtn.disabled && ADM.pageFn) ADM.pageFn(Number(pageBtn.getAttribute('data-adm-page'))); return; }
      const chip = e.target.closest('[data-chip-key]');
      if (chip) {
        const sec = ADM.state.section, key = chip.getAttribute('data-chip-key'), val = chip.getAttribute('data-chip-val');
        const ui = ADM.uiFor(sec); ui[key] = val; ui.page = 1;
        ADM.renderCurrent();
        return;
      }
      const rangeBtn = e.target.closest('[data-dash-range]');
      if (rangeBtn) { ADM.state.range = rangeBtn.getAttribute('data-dash-range') === 'all' ? 'all' : Number(rangeBtn.getAttribute('data-dash-range')); ADM.renderCurrent(); return; }
      const goEl = e.target.closest('[data-go]');
      if (goEl) { e.preventDefault(); ADM.go(goEl.getAttribute('data-go')); return; }
      const actEl = e.target.closest('[data-adm-act]');
      if (actEl && actEl.id !== 'adm-primary') {
        const fn = ADM.actions[actEl.getAttribute('data-adm-act')];
        if (fn) { e.preventDefault(); fn(actEl, e); }
      }
    });
    ws.addEventListener('input', (e) => {
      if (e.target.matches('[data-list-input]')) {
        const ui = ADM.uiFor(ADM.state.section); ui.q = e.target.value; ui.page = 1;
        debouncedRelist();
      }
    });
    ws.addEventListener('change', (e) => {
      if (e.target.matches('[data-list-select]')) {
        const ui = ADM.uiFor(ADM.state.section); ui[e.target.getAttribute('data-list-select')] = e.target.value; ui.page = 1;
        if (ADM.listFn) ADM.listFn();
      }
    });
    ws.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-adm-act]') && e.target.tagName === 'BUTTON') { e.preventDefault(); e.target.click(); }
    });
    ws.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-adm-form]');
      if (!form) return;
      e.preventDefault();
      const fn = ADM.forms[form.getAttribute('data-adm-form')];
      if (fn) fn(form, e);
    });
    ws.addEventListener('error', (e) => {
      if (e.target && e.target.tagName === 'IMG' && e.target.closest('.adm-row__avatar')) e.target.remove();
    }, true);
  }
  const debouncedRelist = B.debounce(() => { if (ADM.listFn) ADM.listFn(); }, 160);

  function paletteResults(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return [];
    const out = [];
    Object.keys(SECTIONS).forEach((k) => { if (SECTIONS[k].title.toLowerCase().includes(q) || SECTIONS[k].group.toLowerCase().includes(q)) out.push({ type: 'Раздел', label: SECTIONS[k].title, sub: 'Перейти в раздел · ' + SECTIONS[k].group, go: '#/' + k }); });
    const db = s.db;
    db.members.forEach((m) => { if (String(m.nick).toLowerCase().includes(q)) out.push({ type: 'Участник', label: m.nick, sub: B.roleLabel(m.rank) + (m.leader ? ' · руководство' : ''), go: '#/members', q: m.nick }); });
    db.news.forEach((n) => { if (String(n.title).toLowerCase().includes(q)) out.push({ type: 'Новость', label: n.title, sub: (n.status === 'draft' ? 'Черновик' : 'Опубликовано') + ' · ' + fmtDate(n.date), go: '#/news', q: n.title }); });
    db.competitions.forEach((c) => { if (String(c.name).toLowerCase().includes(q)) out.push({ type: 'Соревнование', label: c.name, sub: ADM.compStatus(c.status).label + (c.date ? ' · ' + fmtDate(c.date) : ''), go: '#/competitions', q: c.name }); });
    ADM.userRows().forEach((u) => { if (String(u.nick || '').toLowerCase().includes(q) || String(u.email || '').toLowerCase().includes(q)) out.push({ type: 'Пользователь', label: u.nick || '—', sub: (u.email || 'email скрыт') + ' · ' + B.roleLabel(u.role), go: '#/users', q: u.nick || '' }); });
    (ADM.data.apps || []).forEach((a) => { if (String(a.nick || '').toLowerCase().includes(q)) out.push({ type: 'Заявка', label: a.nick, sub: fmtDateTime(a.created_at) + ' · ' + (B.appStatus[a.status] || B.appStatus.new).label, go: '#/applications', q: a.nick }); });
    return out.slice(0, 10);
  }
  ADM.notifHtml = function () {
    const newApps = (ADM.data.apps || []).filter((a) => a.status === 'new').slice(0, 3);
    const j = (ADM.data.journal || []).slice(0, 3);
    let html = '<h4>Новые заявки</h4>';
    html += newApps.length ? newApps.map((a) => '<button type="button" class="adm__popover-item" data-notif-app="' + esc(a.id) + '" style="display:block;width:100%;text-align:left;color:inherit;cursor:pointer;"><b>' + esc(a.nick || 'Заявка') + '</b><span>' + esc(fmtDateTime(a.created_at)) + '</span></button>').join('') : '<div class="adm__popover-item"><b>Новых заявок нет</b><span>Все заявки обработаны или ещё не поступали.</span></div>';
    if (j.length) html += '<h4 style="margin-top:10px;">Последние действия</h4>' + j.map((e) => '<div class="adm__popover-item"><b>' + esc(ADM.actionLabel(e.action)) + '</b><span>' + esc(e.admin) + ' · ' + esc(fmtDateTime(e.time)) + (e.record ? ' · ' + esc(e.record) : '') + '</span></div>').join('');
    return html;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-notif-app]');
    if (!b) return;
    const id = b.getAttribute('data-notif-app');
    const pop = document.getElementById('adm-notif-pop'); if (pop) pop.hidden = true;
    ADM.go('applications');
    if (ADM.open.app) setTimeout(() => ADM.open.app(id), 30);
  });

  /* ---------- Роутер ---------- */
  ADM.renderCurrent = function () { ADM.setSection(ADM.state.section, true); };
  ADM.setSection = function (sec, force) {
    if (!SECTIONS[sec]) sec = 'dashboard';
    const root = ADM.root;
    if (!root || !root.querySelector('#adm-shell')) return;
    ADM.state.section = sec;
    const meta = SECTIONS[sec];
    root.querySelectorAll('#adm-nav a[data-nav]').forEach((a) => a.classList.toggle('is-active', a.getAttribute('data-nav') === sec));
    root.querySelectorAll('.adm__rail-btn[data-rail]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-rail') === sec));
    const crumb = root.querySelector('#adm-crumb'); if (crumb) crumb.textContent = 'Панель управления / ' + meta.crumb;
    const title = root.querySelector('#adm-title'); if (title) title.textContent = meta.title;
    const p = ADM.PRIMARY[sec];
    const pl = root.querySelector('#adm-primary-label'); if (pl && p) pl.textContent = p.label;
    const nav = root.querySelector('#adm-nav'); if (nav) nav.innerHTML = navHtml();
    const dot = root.querySelector('#adm-notif-dot'); if (dot) dot.classList.toggle('is-on', ADM.navCounts().applications > 0);
    const ws = root.querySelector('#adm-workspace');
    if (!ws) return;
    ADM.listFn = null; ADM.pageFn = null;
    ws.scrollTop = 0;
    window.scrollTo(0, 0);
    if (typeof ADM.sections[sec] === 'function') {
      try { ADM.sections[sec](ws, force); }
      catch (e) { console.error('admin section ' + sec, e); ws.innerHTML = '<div class="adm-panel">' + ADM.empty('Не удалось отобразить раздел', String((e && e.message) || e)) + '</div>'; }
    } else {
      ws.innerHTML = '<div class="adm-panel">' + ADM.empty('Раздел подключается…', 'Обновите страницу.') + '</div>';
    }
  };
  function parseHash() {
    const m = String(location.hash || '').match(/^#\/?([a-z-]+)/);
    return m && SECTIONS[m[1]] ? m[1] : 'dashboard';
  }
  function onHash() { if (!ADM.root || !ADM.root.querySelector('#adm-shell')) return; ADM.setSection(parseHash(), true); }

  /* ============================================================
     ДАШБОРД
     ============================================================ */
  function dashRangeRows() {
    const days = ADM.state.range;
    const rows = (s.db.history || []).map((h) => ({ h: h, d: B.parseDate(h.date) })).filter((x) => x.d).sort((a, b) => a.d - b.d);
    if (days === 'all') return rows;
    const from = Date.now() - Number(days) * 86400000;
    return rows.filter((x) => x.d.getTime() >= from);
  }
  function roleBreakdown() {
    const roles = ['head', 'deputy', 'developer', 'moderator', 'member'];
    const profiles = ADM.data.profiles || [];
    const src = profiles.length ? profiles.map((p) => ({ role: p.role || 'member' })) : s.db.members.map((m) => ({ role: m.rank }));
    const counts = roles.map((r) => ({ role: r, n: src.filter((x) => x.role === r).length }));
    const max = Math.max(1, Math.max.apply(null, counts.map((c) => c.n)));
    return counts.map((c) => '<div class="adm-bar"><div class="adm-bar__top"><span>' + esc(B.roleLabel(c.role)) + '</span><b>' + c.n + '</b></div><div class="progress" style="height:7px;"><div class="progress__fill" style="width:' + Math.round(c.n / max * 100) + '%"></div></div></div>').join('');
  }
  function renderDashboard() {
    const ws = ADM.root.querySelector('#adm-workspace');
    if (!ws) return;
    const db = s.db, stats = db.stats, members = db.members, news = db.news, comps = db.competitions;
    const apps = ADM.data.apps || [], journal = ADM.data.journal || [], profiles = ADM.data.profiles || [];
    const users = ADM.data.users || [];
    const now = new Date();
    const hour = now.getHours();
    const greet = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
    const dateStr = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const newApps = apps.filter((a) => a.status === 'new');
    const reviewApps = apps.filter((a) => a.status === 'review');
    const currentComps = comps.filter((c) => c.status === 'current');
    const pendingComps = comps.filter((c) => c.status === 'pending');
    const doneComps = comps.filter((c) => c.status === 'done');
    const published = news.filter((n) => n.status !== 'draft');
    const drafts = news.filter((n) => n.status === 'draft');
    const confirmed = users.filter((u) => u.email_confirmed === true).length;
    const leaders = members.filter((m) => m.leader || ['head', 'deputy', 'developer'].indexOf(m.rank) !== -1).length;
    const errors = ADM.data.errors || {};
    const errList = Object.keys(errors).filter((k) => errors[k]);

    /* приветствие */
    let html = '<div class="adm__page-head"><div><div class="adm__hello">' + esc(greet) + ', ' + esc(B.nick()) + '</div>' +
      '<div class="adm__hello-sub">' + esc(dateStr) + ' · ' + esc(metaText()) + '</div></div>' +
      '<div class="adm__head-actions"><button type="button" class="btn btn--ghost btn--small" data-adm-act="refresh" data-silent-refresh="1">' + ic('refresh', 'style="width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2"') + ' Обновить данные</button></div></div>';

    if (s.preview) html += '<div class="notice notice--info"><strong>Локальный предпросмотр админки.</strong> Открыто на localhost с параметром <span class="code">?preview</span>: дашборд показывает тестовые данные, а изменения сохраняются только в памяти вкладки. На рабочем сайте этот режим недоступен.</div>';
    if (errList.length) html += '<div class="notice notice--warn"><strong>Часть данных не загрузилась:</strong> ' + esc(errList.map((k) => ({ apps: 'заявки', journal: 'журнал', users: 'пользователи', profiles: 'профили' }[k] || k) + ' — ' + errors[k]).join('; ')) + '. Проверьте права и применение миграций.</div>';

    /* KPI hero + gauge */
    const rows = dashRangeRows();
    const points = rows.map((x) => ({ value: Number(x.h.exp) || 0, label: fmtDate(x.h.date) }));
    const rangeLabel = ADM.state.range === 'all' ? 'за всё время' : 'за ' + ADM.state.range + ' дн.';
    const spark = ADM.sparkline(points, { w: 600, h: 132, label: 'Опыт клана по записям истории' });
    const exp = Number(stats.exp) || 0, to = Number(stats.expToNext) || 0;
    const hasProgress = stats.exp !== null && stats.exp !== undefined && stats.expToNext !== null && stats.expToNext !== undefined && (exp + to) > 0;
    const pct = hasProgress ? Math.min(100, Math.round(exp / (exp + to) * 100)) : 0;
    const R = 86, CX = 105, CY = 110;
    const arcX = CX + R * Math.cos((180 - 180 * pct / 100) * Math.PI / 180);
    const arcY = CY - R * Math.sin((180 - 180 * pct / 100) * Math.PI / 180);
    const gaugeSvg = '<svg viewBox="0 0 210 124" role="img" aria-label="Прогресс до следующего уровня: ' + pct + '%">' +
      '<path d="M ' + (CX - R) + ' ' + CY + ' A ' + R + ' ' + R + ' 0 0 1 ' + (CX + R) + ' ' + CY + '" fill="none" style="stroke:color-mix(in srgb, var(--text) 10%, transparent)" stroke-width="16" stroke-linecap="round"/>' +
      (pct > 0 && hasProgress ? '<path d="M ' + (CX - R) + ' ' + CY + ' A ' + R + ' ' + R + ' 0 0 1 ' + arcX.toFixed(1) + ' ' + arcY.toFixed(1) + '" fill="none" style="stroke:var(--accent-2)" stroke-width="16" stroke-linecap="round"/>' : '') +
      '<text x="' + CX + '" y="' + (CY - 14) + '" text-anchor="middle" style="fill:var(--text);font-size:26px;font-weight:800;font-family:var(--font)">' + (hasProgress ? pct + '%' : '—') + '</text></svg>';
    const rangeBtns = [['7', '7 дней'], ['30', '30 дней'], ['90', '90 дней'], ['all', 'Всё время']].map(([v, l]) => '<button type="button" data-dash-range="' + v + '" class="' + (String(ADM.state.range) === v ? 'is-active' : '') + '" aria-pressed="' + (String(ADM.state.range) === v) + '">' + l + '</button>').join('');

    html += '<div class="adm-kpi-row">' +
      '<section class="adm-panel"><div class="adm-panel__head"><div><div class="adm-kpi__label">Участники клана · ' + esc(rangeLabel) + '</div></div><div class="adm-range" role="group" aria-label="Период графика">' + rangeBtns + '</div></div>' +
      '<div class="adm-kpi"><div class="adm-kpi__value">' + members.length + ' <small>в составе</small></div>' +
      '<div class="adm-kpi__meta"><span class="badge">Руководство: ' + leaders + '</span><span class="badge badge--muted">Записей в истории: ' + rows.length + '</span>' + (stats.level !== null && stats.level !== undefined ? '<span class="badge badge--info">Уровень ' + esc(stats.level) + '</span>' : '') + '</div>' +
      (spark ? '<div class="adm-kpi__spark">' + spark + '</div>' +
        '<div class="adm-kpi__meta" style="justify-content:space-between;"><span>Опыт клана по реальным записям истории</span>' + (points.length ? '<span>' + esc(fmt(points[0].value)) + ' → ' + esc(fmt(points[points.length - 1].value)) + ' XP</span>' : '') + '</div>'
        : '<div class="adm-kpi__empty">История статистики за этот период пуста — график появится после добавления записей в разделе «Статистика».</div>') +
      '</div></section>' +
      '<section class="adm-panel"><div class="adm-panel__head"><div><div class="adm-panel__title">Прогресс до следующего уровня</div><div class="adm-panel__sub">' + (hasProgress ? 'Опыт клана и остаток до нового уровня' : 'Показатели ещё не заполнены') + '</div></div></div>' +
      '<div class="adm-gauge">' + gaugeSvg +
      '<div class="adm-gauge__label">' + (hasProgress ? 'Осталось набрать ' + fmt(to) + ' XP до следующего уровня' : 'Заполните статистику клана в разделе «Статистика», чтобы видеть прогресс.') + '</div>' +
      '<div class="adm-gauge-stats">' +
      '<div class="adm-gauge-stat"><b>' + (stats.level !== null && stats.level !== undefined ? esc(stats.level) : '—') + '</b><span>Уровень</span></div>' +
      '<div class="adm-gauge-stat"><b>' + (stats.exp !== null && stats.exp !== undefined ? fmt(stats.exp) : '—') + '</b><span>Опыт</span></div>' +
      '<div class="adm-gauge-stat"><b>' + (stats.ranking ? '#' + esc(stats.ranking) : '—') + '</b><span>Рейтинг</span></div>' +
      '<div class="adm-gauge-stat"><b>' + fmt(members.length) + '</b><span>Участников</span></div>' +
      '</div></div></section></div>';

    /* 6 stat tiles */
    const tiles = [
      { label: 'Участники', value: members.length, meta: 'Руководство: ' + leaders + ' · лидеров: ' + members.filter((m) => m.leader).length, icon: 'shield', to: 'members' },
      { label: 'Аккаунты', value: Math.max(profiles.length, users.length), meta: users.length ? 'Подтверждено email: ' + confirmed + ' из ' + users.length : 'Список аккаунтов ограничен', icon: 'users', to: 'users' },
      { label: 'Новые заявки', value: newApps.length, meta: 'На рассмотрении: ' + reviewApps.length + ' · всего: ' + apps.length, icon: 'inbox', to: 'applications' },
      { label: 'Активные соревнования', value: currentComps.length, meta: 'Предстоящих: ' + pendingComps.length + ' · завершено: ' + doneComps.length, icon: 'trophy', to: 'competitions' },
      { label: 'Публикации', value: published.length, meta: 'Черновиков: ' + drafts.length + ' · всего: ' + news.length, icon: 'news', to: 'news' },
      { label: 'Записи в истории', value: db.history.length, meta: 'Вайпов: ' + db.wipes.length + ' · достижений: ' + db.achievements.length, icon: 'chart', to: 'stats' }
    ];
    html += '<div class="adm-stats-grid">' + tiles.map((t) => '<button type="button" class="adm-stat" data-go="' + t.to + '" style="text-align:left;color:inherit;cursor:pointer;">' +
      '<div class="adm-stat__top"><span class="adm-stat__label">' + esc(t.label) + '</span><span class="adm-stat__icon">' + ic(t.icon) + '</span></div>' +
      '<div class="adm-stat__value">' + esc(fmt(t.value)) + '</div><div class="adm-stat__meta">' + esc(t.meta) + '</div></button>').join('') + '</div>';

    /* lists */
    const recentApps = apps.slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 4);
    const appsHtml = recentApps.length ? '<div class="adm-list">' + recentApps.map((a) => '<div class="adm-row"><span class="adm-row__avatar adm-row__avatar--round">' + esc(String(a.nick || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="adm-row__main"><div class="adm-row__title">' + esc(a.nick || 'Заявка') + '</div><div class="adm-row__meta">' + esc(fmtDateTime(a.created_at)) + ' · ' + esc(a.server || 'сервер не указан') + ' · PvP ' + esc(a.pvp || '—') + '/10</div></div>' +
      '<div class="adm-row__side">' + B.statusBadge(a.status) + '<button type="button" class="btn btn--ghost btn--xs" data-open-app="' + esc(a.id) + '">Открыть</button></div></div>').join('') + '</div>'
      : ADM.empty('Заявок пока нет', 'Как только игроки начнут подавать анкеты, новые заявки появятся здесь.');
    const latestNews = news.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 4);
    const newsHtml = latestNews.length ? '<div class="adm-list">' + latestNews.map((n) => '<div class="adm-row"><div class="adm-row__main"><div class="adm-row__title">' + esc(n.title) + '</div><div class="adm-row__meta">' + esc(fmtDate(n.date)) + ' · ' + esc(B.NEWS_CATEGORIES[n.type] ? B.NEWS_CATEGORIES[n.type].label : 'Новость') + '</div></div>' +
      '<div class="adm-row__side">' + (n.status === 'draft' ? '<span class="badge badge--warn">Черновик</span>' : '<span class="badge badge--ok">Опубликовано</span>') + '</div></div>').join('') + '</div>'
      : ADM.empty('Новостей пока нет', 'Создайте первую новость или объявление для клана.');
    const recentJournal = journal.slice(0, 5);
    const journalHtml = recentJournal.length ? '<div class="adm-list">' + recentJournal.map((e) => '<div class="adm-row"><span class="adm-row__avatar adm-row__avatar--letter">' + esc(String(e.admin || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="adm-row__main"><div class="adm-row__title">' + esc(ADM.actionLabel(e.action)) + '</div><div class="adm-row__meta">' + esc(e.admin) + ' · ' + esc(e.record || '—') + '</div></div><div class="adm-row__side"><span class="tag">' + esc(fmtDateTime(e.time)) + '</span></div></div>').join('') + '</div>'
      : ADM.empty('Журнал пока пуст', 'Записи появятся после первых действий руководства в панели управления.');

    html += '<div class="adm-cols"><div class="adm-stack">' +
      ADM.panel('Последние заявки', 'Свежие анкеты на вступление в клан', appsHtml, '<button type="button" class="btn btn--ghost btn--small" data-go="applications">Все заявки</button>') +
      ADM.panel('Свежие новости', 'Последние публикации и черновики', newsHtml, '<button type="button" class="btn btn--ghost btn--small" data-go="news">Все новости</button>') +
      '</div><div class="adm-stack">' +
      ADM.panel('Быстрые действия', 'Частые операции руководства', '<div class="adm-qa-grid">' +
        '<button type="button" class="adm-qa" data-adm-act="new-news"><span>' + ic('news') + '</span>Новая новость<small>Публикация или черновик</small></button>' +
        '<button type="button" class="adm-qa" data-adm-act="new-competition"><span>' + ic('trophy') + '</span>Соревнование<small>Турнир, призы, итоги</small></button>' +
        '<button type="button" class="adm-qa" data-adm-act="new-member"><span>' + ic('shield') + '</span>Участник<small>Добавить в состав клана</small></button>' +
        '<button type="button" class="adm-qa" data-adm-act="new-history"><span>' + ic('chart') + '</span>Статистика<small>Запись в историю клана</small></button>' +
      '</div>') +
      ADM.panel('Состав по ролям', profiles.length ? 'Аккаунты сайта по ролям' : 'Роли участников клана', '<div class="adm-bars">' + roleBreakdown() + '</div>') +
      ADM.panel('Последние действия', 'Журнал панели управления', journalHtml, '<button type="button" class="btn btn--ghost btn--small" data-go="journal">Весь журнал</button>') +
      '</div></div>';

    ws.innerHTML = html;
  }
  function metaText() {
    return 'Клан ' + (s.db.clan.name || 'BLEACH') + ' · ' + (s.db.clan.server || 'MagicWorld');
  }
  ADM.sections.dashboard = function (ws) {
    if (!ADM.data.loaded) { ws.innerHTML = ADM.loader('Загружаем данные панели...'); ADM.refreshData(); return; }
    renderDashboard();
  };
  ADM.actions['new-news'] = function () { if (ADM.open.news) ADM.open.news(); };
  ADM.actions['new-member'] = function () { if (ADM.open.member) ADM.open.member(); };
  ADM.actions['new-competition'] = function () { if (ADM.open.competition) ADM.open.competition(); };
  ADM.actions['new-history'] = function () { if (ADM.open.history) ADM.open.history(); };
  ADM.actions['new-extra'] = function () { if (ADM.open.extra) ADM.open.extra(); };
  ADM.actions['refresh'] = function () { ADM.refreshData(); B.reloadState().then(() => { if (ADM.data.loaded) ADM.refreshData(); else ADM.renderCurrent(); }).catch(() => {}); B.toast('Данные обновляются…', 'info'); };

  /* ---------- Инициализация ---------- */
  function bootAdmin() {
    const root = document.getElementById('page-root');
    if (!root) return;
    ADM.root = root;
    if (!B.isStaff()) { ADM.renderGate(); return; }
    if (ADM.state.booted && root.querySelector('#adm-shell')) return;
    ADM.state.booted = true;
    ADM.state.preview = Boolean(s.preview);
    ADM.state.collapsed = window.innerWidth <= 1100;
    document.body.classList.add('adm-body');
    buildShell();
    if (!ADM.state.guardsBound) {
      ADM.state.guardsBound = true;
      root.addEventListener('click', (e) => {
        const appBtn = e.target.closest('[data-open-app]');
        if (appBtn && ADM.open.app) ADM.open.app(appBtn.getAttribute('data-open-app'));
      });
      B.on('session', () => {
        if (!B.isStaff()) { ADM.state.booted = false; ADM.data.loaded = false; ADM.renderGate(); }
        else if (!root.querySelector('#adm-shell')) { ADM.state.booted = false; bootAdmin(); }
      });
    }
    if (!ADM.state.resized) {
      ADM.state.resized = true;
      let resizeT = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeT);
        resizeT = setTimeout(() => {
          const sh = root.querySelector('#adm-shell');
          const ov = root.querySelector('#adm-overlay');
          if (window.innerWidth > 820) {
            if (sh) sh.classList.remove('is-side-open');
            if (ov) ov.classList.remove('is-open');
            ADM.state.sideOpen = false;
            if (window.innerWidth > 1100 && sh && ADM.state.collapsed) { sh.classList.remove('is-collapsed'); ADM.state.collapsed = false; }
          } else if (sh) {
            sh.classList.add('is-collapsed'); ADM.state.collapsed = true;
          }
        }, 140);
      });
    }
    if (window.innerWidth <= 820) {
      const sh0 = root.querySelector('#adm-shell');
      if (sh0) sh0.classList.add('is-collapsed');
    }
    if (!ADM.state.hashBound) {
      ADM.state.hashBound = true;
      window.addEventListener('hashchange', onHash);
    }
    ADM.setSection(parseHash(), true);
    ADM.refreshData({ silent: true }).then(() => { if (root.querySelector('#adm-shell')) ADM.renderCurrent(); });
  }
  ADM.boot = bootAdmin;
  B.registerPage('admin', function () { bootAdmin(); });
})();
