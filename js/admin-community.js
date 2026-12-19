/* ============================================================
   BLEACH — панель управления (v8), часть 2:
   «Сообщество»: пользователи (роли, блокировки), участники
   клана (CRUD), заявки (просмотр, статусы, удаление).
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  const ADM = window.__bleachAdmin;
  if (!B || !ADM) return;
  const esc = ADM.h.esc, fmt = ADM.h.fmt, fmtDate = ADM.h.fmtDate, fmtDateTime = ADM.h.fmtDateTime;
  const s = B.s;
  const ROLES = ['head', 'deputy', 'developer', 'moderator', 'member'];
  const STATUSES = ['new', 'review', 'accepted', 'declined'];

  ADM.rowAvatar = function (nick, round) {
    return '<span class="adm-row__avatar adm-row__avatar--letter' + (round ? ' adm-row__avatar--round' : '') + '" style="position:relative;overflow:hidden;" aria-hidden="true">' +
      esc(String(nick || '?').trim().charAt(0).toUpperCase() || '?') +
      '<img src="' + esc(B.avatarUrl(nick, 72)) + '" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;" onerror="this.remove()"></span>';
  };
  ADM.headActions = function (sec) {
    const p = ADM.PRIMARY[sec];
    if (!p) return '';
    return '<button type="button" class="btn btn--primary btn--small" data-adm-act="' + (p.act === 'save-settings' ? 'save-settings' : p.act) + '">' + esc(p.label) + '</button>';
  };
  function btnBusy(btn, busy, text) {
    if (!btn) return;
    if (busy) { btn.dataset.old = btn.textContent; btn.disabled = true; btn.classList.add('is-loading'); if (text) btn.textContent = text; }
    else { btn.disabled = false; btn.classList.remove('is-loading'); if (btn.dataset.old) btn.textContent = btn.dataset.old; }
  }
  ADM.btnBusy = btnBusy;

  /* ============================================================
     ПОЛЬЗОВАТЕЛИ
     ============================================================ */
  function usersInit() {
    const ui = ADM.uiFor('users', { q: '', role: 'all', status: 'all', sort: 'role', page: 1, per: 10 });
    ui.per = 10;
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = ADM.userRows().slice();
      if (ui.role !== 'all') list = list.filter((u) => (u.role || 'member') === ui.role);
      if (ui.status === 'blocked') list = list.filter((u) => u.is_blocked);
      else if (ui.status === 'unconfirmed') list = list.filter((u) => u.email_confirmed === false);
      else if (ui.status === 'confirmed') list = list.filter((u) => u.email_confirmed === true);
      if (q) list = list.filter((u) => String(u.nick || '').toLowerCase().includes(q) || String(u.email || '').toLowerCase().includes(q));
      const rank = (r) => { const i = ROLES.indexOf(r); return i === -1 ? 9 : i; };
      if (ui.sort === 'new') list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      else if (ui.sort === 'nick') list.sort((a, b) => String(a.nick || '').localeCompare(String(b.nick || ''), 'ru'));
      else list.sort((a, b) => rank(a.role) - rank(b.role) || String(a.nick || '').localeCompare(String(b.nick || ''), 'ru'));
      return list;
    };
    const renderList = () => {
      const box = document.getElementById('adm-users-list');
      if (!box) return;
      const all = ADM.userRows();
      if (!all.length) {
        box.innerHTML = ADM.empty('Аккаунтов пока нет', 'Пользователи появятся после регистрации на сайте.');
        return;
      }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другой фильтр.'); return; }
      const me = s.user && s.user.id;
      box.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Пользователь</th><th>Email</th><th>Регистрация</th><th>Роль</th><th>Статус</th><th>Действия</th></tr></thead><tbody>' +
        r.slice.map((u) => {
          const self = u.id === me;
          const conf = u.email_confirmed === true ? '<span class="badge badge--ok">Подтверждён</span>' : u.email_confirmed === false ? '<span class="badge badge--warn">Не подтверждён</span>' : '<span class="badge badge--muted">Нет данных</span>';
          const st = u.is_blocked ? '<span class="badge badge--danger">Заблокирован</span>' : '<span class="badge badge--ok">Активен</span>';
          return '<tr><td><div style="display:flex;align-items:center;gap:10px;">' + ADM.rowAvatar(u.nick, true) + '<div><b>' + esc(u.nick || '—') + '</b>' + (self ? ' <span class="tag">это вы</span>' : '') + '</div></div></td>' +
            '<td style="overflow-wrap:anywhere;">' + (u.email ? esc(u.email) : '<span class="muted">скрыт (нужна миграция 004)</span>') + '<div style="margin-top:6px;">' + conf + '</div></td>' +
            '<td class="nowrap">' + esc(fmtDate(u.created_at)) + '<div class="muted" style="font-size:11.5px;margin-top:3px;">' + (u.last_sign_in_at ? 'вход: ' + esc(fmtDate(u.last_sign_in_at)) : 'входов не было') + '</div></td>' +
            '<td><span class="badge">' + esc(B.roleLabel(u.role)) + '</span></td>' +
            '<td>' + st + '</td>' +
            '<td class="cell-actions"><button type="button" class="btn btn--ghost btn--xs" data-adm-act="user-open" data-id="' + esc(u.id) + '">Открыть</button>' +
            (!self ? '<button type="button" class="btn btn--' + (u.is_blocked ? 'soft' : 'danger') + ' btn--xs" data-adm-act="' + (u.is_blocked ? 'user-unblock' : 'user-block') + '" data-id="' + esc(u.id) + '">' + (u.is_blocked ? 'Разблокировать' : 'Заблокировать') + '</button>' : '') +
            '</td></tr>';
        }).join('') + '</tbody></table></div>' + ADM.paginationHtml(r);
    };
    ADM.sections.users = function (ws) {
      if (!ADM.data.loaded) { ws.innerHTML = ADM.loader(); return; }
      const all = ADM.userRows();
      const counts = { all: all.length };
      ROLES.forEach((x) => { counts[x] = all.filter((u) => (u.role || 'member') === x).length; });
      const roleChips = [['all', 'Все']].concat(ROLES.map((x) => [x, B.roleLabel(x)])).map(([k, l]) => '<button type="button" class="chip' + (ui.role === k ? ' is-active' : '') + '" data-chip-key="role" data-chip-val="' + k + '">' + esc(l) + '<span class="chip__count">' + (counts[k] || 0) + '</span></button>').join('');
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Пользователи</div><div class="adm__section-sub">Аккаунты сайта: роль хранится в базе данных и меняется только через защищённую функцию. Email, подтверждение и блокировка доступны после миграции 004.</div></div><div class="adm__head-actions">' + ADM.headActions('users') + '</div></div>' +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по нику или email…" value="' + esc(ui.q) + '" aria-label="Поиск пользователей" autocomplete="off"></div>' +
          '<select data-list-select="status" aria-label="Фильтр по статусу"><option value="all"' + (ui.status === 'all' ? ' selected' : '') + '>Все статусы</option><option value="confirmed"' + (ui.status === 'confirmed' ? ' selected' : '') + '>Email подтверждён</option><option value="unconfirmed"' + (ui.status === 'unconfirmed' ? ' selected' : '') + '>Email не подтверждён</option><option value="blocked"' + (ui.status === 'blocked' ? ' selected' : '') + '>Заблокированные</option></select>' +
          '<select data-list-select="sort" aria-label="Сортировка"><option value="role"' + (ui.sort === 'role' ? ' selected' : '') + '>Сначала руководство</option><option value="new"' + (ui.sort === 'new' ? ' selected' : '') + '>Сначала новые</option><option value="nick"' + (ui.sort === 'nick' ? ' selected' : '') + '>По нику (А–Я)</option></select></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Фильтр по ролям">' + roleChips + '</div>' +
          '<div id="adm-users-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
  }

  const userSelf = (id) => Boolean(s.user && s.user.id === id);
  function updateUserLocal(id, patch) {
    ['profiles', 'users'].forEach((k) => { (ADM.data[k] || []).forEach((u) => { if (u.id === id) Object.assign(u, patch); }); });
  }
  async function setUserRole(btn, u, newRole, statusEl, modal) {
    if (newRole === (u.role || 'member')) { if (statusEl) statusEl.textContent = 'Роль не изменилась.'; return; }
    if (userSelf(u.id)) { if (statusEl) { statusEl.textContent = 'Нельзя изменить собственную роль.'; statusEl.className = 'status-line is-error'; } return; }
    btnBusy(btn, true, 'Сохраняем...');
    try {
      if (!ADM.state.preview) {
        if (!s.supabase) throw new Error('Supabase недоступен');
        const { error } = await s.supabase.rpc('epsilon_set_role', { target: u.id, new_role: newRole });
        if (error) throw error;
      }
      const prev = u.role || 'member';
      updateUserLocal(u.id, { role: newRole });
      await ADM.log(ADM.journalEntry('user.role', 'Пользователь: ' + u.nick, { role: prev }, { role: newRole }));
      B.toast('Роль обновлена: ' + B.roleLabel(newRole), 'success');
      if (modal) modal.close();
      ADM.renderCurrent();
    } catch (err) {
      const msg = ADM.errText(err);
      if (statusEl) { statusEl.textContent = msg; statusEl.className = 'status-line is-error'; }
      B.toast('Не удалось изменить роль: ' + msg, 'error');
      btnBusy(btn, false);
    }
  }
  async function setUserBlocked(id, blocked, btn, statusEl, modal) {
    const u = ADM.userRows().find((x) => x.id === id);
    if (!u) return;
    if (userSelf(id)) { B.toast('Нельзя заблокировать собственный аккаунт', 'error'); return; }
    btnBusy(btn, true, 'Сохраняем...');
    try {
      if (!ADM.state.preview) {
        if (!s.supabase) throw new Error('Supabase недоступен');
        const { error } = await s.supabase.rpc('epsilon_set_blocked', { target: id, blocked: Boolean(blocked) });
        if (error) throw error;
      }
      updateUserLocal(id, { is_blocked: Boolean(blocked) });
      await ADM.log(ADM.journalEntry(blocked ? 'user.block' : 'user.unblock', 'Пользователь: ' + u.nick, { is_blocked: !blocked }, { is_blocked: Boolean(blocked) }));
      B.toast(blocked ? 'Пользователь заблокирован' : 'Пользователь разблокирован', 'success');
      if (modal) modal.close();
      ADM.renderCurrent();
    } catch (err) {
      const msg = ADM.errText(err);
      if (statusEl) { statusEl.textContent = msg; statusEl.className = 'status-line is-error'; }
      B.toast('Не удалось изменить статус: ' + msg, 'error');
      btnBusy(btn, false);
    }
  }
  function openUser(id) {
    const u = ADM.userRows().find((x) => x.id === id);
    if (!u) { B.toast('Пользователь не найден', 'error'); return; }
    const self = userSelf(id);
    const member = s.db.members.find((m) => String(m.nick).toLowerCase() === String(u.nick || '').toLowerCase());
    const rows = [
      ['ID аккаунта', u.id], ['Ник', u.nick || '—'], ['Email', u.email || 'скрыт (нужна миграция 004)'],
      ['Email подтверждён', u.email_confirmed === true ? 'Да' : u.email_confirmed === false ? 'Нет' : 'Нет данных'],
      ['Дата регистрации', u.created_at ? fmtDateTime(u.created_at) : '—'], ['Последний вход', u.last_sign_in_at ? fmtDateTime(u.last_sign_in_at) : 'нет данных'],
      ['Роль на сайте', B.roleLabel(u.role)], ['Статус аккаунта', u.is_blocked ? 'Заблокирован' : 'Активен'],
      ['Участие в клане', member ? B.roleLabel(member.rank) + (member.leader ? ' · руководство' : '') : 'Не в составе клана']
    ];
    const roleOptions = ROLES.map((r) => '<option value="' + r + '"' + ((u.role || 'member') === r ? ' selected' : '') + '>' + esc(B.roleLabel(r)) + '</option>').join('');
    const m = B.openModal({
      title: 'Пользователь · ' + (u.nick || '—'), subtitle: 'Просмотр аккаунта, назначение роли и блокировка', size: 'md',
      body: '<div class="adm-form"><div class="adm-details"><div class="adm-list">' + rows.map(([k, v]) => '<div class="adm-row"><div class="adm-row__main"><div class="adm-row__meta" style="margin-top:0;">' + esc(k) + '</div><div class="adm-row__title">' + esc(v) + '</div></div></div>').join('') + '</div></div>' +
        '<label class="adm-field"><span>Роль на сайте</span><select id="adm-user-role"' + (self ? ' disabled' : '') + '>' + roleOptions + '</select>' +
        '<span class="adm-field__hint">' + (self ? 'Нельзя изменить собственную роль.' : 'Права на назначение проверяет база данных: заместитель не может назначить главу или разработчика.') + '</span></label>' +
        '<div class="status-line" id="adm-user-status" role="status" aria-live="polite"></div></div>',
      footer: (!self ? '<button type="button" class="btn ' + (u.is_blocked ? 'btn--soft' : 'btn--danger') + ' btn--small" id="adm-user-block" style="margin-right:auto;">' + (u.is_blocked ? 'Разблокировать' : 'Заблокировать') + '</button>' : '') +
        '<button type="button" class="btn btn--ghost" data-modal-close>Закрыть</button>' + (self ? '' : '<button type="button" class="btn btn--primary" id="adm-user-role-save">Сохранить роль</button>')
    });
    const statusEl = m.el.querySelector('#adm-user-status');
    const saveBtn = m.el.querySelector('#adm-user-role-save');
    if (saveBtn) saveBtn.addEventListener('click', () => setUserRole(saveBtn, u, m.el.querySelector('#adm-user-role').value, statusEl, m));
    const blockBtn = m.el.querySelector('#adm-user-block');
    if (blockBtn) blockBtn.addEventListener('click', async () => {
      if (!u.is_blocked) {
        const ok = await B.confirmDialog({ title: 'Заблокировать пользователя?', text: 'Аккаунт ' + (u.nick || '') + ' потеряет доступ к заявкам, личному кабинету и панели управления. Разблокировать можно в любой момент.', confirmText: 'Заблокировать' });
        if (!ok) return;
      }
      setUserBlocked(u.id, !u.is_blocked, blockBtn, statusEl, m);
    });
  }
  ADM.open.user = openUser;

  usersInit();
  ADM.actions['user-open'] = (el) => openUser(el.getAttribute('data-id'));
  ADM.actions['user-block'] = (el) => setUserBlocked(el.getAttribute('data-id'), true, el);
  ADM.actions['user-unblock'] = (el) => setUserBlocked(el.getAttribute('data-id'), false, el);

  /* ============================================================
     УЧАСТНИКИ КЛАНА
     ============================================================ */
  function membersInit() {
    const ui = ADM.uiFor('members', { q: '', role: 'all', sort: 'rank', page: 1, per: 10 });
    ui.per = 10;
    const sortRank = (a, b) => ((B.RANK_ORDER[a.rank] === undefined ? 9 : B.RANK_ORDER[a.rank]) - (B.RANK_ORDER[b.rank] === undefined ? 9 : B.RANK_ORDER[b.rank])) || (Number(b.leader) - Number(a.leader)) || String(a.nick).localeCompare(String(b.nick), 'ru');
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = s.db.members.slice();
      if (ui.role !== 'all') list = list.filter((m) => m.rank === ui.role);
      if (q) list = list.filter((m) => String(m.nick).toLowerCase().includes(q) || String(m.name || '').toLowerCase().includes(q));
      if (ui.sort === 'nick') list.sort((a, b) => String(a.nick).localeCompare(String(b.nick), 'ru'));
      else if (ui.sort === 'new') list.sort((a, b) => String(b.joinedAt || '').localeCompare(String(a.joinedAt || '')) || sortRank(a, b));
      else list.sort(sortRank);
      return list;
    };
    const renderList = () => {
      const box = document.getElementById('adm-members-list');
      if (!box) return;
      const all = s.db.members;
      if (!all.length) { box.innerHTML = ADM.empty('Состав клана пуст', 'Нажмите «Добавить участника», чтобы внести первого игрока.'); return; }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другую роль.'); return; }
      box.innerHTML = '<div class="adm-list">' + r.slice.map((m) => '<div class="adm-row">' + ADM.rowAvatar(m.nick, false) +
        '<div class="adm-row__main"><div class="adm-row__title">' + esc(m.nick) + (m.name ? ' <span class="muted" style="font-weight:500;">· ' + esc(m.name) + '</span>' : '') + (m.leader ? ' <span class="badge" style="margin-left:4px;">Руководство</span>' : '') + '</div>' +
        '<div class="adm-row__meta">' + esc(B.roleLabel(m.rank)) + (m.joinedAt ? ' · в клане с ' + esc(fmtDate(m.joinedAt)) : '') + ' · достижений: ' + ((m.achievements || []).length) + '</div>' +
        ((m.achievements || []).length ? '<div class="flex-wrap" style="margin-top:7px;gap:6px;">' + m.achievements.slice(0, 4).map((a) => '<span class="tag">' + esc(a) + '</span>').join('') + '</div>' : '') +
        '</div><div class="adm-row__actions"><button type="button" class="btn btn--ghost btn--xs" data-adm-act="member-edit" data-id="' + esc(m.id) + '">Изменить</button><button type="button" class="btn btn--danger btn--xs" data-adm-act="member-delete" data-id="' + esc(m.id) + '">Удалить</button></div></div>').join('') + '</div>' + ADM.paginationHtml(r);
    };
    ADM.sections.members = function (ws) {
      const all = s.db.members;
      const roleOrder = ROLES.filter((x) => all.some((m) => m.rank === x));
      const chips = '<button type="button" class="chip' + (ui.role === 'all' ? ' is-active' : '') + '" data-chip-key="role" data-chip-val="all">Все<span class="chip__count">' + all.length + '</span></button>' +
        roleOrder.map((x) => '<button type="button" class="chip' + (ui.role === x ? ' is-active' : '') + '" data-chip-key="role" data-chip-val="' + x + '">' + esc(B.roleLabel(x)) + '<span class="chip__count">' + all.filter((m) => m.rank === x).length + '</span></button>').join('');
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Участники клана</div><div class="adm__section-sub">Состав BLEACH на публичных страницах: главная, «Клан», личный кабинет и доска почёта. Изменения сразу сохраняются в облаке.</div></div><div class="adm__head-actions">' + ADM.headActions('members') + '</div></div>' +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по нику или имени…" value="' + esc(ui.q) + '" aria-label="Поиск участников" autocomplete="off"></div>' +
          '<select data-list-select="sort" aria-label="Сортировка"><option value="rank"' + (ui.sort === 'rank' ? ' selected' : '') + '>По роли</option><option value="nick"' + (ui.sort === 'nick' ? ' selected' : '') + '>По нику (А–Я)</option><option value="new"' + (ui.sort === 'new' ? ' selected' : '') + '>Сначала новые</option></select></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Фильтр по ролям">' + chips + '</div><div id="adm-members-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
  }
  ADM.open.member = function (id) {
    const editing = id ? s.db.members.find((m) => String(m.id) === String(id)) : null;
    if (id && !editing) { B.toast('Участник не найден', 'error'); return; }
    const m0 = editing || { nick: '', name: '', rank: 'member', leader: false, joinedAt: B.todayISO(), note: '', achievements: [] };
    const body =
      '<div class="adm-form__row">' +
      ADM.field('Игровой ник *', '<input name="nick" type="text" maxlength="32" required placeholder="Например, kv1nsi" value="' + esc(m0.nick) + '">') +
      ADM.field('Имя (необязательно)', '<input name="name" type="text" maxlength="64" placeholder="Например, Алексей" value="' + esc(m0.name || '') + '">') +
      '</div><div class="adm-form__row adm-form__row--3">' +
      ADM.field('Роль в клане', '<select name="rank">' + ROLES.map((r) => '<option value="' + r + '"' + (m0.rank === r ? ' selected' : '') + '>' + esc(B.roleLabel(r)) + '</option>').join('') + '</select>') +
      ADM.field('В клане с', '<input name="joinedAt" type="date" value="' + esc(m0.joinedAt || '') + '">') +
      '<label class="adm-field adm-field--check" style="align-self:end;"><input name="leader" type="checkbox"' + (m0.leader ? ' checked' : '') + '><span>Показывать в руководстве</span></label>' +
      '</div>' +
      ADM.field('Достижения (по одному на строке)', '<textarea name="achievements" rows="3" placeholder="Глава клана&#10;Разработчик сайта">' + esc((m0.achievements || []).join('\n')) + '</textarea>') +
      ADM.field('Заметка руководства (видна в профиле участника)', '<input name="note" type="text" maxlength="200" value="' + esc(m0.note || '') + '">');
    ADM.modalForm({
      title: editing ? 'Участник · ' + m0.nick : 'Новый участник клана',
      subtitle: editing ? 'Изменение данных участника состава' : 'Добавление игрока в состав клана BLEACH',
      body: body, submitText: editing ? 'Сохранить изменения' : 'Добавить участника',
      onSubmit: async ({ form }) => {
        const nick = ADM.formVal(form, 'nick');
        if (nick.length < 2 || nick.length > 32) throw new Error('Ник должен быть от 2 до 32 символов.');
        if (s.db.members.some((m) => m.nick.toLowerCase() === nick.toLowerCase() && (!editing || m.id !== editing.id))) throw new Error('Участник с таким ником уже есть в составе.');
        const rank = ROLES.indexOf(ADM.formVal(form, 'rank')) !== -1 ? ADM.formVal(form, 'rank') : 'member';
        const entry = {
          nick: nick, name: ADM.formVal(form, 'name').slice(0, 64), rank: rank,
          leader: Boolean(form.querySelector('[name="leader"]').checked),
          joinedAt: ADM.formVal(form, 'joinedAt'),
          achievements: ADM.formVal(form, 'achievements').split(/\r?\n|,/).map((x) => x.trim()).filter(Boolean).slice(0, 12),
          note: ADM.formVal(form, 'note').slice(0, 200)
        };
        const prev = editing ? { nick: editing.nick, name: editing.name, rank: editing.rank, leader: editing.leader, joinedAt: editing.joinedAt, achievements: editing.achievements, note: editing.note } : null;
        await ADM.mutate((db) => {
          if (editing) { const i = db.members.findIndex((m) => m.id === editing.id); if (i !== -1) db.members[i] = Object.assign({}, db.members[i], entry); }
          else db.members.push(Object.assign({ id: B.uid('m') }, entry));
        }, ADM.journalEntry(editing ? 'member.update' : 'member.create', 'Участник: ' + nick, prev, entry));
        B.toast(editing ? 'Участник обновлён' : 'Участник добавлен', 'success');
        ADM.renderCurrent();
      }
    });
  };
  ADM.actions['new-member'] = () => ADM.open.member();
  ADM.actions['member-edit'] = (el) => ADM.open.member(el.getAttribute('data-id'));
  ADM.actions['member-delete'] = async (el) => {
    const m = s.db.members.find((x) => String(x.id) === String(el.getAttribute('data-id')));
    if (!m) return;
    const ok = await B.confirmDialog({ title: 'Удалить участника?', text: 'Игрок ' + m.nick + ' будет удалён из состава клана на сайте. Аккаунт пользователя при этом сохранится.', confirmText: 'Удалить' });
    if (!ok) return;
    btnBusy(el, true, 'Удаляем...');
    try {
      const prev = { nick: m.nick, rank: m.rank, leader: m.leader };
      await ADM.mutate((db) => { db.members = db.members.filter((x) => x.id !== m.id); }, ADM.journalEntry('member.delete', 'Участник: ' + m.nick, prev, null));
      B.toast('Участник удалён', 'success');
      ADM.renderCurrent();
    } catch (err) { B.toast('Не удалось удалить: ' + ADM.errText(err), 'error'); btnBusy(el, false); }
  };
  membersInit();

  /* ============================================================
     ЗАЯВКИ
     ============================================================ */
  function appsInit() {
    const ui = ADM.uiFor('applications', { q: '', status: 'all', sort: 'new', page: 1, per: 8 });
    ui.per = 8;
    const STATUSES = ['new', 'review', 'accepted', 'declined'];
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = (ADM.data.apps || []).slice();
      if (ui.status !== 'all') list = list.filter((a) => a.status === ui.status);
      if (q) list = list.filter((a) => [a.nick, a.discord, a.server, a.id].some((v) => String(v || '').toLowerCase().includes(q)));
      if (ui.sort === 'old') list.sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
      else if (ui.sort === 'nick') list.sort((a, b) => String(a.nick || '').localeCompare(String(b.nick || ''), 'ru'));
      else list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      return list;
    };
    const renderList = () => {
      const box = document.getElementById('adm-apps-list');
      if (!box) return;
      const all = ADM.data.apps || [];
      if (ADM.data.errors && ADM.data.errors.apps) { box.innerHTML = ADM.empty('Не удалось загрузить заявки', ADM.data.errors.apps); return; }
      if (!all.length) { box.innerHTML = ADM.empty('Заявок пока нет', 'Как только игроки отправят анкеты через страницу «Вступление», они появятся здесь.'); return; }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другой статус.'); return; }
      box.innerHTML = '<div class="adm-list">' + r.slice.map((a) => {
        const st = B.appStatus[a.status] || B.appStatus.new;
        return '<div class="adm-row">' + ADM.rowAvatar(a.nick, true) +
          '<div class="adm-row__main"><div class="adm-row__title">' + esc(a.nick || 'Без ника') + ' ' + '<span class="' + st.cls + '">' + esc(st.label) + '</span>' + '</div>' +
          '<div class="adm-row__meta">' + esc(fmtDateTime(a.created_at)) + ' · ' + esc(a.age || '—') + ' лет · ' + esc(a.server || 'сервер не указан') + ' · PvP ' + esc(a.pvp || '—') + '/10 · Discord: ' + esc(a.discord || '—') + '</div></div>' +
          '<div class="adm-row__actions"><button type="button" class="btn btn--ghost btn--xs" data-adm-act="app-open" data-id="' + esc(a.id) + '">Открыть анкету</button>' +
          (a.status !== 'accepted' ? '<button type="button" class="btn btn--soft btn--xs" data-adm-act="app-status" data-id="' + esc(a.id) + '" data-status="accepted">Принять</button>' : '') +
          (a.status !== 'declined' ? '<button type="button" class="btn btn--danger btn--xs" data-adm-act="app-status" data-id="' + esc(a.id) + '" data-status="declined">Отклонить</button>' : '') +
          '</div></div>';
      }).join('') + '</div>' + ADM.paginationHtml(r);
    };
    ADM.sections.applications = function (ws) {
      if (!ADM.data.loaded) { ws.innerHTML = ADM.loader(); return; }
      const all = ADM.data.apps || [];
      const counts = { all: all.length };
      STATUSES.forEach((x) => { counts[x] = all.filter((a) => a.status === x).length; });
      const chips = [['all', 'Все']].concat(STATUSES.map((x) => [x, B.appStatus[x].label])).map(([k, l]) => '<button type="button" class="chip' + (ui.status === k ? ' is-active' : '') + '" data-chip-key="status" data-chip-val="' + k + '">' + esc(l) + '<span class="chip__count">' + (counts[k] || 0) + '</span></button>').join('');
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Заявки на вступление</div><div class="adm__section-sub">Полные анкеты из 11 вопросов, согласие с правилами и статусы: «Новая» → «На рассмотрении» → «Принята» / «Отклонена». Игрок видит статус в личном кабинете и на странице «Вступление».</div></div><div class="adm__head-actions">' + ADM.headActions('applications') + '</div></div>' +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по нику, Discord, серверу…" value="' + esc(ui.q) + '" aria-label="Поиск заявок" autocomplete="off"></div>' +
          '<select data-list-select="sort" aria-label="Сортировка"><option value="new"' + (ui.sort === 'new' ? ' selected' : '') + '>Сначала новые</option><option value="old"' + (ui.sort === 'old' ? ' selected' : '') + '>Сначала старые</option><option value="nick"' + (ui.sort === 'nick' ? ' selected' : '') + '>По нику (А–Я)</option></select></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Фильтр по статусу">' + chips + '</div><div id="adm-apps-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
  }
  async function changeAppStatus(id, newStatus, btn, statusEl) {
    const app = (ADM.data.apps || []).find((a) => String(a.id) === String(id));
    if (!app) { B.toast('Заявка не найдена', 'error'); return false; }
    if (!B.appStatus[newStatus]) return false;
    const prev = app.status;
    if (prev === newStatus) { if (statusEl) { statusEl.textContent = 'Статус не изменился.'; statusEl.className = 'status-line'; } return true; }
    btnBusy(btn, true, 'Сохраняем...');
    try {
      if (!ADM.state.preview) {
        if (!s.supabase) throw new Error('Supabase недоступен');
        const { error } = await s.supabase.from('epsilon_applications').update({ status: newStatus }).eq('id', id);
        if (error) throw error;
      }
      app.status = newStatus;
      await ADM.log(ADM.journalEntry('application.status', 'Заявка: ' + (app.nick || id), { status: prev }, { status: newStatus }));
      B.toast('Статус заявки: ' + B.appStatus[newStatus].label, 'success');
      if (newStatus === 'accepted') setTimeout(() => B.toast('Заявка принята. Добавьте игрока в состав клана в разделе «Участники».', 'info'), 2400);
      btnBusy(btn, false);
      return true;
    } catch (err) {
      const msg = ADM.errText(err);
      if (statusEl) { statusEl.textContent = msg; statusEl.className = 'status-line is-error'; }
      B.toast('Не удалось обновить статус: ' + msg, 'error');
      btnBusy(btn, false);
      return false;
    }
  }
  ADM.open.app = function (id) {
    const a = (ADM.data.apps || []).find((x) => String(x.id) === String(id));
    if (!a) { B.toast('Заявка не найдена', 'error'); return; }
    const answers = [
      ['1. Игровой ник', a.nick], ['2. Возраст', a.age], ['3. Сервер / проект', a.server], ['4. PvP-навыки', a.pvp ? a.pvp + ' / 10' : ''],
      ['5. Время в игре', a.time], ['6. Discord', a.discord], ['7. Почему хочет вступить', a.why], ['8. Командная работа', a.team],
      ['9. Что нужно знать о себе', a.info], ['10. Рекомендации из клана', a.friends], ['11. Поведение при конфликте', a.conflict]
    ];
    const body = '<div class="comp-detail__grid" style="margin-top:0;">' +
      '<div class="comp-detail__fact"><span>Статус</span><b>' + B.statusBadge(a.status) + '</b></div>' +
      '<div class="comp-detail__fact"><span>Дата отправки</span><b>' + esc(fmtDateTime(a.created_at)) + '</b></div>' +
      '<div class="comp-detail__fact"><span>Согласие с правилами</span><b>' + (a.consent ? 'Да' : 'Нет') + '</b></div></div>' +
      '<div class="app-answers">' + answers.map(([k, v]) => '<div class="app-answers__row"><span>' + esc(k) + '</span><b>' + esc(v === null || v === undefined || v === '' ? '—' : v) + '</b></div>').join('') + '</div>' +
      '<div class="adm-note" style="margin-top:12px;">ID заявки: <span class="code">' + esc(a.id) + '</span>' + (a.user_id ? ' · ID аккаунта: <span class="code">' + esc(a.user_id) + '</span>' : ' · заявка без привязки к аккаунту') + '</div>' +
      '<div class="status-line" id="adm-app-status" role="status" aria-live="polite"></div>';
    const m = B.openModal({
      title: 'Заявка · ' + (a.nick || 'без ника'), subtitle: 'Полная анкета на вступление в клан BLEACH', size: 'lg', body: body,
      footer: '<button type="button" class="btn btn--danger btn--small" id="adm-app-del" style="margin-right:auto;">Удалить заявку</button>' +
        '<select id="adm-app-select" class="adm-inline-select" aria-label="Статус заявки">' + STATUSES.map((x) => '<option value="' + x + '"' + ((a.status || 'new') === x ? ' selected' : '') + '>' + esc(B.appStatus[x].label) + '</option>').join('') + '</select>' +
        '<button type="button" class="btn btn--primary" id="adm-app-save">Сохранить статус</button>'
    });
    const line = m.el.querySelector('#adm-app-status');
    const saveBtn = m.el.querySelector('#adm-app-save');
    saveBtn.addEventListener('click', async () => {
      const ok = await changeAppStatus(a.id, m.el.querySelector('#adm-app-select').value, saveBtn, line);
      if (ok) { m.close(); if (ADM.state.section === 'applications' && ADM.listFn) ADM.renderCurrent(); }
    });
    const delBtn = m.el.querySelector('#adm-app-del');
    delBtn.addEventListener('click', async () => {
      const ok = await B.confirmDialog({ title: 'Удалить заявку?', text: 'Заявка игрока ' + (a.nick || '') + ' будет удалена без возможности восстановления.', confirmText: 'Удалить' });
      if (!ok) return;
      btnBusy(delBtn, true, 'Удаляем...');
      try {
        if (!ADM.state.preview) {
          if (!s.supabase) throw new Error('Supabase недоступен');
          const { error } = await s.supabase.from('epsilon_applications').delete().eq('id', a.id);
          if (error) throw error;
        }
        ADM.data.apps = ADM.data.apps.filter((x) => String(x.id) !== String(a.id));
        await ADM.log(ADM.journalEntry('application.delete', 'Заявка: ' + (a.nick || a.id), { nick: a.nick, status: a.status }, null));
        B.toast('Заявка удалена', 'success');
        m.close();
        ADM.renderCurrent();
      } catch (err) {
        const msg = ADM.errText(err);
        line.textContent = msg; line.className = 'status-line is-error';
        B.toast('Не удалось удалить: ' + msg, 'error');
        btnBusy(delBtn, false);
      }
    });
  };
  ADM.actions['app-open'] = (el) => ADM.open.app(el.getAttribute('data-id'));
  ADM.actions['app-status'] = async (el) => {
    const ok = await changeAppStatus(el.getAttribute('data-id'), el.getAttribute('data-status'), el, null);
    if (ok) ADM.renderCurrent();
  };
  appsInit();
})();
