/* ============================================================
   BLEACH — панель управления (v8), часть 4:
   «Дополнительно»: достижения, история клана, вайпы,
   дипломатия (союзники / нейтралитет / враги), доска почёта.
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  const ADM = window.__bleachAdmin;
  if (!B || !ADM) return;
  const esc = ADM.h.esc, fmt = ADM.h.fmt, fmtDate = ADM.h.fmtDate;
  const s = B.s;

  const TABS = [
    { key: 'achievements', label: 'Достижения', dbKey: 'achievements', icon: 'sparkles' },
    { key: 'history', label: 'История клана', dbKey: 'history', icon: 'clock' },
    { key: 'wipes', label: 'Вайпы', dbKey: 'wipes', icon: 'refresh' },
    { key: 'diplomacy', label: 'Дипломатия', dbKey: 'diplomacy', icon: 'shield' },
    { key: 'honor', label: 'Доска почёта', dbKey: 'honor', icon: 'trophy' }
  ];
  const TAB = {};
  TABS.forEach((t) => { TAB[t.key] = t; });

  const DEFS = {
    achievements: {
      title: 'Достижения клана', sub: 'Награды и важные повороты в истории BLEACH.', addLabel: 'Добавить достижение', icon: 'sparkles',
      fields: [
        { k: 'name', label: 'Название *', type: 'text', max: 120, ph: 'Например, Топ-1 MagicWorld' },
        { k: 'date', label: 'Дата', type: 'date' },
        { k: 'description', label: 'Описание', type: 'textarea', max: 600, ph: 'Что это за достижение и чем оно важно для клана' }
      ],
      empty: () => ({ name: '', description: '', date: '' }),
      validate: (v) => { if (v.name.length < 2) throw new Error('Название должно быть не короче 2 символов.'); },
      meta: (r) => (r.date ? fmtDate(r.date) + ' · ' : '') + (r.description || 'Описание не добавлено'),
      summary: (r) => ({ name: r.name, date: r.date || '', description: r.description || '' })
    },
    history: {
      title: 'История клана', sub: 'Хронология роста: записи с уровнем, опытом и комментарием. Эти же записи строят график на странице «Статистика».', addLabel: 'Добавить запись', icon: 'clock',
      fields: [
        { k: 'date', label: 'Дата *', type: 'date' },
        { k: 'level', label: 'Уровень клана *', type: 'number', ph: 'Например, 53' },
        { k: 'exp', label: 'Опыт клана (XP) *', type: 'number', ph: 'Например, 26916' },
        { k: 'note', label: 'Комментарий / событие', type: 'text', max: 200, ph: 'Например, Победа в турнире BLEACH' }
      ],
      empty: () => ({ date: B.todayISO(), level: '', exp: '', note: '' }),
      validate: (v) => {
        if (!v.date) throw new Error('Укажите дату записи.');
        if (v.level === '' || !Number.isFinite(Number(v.level)) || Number(v.level) < 0) throw new Error('Уровень должен быть неотрицательным числом.');
        if (v.exp === '' || !Number.isFinite(Number(v.exp)) || Number(v.exp) < 0) throw new Error('Опыт должен быть неотрицательным числом.');
      },
      meta: (r) => 'Уровень ' + (r.level === null || r.level === undefined ? '—' : r.level) + ' · ' + fmt(r.exp) + ' XP' + (r.note ? ' · ' + r.note : ''),
      summary: (r) => ({ date: r.date || '', level: Number(r.level) || 0, exp: Number(r.exp) || 0, note: r.note || '' })
    },
    wipes: {
      title: 'Вайпы сервера', sub: 'Когда проходили вайпы и сколько участников осталось в клане.', addLabel: 'Добавить вайп', icon: 'refresh',
      fields: [
        { k: 'date', label: 'Дата вайпа *', type: 'date' },
        { k: 'reason', label: 'Причина *', type: 'text', max: 160, ph: 'Например, плановый вайп сервера' },
        { k: 'left', label: 'Осталось в клане', type: 'text', max: 80, ph: 'Например, 2 участника' }
      ],
      empty: () => ({ date: B.todayISO(), reason: '', left: '' }),
      validate: (v) => { if (!v.date) throw new Error('Укажите дату вайпа.'); if (v.reason.length < 2) throw new Error('Укажите причину вайпа.'); },
      meta: (r) => 'Осталось в клане: ' + (r.left || '—'),
      summary: (r) => ({ date: r.date || '', reason: r.reason || '', left: r.left || '' })
    },
    diplomacy: {
      title: 'Дипломатия', sub: 'Отношения с другими кланами: союзники, нейтралитет и враги.', addLabel: 'Добавить клан', icon: 'shield',
      fields: [
        { k: 'clan', label: 'Название клана *', type: 'text', max: 80, ph: 'Например, EPSILON' },
        { k: 'status', label: 'Статус отношений', type: 'select', options: Object.keys(B.DIPLOMACY_STATUS).map((k) => [k, B.DIPLOMACY_STATUS[k].label]) }
      ],
      empty: () => ({ clan: '', status: 'neutral' }),
      validate: (v) => { if (v.clan.length < 2) throw new Error('Название клана должно быть не короче 2 символов.'); if (!B.DIPLOMACY_STATUS[v.status]) throw new Error('Выберите статус отношений.'); },
      meta: (r) => B.DIPLOMACY_STATUS[r.status] ? B.DIPLOMACY_STATUS[r.status].label : 'Нейтралитет',
      summary: (r) => ({ clan: r.clan || '', status: r.status || 'neutral' })
    },
    honor: {
      title: 'Доска почёта', sub: 'Игроки, которых руководство отметило особо.', addLabel: 'Добавить запись', icon: 'trophy',
      fields: [
        { k: 'nick', label: 'Ник игрока *', type: 'text', max: 32, ph: 'Например, kv1nsi' },
        { k: 'text', label: 'За что отмечен *', type: 'textarea', max: 400, ph: 'Вклад в развитие клана' }
      ],
      empty: () => ({ nick: '', text: '' }),
      validate: (v) => { if (v.nick.length < 2) throw new Error('Укажите ник игрока.'); if (v.text.length < 2) throw new Error('Напишите, за что отмечен игрок.'); },
      meta: (r) => r.text || '',
      summary: (r) => ({ nick: r.nick || '', text: r.text || '' })
    }
  };

  function extraSort(kind, list) {
    const arr = list.slice();
    if (kind === 'diplomacy') arr.sort((a, b) => (B.DIPLOMACY_STATUS[a.status] ? B.DIPLOMACY_STATUS[a.status].order : 1) - (B.DIPLOMACY_STATUS[b.status] ? B.DIPLOMACY_STATUS[b.status].order : 1) || String(a.clan).localeCompare(String(b.clan), 'ru'));
    else if (kind === 'achievements' || kind === 'honor') arr.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.name || a.nick || '').localeCompare(String(b.name || b.nick || ''), 'ru'));
    else arr.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    return arr;
  }
  function extraRow(kind, r) {
    const def = DEFS[kind];
    const title = kind === 'achievements' ? r.name : kind === 'history' ? (r.note || 'Изменение статистики') : kind === 'wipes' ? r.reason : kind === 'diplomacy' ? r.clan : r.nick;
    const st = kind === 'diplomacy' && B.DIPLOMACY_STATUS[r.status] ? B.DIPLOMACY_STATUS[r.status] : null;
    const date = r.date ? '<span class="tag">' + esc(fmtDate(r.date)) + '</span>' : '';
    const avatar = kind === 'honor' ? ADM.rowAvatar(r.nick, true) : kind === 'diplomacy' ? '<span class="adm-row__avatar adm-row__avatar--letter">' + ADM.ic('shield') + '</span>' : '<span class="adm-row__avatar adm-row__avatar--letter">' + ADM.ic(def.icon) + '</span>';
    return '<div class="adm-row">' + avatar +
      '<div class="adm-row__main"><div class="adm-row__title">' + esc(title || 'Без названия') + (st ? ' <span class="' + st.cls + '" style="margin-left:4px;">' + esc(st.label) + '</span>' : '') + '</div>' +
      '<div class="adm-row__meta">' + date + (r.date ? ' ' : '') + esc(def.meta(r) || '—') + '</div></div>' +
      '<div class="adm-row__actions"><button type="button" class="btn btn--ghost btn--xs" data-adm-act="extra-edit" data-kind="' + kind + '" data-id="' + esc(r.id) + '">Изменить</button>' +
      '<button type="button" class="btn btn--danger btn--xs" data-adm-act="extra-delete" data-kind="' + kind + '" data-id="' + esc(r.id) + '">Удалить</button></div></div>';
  }

  const ui = ADM.uiFor('extras', { tab: 'achievements', q: '' });
  function currentTab() { return TAB[ui.tab] ? ui.tab : 'achievements'; }

  ADM.sections.extras = function (ws) {
    const kind = currentTab();
    const def = DEFS[kind], tab = TAB[kind];
    const all = s.db[tab.dbKey] || [];
    const q = String(ui.q || '').trim().toLowerCase();
    let list = extraSort(kind, all);
    if (q) list = list.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    const chips = TABS.map((t) => {
      const isActive = t.key === kind;
      const cnt = t.key === 'diplomacy'
        ? (s.db.diplomacy || []).filter((d) => d.status === 'ally').length + ' союз.'
        : (s.db[t.dbKey] || []).length;
      return '<button type="button" class="chip' + (isActive ? ' is-active' : '') + '" data-chip-key="tab" data-chip-val="' + t.key + '">' + esc(t.label) + '<span class="chip__count">' + esc(String(cnt)) + '</span></button>';
    }).join('');
    const body = (all.length
      ? (list.length ? '<div class="adm-list">' + list.map((r) => extraRow(kind, r)).join('') + '</div>' : ADM.empty('Ничего не найдено', 'Измените поисковый запрос.'))
      : ADM.empty('Раздел «' + def.title + '» пока пуст', 'Нажмите «' + def.addLabel + '», чтобы добавить первую запись.'));
    ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Дополнительно</div><div class="adm__section-sub">Материалы публичной страницы «Дополнительно». Все изменения сразу появляются на сайте и фиксируются в журнале действий.</div></div><div class="adm__head-actions"><button type="button" class="btn btn--primary btn--small" data-adm-act="extra-new" data-kind="' + kind + '">+ ' + esc(def.addLabel) + '</button></div></div>' +
      '<div class="chips" role="tablist" aria-label="Разделы дополнительных материалов">' + chips + '</div>' +
      ADM.panel(def.title, def.sub, '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по разделу «' + esc(def.title) + '»…" value="' + esc(ui.q || '') + '" aria-label="Поиск по записям раздела" autocomplete="off"></div></div><div id="adm-extras-list">' + body + '</div>');
    ADM.listFn = () => ADM.renderCurrent();
    ADM.pageFn = null;
  };

  ADM.open.extra = function (kind, id) {
    kind = TAB[kind] ? kind : currentTab();
    const tab = TAB[kind], def = DEFS[kind];
    const editing = id ? (s.db[tab.dbKey] || []).find((r) => String(r.id) === String(id)) : null;
    if (id && !editing) { B.toast('Запись не найдена', 'error'); return; }
    const r0 = editing ? Object.assign({}, editing) : def.empty();
    let body = '';
    def.fields.forEach((f) => {
      const val = r0[f.k] === null || r0[f.k] === undefined ? '' : r0[f.k];
      let control;
      if (f.type === 'textarea') control = '<textarea name="' + f.k + '" rows="4" maxlength="' + (f.max || 1000) + '" placeholder="' + esc(f.ph || '') + '">' + esc(val) + '</textarea>';
      else if (f.type === 'select') control = '<select name="' + f.k + '">' + f.options.map(([ok, ol]) => '<option value="' + ok + '"' + (val === ok ? ' selected' : '') + '>' + esc(ol) + '</option>').join('') + '</select>';
      else control = '<input name="' + f.k + '" type="' + f.type + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + ' placeholder="' + esc(f.ph || '') + '" value="' + esc(val) + '">';
      body += '<label class="adm-field"><span>' + esc(f.label) + '</span>' + control + '</label>';
    });
    ADM.modalForm({
      title: (editing ? 'Изменить: ' : 'Новая запись: ') + def.title,
      subtitle: editing ? 'Редактирование записи раздела «' + def.title + '»' : def.sub,
      size: 'md', body: body, submitText: editing ? 'Сохранить изменения' : 'Добавить',
      onSubmit: async ({ form }) => {
        const val = {};
        def.fields.forEach((f) => { val[f.k] = ADM.formVal(form, f.k); });
        def.validate(val);
        const prev = editing ? def.summary(editing) : null;
        const next = def.summary(val);
        const base = kind === 'achievements' ? 'achievement' : kind === 'history' ? 'history' : kind === 'wipes' ? 'wipe' : kind;
        await ADM.mutate((db) => {
          const arr = db[tab.dbKey];
          if (editing) { const i = arr.findIndex((r) => String(r.id) === String(editing.id)); if (i !== -1) arr[i] = Object.assign({}, arr[i], val); }
          else arr.push(Object.assign({ id: B.uid(kind === 'achievements' ? 'a' : kind === 'history' ? 'h' : kind === 'wipes' ? 'w' : kind === 'diplomacy' ? 'd' : 'ho') }, val));
        }, ADM.journalEntry(base + '.' + (editing ? 'update' : 'create'), def.title + ': ' + (next.name || next.title || next.note || next.reason || next.clan || next.nick || ''), prev, next));
        B.toast(editing ? 'Запись обновлена' : 'Запись добавлена', 'success');
        ADM.renderCurrent();
      }
    });
  };
  ADM.actions['extra-new'] = (el) => ADM.open.extra(el && el.getAttribute ? el.getAttribute('data-kind') || currentTab() : currentTab());
  ADM.actions['new-extra'] = () => ADM.open.extra(currentTab());
  ADM.actions['extra-edit'] = (el) => ADM.open.extra(el.getAttribute('data-kind'), el.getAttribute('data-id'));
  ADM.actions['extra-delete'] = async (el) => {
    const kind = el.getAttribute('data-kind'), id = el.getAttribute('data-id');
    const tab = TAB[kind], def = DEFS[kind];
    if (!tab) return;
    const r = (s.db[tab.dbKey] || []).find((x) => String(x.id) === String(id));
    if (!r) return;
    const st = def.summary(r);
    const title = st.name || st.title || st.note || st.reason || st.clan || st.nick || '';
    const ok = await B.confirmDialog({ title: 'Удалить запись?', text: 'Запись «' + title + '» из раздела «' + def.title + '» будет удалена с сайта без возможности восстановления.', confirmText: 'Удалить' });
    if (!ok) return;
    ADM.btnBusy(el, true, 'Удаляем...');
    try {
      const base = kind === 'achievements' ? 'achievement' : kind === 'history' ? 'history' : kind === 'wipes' ? 'wipe' : kind;
      await ADM.mutate((db) => { db[tab.dbKey] = db[tab.dbKey].filter((x) => String(x.id) !== String(id)); }, ADM.journalEntry(base + '.delete', def.title + ': ' + title, st, null));
      B.toast('Запись удалена', 'success');
      ADM.renderCurrent();
    } catch (err) { B.toast('Не удалось удалить: ' + ADM.errText(err), 'error'); ADM.btnBusy(el, false); }
  };

  /* Совместимость: быстрый вызов добавления записи из других разделов */
  ADM.open.history = function () { ADM.open.extra('history'); };
})();
