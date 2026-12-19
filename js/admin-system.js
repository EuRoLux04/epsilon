/* ============================================================
   BLEACH — панель управления (v8), часть 5:
   «Система» и «Клан»: статистика клана + история,
   настройки сайта (тексты, блоки, SEO, соцсети, тема
   по умолчанию) и неизменяемый журнал действий.
   ============================================================ */
(function () {
  'use strict';
  const B = window.BLEACH;
  const ADM = window.__bleachAdmin;
  if (!B || !ADM) return;
  const esc = ADM.h.esc, fmt = ADM.h.fmt, fmtDate = ADM.h.fmtDate, fmtDateTime = ADM.h.fmtDateTime;
  const s = B.s;

  const numOrNull = (raw) => { const v = String(raw == null ? '' : raw).trim(); if (v === '') return null; const n = Number(v); return Number.isFinite(n) ? Math.round(n) : NaN; };
  function setStatus(el, msg, cls) { if (!el) return; el.textContent = msg || ''; el.className = 'status-line' + (cls ? ' is-' + cls : ''); }

  /* ============================================================
     СТАТИСТИКА
     ============================================================ */
  function statsInit() {
    const nums = [
      ['level', 'Уровень клана', 'Текущий уровень в рейтинге сервера'],
      ['exp', 'Опыт клана (XP)', 'Суммарный опыт клана'],
      ['expToNext', 'Осталось до следующего уровня (XP)', 'Сколько опыта нужно набрать до нового уровня'],
      ['ranking', 'Место в рейтинге', 'Позиция клана на сервере'],
      ['members', 'Участников по статистике', 'Число из игровой статистики (может отличаться от состава на сайте)'],
      ['active', 'Активных участников', 'Сколько игроков регулярно заходят в игру']
    ];
    const statInput = (k, label, hint) => {
      const v = s.db.stats[k];
      return '<label class="adm-field"><span>' + esc(label) + '</span><input name="' + k + '" type="number" min="0" step="1" inputmode="numeric" placeholder="Нет данных" value="' + esc(v === null || v === undefined ? '' : v) + '">' + (hint ? '<span class="adm-field__hint">' + esc(hint) + '</span>' : '') + '</label>';
    };
    ADM.sections.stats = function (ws) {
      const stats = s.db.stats, hist = s.db.history.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const form = '<form class="adm-form" id="adm-stats-form" data-adm-form="stats" novalidate><div class="adm-form__row adm-form__row--3">' +
        statInput('level', nums[0][1], nums[0][2]) + statInput('exp', nums[1][1], nums[1][2]) + statInput('expToNext', nums[2][1], nums[2][2]) +
        '</div><div class="adm-form__row adm-form__row--3">' +
        statInput('ranking', nums[3][1], nums[3][2]) + statInput('members', nums[4][1], nums[4][2]) + statInput('active', nums[5][1], nums[5][2]) +
        '</div><div class="adm-note">Пустое поле означает «Нет данных» — на сайте показатель честно отобразится как незаполненный, без выдуманных чисел.</div>' +
        '<div class="adm-form__foot"><button type="button" class="btn btn--ghost btn--small" data-adm-act="stats-clear">Очистить показатели</button><button type="submit" class="btn btn--primary" id="adm-stats-save">Сохранить статистику</button></div>' +
        '<div class="status-line" id="adm-stats-status" role="status" aria-live="polite"></div></form>';
      const rows = hist.length ? '<div class="table-wrap"><table><thead><tr><th>Дата</th><th>Уровень</th><th>Опыт</th><th>Комментарий</th><th>Действия</th></tr></thead><tbody>' +
        hist.map((h) => '<tr><td class="nowrap">' + esc(fmtDate(h.date)) + '</td><td>' + esc(h.level) + '</td><td class="nowrap">' + esc(fmt(h.exp)) + ' XP</td><td>' + esc(h.note || '—') + '</td>' +
          '<td><div class="cell-actions"><button type="button" class="btn btn--ghost btn--xs" data-adm-act="extra-edit" data-kind="history" data-id="' + esc(h.id) + '">Изменить</button>' +
          '<button type="button" class="btn btn--danger btn--xs" data-adm-act="extra-delete" data-kind="history" data-id="' + esc(h.id) + '">Удалить</button></div></td></tr>').join('') +
        '</tbody></table></div>'
        : ADM.empty('История статистики пуста', 'Добавьте первую запись — она появится в таблице и на графике страницы «Статистика».');
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Статистика клана</div><div class="adm__section-sub">Текущие показатели и реальная история изменений. Именно эти данные видны на главной странице, в разделе «Статистика» и в графиках дашборда.</div></div><div class="adm__head-actions"><button type="button" class="btn btn--primary btn--small" data-adm-act="new-history">+ Запись в историю</button></div></div>' +
        ADM.panel('Текущие показатели', 'Редактирование статистики клана', form) +
        ADM.panel('История изменений', 'Записи для графика и хронологии клана · всего: ' + hist.length, rows, '<button type="button" class="btn btn--ghost btn--small" data-adm-act="new-history">+ Добавить запись</button>');
    };
    ADM.forms['stats'] = async function (form) {
      const statusEl = form.querySelector('#adm-stats-status');
      const btn = form.querySelector('#adm-stats-save');
      if (btn && btn.disabled) return;
      const next = {};
      for (const [k, label] of nums) {
        const v = numOrNull(ADM.formVal(form, k));
        if (Number.isNaN(v) || (v !== null && v < 0)) { setStatus(statusEl, 'Показатель «' + label + '» должен быть неотрицательным целым числом или пустым.', 'error'); const inp = form.querySelector('[name="' + k + '"]'); if (inp) inp.focus(); return; }
        next[k] = v;
      }
      if (next.exp !== null && next.expToNext !== null && next.expToNext <= 0) { setStatus(statusEl, 'Остаток опыта до следующего уровня должен быть больше нуля (или оставьте поле пустым).', 'error'); return; }
      const prev = Object.assign({}, s.db.stats);
      if (JSON.stringify(prev) === JSON.stringify(next)) { setStatus(statusEl, 'Изменений нет.', ''); return; }
      if (btn) { btn.disabled = true; btn.classList.add('is-loading'); }
      setStatus(statusEl, '', '');
      try {
        await ADM.mutate((db) => { db.stats = Object.assign({}, db.stats, next); }, ADM.journalEntry('stats.update', 'Статистика клана', prev, next));
        B.toast('Статистика сохранена', 'success');
        ADM.renderCurrent();
      } catch (err) {
        setStatus(statusEl, 'Не удалось сохранить: ' + ADM.errText(err), 'error');
        B.toast('Не удалось сохранить статистику', 'error');
      } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('is-loading'); } }
    };
    ADM.actions['stats-clear'] = async (el) => {
      const ok = await B.confirmDialog({ title: 'Очистить показатели статистики?', text: 'Все текущие показатели (уровень, опыт, рейтинг, участники) будут сброшены в «Нет данных». История изменений сохранится.', confirmText: 'Очистить', danger: false });
      if (!ok) return;
      const prev = Object.assign({}, s.db.stats);
      const next = { level: null, exp: null, expToNext: null, ranking: null, members: null, active: null };
      ADM.btnBusy(el, true, 'Очищаем...');
      try {
        await ADM.mutate((db) => { db.stats = Object.assign({}, db.stats, next); }, ADM.journalEntry('stats.update', 'Статистика клана', prev, next));
        B.toast('Показатели очищены', 'success');
        ADM.renderCurrent();
      } catch (err) { B.toast('Не удалось очистить: ' + ADM.errText(err), 'error'); ADM.btnBusy(el, false); }
    };
  }
  statsInit();

  /* ============================================================
     НАСТРОЙКИ САЙТА
     ============================================================ */
  function settingsInit() {
    const BLOCKS = [
      ['stats', 'Блок статистики на главной', 'Карточки уровня, опыта, рейтинга и состава'],
      ['leadership', 'Блок руководства', 'Карточки главы, заместителя и разработчика'],
      ['news', 'Блок новостей', 'Последние публикации на главной'],
      ['top', 'Блок лучших участников', 'Топ участников клана на главной'],
      ['joinCta', 'Блок вступления (CTA)', 'Призыв подать заявку в клан']
    ];
    ADM.sections.settings = function (ws) {
      const st = s.db.settings, clan = s.db.clan;
      const val = (v) => esc(v == null ? '' : v);
      const main = '<div class="adm-form__row">' +
        ADM.field('Название сайта *', '<input name="siteName" type="text" maxlength="40" required value="' + val(st.siteName) + '">') +
        ADM.field('Девиз', '<input name="motto" type="text" maxlength="120" value="' + val(st.motto) + '">') +
        '</div>' +
        ADM.field('Описание сайта', '<textarea name="description" rows="2" maxlength="300">' + val(st.description) + '</textarea>', 'Показывается в подвале сайта и используется как описание по умолчанию.') +
        '<div class="adm-form__row">' +
        ADM.field('Ссылка на Discord *', '<input name="discord" type="url" maxlength="300" placeholder="https://discord.gg/…" value="' + val(st.discord) + '">', 'Должна начинаться с http:// или https://.') +
        ADM.field('Контакты (текст в подвале)', '<input name="contacts" type="text" maxlength="200" placeholder="Например, Discord: bleach_clan" value="' + val(st.contacts) + '">') +
        '</div>';
      const clanBlock = '<div class="adm-form__row adm-form__row--3">' +
        ADM.field('Название клана', '<input name="clanName" type="text" maxlength="40" value="' + val(clan.name) + '">', 'Бренд сайта — BLEACH; поле меняет название в описаниях клана.') +
        ADM.field('Сервер', '<input name="clanServer" type="text" maxlength="60" value="' + val(clan.server) + '">') +
        ADM.field('Основатель', '<input name="clanFounder" type="text" maxlength="40" value="' + val(clan.founder) + '">') +
        '</div><div class="adm-form__row">' +
        ADM.field('Позиция в рейтинге (текст)', '<input name="clanPosition" type="text" maxlength="80" placeholder="Например, Топ-1 MagicWorld" value="' + val(clan.position) + '">') +
        ADM.field('Девиз клана на странице «Клан»', '<input name="clanMotto" type="text" maxlength="140" value="' + val(clan.motto) + '">') +
        '</div>' +
        ADM.field('Цель клана', '<textarea name="clanGoal" rows="2" maxlength="400">' + val(clan.goal) + '</textarea>');
      const joinBlock = ADM.field('Текст перед анкетой на странице «Вступление»', '<textarea name="joinIntro" rows="3" maxlength="600">' + val(st.joinIntro) + '</textarea>') +
        ADM.field('Требования к кандидатам (по одному на строке)', '<textarea name="joinRequirements" rows="5" maxlength="1200" placeholder="Адекватность и уважение к участникам клана.">' + val((st.joinRequirements || []).join('\n')) + '</textarea>', 'Показываются над формой заявки. Пустые строки игнорируются.');
      const blocks = '<div class="adm-checks">' + BLOCKS.map(([k, label, desc]) =>
        '<label class="adm-field adm-field--check"><input type="checkbox" name="block-' + k + '"' + (st.blocks && st.blocks[k] ? ' checked' : '') + '><span>' + esc(label) + '<span class="adm-field__hint" style="display:block;">' + esc(desc) + '</span></span></label>').join('') + '</div>' +
        '<div class="adm-note">Отключённый блок скрывается на главной странице. Остальные разделы сайта продолжают работать.</div>';
      const seo = '<div class="adm-form__row">' +
        ADM.field('SEO title *', '<input name="seoTitle" type="text" maxlength="80" required value="' + val(st.seo && st.seo.title) + '">', 'Заголовок вкладки и поисковой выдачи. Рекомендуется до 60–70 символов.') +
        ADM.field('SEO description *', '<input name="seoDescription" type="text" maxlength="200" required value="' + val(st.seo && st.seo.description) + '">', 'Описание для поисковиков и соцсетей. Рекомендуется до 160 символов.') +
        '</div>';
      const socials = st.socials || {};
      const socialBlock = '<div class="adm-form__row">' +
        ADM.field('Discord', '<input name="socDiscord" type="url" maxlength="300" placeholder="https://discord.gg/…" value="' + val(socials.discord) + '">') +
        ADM.field('YouTube', '<input name="socYoutube" type="url" maxlength="300" placeholder="https://youtube.com/…" value="' + val(socials.youtube) + '">') +
        ADM.field('Telegram', '<input name="socTelegram" type="url" maxlength="300" placeholder="https://t.me/…" value="' + val(socials.telegram) + '">') +
        ADM.field('VK', '<input name="socVk" type="url" maxlength="300" placeholder="https://vk.com/…" value="' + val(socials.vk) + '">') +
        '</div><div class="adm-note">Пустые поля не выводятся в подвале. Ссылки должны начинаться с http:// или https://.</div>';
      const themeBlock = '<div class="adm-form__row">' +
        ADM.field('Тема оформления по умолчанию', '<select name="defaultTheme" id="adm-default-theme">' + B.THEMES.map((t) => '<option value="' + t.key + '"' + (st.defaultTheme === t.key ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select>', 'Применяется к новым посетителям и к тем, кто ещё не выбрал свою тему. Личный выбор пользователей не перезаписывается.') +
        '<div class="adm-field"><span>Предпросмотр палитры</span><div id="adm-theme-preview" class="flex-wrap" aria-live="polite"></div></div>' +
        '</div><div class="adm-note">Сейчас тем пять: Crimson Dynasty (фирменная), Graphite, Amethyst, Emerald, Ocean. Пользователи выбирают тему в личном кабинете: «Персонализация» → «Оформление».</div>';
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Настройки сайта</div><div class="adm__section-sub">Тексты, блоки главной страницы, контакты, SEO, соцсети и тема по умолчанию. Изменения применяются сразу после сохранения и записываются в журнал.</div></div><div class="adm__head-actions"><button type="button" class="btn btn--primary btn--small" data-adm-act="save-settings">Сохранить настройки</button></div></div>' +
        '<form class="adm-form" id="adm-settings-form" data-adm-form="settings" novalidate>' +
        ADM.panel('Основное', 'Название, девиз, описание и контакты', main) +
        ADM.panel('Информация о клане', 'Данные для страниц «Клан» и «Главная»', clanBlock) +
        ADM.panel('Страница «Вступление»', 'Вступительный текст и требования к кандидатам', joinBlock) +
        ADM.panel('Блоки главной страницы', 'Видимость разделов на главной', blocks) +
        ADM.panel('SEO', 'Заголовок и описание для поисковых систем', seo) +
        ADM.panel('Социальные сети', 'Ссылки в подвале сайта', socialBlock) +
        ADM.panel('Тема по умолчанию', 'Оформление для новых и неавторизованных посетителей', themeBlock) +
        '<div class="adm-panel" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;"><div class="adm-panel__sub" style="margin:0;">После сохранения настройки сразу применятся на всех страницах сайта.</div><button type="submit" class="btn btn--primary" id="adm-settings-save">Сохранить настройки</button></div>' +
        '<div class="status-line" id="adm-settings-status" role="status" aria-live="polite"></div></form>';
      const select = ws.querySelector('#adm-default-theme');
      const prev = ws.querySelector('#adm-theme-preview');
      const paintPreview = () => {
        const t = B.THEMES.find((x) => x.key === (select ? select.value : st.defaultTheme)) || B.THEMES[0];
        if (prev) prev.innerHTML = t.swatches.map((c) => '<span style="width:30px;height:30px;border-radius:9px;border:1px solid color-mix(in srgb, var(--text) 18%, transparent);background:' + esc(c) + '" title="' + esc(c) + '"></span>').join('') + '<b style="font-size:13px;">' + esc(t.name) + '</b><span class="adm-field__hint" style="flex-basis:100%;">' + esc(t.desc) + '</span>';
      };
      if (select) select.addEventListener('change', paintPreview);
      paintPreview();
    };
    ADM.forms['settings'] = async function (form) {
      const statusEl = form.querySelector('#adm-settings-status');
      const btn = form.querySelector('#adm-settings-save');
      if (btn && btn.disabled) return;
      const before = s.db;
      const old = before.settings, oldClan = before.clan;
      const v = (name) => ADM.formVal(form, name);
      const nextClan = Object.assign({}, oldClan, { name: v('clanName') || 'BLEACH', server: v('clanServer') || 'MagicWorld', founder: v('clanFounder'), position: v('clanPosition'), motto: v('clanMotto') || oldClan.motto || old.motto, goal: v('clanGoal') });
      if (String(nextClan.name).trim().toLowerCase() === 'bleach') nextClan.name = 'BLEACH';
      const socials = { discord: v('socDiscord'), youtube: v('socYoutube'), telegram: v('socTelegram'), vk: v('socVk') };
      for (const [k, label] of [['discord', 'Discord'], ['youtube', 'YouTube'], ['telegram', 'Telegram'], ['vk', 'VK']]) {
        if (socials[k] && !B.safeUrl(socials[k])) { setStatus(statusEl, 'Ссылка «' + label + '» должна начинаться с http:// или https://.', 'error'); return; }
      }
      const blocks = {};
      BLOCKS.forEach(([k]) => { const cb = form.querySelector('[name="block-' + k + '"]'); blocks[k] = Boolean(cb && cb.checked); });
      const reqs = v('joinRequirements').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 12);
      const nextSettings = {
        siteName: v('siteName') || 'BLEACH',
        motto: v('motto') || old.motto,
        description: v('description') || old.description,
        discord: v('discord') || old.discord,
        contacts: v('contacts'),
        joinIntro: v('joinIntro') || old.joinIntro,
        joinRequirements: reqs,
        blocks: blocks,
        seo: { title: v('seoTitle'), description: v('seoDescription') },
        socials: socials,
        defaultTheme: B.THEME_KEYS.indexOf(v('defaultTheme')) !== -1 ? v('defaultTheme') : old.defaultTheme
      };
      if (v('siteName').length < 2) { setStatus(statusEl, 'Название сайта должно быть не короче 2 символов.', 'error'); return; }
      if (!B.safeUrl(v('discord'))) { setStatus(statusEl, 'Ссылка на Discord должна начинаться с http:// или https://.', 'error'); return; }
      if (!reqs.length) { setStatus(statusEl, 'Добавьте хотя бы одно требование к кандидатам.', 'error'); return; }
      if (v('seoTitle').length < 5) { setStatus(statusEl, 'SEO title должен быть не короче 5 символов.', 'error'); return; }
      if (v('seoDescription').length < 10) { setStatus(statusEl, 'SEO description должно быть не короче 10 символов.', 'error'); return; }
      const normalizeS = B.normalizeSettings(nextSettings);
      const prevSummary = { siteName: old.siteName, motto: old.motto, discord: old.discord, defaultTheme: old.defaultTheme, blocks: old.blocks, seo: old.seo };
      const nextSummary = { siteName: normalizeS.siteName, motto: normalizeS.motto, discord: normalizeS.discord, defaultTheme: normalizeS.defaultTheme, blocks: normalizeS.blocks, seo: normalizeS.seo };
      const clanPrev = { name: oldClan.name, server: oldClan.server, founder: oldClan.founder, position: oldClan.position, motto: oldClan.motto, goal: oldClan.goal };
      if (JSON.stringify(prevSummary) === JSON.stringify(nextSummary) && JSON.stringify(clanPrev) === JSON.stringify(nextClan)) { setStatus(statusEl, 'Изменений нет.', ''); return; }
      if (btn) { btn.disabled = true; btn.classList.add('is-loading'); }
      setStatus(statusEl, '', '');
      try {
        const nextDb = B.clone(before);
        nextDb.settings = normalizeS;
        nextDb.clan = nextClan;
        const changedClan = JSON.stringify(clanPrev) !== JSON.stringify(nextClan);
        const jEntry = ADM.journalEntry('settings.update', 'Настройки сайта' + (old.defaultTheme !== normalizeS.defaultTheme ? ' · тема по умолчанию: ' + normalizeS.defaultTheme : ''), Object.assign({}, prevSummary, changedClan ? { clan: clanPrev } : {}), Object.assign({}, nextSummary, changedClan ? { clan: nextClan } : {}));
        await B.saveState(nextDb, jEntry);
        ADM.pushJournal(jEntry);
        B.toast('Настройки сохранены', 'success');
        ADM.renderCurrent();
      } catch (err) {
        setStatus(statusEl, 'Не удалось сохранить: ' + ADM.errText(err), 'error');
        B.toast('Не удалось сохранить настройки', 'error');
      } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('is-loading'); } }
    };
    ADM.actions['save-settings'] = () => {
      const f = document.getElementById('adm-settings-form');
      if (!f) return;
      if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    };
  }
  settingsInit();

  /* ============================================================
     ЖУРНАЛ ДЕЙСТВИЙ (только чтение)
     ============================================================ */
  const JOURNAL_CATS = {
    all: 'Все действия',
    community: 'Сообщество и заявки',
    content: 'Контент и материалы',
    system: 'Статистика, настройки, форум'
  };
  function journalCat(action) {
    const a = String(action || '');
    if (/^(member|user|application)\./.test(a)) return 'community';
    if (/^(news|competition|achievement|history|wipe|diplomacy|honor)\./.test(a)) return 'content';
    if (/^(stats|settings)\./.test(a) || a.indexOf('suggestion') === 0) return 'system';
    return 'system';
  }
  function diffHtml(entry) {
    const hasPrev = entry.prev !== null && entry.prev !== undefined;
    const hasNext = entry.next !== null && entry.next !== undefined;
    if (!hasPrev && !hasNext) return '<span class="muted">Изменения не детализированы</span>';
    const fmtV = (v) => {
      if (v === null || v === undefined) return '—';
      if (typeof v === 'string') return v;
      try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
    };
    return '<div class="adm-diff">' +
      (hasPrev ? '<div class="adm-diff__row"><span class="adm-diff__tag adm-diff__tag--prev">Было</span><pre>' + esc(fmtV(entry.prev)) + '</pre></div>' : '') +
      (hasNext ? '<div class="adm-diff__row"><span class="adm-diff__tag adm-diff__tag--next">Стало</span><pre>' + esc(fmtV(entry.next)) + '</pre></div>' : '') +
      '</div>';
  }
  function journalInit() {
    const ui = ADM.uiFor('journal', { q: '', cat: 'all', page: 1, per: 15 });
    ui.per = 15;
    const filter = () => {
      const q = ui.q.trim().toLowerCase();
      let list = (ADM.data.journal || []).slice();
      if (ui.cat !== 'all') list = list.filter((e) => journalCat(e.action) === ui.cat);
      if (q) list = list.filter((e) => [e.admin, e.record, e.action, ADM.actionLabel(e.action)].some((v) => String(v || '').toLowerCase().includes(q)));
      return list.sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));
    };
    const renderList = () => {
      const box = document.getElementById('adm-journal-list');
      if (!box) return;
      const all = ADM.data.journal || [];
      if (ADM.data.errors && ADM.data.errors.journal) { box.innerHTML = ADM.empty('Не удалось загрузить журнал', ADM.data.errors.journal); return; }
      if (!all.length) { box.innerHTML = ADM.empty('Журнал пока пуст', 'Записи появятся после первых действий руководства в панели управления или модерации форума.'); return; }
      const r = ADM.paginate(filter(), ui.page, ui.per);
      ui.page = r.page;
      if (!r.slice.length) { box.innerHTML = ADM.empty('Ничего не найдено', 'Измените запрос или выберите другую категорию.'); return; }
      box.innerHTML = ADM.paginationHtml(r) + '<div class="adm-list" style="margin-top:12px;">' + r.slice.map((e) =>
        '<div class="adm-row" style="align-items:flex-start;flex-wrap:wrap;">' +
        '<span class="adm-row__avatar adm-row__avatar--letter">' + esc(String(e.admin || '?').charAt(0).toUpperCase()) + '</span>' +
        '<div class="adm-row__main"><div class="adm-row__title">' + esc(ADM.actionLabel(e.action)) + ' <span class="tag" style="margin-left:4px;">' + esc(e.action) + '</span></div>' +
        '<div class="adm-row__meta"><b style="color:var(--text);">' + esc(e.admin || '—') + '</b> · ' + esc(fmtDateTime(e.time)) + (e.record ? ' · ' + esc(e.record) : '') + '</div>' +
        '<details class="adm-details" style="margin-top:8px;"><summary>Показать «было / стало»</summary>' + diffHtml(e) + '</details></div>' +
        '<div class="adm-row__side"><span class="tag nowrap">' + esc(fmtDateTime(e.time)) + '</span></div></div>').join('') + '</div>' + ADM.paginationHtml(r);
    };
    ADM.sections.journal = function (ws) {
      const all = ADM.data.journal || [];
      const chips = Object.keys(JOURNAL_CATS).map((k) => {
        const cnt = k === 'all' ? all.length : all.filter((e) => journalCat(e.action) === k).length;
        return '<button type="button" class="chip' + (ui.cat === k ? ' is-active' : '') + '" data-chip-key="cat" data-chip-val="' + k + '">' + esc(JOURNAL_CATS[k]) + '<span class="chip__count">' + cnt + '</span></button>';
      }).join('');
      ws.innerHTML = '<div class="adm__page-head"><div><div class="adm__section-title" style="font-size:24px;">Журнал действий</div><div class="adm__section-sub">Неизменяемая история: кто из руководства, что и когда изменил, с прежними и новыми значениями. Записи доступны только руководству; редактирование и удаление в панели не предусмотрены.</div></div><div class="adm__head-actions"><button type="button" class="btn btn--ghost btn--small" data-adm-act="refresh-journal">Обновить журнал</button></div></div>' +
        ADM.panel('', '', '<div class="adm-toolbar"><div class="adm-search">' + ADM.ic('search') + '<input type="search" data-list-input placeholder="Поиск по администратору, записи, действию…" value="' + esc(ui.q) + '" aria-label="Поиск по журналу" autocomplete="off"></div></div>' +
          '<div class="chips" style="margin-bottom:14px;" role="group" aria-label="Категории действий">' + chips + '</div>' +
          '<div id="adm-journal-list"></div>');
      ADM.listFn = renderList;
      ADM.pageFn = (p) => { ui.page = p; renderList(); };
      renderList();
    };
    ADM.actions['refresh-journal'] = async (el) => {
      ADM.btnBusy(el, true, 'Обновляем...');
      try {
        if (s.preview) { await ADM.refreshData({ silent: true }); }
        else { ADM.data.journal = await B.loadJournal(); }
        B.toast('Журнал обновлён', 'success');
        ADM.renderCurrent();
      } catch (err) { B.toast('Не удалось обновить журнал: ' + ADM.errText(err), 'error'); ADM.btnBusy(el, false); }
    };
  }
  journalInit();
})();
