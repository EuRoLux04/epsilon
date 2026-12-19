/* ============================================================
   BLEACH — авторизация (v8)
   Вход, регистрация с 6-значным OTP-кодом на email,
   восстановление пароля по ссылке, смена пароля.
   Коды не сохраняются в localStorage и не пишутся в БД.
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  if (!B) return;
  const esc = B.esc;

  function initAuth(root) {
    const params = new URLSearchParams(location.search);
    const next = B.normalizeNext(params.get('next'));
    const supa = B.s.supabase;
    const state = {
      tab: 'login',
      panel: 'main',            // main | otp | recovery | recovery-new
      otpEmail: '', otpMode: 'signup', otpCooldown: 0, otpTimer: null, otpResends: 0, verifying: false,
      recoveryNotice: '', busy: false
    };

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const pwProblem = (pw) => {
      if (String(pw || '').length < 8) return 'Пароль должен быть не короче 8 символов.';
      if (!/[A-Za-zА-Яа-я]/.test(pw) || !/\d/.test(pw)) return 'Пароль должен содержать буквы и цифры.';
      return '';
    };
    const nickProblem = (n) => (/^[A-Za-z0-9_]{3,16}$/.test(n) ? '' : 'Ник: 3–16 символов, латиница, цифры и «_».');

    const shell = (inner) => {
      root.innerHTML = '<section class="page-hero page-hero--compact"><div class="container">' +
        '<nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="index.html">Главная</a><span>/</span><span aria-current="page">Личный кабинет</span></nav>' +
        '<span class="eyebrow">Аккаунт BLEACH</span><h1 style="font-size:clamp(32px,4.6vw,52px);">Вход и регистрация</h1></div></section>' +
        '<section class="section" style="padding-top:28px;"><div class="container"><div class="auth-layout">' +
        '<div class="auth-aside">' +
        '<div class="card auth-aside__card"><img class="auth-aside__logo" src="assets/logo.svg" alt="BLEACH" width="210" height="47">' +
        '<h2 style="font-size:24px;margin-bottom:8px;">Аккаунт участника</h2>' +
        '<p class="card__text">Единый аккаунт для заявки в клан, личного кабинета, тем оформления и форума идей.</p>' +
        '<ul class="auth-benefits"><li>Регистрация подтверждается 6-значным кодом из письма.</li><li>Заявка в клан и её статус — в личном кабинете.</li><li>Персональная тема оформления синхронизируется между устройствами.</li><li>Пароль хранится только в Supabase Auth — сайт его не видит.</li></ul></div>' +
        '<div class="card auth-aside__card"><span class="eyebrow">Нужна помощь?</span><p class="card__text">Вопросы по аккаунту и вступлению можно задать руководству в Discord.</p>' +
        '<div class="form-actions"><a class="btn btn--ghost btn--small" href="' + esc(B.s.db.settings.discord) + '" target="_blank" rel="noopener">Discord BLEACH</a><a class="btn btn--ghost btn--small" href="join.html">Вступление</a></div></div>' +
        '</div>' +
        '<div class="card auth-card" id="auth-card">' + inner + '</div>' +
        '</div></div></section>';
    };

    const passwordField = (id, label, autocomplete) =>
      '<div class="field"><label for="' + id + '">' + esc(label) + '</label><div class="input-wrap">' +
      '<input id="' + id + '" type="password" autocomplete="' + autocomplete + '" placeholder="••••••••" required minlength="8">' +
      '<button class="input-toggle" type="button" data-toggle-password="' + id + '" aria-label="Показать пароль">Показать</button></div></div>';

    const tabsHtml = () =>
      '<div class="auth-tabs" role="tablist" aria-label="Вход или регистрация">' +
      '<button type="button" role="tab" data-auth-tab="login" class="' + (state.tab === 'login' ? 'is-active' : '') + '" aria-selected="' + (state.tab === 'login') + '">Вход</button>' +
      '<button type="button" role="tab" data-auth-tab="register" class="' + (state.tab === 'register' ? 'is-active' : '') + '" aria-selected="' + (state.tab === 'register') + '">Регистрация</button></div>';

    const loginForm = () =>
      '<form id="login-form" novalidate>' +
      '<div class="field"><label for="login-email">Email</label><input id="login-email" type="email" autocomplete="email" placeholder="you@example.com" required></div>' +
      '<div style="height:14px;"></div>' + passwordField('login-password', 'Пароль', 'current-password') +
      '<div class="form-actions"><button class="btn btn--primary" type="submit" id="login-submit">Войти</button>' +
      '<button class="link-btn" type="button" id="go-recovery">Забыли пароль?</button></div>' +
      '<div class="status-line" id="login-status" role="status" aria-live="polite"></div>' +
      '<div class="notice notice--warn mt-14" id="login-confirm-wrap" hidden><strong>Email не подтверждён.</strong><p style="margin-top:6px;">Мы можем отправить новый 6-значный код для подтверждения адреса.</p>' +
      '<div class="form-actions"><button class="btn btn--primary btn--small" type="button" id="login-resend-otp">Отправить код</button></div></div>' +
      '</form>';

    const registerForm = () =>
      '<form id="register-form" novalidate>' +
      '<div class="field"><label for="reg-nick">Minecraft-ник</label><input id="reg-nick" type="text" autocomplete="username" minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" placeholder="Steve" required>' +
      '<span class="field__hint">3–16 символов: латиница, цифры и «_».</span></div>' +
      '<div style="height:14px;"></div>' +
      '<div class="field"><label for="reg-email">Email</label><input id="reg-email" type="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<span class="field__hint">На этот адрес придёт 6-значный код подтверждения.</span></div>' +
      '<div style="height:14px;"></div>' +
      '<div class="form-grid">' + passwordField('reg-password', 'Пароль', 'new-password') + passwordField('reg-password-2', 'Повторите пароль', 'new-password') + '</div>' +
      '<span class="field__hint" style="display:block;margin-top:8px;">Минимум 8 символов, буквы и цифры.</span>' +
      '<label class="check" style="margin-top:16px;"><input id="reg-consent" type="checkbox" required><span>Я согласен с <a href="join.html">правилами клана BLEACH</a> и подтверждаю, что ознакомился с ними.</span></label>' +
      '<div class="form-actions"><button class="btn btn--primary" type="submit" id="register-submit">Создать аккаунт</button></div>' +
      '<div class="status-line" id="register-status" role="status" aria-live="polite"></div>' +
      '</form>';

    const otpHtml = () =>
      '<span class="eyebrow">Подтверждение email</span><h2>Введите код из письма</h2>' +
      '<p class="auth-card__sub">Мы отправили 6-значный код подтверждения на адрес <span class="otp-email" id="otp-email">' + esc(state.otpEmail) + '</span>. Код действует ограниченное время.</p>' +
      '<div class="otp-boxes" id="otp-boxes" role="group" aria-label="Шестизначный код из письма">' +
      [0, 1, 2, 3, 4, 5].map((i) => '<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="Цифра ' + (i + 1) + ' из 6"' + (i === 0 ? ' autocomplete="one-time-code" autofocus' : ' autocomplete="off"') + '>').join('') +
      '</div>' +
      '<div class="status-line" id="otp-status" role="status" aria-live="polite"></div>' +
      '<div class="form-actions"><button class="btn btn--primary" type="button" id="otp-verify">Подтвердить</button>' +
      '<button class="btn btn--ghost" type="button" id="otp-change-email">Изменить email</button></div>' +
      '<div class="otp-meta"><span id="otp-timer">Отправить код повторно можно через 0:60</span>' +
      '<button class="link-btn" type="button" id="otp-resend" disabled>Отправить код повторно</button></div>' +
      '<hr class="rule"><p class="form-note">Письмо не пришло? Проверьте папку «Спам» и правильность адреса. Коды никогда не сохраняются в браузере и не записываются в базу в открытом виде.</p>';

    const recoveryRequestHtml = (notice) =>
      '<span class="eyebrow">Восстановление пароля</span><h2>Забыли пароль?</h2>' +
      '<p class="auth-card__sub">Укажите email аккаунта — мы отправим письмо со ссылкой для сброса пароля.</p>' +
      (notice ? '<div class="notice notice--warn auth-config-warn">' + esc(notice) + '</div>' : '') +
      '<form id="recovery-request-form" novalidate><div class="field"><label for="recovery-email">Email</label><input id="recovery-email" type="email" autocomplete="email" placeholder="you@example.com" required></div>' +
      '<div class="form-actions"><button class="btn btn--primary" type="submit" id="recovery-submit">Отправить ссылку</button>' +
      '<button class="btn btn--ghost" type="button" id="recovery-back">← Ко входу</button></div>' +
      '<div class="status-line" id="recovery-status" role="status" aria-live="polite"></div></form>';

    const recoveryNewHtml = () =>
      '<span class="eyebrow">Новый пароль</span><h2>Придумайте новый пароль</h2>' +
      '<p class="auth-card__sub">Ссылка для восстановления подтверждена. Задайте новый пароль для входа в аккаунт.</p>' +
      '<form id="recovery-new-form" novalidate><div class="form-grid">' + passwordField('rec-password', 'Новый пароль', 'new-password') + passwordField('rec-password-2', 'Повторите пароль', 'new-password') + '</div>' +
      '<span class="field__hint" style="display:block;margin-top:8px;">Минимум 8 символов, буквы и цифры.</span>' +
      '<div class="form-actions"><button class="btn btn--primary" type="submit" id="recovery-new-submit">Сохранить пароль</button>' +
      '<button class="btn btn--ghost" type="button" id="recovery-cancel">Отмена</button></div>' +
      '<div class="status-line" id="recovery-new-status" role="status" aria-live="polite"></div></form>';

    const loggedInHtml = () =>
      '<span class="eyebrow">Аккаунт</span><h2>Вы уже вошли</h2>' +
      '<p class="auth-card__sub">Текущий аккаунт: <span class="otp-email">' + esc(B.nick()) + '</span>' + (B.isConfirmed() ? '' : ' · <span class="badge badge--warn">Email не подтверждён</span>') + '</p>' +
      (B.isConfirmed() ? '' : '<div class="notice notice--warn auth-config-warn">Подтвердите email, чтобы получить доступ к заявкам, личному кабинету и другим защищённым функциям.</div>') +
      '<div class="form-actions"><a class="btn btn--primary" href="' + esc(next || 'account.html') + '">' + (next === 'join.html' ? 'К заявке в клан' : next === 'admin.html' ? 'В панель управления' : 'В личный кабинет') + '</a>' +
      (!B.isConfirmed() ? '<button class="btn btn--soft" type="button" id="session-confirm-otp">Подтвердить email</button>' : '') +
      '<button class="btn btn--ghost" type="button" id="session-logout">Выйти</button></div>' +
      '<div class="status-line" id="session-status" role="status" aria-live="polite"></div>';

    const setLine = (id, msg, type) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = msg || '';
      el.className = 'status-line' + (type ? ' is-' + type : '');
    };
    const setBusy = (btnId, busy, text) => {
      const b = document.getElementById(btnId);
      if (!b) return;
      b.disabled = busy;
      b.classList.toggle('is-loading', busy);
      if (text) b.textContent = text;
    };

    function render() {
      if (!supa && !B.s.preview) {
        shell('<span class="eyebrow">Аккаунт</span><h2>Сервис авторизации недоступен</h2><p class="auth-card__sub">Не удалось подключиться к Supabase. Проверьте соединение и обновите страницу.</p>');
        return;
      }
      let inner = '';
      if (state.panel === 'main') {
        if (B.s.user && !B.s.preview) inner = loggedInHtml();
        else inner = tabsHtml() + (state.tab === 'login' ? loginForm() : registerForm());
      } else if (state.panel === 'otp') inner = otpHtml();
      else if (state.panel === 'recovery') inner = recoveryRequestHtml(state.recoveryNotice);
      else if (state.panel === 'recovery-new') inner = recoveryNewHtml();
      shell(inner);
      bind();
      if (state.panel === 'otp') startOtpTimer();
    }

    /* ---------- Пароли: показать/скрыть ---------- */
    function bindPasswordToggles() {
      root.querySelectorAll('[data-toggle-password]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const input = document.getElementById(btn.getAttribute('data-toggle-password'));
          if (!input) return;
          const show = input.type === 'password';
          input.type = show ? 'text' : 'password';
          btn.textContent = show ? 'Скрыть' : 'Показать';
          btn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
        });
      });
    }

    /* ---------- OTP ---------- */
    function startOtpTimer() {
      if (state.otpTimer) clearInterval(state.otpTimer);
      const tick = () => {
        const btn = document.getElementById('otp-resend');
        const label = document.getElementById('otp-timer');
        if (!btn || !label) { clearInterval(state.otpTimer); return; }
        if (state.otpCooldown > 0) {
          state.otpCooldown -= 1;
          const m = Math.floor(state.otpCooldown / 60), s = state.otpCooldown % 60;
          label.textContent = 'Отправить код повторно можно через ' + m + ':' + String(s).padStart(2, '0');
          btn.disabled = true;
        } else {
          label.textContent = state.otpResends >= 5 ? 'Достигнут лимит повторных отправок за сессию.' : 'Код не пришёл? Запросите новый.';
          btn.disabled = state.otpResends >= 5;
        }
      };
      tick();
      state.otpTimer = setInterval(tick, 1000);
    }
    function otpError(msg) {
      setLine('otp-status', msg, 'error');
      const boxes = document.getElementById('otp-boxes');
      if (boxes) { boxes.classList.add('is-error'); setTimeout(() => boxes.classList.remove('is-error'), 420); }
    }
    function otpClear() {
      const inputs = Array.from(root.querySelectorAll('#otp-boxes input'));
      inputs.forEach((i) => { i.value = ''; i.classList.remove('is-filled'); });
      if (inputs[0]) inputs[0].focus();
      return inputs;
    }
    function openOtp(email, mode, cooldown, statusMsg) {
      state.panel = 'otp'; state.otpEmail = email; state.otpMode = mode;
      state.otpCooldown = cooldown === undefined ? 60 : cooldown;
      state.otpResends = 0;
      render();
      if (statusMsg) setLine('otp-status', statusMsg, 'info');
      setTimeout(() => { const i = root.querySelector('#otp-boxes input'); if (i) i.focus(); }, 60);
    }
    async function sendOtpCode() {
      if (!supa) throw new Error('Supabase недоступен');
      if (state.otpMode === 'email') {
        const { error } = await supa.auth.signInWithOtp({ email: state.otpEmail, options: { shouldCreateUser: false } });
        if (error) throw error;
      } else {
        const { error } = await supa.auth.resend({ type: 'signup', email: state.otpEmail });
        if (error) throw error;
      }
    }
    async function verifyOtpCode() {
      if (state.verifying) return;
      const inputs = Array.from(root.querySelectorAll('#otp-boxes input'));
      const token = inputs.map((i) => i.value).join('');
      if (!/^\d{6}$/.test(token)) { otpError('Введите все 6 цифр кода из письма.'); return; }
      state.verifying = true;
      setLine('otp-status', 'Проверяем код...', '');
      setBusy('otp-verify', true, 'Проверяем...');
      try {
        const { data, error } = await supa.auth.verifyOtp({ email: state.otpEmail, token: token, type: state.otpMode === 'email' ? 'email' : 'signup' });
        if (error) throw error;
        if (!data || !data.session) throw new Error('Не удалось создать сессию. Попробуйте войти с паролем.');
        if (state.otpTimer) clearInterval(state.otpTimer);
        B.toast('Email подтверждён', 'success');
        await B.refreshSession();
        const target = next || 'account.html';
        setLine('otp-status', 'Готово! Переходим...', 'success');
        setTimeout(() => { location.replace(target); }, 500);
      } catch (err) {
        state.verifying = false;
        setBusy('otp-verify', false, 'Подтвердить');
        otpError(B.errText(err));
        otpClear();
      }
    }

    /* ---------- Действия ---------- */
    function bind() {
      bindPasswordToggles();
      root.querySelectorAll('[data-auth-tab]').forEach((btn) => btn.addEventListener('click', () => {
        state.tab = btn.getAttribute('data-auth-tab') || 'login';
        render();
        setTimeout(() => { const f = root.querySelector('#login-email, #reg-nick'); if (f) f.focus(); }, 50);
      }));

      /* Вход */
      const loginForm = document.getElementById('login-form');
      if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (state.busy) return;
          const email = (document.getElementById('login-email').value || '').trim().toLowerCase();
          const password = document.getElementById('login-password').value || '';
          if (!emailRe.test(email)) { setLine('login-status', 'Введите корректный email.', 'error'); return; }
          if (!password) { setLine('login-status', 'Введите пароль.', 'error'); return; }
          const confirmWrap = document.getElementById('login-confirm-wrap');
          if (confirmWrap) confirmWrap.hidden = true;
          state.busy = true;
          setBusy('login-submit', true, 'Входим...');
          setLine('login-status', '', '');
          try {
            const { data, error } = await supa.auth.signInWithPassword({ email: email, password: password });
            if (error) throw error;
            if (!data || !data.session) throw new Error('Не удалось войти. Попробуйте ещё раз.');
            await B.refreshSession();
            B.toast('Вы вошли в аккаунт', 'success');
            setLine('login-status', 'Успешный вход. Переходим...', 'success');
            setTimeout(() => { location.replace(next || 'account.html'); }, 350);
          } catch (err) {
            const code = (err && (err.code || err.error_code)) || '';
            const msg = B.errText(err);
            setLine('login-status', msg, 'error');
            if (code === 'email_not_confirmed' || /подтверждён/i.test(msg)) {
              if (confirmWrap) confirmWrap.hidden = false;
            }
            setBusy('login-submit', false, 'Войти');
            state.busy = false;
          }
        });
        const resendBtn = document.getElementById('login-resend-otp');
        if (resendBtn) resendBtn.addEventListener('click', async () => {
          const email = (document.getElementById('login-email').value || '').trim().toLowerCase();
          if (!emailRe.test(email)) { setLine('login-status', 'Введите корректный email.', 'error'); return; }
          resendBtn.disabled = true; resendBtn.classList.add('is-loading'); resendBtn.textContent = 'Отправляем...';
          try {
            const { error } = await supa.auth.resend({ type: 'signup', email: email });
            if (error) throw error;
            openOtp(email, 'signup', 60, 'Код отправлен на ' + email + '.');
          } catch (err) {
            setLine('login-status', B.errText(err), 'error');
            resendBtn.disabled = false; resendBtn.classList.remove('is-loading'); resendBtn.textContent = 'Отправить код';
          }
        });
      }
      const goRecovery = document.getElementById('go-recovery');
      if (goRecovery) goRecovery.addEventListener('click', () => { state.panel = 'recovery'; state.recoveryNotice = ''; render(); });

      /* Регистрация */
      const regForm = document.getElementById('register-form');
      if (regForm) {
        regForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (state.busy) return;
          const nickVal = (document.getElementById('reg-nick').value || '').trim();
          const email = (document.getElementById('reg-email').value || '').trim().toLowerCase();
          const pw = document.getElementById('reg-password').value || '';
          const pw2 = document.getElementById('reg-password-2').value || '';
          const consent = document.getElementById('reg-consent').checked;
          let problem = nickProblem(nickVal);
          let focusId = 'reg-nick';
          if (!problem && !emailRe.test(email)) { problem = 'Введите корректный email.'; focusId = 'reg-email'; }
          if (!problem) { const p = pwProblem(pw); if (p) { problem = p; focusId = 'reg-password'; } }
          if (!problem && pw !== pw2) { problem = 'Пароли не совпадают.'; focusId = 'reg-password-2'; }
          if (!problem && !consent) { problem = 'Подтвердите согласие с правилами клана BLEACH.'; focusId = 'reg-consent'; }
          if (problem) { setLine('register-status', problem, 'error'); const f = document.getElementById(focusId); if (f) f.focus(); return; }
          state.busy = true;
          setBusy('register-submit', true, 'Создаём аккаунт...');
          setLine('register-status', 'Создаём аккаунт...', '');
          try {
            const { data, error } = await supa.auth.signUp({ email: email, password: pw, options: { data: { nick: nickVal } } });
            if (error) throw error;
            const user = data && data.user;
            const session = data && data.session;
            if (user && Array.isArray(user.identities) && user.identities.length === 0 && !session) {
              state.busy = false;
              setBusy('register-submit', false, 'Создать аккаунт');
              setLine('register-status', 'Если этот email уже зарегистрирован, войдите или восстановите пароль. Новый аккаунт не создан.', 'error');
              return;
            }
            if (session) {
              // На проекте включено авто-подтверждение email: выходим и всё равно требуем код из письма.
              try { await supa.auth.signOut(); } catch (e2) { /* ignore */ }
              await B.refreshSession();
              try {
                await supa.auth.signInWithOtp({ email: email, options: { shouldCreateUser: false } });
                state.busy = false;
                openOtp(email, 'email', 60, 'Аккаунт создан. Мы отправили 6-значный код подтверждения на ' + email + '.');
              } catch (sendErr) {
                state.busy = false;
                openOtp(email, 'email', 60, 'Аккаунт создан, но письмо с кодом не отправилось: ' + B.errText(sendErr) + ' Нажмите «Отправить код повторно».');
              }
            } else {
              state.busy = false;
              openOtp(email, 'signup', 60, 'Код подтверждения отправлен на ' + email + '.');
            }
          } catch (err) {
            state.busy = false;
            setBusy('register-submit', false, 'Создать аккаунт');
            setLine('register-status', B.errText(err), 'error');
          }
        });
      }

      /* OTP-экран */
      const boxes = Array.from(root.querySelectorAll('#otp-boxes input'));
      if (boxes.length) {
        const focusBox = (i) => { if (boxes[i]) { boxes[i].focus(); try { boxes[i].select(); } catch (e) {} } };
        boxes.forEach((box, idx) => {
          box.addEventListener('input', () => {
            const digits = box.value.replace(/\D/g, '');
            if (digits.length > 1) {
              // вставка/автозаполнение нескольких цифр
              digits.split('').slice(0, 6 - idx).forEach((d, k) => { if (boxes[idx + k]) boxes[idx + k].value = d; });
              const nextEmpty = boxes.findIndex((b) => !b.value);
              focusBox(nextEmpty === -1 ? 5 : nextEmpty);
            } else {
              box.value = digits;
              if (digits) focusBox(Math.min(idx + 1, 5));
            }
            boxes.forEach((b) => b.classList.toggle('is-filled', Boolean(b.value)));
            setLine('otp-status', '', '');
            if (boxes.every((b) => b.value)) verifyOtpCode();
          });
          box.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !box.value && idx > 0) { e.preventDefault(); boxes[idx - 1].value = ''; boxes[idx - 1].classList.remove('is-filled'); focusBox(idx - 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); focusBox(Math.max(0, idx - 1)); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); focusBox(Math.min(5, idx + 1)); }
            else if (e.key === 'Enter') { e.preventDefault(); verifyOtpCode(); }
          });
          box.addEventListener('paste', (e) => {
            e.preventDefault();
            const text = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '').slice(0, 6);
            if (!text) return;
            text.split('').forEach((d, k) => { if (boxes[k]) boxes[k].value = d; });
            boxes.forEach((b) => b.classList.toggle('is-filled', Boolean(b.value)));
            const nextEmpty = boxes.findIndex((b) => !b.value);
            focusBox(nextEmpty === -1 ? 5 : nextEmpty);
            if (boxes.every((b) => b.value)) verifyOtpCode();
          });
          box.addEventListener('focus', () => { try { box.select(); } catch (e) {} });
        });
        const verifyBtn = document.getElementById('otp-verify');
        if (verifyBtn) verifyBtn.addEventListener('click', verifyOtpCode);
        const resend = document.getElementById('otp-resend');
        if (resend) resend.addEventListener('click', async () => {
          if (state.otpCooldown > 0 || state.otpResends >= 5) return;
          state.otpResends += 1;
          state.otpCooldown = 60;
          resend.disabled = true;
          setLine('otp-status', 'Отправляем новый код...', '');
          try {
            await sendOtpCode();
            setLine('otp-status', 'Новый код отправлен. Проверьте почту.', 'success');
            B.toast('Код отправлен повторно', 'success');
          } catch (err) {
            setLine('otp-status', B.errText(err), 'error');
          }
          startOtpTimer();
        });
        const change = document.getElementById('otp-change-email');
        if (change) change.addEventListener('click', () => {
          if (state.otpTimer) clearInterval(state.otpTimer);
          state.panel = 'main'; state.tab = 'register'; state.busy = false;
          render();
          const e1 = document.getElementById('reg-nick'), e2 = document.getElementById('reg-email');
          if (e2) { e2.value = state.otpEmail; e2.focus(); }
          if (state.otpMode === 'email') setLine('register-status', 'Аккаунт для ' + state.otpEmail + ' уже создан. Если нужно войти под ним — подтвердите email кодом или используйте восстановление пароля.', 'info');
        });
      }

      /* Восстановление: запрос ссылки */
      const recForm = document.getElementById('recovery-request-form');
      if (recForm) {
        recForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (state.busy) return;
          const email = (document.getElementById('recovery-email').value || '').trim().toLowerCase();
          if (!emailRe.test(email)) { setLine('recovery-status', 'Введите корректный email.', 'error'); return; }
          state.busy = true;
          setBusy('recovery-submit', true, 'Отправляем...');
          try {
            const redirectTo = location.origin + location.pathname + '?mode=recovery';
            const { error } = await supa.auth.resetPasswordForEmail(email, { redirectTo: redirectTo });
            if (error) throw error;
            setLine('recovery-status', 'Если аккаунт с таким email существует, мы отправили письмо со ссылкой для сброса пароля. Проверьте почту и папку «Спам».', 'success');
            setBusy('recovery-submit', false, 'Отправить ещё раз');
          } catch (err) {
            setLine('recovery-status', B.errText(err), 'error');
            setBusy('recovery-submit', false, 'Отправить ссылку');
          }
          state.busy = false;
        });
        const back = document.getElementById('recovery-back');
        if (back) back.addEventListener('click', () => { state.panel = 'main'; state.tab = 'login'; render(); });
      }

      /* Восстановление: новый пароль */
      const recNew = document.getElementById('recovery-new-form');
      if (recNew) {
        recNew.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (state.busy) return;
          const pw = document.getElementById('rec-password').value || '';
          const pw2 = document.getElementById('rec-password-2').value || '';
          const p = pwProblem(pw);
          if (p) { setLine('recovery-new-status', p, 'error'); return; }
          if (pw !== pw2) { setLine('recovery-new-status', 'Пароли не совпадают.', 'error'); return; }
          state.busy = true;
          setBusy('recovery-new-submit', true, 'Сохраняем...');
          try {
            const { error } = await supa.auth.updateUser({ password: pw });
            if (error) throw error;
            B.toast('Пароль обновлён', 'success');
            setLine('recovery-new-status', 'Пароль сохранён. Переходим в личный кабинет...', 'success');
            setTimeout(() => { location.replace('account.html'); }, 900);
          } catch (err) {
            state.busy = false;
            setBusy('recovery-new-submit', false, 'Сохранить пароль');
            setLine('recovery-new-status', B.errText(err), 'error');
          }
        });
        const cancel = document.getElementById('recovery-cancel');
        if (cancel) cancel.addEventListener('click', async () => {
          try { await B.signOut(); } catch (e) {}
          state.panel = 'main'; state.tab = 'login'; render();
        });
      }

      /* Уже вошёл */
      const logout = document.getElementById('session-logout');
      if (logout) logout.addEventListener('click', async () => {
        logout.disabled = true;
        await B.signOut();
        state.panel = 'main'; state.tab = 'login'; render();
        B.toast('Вы вышли из аккаунта', 'info');
      });
      const confirmNow = document.getElementById('session-confirm-otp');
      if (confirmNow) confirmNow.addEventListener('click', async () => {
        const email = B.s.user && B.s.user.email;
        if (!email) return;
        confirmNow.disabled = true;
        try {
          await B.signOut();
          const { error } = await supa.auth.resend({ type: 'signup', email: email });
          if (error) throw error;
          openOtp(email, 'signup', 60, 'Код подтверждения отправлен на ' + email + '.');
        } catch (err) {
          confirmNow.disabled = false;
          setLine('session-status', B.errText(err), 'error');
        }
      });
    }

    /* ---------- Стартовое состояние ---------- */
    function showRecoveryNew() {
      state.panel = 'recovery-new';
      render();
    }
    B.on('recovery', () => { showRecoveryNew(); });
    B.on('session', () => {
      if (state.panel === 'main' || (B.s.user && state.panel === 'otp' && B.s.user.email === state.otpEmail)) render();
    });

    const mode = params.get('mode');
    if (mode === 'recovery') {
      // Даём supabase-js обработать токены из ссылки и дождаться сессии.
      const wait = async () => {
        if (!supa) { state.panel = 'recovery'; state.recoveryNotice = 'Сервис авторизации недоступен.'; render(); return; }
        let session = null;
        try { const r = await supa.auth.getSession(); session = r.data && r.data.session; } catch (e) {}
        if (!session) {
          for (let i = 0; i < 10 && !session; i++) {
            await new Promise((r) => setTimeout(r, 150));
            try { const r = await supa.auth.getSession(); session = r.data && r.data.session; } catch (e) {}
          }
        }
        if (session) showRecoveryNew();
        else { state.panel = 'recovery'; state.recoveryNotice = 'Ссылка для восстановления недействительна или истекла. Запросите новое письмо.'; render(); }
      };
      state.panel = 'recovery';
      render();
      wait();
    } else {
      render();
    }
  }

  B.registerPage('auth', initAuth);
})();
