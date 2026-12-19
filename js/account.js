/* ============================================================
   BLEACH — личный кабинет (v8)
   Профиль, мои заявки, достижения, активность, настройки,
   персонализация → оформление (5 тем, сохранение в Supabase).
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  if (!B) return;
  const esc = B.esc;

  const TABS = [
    ['profile', 'Профиль'], ['applications', 'Мои заявки'], ['achievements', 'Достижения'], ['activity', 'Активность'],
    ['settings', 'Настройки'], ['personalization', 'Персонализация']
  ];

  function initAccount(root) {
    const state = { tab: 'profile', apps: [], appsLoaded: false, appsLoading: false, appsError: '', personalNote: '', noteType: '' };
    if (location.hash) {
      const h = location.hash.replace('#', '');
      if (TABS.some(([k]) => k === h)) state.tab = h;
    }

    const memberOf = () => {
      const nick = B.nick().toLowerCase();
      return B.s.db.members.find((m) => String(m.nick).toLowerCase() === nick) || null;
    };
    const emailConfirmed = () => B.isConfirmed();
    const supa = () => B.s.supabase;

    async function loadApps() {
      if (!B.s.user || !B.canUseProtected() || state.appsLoading) return;
      state.appsLoading = true; state.appsError = '';
      try { state.apps = await B.loadApplications(); state.appsLoaded = true; }
      catch (e) { state.appsError = B.errText(e); }
      state.appsLoading = false;
      render();
    }

    function profileCard() {
      const user = B.s.user;
      const member = memberOf();
      return '<div class="card account-profile">' + B.avatarHtml(B.nick(), 'member-avatar--lg', 128) +
        '<div class="account-profile__nick">' + esc(B.nick()) + '</div>' +
        '<div class="account-profile__email">' + esc(user.email || '—') + '</div>' +
        '<div class="account-profile__badges">' +
        (B.isConfirmed() ? '<span class="badge badge--ok">Email подтверждён</span>' : '<span class="badge badge--warn">Email не подтверждён</span>') +
        (B.s.role !== 'member' ? '<span class="badge">' + esc(B.roleLabel(B.s.role)) + '</span>' : '') +
        (member ? '<span class="badge badge--info">' + esc(B.roleLabel(member.rank)) + ' в клане</span>' : '') +
        '</div>' +
        '<div class="account-item__meta" style="margin-top:12px;">В BLEACH с ' + esc(B.fmtDate(user.created_at)) + '</div>' +
        (B.isStaff() ? '<div class="form-actions" style="justify-content:center;"><a class="btn btn--soft btn--small" href="admin.html">Панель управления</a></div>' : '') +
        '</div>';
    }

    function gatedHtml() {
      return '<div class="notice notice--warn"><strong>Подтвердите email.</strong><p style="margin-top:6px;">До подтверждения адреса заявки, достижения, активность и изменение профиля недоступны.</p>' +
        '<div class="form-actions"><a class="btn btn--primary btn--small" href="auth.html?next=account.html">Подтвердить email</a></div></div>';
    }

    function panelProfile() {
      const user = B.s.user, member = memberOf();
      const rows = [
        ['Игровой ник', B.nick()], ['Email', user.email || '—'],
        ['Email подтверждён', emailConfirmed() ? 'Да, ' + B.fmtDateTime(user.email_confirmed_at || user.confirmed_at) : 'Нет'],
        ['Дата регистрации', B.fmtDateTime(user.created_at)],
        ['Роль на сайте', B.roleLabel(B.s.role)],
        ['Статус аккаунта', B.isBlocked() ? 'Заблокирован' : 'Активен'],
        ['Статус в клане', member ? B.roleLabel(member.rank) + (member.joinedAt ? ' · в клане с ' + B.fmtDate(member.joinedAt) : '') : 'Не в составе клана']
      ];
      return '<div class="account-2col">' +
        '<section class="card"><span class="eyebrow">Профиль</span><h3 class="card__title">Основная информация</h3><div class="account-list">' +
        rows.map(([k, v]) => '<div class="account-item"><div><div class="account-item__meta" style="margin-top:0;">' + esc(k) + '</div><div class="account-item__main">' + esc(v) + '</div></div></div>').join('') +
        '</div></section>' +
        '<section class="card"><span class="eyebrow">Клан</span><h3 class="card__title">' + (member ? 'Вы в составе BLEACH' : 'Вы пока не в составе клана') + '</h3>' +
        (member
          ? '<p class="card__text">Ваша роль: <b>' + esc(B.roleLabel(member.rank)) + '</b>. Достижения и активность доступны во вкладках ниже.</p>' + ((member.achievements || []).length ? '<div class="flex-wrap mt-14">' + member.achievements.map((a) => '<span class="tag">' + esc(a) + '</span>').join('') + '</div>' : '')
          : '<p class="card__text">Чтобы вступить в клан, заполните анкету. Статус заявки появится в разделе «Мои заявки».</p><div class="form-actions"><a class="btn btn--primary btn--small" href="join.html">Подать заявку</a></div>') +
        '</section></div>';
    }

    function panelApplications() {
      if (!B.canUseProtected()) return gatedHtml();
      if (state.appsLoading || !state.appsLoaded) return B.skeletonBlock(150);
      if (state.appsError) return '<div class="notice notice--danger"><strong>Не удалось загрузить заявки.</strong><p style="margin-top:6px;">' + esc(state.appsError) + '</p><div class="form-actions"><button class="btn btn--primary btn--small" type="button" data-acc-retry>Повторить</button></div></div>';
      if (!state.apps.length) return B.emptyState('Заявок пока нет', 'Вы ещё не подавали заявку на вступление в клан BLEACH.') + '<div class="form-actions"><a class="btn btn--primary btn--small" href="join.html">Подать заявку</a></div>';
      const badgeFor = (a) => B.statusBadge(a.status);
      return '<div class="account-list">' + state.apps.map((a) => {
        const rows = [['Возраст', a.age], ['Сервер', a.server], ['PvP', a.pvp ? a.pvp + ' / 10' : ''], ['Время в игре', a.time], ['Discord', a.discord], ['Почему BLEACH', a.why], ['Командная работа', a.team], ['О тебе', a.info], ['Рекомендации', a.friends], ['Конфликт', a.conflict]];
        return '<div class="account-item" style="align-items:flex-start;"><div class="grow">' +
          '<div class="account-item__main">Заявка от ' + esc(B.fmtDateTime(a.created_at)) + '</div>' +
          '<div class="account-item__meta">Ник в анкете: ' + esc(a.nick || '—') + ' · Discord: ' + esc(a.discord || '—') + '</div>' +
          '<details class="adm-details mt-8"><summary>Ответы на анкету</summary><div class="app-answers">' +
          rows.map(([k, v]) => '<div class="app-answers__row"><span>' + esc(k) + '</span><b>' + esc(v === null || v === undefined || v === '' ? '—' : v) + '</b></div>').join('') +
          '</div></details></div><div class="account-item__side">' + badgeFor(a) + '</div></div>';
      }).join('') + '</div>';
    }

    function panelAchievements() {
      if (!B.canUseProtected()) return gatedHtml();
      const member = memberOf();
      if (!member) return B.emptyState('Достижений пока нет', 'Достижения появляются у участников состава клана BLEACH.') + '<div class="form-actions"><a class="btn btn--primary btn--small" href="join.html">Подать заявку в клан</a></div>';
      const list = member.achievements || [];
      return '<div class="card"><span class="eyebrow">Клан</span><h3 class="card__title">' + esc(member.nick) + ' · ' + esc(B.roleLabel(member.rank)) + '</h3>' +
        (list.length ? '<div class="grid grid--2 mt-14">' + list.map((a) => '<div class="account-item"><div class="account-item__main">' + esc(a) + '</div></div>').join('') + '</div>'
          : '<p class="card__text mt-8">У вас пока нет индивидуальных достижений. Руководство может отметить их в панели управления.</p>') +
        ((member.note) ? '<p class="card__text mt-14">Заметка руководства: ' + esc(member.note) + '</p>' : '') + '</div>';
    }

    function panelActivity() {
      if (!B.canUseProtected()) return gatedHtml();
      const user = B.s.user, member = memberOf();
      const events = [];
      if (user.created_at) events.push({ t: user.created_at, title: 'Регистрация аккаунта', meta: 'Аккаунт создан на сайте BLEACH' });
      if (user.email_confirmed_at || user.confirmed_at) events.push({ t: user.email_confirmed_at || user.confirmed_at, title: 'Email подтверждён', meta: user.email || '' });
      state.apps.forEach((a) => {
        events.push({ t: a.created_at, title: 'Заявка в клан отправлена', meta: 'Статус: ' + (B.appStatus[a.status] || B.appStatus.new).label + (a.nick ? ' · ник ' + a.nick : '') });
        if (a.updated_at && a.updated_at !== a.created_at) events.push({ t: a.updated_at, title: 'Заявка обновлена', meta: 'Текущий статус: ' + (B.appStatus[a.status] || B.appStatus.new).label });
      });
      if (member && member.joinedAt) events.push({ t: member.joinedAt, title: 'Вступление в состав клана', meta: 'Роль: ' + B.roleLabel(member.rank) });
      events.sort((a, b) => new Date(b.t).getTime() - new Date(a.t).getTime());
      if (!events.length) return B.emptyState('Активность пока пуста', 'Здесь появится история ваших действий в аккаунте и клане.');
      return '<div class="account-list">' + events.map((e) => '<div class="account-item"><div><div class="account-item__main">' + esc(e.title) + '</div><div class="account-item__meta">' + esc(e.meta) + '</div></div><div class="account-item__side"><span class="tag">' + esc(B.fmtDateTime(e.t)) + '</span></div></div>').join('') + '</div>';
    }

    function panelSettings() {
      const user = B.s.user;
      const confirmed = B.canUseProtected();
      return '<div class="account-2col">' +
        '<section class="card"><span class="eyebrow">Профиль</span><h3 class="card__title">Ник и аватар</h3>' +
        (confirmed
          ? '<form id="acc-nick-form" novalidate><div class="field"><label for="acc-nick">Новый ник</label><input id="acc-nick" type="text" minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" value="' + esc(B.nick()) + '" required><span class="field__hint">3–16 символов: латиница, цифры и «_». Ник должен быть уникальным.</span></div>' +
            '<div class="form-actions"><button class="btn btn--primary btn--small" type="submit" id="acc-nick-save">Сохранить ник</button></div><div class="status-line" id="acc-nick-status" role="status" aria-live="polite"></div></form>' +
            '<hr class="rule"><form id="acc-avatar-form" novalidate><div class="field"><label for="acc-avatar">Ссылка на аватар</label><input id="acc-avatar" type="url" placeholder="https://…" value="' + esc((B.s.prefs && B.s.prefs.avatar_url) || '') + '"><span class="field__hint">Пустое поле — стандартный аватар Minecraft по нику.</span></div>' +
            '<div class="form-actions"><button class="btn btn--soft btn--small" type="submit" id="acc-avatar-save">Сохранить аватар</button></div><div class="status-line" id="acc-avatar-status" role="status" aria-live="polite"></div></form>'
          : gatedHtml()) +
        '</section>' +
        '<section class="card"><span class="eyebrow">Безопасность</span><h3 class="card__title">Пароль и email</h3>' +
        (confirmed
          ? '<form id="acc-password-form" novalidate><div class="field"><label for="acc-password">Новый пароль</label><input id="acc-password" type="password" autocomplete="new-password" minlength="8" placeholder="••••••••" required></div>' +
            '<div class="field" style="margin-top:12px;"><label for="acc-password-2">Повторите пароль</label><input id="acc-password-2" type="password" autocomplete="new-password" minlength="8" placeholder="••••••••" required></div>' +
            '<span class="field__hint" style="display:block;margin-top:8px;">Минимум 8 символов, буквы и цифры.</span>' +
            '<div class="form-actions"><button class="btn btn--primary btn--small" type="submit" id="acc-password-save">Изменить пароль</button></div><div class="status-line" id="acc-password-status" role="status" aria-live="polite"></div></form>' +
            '<hr class="rule"><form id="acc-email-form" novalidate><div class="field"><label for="acc-email">Новый email</label><input id="acc-email" type="email" autocomplete="email" placeholder="new@example.com" required><span class="field__hint">Текущий: ' + esc(user.email || '—') + '. На новый адрес придёт письмо со ссылкой для подтверждения — email изменится только после перехода по ней.</span></div>' +
            '<div class="form-actions"><button class="btn btn--soft btn--small" type="submit" id="acc-email-save">Сменить email</button></div><div class="status-line" id="acc-email-status" role="status" aria-live="polite"></div></form>'
          : '') +
        '<hr class="rule"><div class="flex-wrap" style="justify-content:space-between;"><div><b style="font-size:14px;">Выход из аккаунта</b><div class="account-item__meta">Сессия завершится на этом устройстве.</div></div><button class="btn btn--danger btn--small" type="button" id="acc-logout">Выйти</button></div>' +
        '</section></div>';
    }

    function themeCard(t) {
      const active = B.s.theme === t.key;
      return '<article class="theme-card' + (active ? ' is-active' : '') + '" data-theme-card="' + t.key + '">' +
        (active ? '<span class="badge theme-card__active">Активна</span>' : '') +
        '<div class="theme-preview" data-theme="' + t.key + '" aria-hidden="true">' +
        '<div class="theme-preview__top"><span class="theme-preview__dot"></span><span class="theme-preview__bar"></span><span class="theme-preview__bar" style="max-width:24px;flex:0 0 24px;"></span></div>' +
        '<div class="theme-preview__body"><div class="theme-preview__hero"><b>BLEACH</b><span class="theme-preview__line"></span><span class="theme-preview__line theme-preview__line--short"></span><span class="theme-preview__btn">Вступить</span></div>' +
        '<div class="theme-preview__side"><div class="theme-preview__tile"><b>32</b>Состав</div><div class="theme-preview__tile"><b>#1</b>Рейтинг</div></div></div></div>' +
        '<div><div class="theme-card__name">' + esc(t.name) + (t.key === 'crimson' ? ' <span class="tag">по умолчанию</span>' : '') + '</div><div class="theme-card__meta">' + esc(t.desc) + '</div></div>' +
        '<div class="theme-card__foot"><span class="theme-card__swatches">' + t.swatches.map((c) => '<i style="background:' + esc(c) + '"></i>').join('') + '</span>' +
        '<button class="btn btn--small ' + (active ? 'btn--primary' : 'btn--ghost') + '" type="button" data-pick-theme="' + t.key + '"' + (active ? ' disabled' : '') + '>' + (active ? 'Активна' : 'Выбрать') + '</button></div>' +
        '</article>';
    }

    function panelPersonalization() {
      const def = B.defaultTheme();
      const defName = (B.THEMES.find((t) => t.key === def) || B.THEMES[0]).name;
      return '<div class="card" style="padding:22px 24px;"><div class="section-head" style="margin-bottom:0;"><div><span class="eyebrow">Персонализация</span><h3 class="card__title" style="font-size:22px;">Оформление</h3>' +
        '<p class="card__text">Выберите тему сайта. Она применяется мгновенно ко всем страницам и панели управления, а для авторизованных сохраняется в аккаунте и синхронизируется между устройствами.</p></div>' +
        '<div class="flex-wrap"><span class="tag">Тема по умолчанию: ' + esc(defName) + '</span><button class="btn btn--ghost btn--small" type="button" id="theme-reset">Сбросить по умолчанию</button></div></div>' +
        '<div class="status-line" id="theme-status" role="status" aria-live="polite">' + esc(state.personalNote || '') + '</div>' +
        '<div class="theme-grid" id="theme-grid">' + B.THEMES.map(themeCard).join('') + '</div></div>';
    }

    function render() {
      if (!B.s.ready) { root.innerHTML = '<section class="section section--first"><div class="container">' + B.skeletonBlock(240) + '</div></section>'; return; }
      const head = B.pageHero({
        crumbs: [{ label: 'Главная', href: 'index.html' }, { label: 'Личный кабинет' }],
        eyebrow: 'Личный кабинет', title: 'Личный кабинет BLEACH',
        lead: 'Профиль, заявки в клан, достижения, активность, настройки безопасности и оформление сайта.'
      });
      if (!B.s.user) {
        root.innerHTML = head + '<section class="section"><div class="container"><div class="card" style="max-width:640px;"><span class="eyebrow">Требуется вход</span><h2 style="font-size:28px;margin-bottom:10px;">Войдите в аккаунт</h2>' +
          '<p class="card__text">Личный кабинет доступен после входа. Если аккаунта ещё нет — зарегистрируйтесь: регистрация подтверждается 6-значным кодом из письма.</p>' +
          '<div class="form-actions"><a class="btn btn--primary" href="auth.html?next=account.html">Войти / Зарегистрироваться</a><a class="btn btn--ghost" href="join.html">Вступление в клан</a></div></div></div></section>';
        return;
      }
      if (!state.appsLoaded && B.canUseProtected() && !state.appsLoading) setTimeout(loadApps, 0);

      const tabs = '<div class="account-tabs" role="tablist" aria-label="Разделы личного кабинета">' +
        TABS.map(([k, label]) => '<button type="button" role="tab" aria-selected="' + (state.tab === k) + '" data-acc-tab="' + k + '" class="' + (state.tab === k ? 'is-active' : '') + '">' + esc(label) + '</button>').join('') + '</div>';

      let panel = '';
      if (state.tab === 'profile') panel = panelProfile();
      else if (state.tab === 'applications') panel = panelApplications();
      else if (state.tab === 'achievements') panel = panelAchievements();
      else if (state.tab === 'activity') panel = panelActivity();
      else if (state.tab === 'settings') panel = panelSettings();
      else if (state.tab === 'personalization') panel = panelPersonalization();

      root.innerHTML = head + '<section class="section" style="padding-top:20px;"><div class="container">' +
        (!B.s.preview && !emailConfirmed() ? '' : '') +
        '<div class="account-layout"><aside class="account-side">' + profileCard() + '</aside>' +
        '<div class="account-main">' + tabs + '<div class="card account-panel is-active" role="tabpanel">' + panel + '</div></div></div>' +
        '</div></section>';
      bind();
    }

    function bind() {
      root.querySelectorAll('[data-acc-tab]').forEach((btn) => btn.addEventListener('click', () => {
        state.tab = btn.getAttribute('data-acc-tab') || 'profile';
        try { history.replaceState(null, '', '#' + state.tab); } catch (e) {}
        render();
      }));
      const retry = root.querySelector('[data-acc-retry]');
      if (retry) retry.addEventListener('click', () => { state.appsLoaded = false; render(); });

      /* Ник */
      const nickForm = document.getElementById('acc-nick-form');
      if (nickForm) nickForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('acc-nick');
        const val = (input.value || '').trim();
        const stat = (msg, type) => { const el = document.getElementById('acc-nick-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
        if (!/^[A-Za-z0-9_]{3,16}$/.test(val)) { stat('Ник: 3–16 символов, латиница, цифры и «_».', 'error'); input.focus(); return; }
        if (val.toLowerCase() === B.nick().toLowerCase()) { stat('Это ваш текущий ник.', 'info'); return; }
        const btn = document.getElementById('acc-nick-save');
        btn.disabled = true; btn.classList.add('is-loading');
        stat('Сохраняем...', '');
        try {
          await B.updateOwnNick(val);
          B.toast('Ник обновлён', 'success');
          stat('Ник сохранён: ' + val, 'success');
          render();
          const st2 = document.getElementById('acc-nick-status'); if (st2) { st2.textContent = 'Ник сохранён: ' + val; st2.className = 'status-line is-success'; }
        } catch (err) {
          const msg = String((err && (err.message || err.details)) || err);
          stat(/duplicate|unique|занят/i.test(msg) ? 'Этот ник уже занят другим игроком.' : (/epsilon_profiles|row-level|policy|permission/i.test(msg) ? 'Сохранение недоступно: примените миграцию 004 (функция смены ника).' : 'Не удалось сохранить ник: ' + B.errText(err)), 'error');
          btn.disabled = false; btn.classList.remove('is-loading');
        }
      });

      /* Аватар */
      const avForm = document.getElementById('acc-avatar-form');
      if (avForm) avForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('acc-avatar');
        const val = (input.value || '').trim();
        const stat = (msg, type) => { const el = document.getElementById('acc-avatar-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
        if (val && !/^https?:\/\/\S+$/i.test(val)) { stat('Укажите ссылку вида https://… или оставьте поле пустым.', 'error'); return; }
        const btn = document.getElementById('acc-avatar-save');
        btn.disabled = true; btn.classList.add('is-loading');
        const res = await B.saveAvatarPref(val);
        btn.disabled = false; btn.classList.remove('is-loading');
        if (!res.ok) { stat(/epsilon_preferences|relation|does not exist|policy|permission/i.test(String(res.error)) ? 'Не удалось сохранить в аккаунте: примените миграцию 004 (таблица настроек).' : 'Не удалось сохранить: ' + res.error, 'error'); return; }
        B.toast('Аватар обновлён', 'success');
        render();
      });

      /* Пароль */
      const pwForm = document.getElementById('acc-password-form');
      if (pwForm) pwForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pw = document.getElementById('acc-password').value || '', pw2 = document.getElementById('acc-password-2').value || '';
        const stat = (msg, type) => { const el = document.getElementById('acc-password-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
        if (pw.length < 8 || !/[A-Za-zА-Яа-я]/.test(pw) || !/\d/.test(pw)) { stat('Пароль должен быть не короче 8 символов и содержать буквы и цифры.', 'error'); return; }
        if (pw !== pw2) { stat('Пароли не совпадают.', 'error'); return; }
        const btn = document.getElementById('acc-password-save');
        btn.disabled = true; btn.classList.add('is-loading'); stat('Обновляем пароль...', '');
        try {
          const { error } = await supa().auth.updateUser({ password: pw });
          if (error) throw error;
          document.getElementById('acc-password').value = ''; document.getElementById('acc-password-2').value = '';
          stat('Пароль изменён. Используйте его при следующем входе.', 'success'); B.toast('Пароль изменён', 'success');
        } catch (err) { stat(B.errText(err), 'error'); }
        btn.disabled = false; btn.classList.remove('is-loading'); btn.textContent = 'Изменить пароль';
      });

      /* Email */
      const emForm = document.getElementById('acc-email-form');
      if (emForm) emForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('acc-email');
        const val = (input.value || '').trim().toLowerCase();
        const stat = (msg, type) => { const el = document.getElementById('acc-email-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) { stat('Введите корректный email.', 'error'); return; }
        if (val === String(B.s.user.email || '').toLowerCase()) { stat('Это ваш текущий email.', 'info'); return; }
        const btn = document.getElementById('acc-email-save');
        btn.disabled = true; btn.classList.add('is-loading'); stat('Отправляем письмо для подтверждения...', '');
        try {
          const { error } = await supa().auth.updateUser({ email: val }, { emailRedirectTo: location.origin + location.pathname });
          if (error) throw error;
          stat('Письмо для подтверждения отправлено на ' + val + '. Email изменится только после перехода по ссылке из письма (если в Supabase включено безопасное изменение email, подтвердить нужно будет и старый адрес).', 'success');
          B.toast('Письмо для смены email отправлено', 'success');
          input.value = '';
        } catch (err) { stat(B.errText(err), 'error'); }
        btn.disabled = false; btn.classList.remove('is-loading'); btn.textContent = 'Сменить email';
      });

      /* Выход */
      const logout = document.getElementById('acc-logout');
      if (logout) logout.addEventListener('click', async () => {
        logout.disabled = true;
        await B.signOut();
        B.toast('Вы вышли из аккаунта', 'info');
      });

      /* Персонализация */
      const grid = document.getElementById('theme-grid');
      if (grid) {
        const setNote = (msg, type) => { const el = document.getElementById('theme-status'); if (el) { el.textContent = msg; el.className = 'status-line' + (type ? ' is-' + type : ''); } };
        const pick = async (key) => {
          if (B.s.theme === key) return;
          grid.querySelectorAll('[data-pick-theme]').forEach((b) => { b.disabled = true; });
          const res = await B.setTheme(key);
          render();
          const note = document.getElementById('theme-status');
          if (note) {
            if (res && res.synced) { note.textContent = 'Тема «' + (B.THEMES.find((t) => t.key === key) || {}).name + '» сохранена в аккаунте и применится на всех устройствах.'; note.className = 'status-line is-success'; }
            else if (B.s.user && !B.s.preview) { note.textContent = 'Тема применена на этом устройстве. Для синхронизации с аккаунтом нужно применить миграцию 004 (таблица epsilon_preferences).'; note.className = 'status-line is-info'; }
          }
        };
        grid.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-pick-theme]');
          if (btn) { pick(btn.getAttribute('data-pick-theme')); return; }
          const card = e.target.closest('[data-theme-card]');
          if (card) pick(card.getAttribute('data-theme-card'));
        });
        const reset = document.getElementById('theme-reset');
        if (reset) reset.addEventListener('click', async () => {
          reset.disabled = true;
          const res = await B.resetTheme();
          render();
          const note = document.getElementById('theme-status');
          if (note) {
            note.textContent = 'Применена тема по умолчанию: ' + (B.THEMES.find((t) => t.key === res.theme) || {}).name + '.' + (B.s.user && res.error ? ' Не удалось удалить индивидуальную настройку в аккаунте: ' + res.error : '');
            note.className = 'status-line ' + (res.error ? 'is-info' : 'is-success');
          }
          B.toast('Тема сброшена по умолчанию', 'success');
        });
      }
    }

    render();
    B.on('session', () => { if (!B.s.user) { state.apps = []; state.appsLoaded = false; state.tab = 'profile'; } else { state.appsLoaded = false; } render(); });
    loadApps();
  }

  B.registerPage('account', initAccount);
})();
