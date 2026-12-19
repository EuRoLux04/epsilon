/* ============================================================
   BLEACH — панель управления (v8), часть 3:
   «Контент»: новости (CRUD, черновики, обложки, предпросмотр)
   и соревнования (CRUD, участники, призы, результаты, победители).
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  const ADM = window.__bleachAdmin;
  if (!B || !ADM) return;
  const esc = ADM.h.esc, fmtDate = ADM.h.fmtDate, fmtDateTime = ADM.h.fmtDateTime;
  const s = B.s;

  function sectionHead(title, sub, sec) {
    return '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">' + esc(title) + '</div><div class="adm__section-sub">' + esc(sub) + '</div></div><div class="adm__head-actions">' + ADM.headActions(sec) + '</div></div>';
  }

  /* ============================================================
     НОВОСТИ
     ============================================================ */
  function newsInit() {
    const ui = ADM.uiFor('news', { q: '', type: 'all', status: 'all', sort: 'new', page: 1, per: 8 });
    ui.per = 8;
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = s.db.news.slice();
      if (ui.type !== 'all') list = list.filter((n) => n.type === ui.type);
      if (ui.status !== 'all') list = list.filter((n) => (n.status === 'draft' ? 'draft' : 'published') === ui.status);
      if (q) list = list.filter((n) => String(n.title || '').toLowerCase().includes(q) || String(n.text || '').toLowerCase().includes(q));
      if (ui.sort === 'old') list.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      else if (ui.sort === 'title') list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'ru'));
      else list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      return list;
    };
    const renderList = () => {
      const box = document.getElementById('adm-news-list');
      if (!box) return;
      const all = s.db.news;
      if (!all.length) { box.innerHTML = ADM.empty('Новостей пока нет', 'Нажмите «Новая новость», чтобы создать первую публикацию или черновик.'); return; }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другую категорию.'); return; }
      box.innerHTML = '<div class="adm-list">' + r.slice.map((n) => {
        const img = B.safeImage(n.image);
        const draft = n.status === 'draft';
        const cat = B.NEWS_CATEGORIES[n.type] || B.NEWS_CATEGORIES.announcement;
        return '<div class="adm-row">' +
          (img ? '<span class="adm-row__avatar" style="position:relative;overflow:hidden;"><img src="' + esc(img) + '" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" onerror="this.remove()"></span>'
            : '<span class="adm-row__avatar adm-row__avatar--letter">' + ADM.ic('news') + '</span>') +
          '<div class="adm-row__main"><div class="adm-row__title">' + esc(n.title) + '</div>' +
          '<div class="adm-row__meta"><span class="' + cat.cls + '" style="margin-right:6px;">' + esc(cat.label) + '</span>' + esc(fmtDate(n.date)) + ' · ' +
          (draft ? '<span class="text-warn">Черновик</span>' : '<span class="text-ok">Опубликовано</span>') +
          (n.updatedAt ? ' · изменено ' + esc(fmtDateTime(n.updatedAt)) : '') + '</div></div>' +
          '<div class="adm-row__actions">' +
          '<button type="button" class="btn btn--ghost btn--xs" data-adm-act="news-preview" data-id="' + esc(n.id) + '">Предпросмотр</button>' +
          '<button type="button" class="btn btn--ghost btn--xs" data-adm-act="news-edit" data-id="' + esc(n.id) + '">Изменить</button>' +
          '<button type="button" class="btn btn--soft btn--xs" data-adm-act="' + (draft ? 'news-publish' : 'news-unpublish') + '" data-id="' + esc(n.id) + '">' + (draft ? 'Опубликовать' : 'В черновик') + '</button>' +
          '<button type="button" class="btn btn--danger btn--xs" data-adm-act="news-delete" data-id="' + esc(n.id) + '">Удалить</button>' +
          '</div></div>';
      }).join('') + '</div>' + ADM.paginationHtml(r);
    };
    ADM.sections.news = function (ws) {
      const all = s.db.news;
      const counts = { all: all.length, published: all.filter((n) => n.status !== 'draft').length, draft: all.filter((n) => n.status === 'draft').length };
      const chips = [['all', 'Все'], ['published', 'Опубликованные'], ['draft', 'Черновики']].map(([k, l]) =>
        '<button type="button" class="chip' + (ui.status === k ? ' is-active' : '') + '" data-chip-key="status" data-chip-val="' + k + '">' + l + '<span class="chip__count">' + counts[k] + '</span></button>').join('');
      ws.innerHTML = sectionHead('Новости', 'Публикации с категориями, обложками и черновиками. Черновики не видны посетителям сайта до публикации.', 'news') +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по заголовку или тексту…" value="' + esc(ui.q) + '" aria-label="Поиск новостей" autocomplete="off"></div>' +
          '<select data-list-select="type" aria-label="Категория"><option value="all"' + (ui.type === 'all' ? ' selected' : '') + '>Все категории</option>' +
          Object.keys(B.NEWS_CATEGORIES).map((k) => '<option value="' + k + '"' + (ui.type === k ? ' selected' : '') + '>' + esc(B.NEWS_CATEGORIES[k].label) + '</option>').join('') + '</select>' +
          '<select data-list-select="sort" aria-label="Сортировка"><option value="new"' + (ui.sort === 'new' ? ' selected' : '') + '>Сначала новые</option><option value="old"' + (ui.sort === 'old' ? ' selected' : '') + '>Сначала старые</option><option value="title"' + (ui.sort === 'title' ? ' selected' : '') + '>По заголовку (А–Я)</option></select></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Фильтр по статусу публикации">' + chips + '</div>' +
          '<div id="adm-news-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
  }
  ADM.open.news = function (id) {
    const editing = id ? s.db.news.find((n) => String(n.id) === String(id)) : null;
    if (id && !editing) { B.toast('Новость не найдена', 'error'); return; }
    const n0 = editing || { title: '', type: 'event', date: B.todayISO(), status: 'draft', image: '', text: '' };
    const body =
      ADM.field('Заголовок *', '<input name="title" type="text" maxlength="140" required placeholder="Например, Итоги турнира BLEACH" value="' + esc(n0.title) + '">') +
      '<div class="adm-form__row adm-form__row--3">' +
      ADM.field('Категория', '<select name="type">' + Object.keys(B.NEWS_CATEGORIES).map((k) => '<option value="' + k + '"' + (n0.type === k ? ' selected' : '') + '>' + esc(B.NEWS_CATEGORIES[k].label) + '</option>').join('') + '</select>') +
      ADM.field('Дата публикации', '<input name="date" type="date" value="' + esc(n0.date || '') + '">') +
      ADM.field('Статус', '<select name="status"><option value="draft"' + (n0.status === 'draft' ? ' selected' : '') + '>Черновик</option><option value="published"' + (n0.status !== 'draft' ? ' selected' : '') + '>Опубликовано</option></select>') +
      '</div>' +
      ADM.field('Обложка (ссылка на изображение)', '<input name="image" type="url" maxlength="500" placeholder="https://… или assets/og-image.png" value="' + esc(n0.image || '') + '">', 'Необязательно. Поддерживаются ссылки http(s):// и файлы в assets/.') +
      ADM.field('Текст новости *', '<textarea name="text" rows="10" maxlength="8000" required placeholder="Полный текст публикации…">' + esc(n0.text || '') + '</textarea>');
    ADM.modalForm({
      title: editing ? 'Новость · ' + editing.title : 'Новая новость',
      subtitle: editing ? 'Редактирование публикации' : 'Создание публикации или черновика',
      size: 'lg', body: body, submitText: editing ? 'Сохранить изменения' : 'Создать новость',
      onSubmit: async ({ form }) => {
        const title = ADM.formVal(form, 'title');
        const text = ADM.formVal(form, 'text');
        const image = ADM.formVal(form, 'image');
        const type = B.NEWS_CATEGORIES[ADM.formVal(form, 'type')] ? ADM.formVal(form, 'type') : 'announcement';
        const status = ADM.formVal(form, 'status') === 'published' ? 'published' : 'draft';
        const date = ADM.formVal(form, 'date') || B.todayISO();
        if (title.length < 3) throw new Error('Заголовок должен быть не короче 3 символов.');
        if (text.length < 10) throw new Error('Текст новости должен быть не короче 10 символов.');
        if (image && !B.safeImage(image)) throw new Error('Ссылка на обложку должна начинаться с http(s):// или указывать на файл в assets/.');
        const now = new Date().toISOString();
        const entry = { title: title, type: type, date: date, status: status, image: image, text: text, updatedAt: now };
        const prev = editing ? { title: editing.title, type: editing.type, date: editing.date, status: editing.status, image: editing.image } : null;
        let action = editing ? 'news.update' : 'news.create';
        if (editing && prev.status !== status) action = status === 'published' ? 'news.publish' : 'news.unpublish';
        await ADM.mutate((db) => {
          if (editing) { const i = db.news.findIndex((n) => n.id === editing.id); if (i !== -1) db.news[i] = Object.assign({}, db.news[i], entry); }
          else db.news.unshift(Object.assign({ id: B.uid('n') }, entry));
        }, ADM.journalEntry(action, 'Новость: ' + title, prev, { title: title, status: status, type: type, date: date }));
        B.toast(editing ? 'Новость сохранена' : (status === 'published' ? 'Новость опубликована' : 'Черновик создан'), 'success');
        ADM.renderCurrent();
      }
    });
  };
  ADM.open.newsPreview = function (id) {
    const n = s.db.news.find((x) => String(x.id) === String(id));
    if (!n) { B.toast('Новость не найдена', 'error'); return; }
    const img = B.safeImage(n.image);
    const paras = String(n.text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    const body = '<div class="notice notice--info" style="margin-bottom:14px;">Предпросмотр на странице сайта. ' + (n.status === 'draft' ? 'Это <b>черновик</b> — посетители его не видят.' : 'Новость опубликована и видна посетителям.') + '</div>' +
      '<div class="preview-frame">' +
      (img ? '<img class="news-card__image" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
      '<div class="news-card__meta">' + B.newsBadge(n.type) + '<span>' + esc(fmtDate(n.date)) + '</span></div>' +
      '<h2>' + esc(n.title) + '</h2>' +
      (paras.length ? paras.map((p) => '<p class="card__text" style="font-size:15px;line-height:1.8;white-space:pre-line;margin-bottom:12px;">' + esc(p) + '</p>').join('') : '<p class="card__text">Текст новости пока не заполнен.</p>') +
      '</div>';
    B.openModal({
      title: 'Предпросмотр новости', subtitle: n.title, size: 'lg', body: body,
      footer: '<button type="button" class="btn btn--ghost" data-modal-close>Закрыть</button><a class="btn btn--primary" href="news.html?id=' + encodeURIComponent(n.id) + '" target="_blank" rel="noopener">Открыть на сайте</a>'
    });
  };
  async function setNewsStatus(id, status, btn) {
    const n = s.db.news.find((x) => String(x.id) === String(id));
    if (!n) return;
    const prev = n.status || 'published';
    if (prev === status) return;
    ADM.btnBusy(btn, true, 'Сохраняем...');
    try {
      await ADM.mutate((db) => { const i = db.news.findIndex((x) => x.id === n.id); if (i !== -1) { db.news[i].status = status; db.news[i].updatedAt = new Date().toISOString(); } },
        ADM.journalEntry(status === 'published' ? 'news.publish' : 'news.unpublish', 'Новость: ' + n.title, { status: prev }, { status: status }));
      B.toast(status === 'published' ? 'Новость опубликована' : 'Новость перемещена в черновики', 'success');
      ADM.renderCurrent();
    } catch (err) { B.toast('Не удалось сохранить: ' + ADM.errText(err), 'error'); ADM.btnBusy(btn, false); }
  }
  ADM.actions['new-news'] = () => ADM.open.news();
  ADM.actions['news-edit'] = (el) => ADM.open.news(el.getAttribute('data-id'));
  ADM.actions['news-preview'] = (el) => ADM.open.newsPreview(el.getAttribute('data-id'));
  ADM.actions['news-publish'] = (el) => setNewsStatus(el.getAttribute('data-id'), 'published', el);
  ADM.actions['news-unpublish'] = (el) => setNewsStatus(el.getAttribute('data-id'), 'draft', el);
  ADM.actions['news-delete'] = async (el) => {
    const n = s.db.news.find((x) => String(x.id) === String(el.getAttribute('data-id')));
    if (!n) return;
    const ok = await B.confirmDialog({ title: 'Удалить новость?', text: 'Публикация «' + n.title + '» будет удалена без возможности восстановления.', confirmText: 'Удалить' });
    if (!ok) return;
    ADM.btnBusy(el, true, 'Удаляем...');
    try {
      await ADM.mutate((db) => { db.news = db.news.filter((x) => x.id !== n.id); }, ADM.journalEntry('news.delete', 'Новость: ' + n.title, { title: n.title, status: n.status, date: n.date }, null));
      B.toast('Новость удалена', 'success');
      ADM.renderCurrent();
    } catch (err) { B.toast('Не удалось удалить: ' + ADM.errText(err), 'error'); ADM.btnBusy(el, false); }
  };
  newsInit();

  /* ============================================================
     СОРЕВНОВАНИЯ
     ============================================================ */
  function compInit() {
    const ui = ADM.uiFor('competitions', { q: '', status: 'all', sort: 'new', page: 1, per: 8 });
    ui.per = 8;
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = s.db.competitions.slice();
      if (ui.status !== 'all') list = list.filter((c) => c.status === ui.status);
      if (q) list = list.filter((c) => String(c.name || '').toLowerCase().includes(q) || String(c.description || '').toLowerCase().includes(q) || String(c.result || '').toLowerCase().includes(q));
      if (ui.sort === 'old') list.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      else if (ui.sort === 'name') list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru'));
      else list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      return list;
    };
    const renderList = () => {
      const box = document.getElementById('adm-comp-list');
      if (!box) return;
      const all = s.db.competitions;
      if (!all.length) { box.innerHTML = ADM.empty('Соревнований пока нет', 'Нажмите «Новое соревнование», чтобы добавить турнир, призы и итоги.'); return; }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другой статус.'); return; }
      box.innerHTML = '<div class="adm-list">' + r.slice.map((c) => {
        const st = ADM.compStatus(c.status);
        const img = B.safeImage(c.image);
        return '<div class="adm-row">' +
          (img ? '<span class="adm-row__avatar" style="position:relative;overflow:hidden;"><img src="' + esc(img) + '" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" onerror="this.remove()"></span>'
            : '<span class="adm-row__avatar adm-row__avatar--letter">' + ADM.ic('trophy') + '</span>') +
          '<div class="adm-row__main"><div class="adm-row__title">' + esc(c.name) + ' <span class="' + st.cls + '" style="margin-left:4px;">' + esc(st.label) + '</span></div>' +
          '<div class="adm-row__meta">' + (c.date ? esc(fmtDate(c.date)) + ' · ' : '') + 'Приз: ' + esc(c.prize || '—') + ' · участников: ' + ((c.participants || []).length) + ' · победителей: ' + ((c.winners || []).length) + '</div>' +
          (c.result ? '<div class="adm-row__meta">Результат: ' + esc(c.result) + '</div>' : '') + '</div>' +
          '<div class="adm-row__actions">' +
          '<a class="btn btn--ghost btn--xs" href="competition.html?id=' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener">На сайте</a>' +
          '<button type="button" class="btn btn--ghost btn--xs" data-adm-act="comp-edit" data-id="' + esc(c.id) + '">Изменить</button>' +
          '<button type="button" class="btn btn--danger btn--xs" data-adm-act="comp-delete" data-id="' + esc(c.id) + '">Удалить</button>' +
          '</div></div>';
      }).join('') + '</div>' + ADM.paginationHtml(r);
    };
    ADM.sections.competitions = function (ws) {
      const all = s.db.competitions;
      const counts = { all: all.length, current: 0, pending: 0, done: 0 };
      all.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
      const chips = [['all', 'Все']].concat(Object.keys(ADM.COMP_STATUS).map((k) => [k, ADM.COMP_STATUS[k].label])).map(([k, l]) =>
        '<button type="button" class="chip' + (ui.status === k ? ' is-active' : '') + '" data-chip-key="status" data-chip-val="' + k + '">' + esc(l) + '<span class="chip__count">' + (counts[k] || 0) + '</span></button>').join('');
      ws.innerHTML = sectionHead('Соревнования', 'Турниры и ивенты клана: статус, дата, призы, участники, результаты и победители. Каждое соревнование имеет отдельную страницу на сайте.', 'competitions') +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по названию, описанию, результату…" value="' + esc(ui.q) + '" aria-label="Поиск соревнований" autocomplete="off"></div>' +
          '<select data-list-select="sort" aria-label="Сортировка"><option value="new"' + (ui.sort === 'new' ? ' selected' : '') + '>Сначала новые по дате</option><option value="old"' + (ui.sort === 'old' ? ' selected' : '') + '>Сначала старые по дате</option><option value="name"' + (ui.sort === 'name' ? ' selected' : '') + '>По названию (А–Я)</option></select></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Фильтр по статусу соревнования">' + chips + '</div>' +
          '<div id="adm-comp-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
  }
  ADM.open.competition = function (id) {
    const editing = id ? s.db.competitions.find((c) => String(c.id) === String(id)) : null;
    if (id && !editing) { B.toast('Соревнование не найдено', 'error'); return; }
    const c0 = editing || { name: '', status: 'pending', date: B.todayISO(), place: null, prize: '', result: '', image: '', description: '', participants: [], winners: [], prizes: [] };
    const body =
      ADM.field('Название *', '<input name="name" type="text" maxlength="120" required placeholder="Например, Турнир BLEACH" value="' + esc(c0.name) + '">') +
      '<div class="adm-form__row adm-form__row--3">' +
      ADM.field('Статус', '<select name="status">' + Object.keys(ADM.COMP_STATUS).map((k) => '<option value="' + k + '"' + (c0.status === k ? ' selected' : '') + '>' + esc(ADM.COMP_STATUS[k].label) + '</option>').join('') + '</select>') +
      ADM.field('Дата', '<input name="date" type="date" value="' + esc(c0.date || '') + '">') +
      ADM.field('Занятое место (необязательно)', '<input name="place" type="number" min="1" max="999" step="1" placeholder="Например, 1" value="' + esc(c0.place === null || c0.place === undefined ? '' : c0.place) + '">') +
      '</div>' +
      '<div class="adm-form__row">' +
      ADM.field('Главный приз', '<input name="prize" type="text" maxlength="200" placeholder="Например, 5 000 000 монет" value="' + esc(c0.prize || '') + '">') +
      ADM.field('Результат / итог', '<input name="result" type="text" maxlength="200" placeholder="Например, победа BLEACH" value="' + esc(c0.result || '') + '">', 'Для завершённых соревнований — итог, для активных — цель.') +
      '</div>' +
      ADM.field('Изображение (ссылка)', '<input name="image" type="url" maxlength="500" placeholder="https://… или assets/og-image.png" value="' + esc(c0.image || '') + '">', 'Необязательно. Ссылки http(s):// или файлы в assets/.') +
      ADM.field('Описание и правила', '<textarea name="description" rows="4" maxlength="3000" placeholder="Формат проведения, правила, дата и время…">' + esc(c0.description || '') + '</textarea>') +
      '<div><div class="adm-panel__title" style="margin-bottom:6px;">Призы по местам</div>' + ADM.repeatBlock('prizes', ADM.REPEATS.prizes, c0.prizes) + '</div>' +
      '<div><div class="adm-panel__title" style="margin-bottom:6px;">Участники</div>' + ADM.repeatBlock('participants', ADM.REPEATS.participants, c0.participants) + '</div>' +
      '<div><div class="adm-panel__title" style="margin-bottom:6px;">Победители</div>' + ADM.repeatBlock('winners', ADM.REPEATS.winners, c0.winners) + '</div>';
    ADM.modalForm({
      title: editing ? 'Соревнование · ' + editing.name : 'Новое соревнование',
      subtitle: 'Статус, даты, призы, участники, результаты и победители',
      size: 'lg', body: body, submitText: editing ? 'Сохранить изменения' : 'Создать соревнование',
      onSubmit: async ({ form }) => {
        const name = ADM.formVal(form, 'name');
        const image = ADM.formVal(form, 'image');
        if (name.length < 2) throw new Error('Название должно быть не короче 2 символов.');
        if (image && !B.safeImage(image)) throw new Error('Ссылка на изображение должна начинаться с http(s):// или указывать на файл в assets/.');
        const status = ADM.COMP_STATUS[ADM.formVal(form, 'status')] ? ADM.formVal(form, 'status') : 'pending';
        const placeRaw = ADM.formVal(form, 'place');
        const place = placeRaw === '' ? null : Math.max(1, Math.round(Number(placeRaw) || 1));
        const prizes = ADM.readRepeat(form, 'prizes', ADM.REPEATS.prizes).filter((p) => p.label).map((p) => ({ place: Math.max(1, p.place || 1), label: p.label })).sort((a, b) => a.place - b.place);
        const participants = ADM.readRepeat(form, 'participants', ADM.REPEATS.participants).filter((p) => p.nick).map((p) => ({ nick: p.nick, place: p.place ? Math.max(1, p.place) : null, prize: p.prize || '', note: p.note || '' }));
        const winners = ADM.readRepeat(form, 'winners', ADM.REPEATS.winners).filter((w) => w.nick).map((w) => ({ place: Math.max(1, w.place || 1), nick: w.nick, prize: w.prize || '' })).sort((a, b) => a.place - b.place);
        const entry = {
          name: name, status: status, date: ADM.formVal(form, 'date'), place: place, prize: ADM.formVal(form, 'prize'),
          result: ADM.formVal(form, 'result'), image: image, description: ADM.formVal(form, 'description'),
          prizes: prizes, participants: participants, winners: winners
        };
        const prev = editing ? { name: editing.name, status: editing.status, date: editing.date, prize: editing.prize, result: editing.result, participants: (editing.participants || []).length, winners: (editing.winners || []).length } : null;
        await ADM.mutate((db) => {
          if (editing) { const i = db.competitions.findIndex((c) => c.id === editing.id); if (i !== -1) db.competitions[i] = Object.assign({}, db.competitions[i], entry); }
          else db.competitions.unshift(Object.assign({ id: B.uid('c'), createdAt: B.todayISO() }, entry));
        }, ADM.journalEntry(editing ? 'competition.update' : 'competition.create', 'Соревнование: ' + name, prev, { name: name, status: status, date: entry.date, prize: entry.prize, result: entry.result }));
        B.toast(editing ? 'Соревнование сохранено' : 'Соревнование создано', 'success');
        ADM.renderCurrent();
      }
    });
  };
  ADM.actions['new-competition'] = () => ADM.open.competition();
  ADM.actions['comp-edit'] = (el) => ADM.open.competition(el.getAttribute('data-id'));
  ADM.actions['comp-delete'] = async (el) => {
    const c = s.db.competitions.find((x) => String(x.id) === String(el.getAttribute('data-id')));
    if (!c) return;
    const ok = await B.confirmDialog({ title: 'Удалить соревнование?', text: 'Соревнование «' + c.name + '» и его страница на сайте будут удалены. Участники и призы сохранятся только в журнале действий.', confirmText: 'Удалить' });
    if (!ok) return;
    ADM.btnBusy(el, true, 'Удаляем...');
    try {
      await ADM.mutate((db) => { db.competitions = db.competitions.filter((x) => x.id !== c.id); }, ADM.journalEntry('competition.delete', 'Соревнование: ' + c.name, { name: c.name, status: c.status, date: c.date }, null));
      B.toast('Соревнование удалено', 'success');
      ADM.renderCurrent();
    } catch (err) { B.toast('Не удалось удалить: ' + ADM.errText(err), 'error'); ADM.btnBusy(el, false); }
  };
  compInit();
})();
