/* Review tour: index.html?tour walks every window changed after the stand
   snapshots, one step at a time, each opened in the state worth looking at.
   A review aid, not part of the store: without ?tour this file does nothing.
   Alt+→ / Alt+← page through; the step number stays in the address. */
(() => {
  const q = new URLSearchParams(location.search);
  if (!q.has('tour')) return;

  /* back to a plain catalog: windows, menus, dialogs and the guest closed */
  function reset() {
    closeMenus();
    if (ASK) closeAsk();
    state.contact = null; renderContact();
    state.priceFor = null; renderPrice();
    state.detail = null; state.reviewing = null;
    state.mineSel = null; state.supSel = null; state.supBox = null; state.supState = 'all';
    ADM.customer = null; ADM.custQuery = '';
    if (GUEST) { GUEST = false; applyPersona(); }
    state.page = 'store';
  }
  const account = (sec, then) => () => { state.page = 'account'; state.acct = sec; render(); then && then(); };
  const mine = (id, tab) => () => {
    state.page = 'account'; state.acct = 'published'; render();
    openMine(id); state.mineTab = tab; renderAccount();
  };
  const card = (id, then) => () => { openDetail(id); then && then(); };
  const scrollTo = sel => { const el = $(sel); if (el) el.scrollIntoView({ block:'start' }); };
  const guest = fn => () => { GUEST = true; applyPersona(); fn(); };
  const click = sel => { const el = $(sel); if (el) el.click(); };

  const STEPS = [
    /* ------------------------------ кабинет ------------------------------ */
    ['Кабинет', 'My published', 'Строка таблицы теперь открывает страницу расширения. Цена в строке по-прежнему открывает быстрое окно цены.',
      account('published')],
    ['Кабинет', 'Быстрое окно цены', 'Та же форма, что и во вкладке Price: теперь у них общий код. Здесь без Trial и «Free for».',
      account('published', () => openPrice('import-svg'))],
    ['Кабинет', 'Расширение · Versions', 'Плашка как на админской странице пакета, вкладки — сегменты. Версии с причиной отказа и раскрытым путём (1.0.1 застряла на подписи).',
      mine('import-svg', 'versions')],
    ['Кабинет', 'Расширение · Price', 'Полная форма цены: планы, Yearly, Trial, «Free for» (реселлеры, команда ENCY), Save price.',
      mine('import-svg', 'price')],
    ['Кабинет', 'Расширение · Access', 'Кто видит (три радио-карточки), тестеры, компании-тестеры чипами, бесплатная лицензия. Save активен только при изменениях.',
      mine('import-svg', 'access')],
    ['Кабинет', 'Расширение · Publishing', 'GitHub, команда dotnet nuget push, ключи публикации. Нажми Issue a key — ключ покажется один раз.',
      mine('import-svg', 'publishing')],
    ['Кабинет', 'Расширение · Languages', 'Согласие на машинный перевод и 14 языков в две колонки (Deutsch — перевод автора).',
      mine('import-svg', 'languages')],
    ['Кабинет', 'Расширение · People', 'Владелец, соавторы, приглашение по email или имени (Enter тоже работает).',
      mine('helloency', 'people')],
    ['Кабинет', 'Organizations', 'Приглашение сверху (Accept / Decline, бейдж в меню), таблица организаций, Collaborations.',
      account('orgs')],
    ['Кабинет', 'Support · Inbox', 'Обращения покупателей к автору: фильтры по статусу и расширению, переписка справа, ответ и Close the request.',
      account('support', () => { state.supSel = 't1'; renderAccount(); })],
    ['Кабинет', 'Support · My requests', 'Свои обращения к другим авторам; статусы читаются со стороны покупателя.',
      account('support', () => { state.supBox = 'mine'; state.supSel = 't5'; renderAccount(); })],

    /* --------------------------- публичная часть -------------------------- */
    ['Публичная часть', 'Карточка · отзывы', 'Новый блок Reviews под About. В шапке окна — Write a review. В Details — Contact support и Manual · 4 pages.',
      card('camagent', () => scrollTo('#dReviews'))],
    ['Публичная часть', 'Карточка · свой отзыв', 'Форма отзыва в блоке Reviews. Свой отзыв помечен «· you», кнопка в шапке становится Edit your review.',
      card('directcladding', () => { state.reviewing = 'directcladding'; renderDetail(); scrollTo('#dReviews'); })],
    ['Публичная часть', 'Contact support', 'Окно поверх карточки: тип обращения, текст до 4000, до 3 скриншотов. Отправленное попадает в Support → My requests.',
      card('camagent', () => openContact('camagent'))],
    ['Публичная часть', 'Документация', 'Страницы слева, Previous / Next внизу, назад — к карточке.',
      () => openDocs('camagent')],
    ['Публичная часть', 'Меню языка', 'Глобус в шапке: машинный перевод страниц, Auto и 15 языков.',
      () => { render(); renderLangMenu(); openMenu($('#langMenu'), $('#langBtn')); }],
    ['Публичная часть', 'Гость · каталог', 'После Log out: Sign in вместо аккаунта, нет Moderation и избранного. Install просит войти.',
      guest(() => render())],
    ['Публичная часть', 'Гость · карточка', '«Sign in to buy», «Sign in to contact support», «Sign in to leave a review».',
      guest(() => openDetail('loading-game'))],
    ['Публичная часть', 'Гость · кабинет', 'Кабинет за входом.',
      guest(() => { state.page = 'account'; state.acct = 'profile'; render(); })],
    ['Публичная часть', 'Страница не найдена', 'Ссылка ?ext=<неизвестный id>. Copy link теперь даёт ссылку вида ?ext=camagent.',
      () => { state.page = 'notfound'; render(); }],

    /* ------------------------------- админка ------------------------------ */
    ['Админка · Moderation', 'Меню по группам', 'Пять групп стенда: Moderation, Catalogue, People, Money, Store. Бейджи у Moderation и Payouts.',
      account('moderation')],
    ['Админка · Moderation', 'Отказ с причиной', 'Reject теперь спрашивает причину; без неё кнопка неактивна.',
      account('moderation', () => click('[data-amoddec="reject"]'))],
    ['Админка · Moderation', 'Pipeline', 'Пять шагов на линии: что стоит сейчас (из живых очередей) и три последних прохода.',
      account('pipeline')],
    ['Админка · Moderation', 'Moderation rules', 'Три списка слов рядом: счётчик, Save появляется при изменении, Back to default.',
      account('rules')],
    ['Админка · Moderation', 'Reviews', 'Все отзывы магазина; Hide убирает отзыв с карточки, Show возвращает.',
      account('areviews')],
    ['Админка · Catalogue', 'Categories', 'Add a category и Edit — строкой в таблице. Внизу category:-теги пакетов: Create it или Point.',
      account('categories')],
    ['Админка · Catalogue', 'Tags', 'Словарь тегов с «Also written as», ниже — теги авторов вне словаря с Adopt.',
      account('tags')],
    ['Админка · People', 'Customers', 'Покупатель найден: заказы (Refund), лицензии (Set an end, Revoke), Grant внизу.',
      account('customers', () => { ADM.custQuery = ADM.customer = 'charlie@millworks.example'; renderAccount(); })],
    ['Админка · People', 'Admins', 'У кого роль Admin (Take the role) и запасные способы — из Settings.',
      account('admins')],
    ['Админка · Money', 'Payments', 'Фильтры со счётчиками, поиск, сумма и доля магазина по комиссии из Settings.',
      account('apayments')],
    ['Админка · Money', 'Payouts', 'Пакет сентября ждёт подтверждения; отложенные строки объясняют причину. Confirm and send.',
      account('payouts')],
    ['Админка · Money', 'Reconciliation', 'Состояние после прохода: три источника и где они расходятся.',
      account('reconcile', () => { ADM.reconciled = nowStamp(); renderAccount(); })],
    ['Админка · Money', 'Stripe events', 'События Stripe, фильтр «Only not processed», Replay у упавших.',
      account('stripe')],
    ['Админка · Store', 'Legal documents', 'Документы с версиями и статусом, ниже — кто их принял.',
      account('legal')],
    ['Админка · Store', 'Health', 'Сервисы и их состояние; Ask again переспрашивает.',
      account('health')],
    ['Админка · Store', 'Feeds', 'Основной фид и добавление копий.',
      account('feeds')],
    ['Админка · Store', 'Translations', 'Что ждёт перевода (14 языков чипами), ключи скилла.',
      account('translations')],
    ['Админка · Store', 'Translations · запуск', 'Окно перед запуском: что уходит, модель, цена. После Translate чипы заполняются по очереди.',
      account('translations', () => click('[data-adm="translate"]'))],
    ['Админка · Store', 'Settings', 'Четыре группы; у изменённого значения — Save, у не-дефолтного — Back to default; «after a restart» жёлтым.',
      account('settings')],
    ['Админка · Store', 'Phone', 'Телефоны модераторов и приложение.',
      account('phone')],
    ['Админка · Store', 'Phone · подключение', 'QR и подтверждение на компьютере.',
      account('phone', () => click('[data-adm="phone-connect"]'))],
  ];

  let at = Math.min(Math.max(1, parseInt(q.get('tour'), 10) || 1), STEPS.length) - 1;

  const panel = document.createElement('div');
  panel.className = 'tour';
  document.body.appendChild(panel);

  function show(i) {
    at = (i + STEPS.length) % STEPS.length;
    const [grp, title, note, run] = STEPS[at];
    reset();
    $('#storeBody').scrollTop = 0;
    run();
    history.replaceState(null, '', `${location.pathname}?tour=${at + 1}`);
    panel.innerHTML = `
      <div class="tour__top">
        <span class="tour__grp">${grp}</span>
        <span class="tour__n">${at + 1} / ${STEPS.length}</span>
        <button class="tour__x" data-tour="close" title="Выйти из просмотра"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="tour__title">${title}</div>
      <p class="tour__note">${note}</p>
      <div class="tour__foot">
        <button class="btn-secondary" data-tour="prev"><svg><use href="#i-back"/></svg>Назад</button>
        <select class="field tour__jump" data-tour="jump">${STEPS.map(([g, t], j) =>
          `<option value="${j}" ${j === at ? 'selected' : ''}>${j + 1}. ${g.replace('Админка · ', '')} — ${t}</option>`).join('')}</select>
        <button class="btn-primary" data-tour="next">Дальше<svg><use href="#i-chev"/></svg></button>
      </div>`;
  }

  /* the panel's own clicks must not reach the page's "click outside closes
     the menu" listener, or a step that opens a menu shuts it at once */
  panel.addEventListener('click', ev => {
    ev.stopPropagation();
    const b = ev.target.closest('[data-tour]');
    if (!b) return;
    if (b.dataset.tour === 'next') show(at + 1);
    if (b.dataset.tour === 'prev') show(at - 1);
    if (b.dataset.tour === 'close') { reset(); panel.remove(); history.replaceState(null, '', location.pathname); render(); }
  });
  panel.addEventListener('change', ev => { if (ev.target.dataset.tour === 'jump') show(+ev.target.value); });
  document.addEventListener('keydown', ev => {
    if (!ev.altKey || !panel.isConnected) return;
    if (ev.key === 'ArrowRight') { ev.preventDefault(); show(at + 1); }
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); show(at - 1); }
  });

  show(at);
})();
