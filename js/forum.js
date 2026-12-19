/* ============================================================
   BLEACH — «Предложки» (форум идей, v8)
   Публичное чтение, публикация и ответы — только для
   подтверждённых и не заблокированных аккаунтов.
   Статусы меняет только руководство (роль из БД).
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  if (!B) return;
  const esc = B.esc;

  const CATEGORY_LABELS = { events: 'Ивенты', site: 'Сайт', clan: 'Клан', other: 'Другое' };
  const STATUS_LABELS = { new: 'Новая', review: 'На рассмотрении', accepted: 'Принята', declined: 'Отклонена', done: 'Реализована' };
  const STATUS_BADGES = { new: 'badge', review: 'badge badge--warn', accepted: 'badge badge--ok', declined: 'badge badge--danger', done: 'badge badge--ok' };

  function initSuggestions(root) {
    const view = { filter: 'all', suggestions: [], replies: new Map(), expanded: new Set(), loading: false, loaded: false, error: '' };
    const supa = B.s.supabase;
    const user = () => B.s.user;
    const canPost = () => B.canUseProtected();
    const staff = () => B.isStaff() && !B.isBlocked();

    const headHtml = () => B.pageHero({
      crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Предложки' }],
      eyebrow: 'Форум идей', title: 'Предложки',
      lead: 'Делитесь идеями для ивентов, сайта, клана и других улучшений. Предложения видят все участники, а руководство может менять статус и отвечать.'
    });

    const shellHtml = () => headHtml() + '<section class="section"><div class="container"><div class="forum-layout">' +
      '<aside class="forum-side">' +
      '<div class="card forum-compose" id="forum-compose"></div>' +
      '<div class="card forum-rules"><span class="eyebrow">Правила</span><ul class="forum-rules__list">' +
      '<li>Пишите по делу и без оскорблений.</li><li>Одна тема — одно предложение.</li><li>Проверьте, нет ли уже похожей темы.</li><li>Руководство отвечает статусом и комментариями в теме.</li>' +
      '</ul></div></aside>' +
      '<div class="forum-main">' +
      '<div class="section-head forum-head"><div><span class="eyebrow">Обсуждения</span><h2>Предложения участников</h2></div>' +
      '<button class="btn btn--ghost btn--small" type="button" id="suggestions-refresh">Обновить</button></div>' +
      '<div class="chips forum-filters" id="suggestion-filters" role="tablist" aria-label="Фильтр по категориям">' +
      [['all', 'Все'], ['events', 'Ивенты'], ['site', 'Сайт'], ['clan', 'Клан'], ['other', 'Другое']].map(([k, label]) =>
        '<button class="chip' + (view.filter === k ? ' is-active' : '') + '" type="button" data-suggestion-filter="' + k + '">' + esc(label) + '</button>').join('') +
      '</div>' +
      '<div class="status-line" id="suggestions-status" role="status" aria-live="polite"></div>' +
      '<div class="forum-list" id="suggestions-list"><div class="empty-state">Загрузка предложений...</div></div>' +
      '</div></div></div></section>';

    const renderCompose = () => {
      const el = root.querySelector('#forum-compose');
      if (!el) return;
      let inner = '<span class="eyebrow">Новая идея</span><h2 class="forum-compose__title">Предложить идею</h2>' +
        '<p class="card__text forum-compose__hint">Опишите предложение понятно: что сделать, зачем это клану и как это может работать.</p>';
      if (!user()) {
        inner += '<div class="forum-auth-cta" id="suggestion-auth-cta"><div class="notice">Чтобы написать предложение или ответить в теме, войдите в аккаунт BLEACH. Регистрация подтверждается кодом из письма.</div>' +
          '<a class="btn btn--primary forum-auth-cta__btn" href="auth.html?next=suggestions.html">Войти и предложить</a></div>';
      } else if (!B.isConfirmed()) {
        inner += '<div class="notice notice--warn"><strong>Подтвердите email.</strong><p style="margin-top:6px;">Публикация идей и ответы доступны только после подтверждения адреса.</p>' +
          '<div class="form-actions"><a class="btn btn--primary btn--small" href="auth.html?next=suggestions.html">Ввести код</a></div></div>';
      } else if (B.isBlocked()) {
        inner += '<div class="notice notice--danger"><strong>Аккаунт заблокирован.</strong><p style="margin-top:6px;">Публикация идей и ответы недоступны.</p></div>';
      } else {
        inner += '<form id="suggestion-form" class="forum-form" novalidate>' +
          '<div class="field"><label for="suggestion-title">Заголовок</label><input id="suggestion-title" type="text" maxlength="120" minlength="3" placeholder="Коротко: о чём идея?" required></div>' +
          '<div class="field"><label for="suggestion-category">Категория</label><select id="suggestion-category" required>' +
          '<option value="events">Ивенты</option><option value="site">Сайт</option><option value="clan">Клан</option><option value="other">Другое</option></select></div>' +
          '<div class="field"><label for="suggestion-body">Описание</label><textarea id="suggestion-body" maxlength="4000" minlength="5" rows="6" placeholder="Распишите предложение подробнее..." required></textarea></div>' +
          '<div class="form-actions"><button class="btn btn--primary" type="submit" id="suggestion-submit">Опубликовать</button></div>' +
          '<p class="form-note" id="suggestion-author-note">Публикация от имени: ' + esc(B.nick()) + '</p>' +
          '<div class="status-line" id="suggestion-form-status" role="status" aria-live="polite"></div></form>';
      }
      el.innerHTML = inner;
      const form = el.querySelector('#suggestion-form');
      if (form) form.addEventListener('submit', onSubmitSuggestion);
    };

    const renderList = () => {
      const listEl = root.querySelector('#suggestions-list');
      if (!listEl) return;
      if (view.loading && !view.loaded) { listEl.innerHTML = B.skeletonBlock(180); return; }
      if (view.error) { listEl.innerHTML = '<div class="empty-state"><strong>Не удалось загрузить предложки</strong>' + esc(view.error) + '</div>'; return; }
      const filtered = view.suggestions.filter((s) => view.filter === 'all' || s.category === view.filter);
      if (!filtered.length) {
        listEl.innerHTML = '<div class="empty-state">' + (view.suggestions.length
          ? 'В этой категории пока нет предложений.'
          : 'Пока нет предложений. Станьте первым, кто предложит идею для клана!') + '</div>';
        return;
      }
      const me = user();
      const isStaff = staff();
      const canWrite = canPost();
      listEl.innerHTML = filtered.map((s) => {
        const replies = view.replies.get(s.id) || [];
        const isOpen = view.expanded.has(s.id);
        const canDelete = isStaff || (me && s.author_id === me.id);
        const status = STATUS_LABELS[s.status] ? s.status : 'new';
        const category = CATEGORY_LABELS[s.category] ? s.category : 'other';
        const repliesHtml = replies.map((r) => {
          const canDeleteReply = isStaff || (me && r.author_id === me.id);
          return '<div class="forum-reply" data-reply-id="' + esc(r.id) + '">' +
            '<div class="forum-reply__head"><span><span class="forum-reply__nick">' + esc(r.author_nick || 'Игрок') + '</span> · ' + esc(B.fmtDateTime(r.created_at)) + '</span>' +
            (canDeleteReply ? '<button class="btn btn--danger btn--small" type="button" data-reply-delete="' + esc(r.id) + '">Удалить</button>' : '') +
            '</div><div class="forum-reply__body">' + esc(r.body || '') + '</div></div>';
        }).join('');
        const replyForm = canWrite
          ? '<form class="forum-reply-form" data-reply-form="' + esc(s.id) + '">' +
            '<textarea class="forum-reply-input" data-reply-input="' + esc(s.id) + '" rows="2" maxlength="2000" placeholder="Написать ответ..." required></textarea>' +
            '<div><button class="btn btn--primary btn--small" type="submit">Ответить</button></div></form>'
          : (!me ? '<p class="forum-reply-login">Чтобы ответить, <a href="auth.html?next=suggestions.html">войдите в аккаунт</a>.</p>'
            : '<p class="forum-reply-login">Ответы доступны только подтверждённым и не заблокированным участникам.</p>');
        const staffControls = isStaff
          ? '<select class="forum-status-select" data-suggestion-status="' + esc(s.id) + '" aria-label="Статус предложения">' +
            Object.keys(STATUS_LABELS).map((k) => '<option value="' + k + '"' + (k === status ? ' selected' : '') + '>' + esc(STATUS_LABELS[k]) + '</option>').join('') +
            '</select><button class="btn btn--ghost btn--small" type="button" data-suggestion-save-status="' + esc(s.id) + '">Сохранить статус</button>'
          : '';
        const deleteBtn = canDelete ? '<button class="btn btn--danger btn--small" type="button" data-suggestion-delete="' + esc(s.id) + '">Удалить</button>' : '';
        return '<article class="card forum-item" data-id="' + esc(s.id) + '" data-category="' + category + '" data-status="' + status + '">' +
          '<div class="forum-item__head"><div class="forum-item__author">' +
          B.avatarHtml(s.author_nick, 'forum-avatar', 48) +
          '<div><div class="forum-item__nick">' + esc(s.author_nick || 'Игрок') + '</div>' +
          '<div class="forum-item__meta"><span>' + esc(B.fmtDateTime(s.created_at)) + '</span><span>·</span><span>' + esc(CATEGORY_LABELS[category]) + '</span></div></div></div>' +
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

    const setStatus = (msg, type) => {
      const el = root.querySelector('#suggestions-status');
      if (!el) return;
      el.textContent = msg || '';
      el.className = 'status-line' + (type ? ' is-' + type : '');
    };

    const loadForum = async (opts) => {
      opts = opts || {};
      if (!supa) {
        view.error = 'Supabase недоступен — проверьте подключение и обновите страницу.';
        renderList();
        return;
      }
      if (view.loading) return;
      view.loading = true;
      view.error = '';
      if (!opts.silent) setStatus('Загрузка предложений...', '');
      try {
        const data = await B.loadSuggestions();
        view.suggestions = data.suggestions;
        view.replies = new Map();
        data.replies.forEach((r) => {
          if (!view.replies.has(r.suggestion_id)) view.replies.set(r.suggestion_id, []);
          view.replies.get(r.suggestion_id).push(r);
        });
        view.loaded = true;
        setStatus('', '');
      } catch (err) {
        console.error('suggestions load', err);
        view.error = B.errText(err);
        setStatus('Не удалось загрузить предложки: ' + view.error, 'error');
      } finally {
        view.loading = false;
        renderList();
      }
    };

    async function onSubmitSuggestion(e) {
      e.preventDefault();
      if (!canPost()) { B.toast('Нужен подтверждённый аккаунт', 'error'); return; }
      const titleEl = root.querySelector('#suggestion-title');
      const bodyEl = root.querySelector('#suggestion-body');
      const categoryEl = root.querySelector('#suggestion-category');
      const title = (titleEl && titleEl.value || '').trim();
      const body = (bodyEl && bodyEl.value || '').trim();
      const category = CATEGORY_LABELS[(categoryEl && categoryEl.value) || 'other'] ? categoryEl.value : 'other';
      const setLine = (msg, type) => { const el = root.querySelector('#suggestion-form-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
      if (title.length < 3) { setLine('Заголовок должен быть не короче 3 символов.', 'error'); if (titleEl) titleEl.focus(); return; }
      if (body.length < 5) { setLine('Описание должно быть не короче 5 символов.', 'error'); if (bodyEl) bodyEl.focus(); return; }
      const btn = root.querySelector('#suggestion-submit');
      if (btn && btn.disabled) return;
      if (btn) { btn.disabled = true; btn.classList.add('is-loading'); btn.textContent = 'Публикуем...'; }
      setLine('Отправляем предложение...', '');
      try {
        if (!supa) throw new Error('Supabase недоступен');
        const { error } = await supa.from('epsilon_suggestions').insert({ author_id: user().id, author_nick: B.nick(), title: title, body: body, category: category });
        if (error) throw error;
        if (titleEl) titleEl.value = '';
        if (bodyEl) bodyEl.value = '';
        if (categoryEl) categoryEl.value = 'events';
        setLine('Предложение опубликовано!', 'success');
        B.toast('Предложение опубликовано', 'success');
        view.loading = false;
        await loadForum({ silent: true });
      } catch (err) {
        console.error('suggestion create', err);
        setLine('Не удалось отправить: ' + B.errText(err), 'error');
        B.toast('Не удалось отправить предложение', 'error');
      } finally {
        const b = root.querySelector('#suggestion-submit');
        if (b) { b.disabled = false; b.classList.remove('is-loading'); b.textContent = 'Опубликовать'; }
      }
    }

    async function onClick(e) {
      const toggleBtn = e.target.closest('[data-suggestion-replies]');
      if (toggleBtn) {
        const id = toggleBtn.getAttribute('data-suggestion-replies');
        if (view.expanded.has(id)) view.expanded.delete(id); else view.expanded.add(id);
        renderList();
        return;
      }
      const saveStatusBtn = e.target.closest('[data-suggestion-save-status]');
      if (saveStatusBtn) {
        if (!staff()) { B.toast('Недостаточно прав', 'error'); return; }
        const id = saveStatusBtn.getAttribute('data-suggestion-save-status');
        const select = root.querySelector('[data-suggestion-status="' + id + '"]');
        if (!select) return;
        const newStatus = select.value;
        if (!STATUS_LABELS[newStatus]) return;
        const prev = (view.suggestions.find((s) => s.id === id) || {}).status || 'new';
        saveStatusBtn.disabled = true;
        try {
          if (!supa) throw new Error('Supabase недоступен');
          const { error } = await supa.from('epsilon_suggestions').update({ status: newStatus, updated_at: new Date().toISOString() }).eq('id', id);
          if (error) throw error;
          await B.logJournal({ action: 'suggestion.status', record: 'Предложка: ' + id, prev: { status: prev }, next: { status: newStatus } });
          B.toast('Статус обновлён: ' + STATUS_LABELS[newStatus], 'success');
          view.loading = false;
          await loadForum({ silent: true });
        } catch (err) {
          console.error('suggestion status', err);
          B.toast('Не удалось обновить статус: ' + B.errText(err), 'error');
        } finally { saveStatusBtn.disabled = false; }
        return;
      }
      const delSuggestion = e.target.closest('[data-suggestion-delete]');
      if (delSuggestion) {
        const id = delSuggestion.getAttribute('data-suggestion-delete');
        const s = view.suggestions.find((x) => x.id === id);
        const ok = await B.confirmDialog({ title: 'Удалить предложение?', text: 'Предложение «' + ((s && s.title) || '') + '» и все ответы в нём будут удалены без возможности восстановления.', confirmText: 'Удалить' });
        if (!ok) return;
        delSuggestion.disabled = true;
        try {
          if (!supa) throw new Error('Supabase недоступен');
          const { error } = await supa.from('epsilon_suggestions').delete().eq('id', id);
          if (error) throw error;
          view.expanded.delete(id);
          await B.logJournal({ action: 'suggestion.delete', record: 'Предложка: ' + ((s && s.title) || id), prev: { title: s && s.title, status: s && s.status }, next: null });
          B.toast('Предложение удалено', 'success');
          view.loading = false;
          await loadForum({ silent: true });
        } catch (err) {
          console.error('suggestion delete', err);
          B.toast('Не удалось удалить предложение: ' + B.errText(err), 'error');
        } finally { delSuggestion.disabled = false; }
        return;
      }
      const delReply = e.target.closest('[data-reply-delete]');
      if (delReply) {
        const id = delReply.getAttribute('data-reply-delete');
        const ok = await B.confirmDialog({ title: 'Удалить ответ?', text: 'Ответ будет удалён без возможности восстановления.', confirmText: 'Удалить' });
        if (!ok) return;
        delReply.disabled = true;
        try {
          if (!supa) throw new Error('Supabase недоступен');
          const { error } = await supa.from('epsilon_suggestion_replies').delete().eq('id', id);
          if (error) throw error;
          B.toast('Ответ удалён', 'success');
          view.loading = false;
          await loadForum({ silent: true });
        } catch (err) {
          console.error('reply delete', err);
          B.toast('Не удалось удалить ответ: ' + B.errText(err), 'error');
        } finally { delReply.disabled = false; }
      }
    }

    async function onSubmit(e) {
      const replyForm = e.target.closest('form[data-reply-form]');
      if (!replyForm) return;
      e.preventDefault();
      if (!canPost()) { B.toast('Нужен подтверждённый аккаунт', 'error'); return; }
      const sid = replyForm.getAttribute('data-reply-form');
      const input = replyForm.querySelector('[data-reply-input]');
      const body = (input && input.value || '').trim();
      if (body.length < 1) { B.toast('Напишите текст ответа', 'error'); return; }
      const btn = replyForm.querySelector('button[type="submit"]');
      if (btn && btn.disabled) return;
      if (btn) { btn.disabled = true; btn.classList.add('is-loading'); btn.textContent = 'Отправляем...'; }
      try {
        if (!supa) throw new Error('Supabase недоступен');
        const { error } = await supa.from('epsilon_suggestion_replies').insert({ suggestion_id: sid, author_id: user().id, author_nick: B.nick(), body: body });
        if (error) throw error;
        if (input) input.value = '';
        view.expanded.add(sid);
        B.toast('Ответ отправлен', 'success');
        view.loading = false;
        await loadForum({ silent: true });
      } catch (err) {
        console.error('reply create', err);
        B.toast('Не удалось отправить ответ: ' + B.errText(err), 'error');
      } finally {
        const b = replyForm.querySelector('button[type="submit"]');
        if (b) { b.disabled = false; b.classList.remove('is-loading'); b.textContent = 'Ответить'; }
      }
    }

    root.innerHTML = shellHtml();
    renderCompose();
    view.loading = true;
    renderList();

    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    const refresh = root.querySelector('#suggestions-refresh');
    if (refresh) refresh.addEventListener('click', () => { view.loading = false; loadForum(); });
    const filters = root.querySelector('#suggestion-filters');
    if (filters) filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggestion-filter]');
      if (!btn) return;
      view.filter = btn.getAttribute('data-suggestion-filter') || 'all';
      filters.querySelectorAll('[data-suggestion-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderList();
    });

    loadForum();
    B.on('session', () => { renderCompose(); renderList(); });
  }

  B.registerPage('suggestions', initSuggestions);
})();
