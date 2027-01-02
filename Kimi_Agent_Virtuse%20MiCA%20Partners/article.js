/* Virtuse Brief story reader (article.html + pre-rendered /stories/ pages).
   Needs brief-chrome.js loaded first. */
(function () {
  'use strict';

  var LANGS = {
    en: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '', locale: 'en-GB', worker: 'en', dir: '', concierge: true,
      desks: { mining: 'Mining', treasury: 'Treasury', custody: 'Custody', policy: 'Policy', macro: 'Macro', markets: 'Markets' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Bitcoin Data', navHub: 'Hub', navGet: 'Subscribe',
        crumbList: 'Blog', crumbStories: 'Blog', by: 'By', desk: ' desk', block: 'Block', readTime: ' min',
        image: 'Image', sources: 'Sources', aboutAuthor: 'About the author',
        authorBio: 'Founder & CEO of Virtuse',
        share: 'Share', shareOn: 'Share on', copyLink: 'Copy link', copied: 'Link copied', copyFailed: 'Could not copy. Copy the address from the browser bar.', moreShare: 'More sharing options',
        nostrCopied: 'Copied. Paste it into your Nostr app.', openPrimal: 'Open Primal', back: '← All stories',
        inStory: 'In this story', onVirtuse: 'On Virtuse', ovAlt: 'Not sure? Compare partners in 60 seconds →',
        ovNote: 'Partner services. Not financial advice.',
        capKicker: 'Virtuse Brief', capDek: 'What moves your money. Every Monday.',
        bsuStory: 'Get Virtuse Brief every Monday, in your inbox.', bsuClaim: 'What moves your money.', bsuTopics: 'Macro, markets, inflation, AI and Bitcoin.',
        bsuEmail: 'Email address', bsuBtn: 'Subscribe for free', bsuFine: 'Free. Unsubscribe with one click. Not investment advice.', bsuMore: 'See the latest issue →',
        followVirtuse: 'Follow Virtuse',
        more: 'More from the desk', moreAll: 'All stories', readMore: 'Read',
        emailReq: 'Email is required.', sending: 'Sending', subOk: 'You are on the list. Check your inbox.',
        subErr: 'Could not join the list. Try again.', netErr: 'Network error. Try again.',
        footAbout: 'About', footTerms: 'Terms', footPrivacy: 'Privacy', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. All rights reserved. Not financial advice.', footOpLabel: 'Operator', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovakia · Company ID (IČO) 36 709 042 · VAT ID SK2022293042 · Commercial Register of the Municipal Court Bratislava III, section Sa, file No. 4452/B · info@virtuse.com',
        errTitle: 'Story not found', errText: 'This story may have been moved or unpublished. Browse the full archive instead.', errCta: 'All stories'
      },
      services: {
        mining: ['Mine Bitcoin with vetted partners', 'Hosting and home-mining hardware partners compared on cost and payout.', 'Compare mining partners'],
        treasury: ['Bitcoin for your balance sheet', 'Custody, execution and reporting partners for companies and family offices.', 'See treasury partners'],
        custody: ['Hold your own keys', 'Hardware wallets and multi-sig tooling from vetted partners.', 'Compare custody options'],
        policy: ['Get your Bitcoin taxes right', 'Country-specific reports from tax software partners.', 'See tax partners'],
        macro: ['Borrow against Bitcoin instead of selling', 'Bitcoin-backed loans from vetted lenders, from 5% p.a.', 'Compare loan partners'],
        markets: ['Compare where to buy Bitcoin', 'Vetted, regulated platforms side by side. Fees, custody and payout in one view.', 'Compare partners']
      }
    },
    sk: {
      api: 'https://blog.virtuse.com/sk/wp-json/wp/v2/posts', category: 26,
      listPage: 'sk/stories/', suffix: '&lang=sk', locale: 'sk-SK', worker: 'sk', dir: 'sk/', concierge: true,
      desks: { mining: 'Ťažba', treasury: 'Treasury', custody: 'Úschova', policy: 'Regulácia', macro: 'Makro', markets: 'Trhy' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Bitcoin dáta', navHub: 'Hub', navGet: 'Odoberať',
        crumbList: 'Blog', crumbStories: 'Blog', by: 'Autor', desk: '', block: 'Blok', readTime: ' min',
        image: 'Obrázok', sources: 'Zdroje', aboutAuthor: 'O autorovi',
        authorBio: 'Zakladateľ a CEO Virtuse',
        share: 'Zdieľať', shareOn: 'Zdieľať na', copyLink: 'Kopírovať odkaz', copied: 'Odkaz skopírovaný', copyFailed: 'Kopírovanie zlyhalo. Skopírujte adresu z prehliadača.', moreShare: 'Ďalšie možnosti zdieľania',
        nostrCopied: 'Skopírované. Vložte to do svojej Nostr aplikácie.', openPrimal: 'Otvoriť Primal', back: '← Všetky články',
        inStory: 'V tomto článku', onVirtuse: 'Na Virtuse', ovAlt: 'Neviete si rady? Porovnajte partnerov za 60 sekúnd →',
        ovNote: 'Služby partnerov. Nie je to finančné poradenstvo.',
        capKicker: 'Virtuse Brief', capDek: 'Čo hýbe vašimi peniazmi. Každý pondelok.',
        bsuStory: 'Nové vydanie Virtuse Brief vám každý pondelok pošleme do schránky.', bsuClaim: 'Čo hýbe vašimi peniazmi.', bsuTopics: 'Makro, trhy, inflácia, AI aj Bitcoin.',
        bsuEmail: 'E-mailová adresa', bsuBtn: 'Odoberať zadarmo', bsuFine: 'Zadarmo. Odhlásenie jedným klikom. Nie je to investičné poradenstvo.', bsuMore: 'Pozrite si posledné vydanie →',
        followVirtuse: 'Sledujte Virtuse',
        more: 'Ďalšie články', moreAll: 'Všetky články', readMore: 'Čítať',
        emailReq: 'Zadajte e-mail.', sending: 'Odosielam', subOk: 'Hotovo. Skontrolujte si schránku.',
        subErr: 'Prihlásenie sa nepodarilo. Skúste to znova.', netErr: 'Chyba siete. Skúste to znova.',
        footAbout: 'O nás', footTerms: 'Obchodné podmienky', footPrivacy: 'Ochrana osobných údajov', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Všetky práva vyhradené.', footOpLabel: 'Prevádzkovateľ', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka · IČO 36 709 042 · IČ DPH SK2022293042 · zapísaná v Obchodnom registri Mestského súdu Bratislava III, oddiel Sa, vložka č. 4452/B · info@virtuse.com',
        errTitle: 'Článok sa nenašiel', errText: 'Tento článok mohol byť presunutý alebo stiahnutý. Prezrite si celý archív.', errCta: 'Všetky články'
      },
      services: {
        mining: ['Ťažte Bitcoin s overenými partnermi', 'Hosting, cloud a hardvér porovnané podľa nákladov a výplat.', 'Porovnať partnerov'],
        treasury: ['Bitcoin v súvahe firmy', 'Úschova, vykonávanie obchodov a reporting pre firmy a family offices.', 'Treasury partneri'],
        custody: ['Majte vlastné kľúče', 'Hardvérové peňaženky a multi-sig od overených partnerov.', 'Porovnať úschovu'],
        policy: ['Priznajte dane z Bitcoinu správne', 'Daňové prehľady podľa krajiny od softvérových partnerov.', 'Daňoví partneri'],
        macro: ['Požičajte si namiesto predaja', 'Pôžičky so zábezpekou v Bitcoine od 5 % p. a.', 'Porovnať pôžičky'],
        markets: ['Kde kúpiť Bitcoin', 'Overené regulované platformy vedľa seba: poplatky, úschova, výplata.', 'Porovnať partnerov']
      }
    },
    // WPML's Russian feed only answers on the shared /wp-json/ path with an
    // explicit lang=ru query param (no /ru/wp-json/ alias like sk has).
    ru: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 57, lang: 'ru',
      listPage: 'ru/stories/', suffix: '&lang=ru', locale: 'ru-RU', worker: 'ru', dir: 'ru/', concierge: true,
      desks: { mining: 'Майнинг', treasury: 'Treasury', custody: 'Хранение', policy: 'Регулирование', macro: 'Макро', markets: 'Рынки' },
      ui: {
        navIssues: 'Рассылка', navBlog: 'Блог', navData: 'Данные о Биткоине', navHub: 'Хаб', navGet: 'Подписаться',
        crumbList: 'Блог', crumbStories: 'Блог', by: 'Автор', desk: '', block: 'Блок', readTime: ' мин',
        image: 'Фото', sources: 'Источники', aboutAuthor: 'Об авторе',
        authorBio: 'Основатель и CEO Virtuse. Пишет о Биткоине, макроэкономике и будущем денег.',
        share: 'Поделиться', shareOn: 'Поделиться в', copyLink: 'Копировать ссылку', copied: 'Ссылка скопирована', copyFailed: 'Не удалось скопировать. Скопируйте адрес из браузера.', moreShare: 'Другие способы поделиться',
        nostrCopied: 'Скопировано. Вставьте в своё Nostr-приложение.', openPrimal: 'Открыть Primal', back: '← Все статьи',
        inStory: 'В этой статье', onVirtuse: 'На Virtuse', ovAlt: 'Не уверены? Сравните партнёров за 60 секунд →',
        ovNote: 'Услуги партнёров. Не является финансовой рекомендацией.',
        capKicker: 'Virtuse Brief', capDek: 'Что движет вашими деньгами. Каждый понедельник.',
        bsuStory: 'Новый выпуск Virtuse Brief каждый понедельник у вас на почте.', bsuClaim: 'Что движет вашими деньгами.', bsuTopics: 'Макроэкономика, рынки, инфляция, ИИ и Биткоин.',
        bsuEmail: 'Электронная почта', bsuBtn: 'Подписаться бесплатно', bsuFine: 'На английском языке. Бесплатно. Отписка одним кликом. Это не инвестиционная рекомендация.', bsuMore: 'Посмотреть последний выпуск →',
        more: 'Ещё статьи', moreAll: 'Все статьи', readMore: 'Читать',
        emailReq: 'Укажите e-mail.', sending: 'Отправка', subOk: 'Готово. Проверьте почту.',
        subErr: 'Не удалось подписаться. Попробуйте ещё раз.', netErr: 'Ошибка сети. Попробуйте ещё раз.',
        footAbout: 'О нас', footTerms: 'Условия использования', footPrivacy: 'Политика конфиденциальности', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Все права защищены.', footOpLabel: 'Оператор', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Словакия · Идентификационный номер (IČO) 36 709 042 · Номер плательщика НДС SK2022293042 · зарегистрирована в Торговом реестре Городского суда Братислава III, раздел Sa, № 4452/B · info@virtuse.com',
        errTitle: 'Статья не найдена', errText: 'Возможно, статья перемещена или снята с публикации. Посмотрите полный архив.', errCta: 'Все статьи'
      },
      services: {
        mining: ['Майнинг с проверенными партнёрами', 'Хостинг, облако и оборудование: сравнение затрат и выплат.', 'Сравнить партнёров'],
        treasury: ['Биткоин на балансе компании', 'Хранение, исполнение и отчётность для компаний и семейных офисов.', 'Партнёры'],
        custody: ['Храните свои ключи', 'Аппаратные кошельки и мультиподпись от проверенных партнёров.', 'Сравнить хранение'],
        policy: ['Налоги на Биткоин без ошибок', 'Отчёты по странам от налоговых сервисов.', 'Налоговые партнёры'],
        macro: ['Займите под залог Биткоина вместо продажи', 'Займы под залог Биткоина от 5% годовых.', 'Сравнить займы'],
        markets: ['Где купить Биткоин', 'Проверенные регулируемые платформы: комиссии, хранение, вывод.', 'Сравнить партнёров']
      }
    },
    // The languages below have no WordPress feed of their own yet: the story
    // is the English original (lang: 'en' for WPML), the interface and all
    // links are in the page language.
    uk: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=uk', locale: 'uk-UA', worker: 'uk', dir: 'uk/', concierge: true,
      desks: { mining: 'Майнінг', treasury: 'Казначейство', custody: 'Зберігання', policy: 'Регулювання', macro: 'Макро', markets: 'Ринки' },
      ui: {
        navIssues: 'Розсилка', navBlog: 'Блог', navData: 'Біткоїн-дані', navHub: 'Хаб', navGet: 'Підписатися',
        crumbList: 'Блог', by: 'Автор', desk: '', block: 'Блок', readTime: ' хв',
        image: 'Фото', sources: 'Джерела', aboutAuthor: 'Про автора',
        authorBio: 'Засновник і CEO Virtuse. Пише про Біткоїн, макроекономіку та майбутнє грошей.',
        share: 'Поділитися', shareOn: 'Поділитися в', copyLink: 'Копіювати посилання', copied: 'Посилання скопійовано',
        copyFailed: 'Не вдалося скопіювати. Скопіюйте адресу з браузера.', moreShare: 'Інші способи поділитися',
        nostrCopied: 'Скопійовано. Вставте у свій Nostr-застосунок.', openPrimal: 'Відкрити Primal', back: '← Усі статті',
        inStory: 'У цій статті', onVirtuse: 'На Virtuse', ovAlt: 'Не впевнені? Порівняйте партнерів за 60 секунд →',
        ovNote: 'Послуги партнерів. Не є фінансовою порадою.',
        capKicker: 'Virtuse Brief', capDek: 'Що рухає вашими грошима. Щопонеділка.',
        bsuStory: 'Новий випуск Virtuse Brief щопонеділка у вашій поштовій скриньці.', bsuClaim: 'Що рухає вашими грошима.', bsuTopics: 'Макроекономіка, ринки, інфляція, ШІ та Біткоїн.',
        bsuEmail: 'Електронна пошта', bsuBtn: 'Підписатися безкоштовно', bsuFine: 'Англійською мовою. Безкоштовно. Відписка одним кліком. Це не інвестиційна порада.', bsuMore: 'Переглянути останній випуск →',
        more: 'Ще статті', moreAll: 'Усі статті', readMore: 'Читати',
        emailReq: 'Вкажіть e-mail.', sending: 'Надсилання', subOk: 'Готово. Перевірте пошту.',
        subErr: 'Не вдалося підписатися. Спробуйте ще раз.', netErr: 'Помилка мережі. Спробуйте ще раз.',
        footAbout: 'Про нас', footTerms: 'Умови використання', footPrivacy: 'Політика конфіденційності', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Усі права захищені.', footOpLabel: 'Оператор', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Словаччина · Ідентифікаційний номер (IČO) 36 709 042 · Номер платника ПДВ SK2022293042 · зареєстрована в Торговому реєстрі Міського суду Братислава III, розділ Sa, № 4452/B · info@virtuse.com',
        errTitle: 'Статтю не знайдено', errText: 'Можливо, статтю перенесено або знято з публікації. Перегляньте повний архів.', errCta: 'Усі статті'
      },
      services: {
        mining: ['Майнінг із перевіреними партнерами', 'Хостинг, хмара та обладнання: порівняння витрат і виплат.', 'Порівняти партнерів'],
        treasury: ['Біткоїн на балансі компанії', 'Зберігання, виконання угод і звітність для компаній та сімейних офісів.', 'Партнери для казначейства'],
        custody: ['Зберігайте власні ключі', 'Апаратні гаманці та мультипідпис від перевірених партнерів.', 'Порівняти зберігання'],
        policy: ['Податки на Біткоїн без помилок', 'Звіти за країнами від податкових сервісів.', 'Податкові партнери'],
        macro: ['Позика під Біткоїн замість продажу', 'Позики під заставу Біткоїна від 5% річних.', 'Порівняти позики'],
        markets: ['Де купити Біткоїн', 'Перевірені регульовані платформи: комісії, зберігання, виведення.', 'Порівняти партнерів']
      }
    },
    de: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=de', locale: 'de-DE', worker: 'de', dir: 'de/', concierge: true,
      desks: { mining: 'Mining', treasury: 'Treasury', custody: 'Verwahrung', policy: 'Regulierung', macro: 'Makro', markets: 'Märkte' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Bitcoin-Daten', navHub: 'Hub', navGet: 'Abonnieren',
        crumbList: 'Blog', by: 'Von', desk: '', block: 'Block', readTime: ' Min.',
        image: 'Bild', sources: 'Quellen', aboutAuthor: 'Über den Autor',
        authorBio: 'Gründer und CEO von Virtuse. Schreibt über Bitcoin, Makroökonomie und die Zukunft des Geldes.',
        share: 'Teilen', shareOn: 'Teilen auf', copyLink: 'Link kopieren', copied: 'Link kopiert',
        copyFailed: 'Kopieren fehlgeschlagen. Kopieren Sie die Adresse aus der Adresszeile.', moreShare: 'Weitere Optionen zum Teilen',
        nostrCopied: 'Kopiert. Fügen Sie es in Ihre Nostr-App ein.', openPrimal: 'Primal öffnen', back: '← Alle Artikel',
        inStory: 'In diesem Artikel', onVirtuse: 'Auf Virtuse', ovAlt: 'Unsicher? Partner in 60 Sekunden vergleichen →',
        ovNote: 'Partnerleistungen. Keine Anlageberatung.',
        capKicker: 'Virtuse Brief', capDek: 'Was Ihr Geld bewegt. Jeden Montag.',
        bsuStory: 'Virtuse Brief, jeden Montag in Ihrem Postfach.', bsuClaim: 'Was Ihr Geld bewegt.', bsuTopics: 'Makro, Märkte, Inflation, KI und Bitcoin.',
        bsuEmail: 'E-Mail-Adresse', bsuBtn: 'Kostenlos abonnieren', bsuFine: 'Auf Englisch. Kostenlos. Abmeldung mit einem Klick. Keine Anlageberatung.', bsuMore: 'Zur aktuellen Ausgabe →',
        more: 'Weitere Artikel', moreAll: 'Alle Artikel', readMore: 'Lesen',
        emailReq: 'Bitte geben Sie Ihre E-Mail-Adresse ein.', sending: 'Wird gesendet', subOk: 'Geschafft. Bitte prüfen Sie Ihr Postfach.',
        subErr: 'Anmeldung fehlgeschlagen. Bitte erneut versuchen.', netErr: 'Netzwerkfehler. Bitte erneut versuchen.',
        footAbout: 'Über uns', footTerms: 'AGB', footPrivacy: 'Datenschutzerklärung', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Alle Rechte vorbehalten.', footOpLabel: 'Betreiber', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slowakei · Firmennummer (IČO) 36 709 042 · USt-IdNr. SK2022293042 · eingetragen im Handelsregister des Stadtgerichts Bratislava III, Abteilung Sa, Einlage Nr. 4452/B · info@virtuse.com',
        errTitle: 'Artikel nicht gefunden', errText: 'Dieser Artikel wurde möglicherweise verschoben oder entfernt. Durchsuchen Sie das Archiv.', errCta: 'Alle Artikel'
      },
      services: {
        mining: ['Bitcoin-Mining mit geprüften Partnern', 'Hosting-, Cloud- und Hardware-Partner nach Kosten und Auszahlung verglichen.', 'Mining-Partner vergleichen'],
        treasury: ['Bitcoin in der Unternehmensbilanz', 'Verwahrung, Ausführung und Reporting für Unternehmen und Family Offices.', 'Treasury-Partner ansehen'],
        custody: ['Behalten Sie Ihre eigenen Schlüssel', 'Hardware-Wallets und Multi-Sig-Lösungen von geprüften Partnern.', 'Verwahrung vergleichen'],
        policy: ['Bitcoin-Steuern richtig erledigen', 'Länderspezifische Berichte von Steuersoftware-Partnern.', 'Steuerpartner ansehen'],
        macro: ['Bitcoin beleihen statt verkaufen', 'Bitcoin-besicherte Kredite geprüfter Anbieter, ab 5 % p. a.', 'Kreditpartner vergleichen'],
        markets: ['Wo Sie Bitcoin kaufen', 'Geprüfte, regulierte Plattformen im Vergleich: Gebühren, Verwahrung, Auszahlung.', 'Partner vergleichen']
      }
    },
    fr: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=fr', locale: 'fr-FR', worker: 'fr', dir: 'fr/', concierge: true,
      desks: { mining: 'Minage', treasury: 'Treasury', custody: 'Conservation', policy: 'Réglementation', macro: 'Macro', markets: 'Marchés' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Données Bitcoin', navHub: 'Hub', navGet: 'S\'abonner',
        crumbList: 'Blog', by: 'Par', desk: '', block: 'Bloc', readTime: ' min',
        image: 'Image', sources: 'Sources', aboutAuthor: 'L’auteur',
        authorBio: 'Fondateur et CEO de Virtuse. Écrit sur le Bitcoin, la macroéconomie et l’avenir de la monnaie.',
        share: 'Partager', shareOn: 'Partager sur', copyLink: 'Copier le lien', copied: 'Lien copié',
        copyFailed: 'Copie impossible. Copiez l’adresse dans la barre du navigateur.', moreShare: 'Autres options de partage',
        nostrCopied: 'Copié. Collez-le dans votre application Nostr.', openPrimal: 'Ouvrir Primal', back: '← Tous les articles',
        inStory: 'Dans cet article', onVirtuse: 'Sur Virtuse', ovAlt: 'Vous hésitez ? Comparez les partenaires en 60 secondes →',
        ovNote: 'Services de partenaires. Pas un conseil financier.',
        capKicker: 'Virtuse Brief', capDek: 'Ce qui fait bouger votre argent. Chaque lundi.',
        bsuStory: 'Recevez Virtuse Brief chaque lundi dans votre boîte mail.', bsuClaim: 'Ce qui fait bouger votre argent.', bsuTopics: 'Macro, marchés, inflation, IA et Bitcoin.',
        bsuEmail: 'Adresse e-mail', bsuBtn: 'S’abonner gratuitement', bsuFine: 'En anglais. Gratuit. Désabonnement en un clic. Ceci n’est pas un conseil en investissement.', bsuMore: 'Voir le dernier numéro →',
        more: 'Autres articles', moreAll: 'Tous les articles', readMore: 'Lire',
        emailReq: 'Adresse e-mail requise.', sending: 'Envoi', subOk: 'C’est fait. Vérifiez votre boîte de réception.',
        subErr: 'Inscription impossible. Réessayez.', netErr: 'Erreur réseau. Réessayez.',
        footAbout: 'À propos', footTerms: 'CGU', footPrivacy: 'Politique de confidentialité', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Tous droits réservés.', footOpLabel: 'Exploitant', footOpText: ' : Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovaquie · N° d’identification (IČO) 36 709 042 · N° TVA SK2022293042 · immatriculée au registre du commerce du tribunal municipal de Bratislava III, section Sa, n° 4452/B · info@virtuse.com',
        errTitle: 'Article introuvable', errText: 'Cet article a peut-être été déplacé ou dépublié. Parcourez les archives.', errCta: 'Tous les articles'
      },
      services: {
        mining: ['Miner du Bitcoin avec des partenaires vérifiés', 'Hébergement, cloud et matériel comparés sur les coûts et les paiements.', 'Comparer les partenaires'],
        treasury: ['Le Bitcoin au bilan de l’entreprise', 'Conservation, exécution et reporting pour entreprises et family offices.', 'Voir les partenaires'],
        custody: ['Gardez vos propres clés', 'Portefeuilles matériels et multisig de partenaires vérifiés.', 'Comparer la conservation'],
        policy: ['Déclarez votre Bitcoin sans erreur', 'Rapports fiscaux par pays de nos partenaires logiciels.', 'Voir les partenaires fiscaux'],
        macro: ['Empruntez au lieu de vendre', 'Prêts garantis par du Bitcoin auprès de prêteurs vérifiés, dès 5 % par an.', 'Comparer les prêts'],
        markets: ['Où acheter du Bitcoin', 'Plateformes régulées et vérifiées côte à côte : frais, conservation, retrait.', 'Comparer les partenaires']
      }
    },
    es: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=es', locale: 'es-ES', worker: 'es', dir: 'es/', concierge: true,
      desks: { mining: 'Minería', treasury: 'Treasury', custody: 'Custodia', policy: 'Regulación', macro: 'Macro', markets: 'Mercados' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Datos de Bitcoin', navHub: 'Hub', navGet: 'Suscribirse',
        crumbList: 'Blog', by: 'Por', desk: '', block: 'Bloque', readTime: ' min',
        image: 'Imagen', sources: 'Fuentes', aboutAuthor: 'Sobre el autor',
        authorBio: 'Fundador y CEO de Virtuse. Escribe sobre Bitcoin, macroeconomía y el futuro del dinero.',
        share: 'Compartir', shareOn: 'Compartir en', copyLink: 'Copiar enlace', copied: 'Enlace copiado',
        copyFailed: 'No se pudo copiar. Copie la dirección desde el navegador.', moreShare: 'Más opciones para compartir',
        nostrCopied: 'Copiado. Péguelo en su aplicación de Nostr.', openPrimal: 'Abrir Primal', back: '← Todos los artículos',
        inStory: 'En este artículo', onVirtuse: 'En Virtuse', ovAlt: '¿No está seguro? Compare partners en 60 segundos →',
        ovNote: 'Servicios de partners. No es asesoramiento financiero.',
        capKicker: 'Virtuse Brief', capDek: 'Lo que mueve su dinero. Todos los lunes.',
        bsuStory: 'Reciba Virtuse Brief todos los lunes en su correo.', bsuClaim: 'Lo que mueve su dinero.', bsuTopics: 'Macro, mercados, inflación, IA y Bitcoin.',
        bsuEmail: 'Correo electrónico', bsuBtn: 'Suscribirse gratis', bsuFine: 'En inglés. Gratis. Baja con un solo clic. No es asesoramiento de inversión.', bsuMore: 'Ver el último número →',
        more: 'Más artículos', moreAll: 'Todos los artículos', readMore: 'Leer',
        emailReq: 'Indique su correo electrónico.', sending: 'Enviando', subOk: 'Listo. Revise su correo.',
        subErr: 'No se pudo completar la suscripción. Inténtelo de nuevo.', netErr: 'Error de red. Inténtelo de nuevo.',
        footAbout: 'Sobre nosotros', footTerms: 'Términos y condiciones', footPrivacy: 'Política de privacidad', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Todos los derechos reservados.', footOpLabel: 'Titular', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Eslovaquia · N.º de identificación (IČO) 36 709 042 · NIF-IVA SK2022293042 · inscrita en el Registro Mercantil del Tribunal Municipal de Bratislava III, sección Sa, n.º 4452/B · info@virtuse.com',
        errTitle: 'Artículo no encontrado', errText: 'Es posible que el artículo se haya movido o retirado. Consulte el archivo completo.', errCta: 'Todos los artículos'
      },
      services: {
        mining: ['Mine Bitcoin con partners verificados', 'Hosting, nube y hardware comparados por costes y pagos.', 'Comparar partners de minería'],
        treasury: ['Bitcoin en el balance de su empresa', 'Custodia, ejecución e informes para empresas y family offices.', 'Ver partners de tesorería'],
        custody: ['Guarde sus propias claves', 'Monederos de hardware y multifirma de partners verificados.', 'Comparar custodia'],
        policy: ['Declare su Bitcoin sin errores', 'Informes fiscales por país de partners de software fiscal.', 'Ver partners fiscales'],
        macro: ['Pida un préstamo en lugar de vender', 'Préstamos respaldados por Bitcoin de prestamistas verificados, desde el 5 % anual.', 'Comparar préstamos'],
        markets: ['Dónde comprar Bitcoin', 'Plataformas reguladas y verificadas, una junto a otra: comisiones, custodia y retiradas.', 'Comparar partners']
      }
    },
    pl: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=pl', locale: 'pl-PL', worker: 'pl', dir: 'pl/', concierge: true,
      desks: { mining: 'Kopanie', treasury: 'Treasury', custody: 'Przechowywanie', policy: 'Regulacje', macro: 'Makro', markets: 'Rynki' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Dane o Bitcoinie', navHub: 'Hub', navGet: 'Zapisz się',
        crumbList: 'Blog', by: 'Autor', desk: '', block: 'Blok', readTime: ' min',
        image: 'Zdjęcie', sources: 'Źródła', aboutAuthor: 'O autorze',
        authorBio: 'Założyciel i CEO Virtuse. Pisze o Bitcoinie, makroekonomii i przyszłości pieniądza.',
        share: 'Udostępnij', shareOn: 'Udostępnij w', copyLink: 'Kopiuj link', copied: 'Link skopiowany',
        copyFailed: 'Nie udało się skopiować. Proszę skopiować adres z paska przeglądarki.', moreShare: 'Więcej opcji udostępniania',
        nostrCopied: 'Skopiowano. Można wkleić w aplikacji Nostr.', openPrimal: 'Otwórz Primal', back: '← Wszystkie artykuły',
        inStory: 'W tym artykule', onVirtuse: 'Na Virtuse', ovAlt: 'Trudno wybrać? Porównanie partnerów w 60 sekund →',
        ovNote: 'Usługi partnerów. To nie jest porada finansowa.',
        capKicker: 'Virtuse Brief', capDek: 'Co wpływa na Państwa pieniądze. W każdy poniedziałek.',
        bsuStory: 'Nowe wydanie Virtuse Brief w każdy poniedziałek w Państwa skrzynce.', bsuClaim: 'Co wpływa na Państwa pieniądze.', bsuTopics: 'Makro, rynki, inflacja, AI i Bitcoin.',
        bsuEmail: 'Adres e-mail', bsuBtn: 'Zapisuję się za darmo', bsuFine: 'Po angielsku. Za darmo. Rezygnacja jednym kliknięciem. To nie jest doradztwo inwestycyjne.', bsuMore: 'Zobacz najnowsze wydanie →',
        more: 'Więcej artykułów', moreAll: 'Wszystkie artykuły', readMore: 'Czytaj',
        emailReq: 'Proszę podać adres e-mail.', sending: 'Wysyłanie', subOk: 'Gotowe. Proszę sprawdzić skrzynkę.',
        subErr: 'Nie udało się zapisać. Proszę spróbować ponownie.', netErr: 'Błąd sieci. Proszę spróbować ponownie.',
        footAbout: 'O nas', footTerms: 'Regulamin', footPrivacy: 'Polityka prywatności', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Wszelkie prawa zastrzeżone.', footOpLabel: 'Operator', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Słowacja · Nr identyfikacyjny (IČO) 36 709 042 · NIP UE SK2022293042 · wpisana do rejestru handlowego Sądu Miejskiego Bratysława III, sekcja Sa, nr 4452/B · info@virtuse.com',
        errTitle: 'Nie znaleziono artykułu', errText: 'Artykuł mógł zostać przeniesiony lub wycofany. Całe archiwum jest dostępne na liście artykułów.', errCta: 'Wszystkie artykuły'
      },
      services: {
        mining: ['Kop Bitcoina ze sprawdzonymi partnerami', 'Hosting, chmura i sprzęt porównane pod kątem kosztów i wypłat.', 'Porównaj partnerów'],
        treasury: ['Bitcoin w bilansie firmy', 'Przechowywanie, realizacja zleceń i raportowanie dla firm i family offices.', 'Partnerzy treasury'],
        custody: ['Trzymaj własne klucze', 'Portfele sprzętowe i multisig od sprawdzonych partnerów.', 'Porównaj przechowywanie'],
        policy: ['Rozlicz Bitcoina bez błędów', 'Raporty podatkowe dla każdego kraju od partnerów podatkowych.', 'Partnerzy podatkowi'],
        macro: ['Pożycz zamiast sprzedawać', 'Pożyczki pod zastaw Bitcoina od sprawdzonych pożyczkodawców, od 5% rocznie.', 'Porównaj pożyczki'],
        markets: ['Gdzie kupić Bitcoina', 'Sprawdzone, regulowane platformy obok siebie: opłaty, przechowywanie, wypłaty.', 'Porównaj partnerów']
      }
    },
    cs: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=cs', locale: 'cs-CZ', worker: 'cs', dir: 'cs/', concierge: true,
      desks: { mining: 'Těžba', treasury: 'Treasury', custody: 'Úschova', policy: 'Regulace', macro: 'Makro', markets: 'Trhy' },
      ui: {
        navIssues: 'Newsletter', navBlog: 'Blog', navData: 'Bitcoin data', navHub: 'Hub', navGet: 'Odebírat',
        crumbList: 'Blog', by: 'Autor:', desk: '', block: 'Blok', readTime: ' min',
        image: 'Obrázek', sources: 'Zdroje', aboutAuthor: 'O autorovi',
        authorBio: 'Zakladatel a CEO Virtuse. Píše o Bitcoinu, makroekonomii a budoucnosti peněz.',
        share: 'Sdílet', shareOn: 'Sdílet na', copyLink: 'Kopírovat odkaz', copied: 'Odkaz zkopírován',
        copyFailed: 'Kopírování se nezdařilo. Zkopírujte adresu z adresního řádku.', moreShare: 'Další možnosti sdílení',
        nostrCopied: 'Zkopírováno. Vložte do své aplikace Nostr.', openPrimal: 'Otevřít Primal', back: '← Všechny články',
        inStory: 'V tomto článku', onVirtuse: 'Na Virtuse', ovAlt: 'Nevíte si rady? Porovnejte partnery za 60 sekund →',
        ovNote: 'Služby partnerů. Nejde o finanční poradenství.',
        capKicker: 'Virtuse Brief', capDek: 'Co hýbe vašimi penězi. Každé pondělí.',
        bsuStory: 'Nové vydání Virtuse Brief vám každé pondělí pošleme do schránky.', bsuClaim: 'Co hýbe vašimi penězi.', bsuTopics: 'Makro, trhy, inflace, AI i Bitcoin.',
        bsuEmail: 'E-mailová adresa', bsuBtn: 'Odebírat zdarma', bsuFine: 'V angličtině. Zdarma. Odhlášení jedním kliknutím. Nejde o investiční poradenství.', bsuMore: 'Podívejte se na poslední vydání →',
        more: 'Další články', moreAll: 'Všechny články', readMore: 'Číst',
        emailReq: 'Zadejte e-mailovou adresu.', sending: 'Odesílání', subOk: 'Hotovo. Zkontrolujte svou schránku.',
        subErr: 'Přihlášení se nezdařilo. Zkuste to znovu.', netErr: 'Chyba sítě. Zkuste to znovu.',
        footAbout: 'O nás', footTerms: 'Obchodní podmínky', footPrivacy: 'Ochrana osobních údajů', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Všechna práva vyhrazena.', footOpLabel: 'Provozovatel', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovensko · IČO 36 709 042 · DIČ pro DPH SK2022293042 · zapsaná v obchodním rejstříku Městského soudu Bratislava III, oddíl Sa, vložka č. 4452/B · info@virtuse.com',
        errTitle: 'Článek nenalezen', errText: 'Článek byl možná přesunut nebo stažen. Projděte si celý archiv.', errCta: 'Všechny články'
      },
      services: {
        mining: ['Těžte Bitcoin s ověřenými partnery', 'Hosting, cloud a hardware porovnané podle nákladů a výplat.', 'Porovnat partnery pro těžbu'],
        treasury: ['Bitcoin v rozvaze firmy', 'Úschova, provádění obchodů a reporting pro firmy a family offices.', 'Partneři pro treasury'],
        custody: ['Vlastní klíče ve vlastních rukou', 'Hardwarové peněženky a multisig od ověřených partnerů.', 'Porovnat úschovu'],
        policy: ['Daně z Bitcoinu správně', 'Reporty pro jednotlivé země od partnerů s daňovým softwarem.', 'Daňoví partneři'],
        macro: ['Půjčka místo prodeje', 'Půjčky kryté Bitcoinem od ověřených věřitelů, od 5 % ročně.', 'Porovnat půjčky'],
        markets: ['Kde koupit Bitcoin', 'Ověřené, regulované platformy vedle sebe: poplatky, úschova, výplaty.', 'Porovnat partnery']
      }
    },
    hu: {
      api: 'https://blog.virtuse.com/wp-json/wp/v2/posts', category: 13, lang: 'en',
      listPage: 'stories/', suffix: '&lang=hu', locale: 'hu-HU', worker: 'hu', dir: 'hu/', concierge: true,
      desks: { mining: 'Bányászat', treasury: 'Treasury', custody: 'Letétkezelés', policy: 'Szabályozás', macro: 'Makró', markets: 'Piacok' },
      ui: {
        navIssues: 'Hírlevél', navBlog: 'Blog', navData: 'Bitcoin-adatok', navHub: 'Hub', navGet: 'Feliratkozás',
        crumbList: 'Blog', by: 'Szerző:', desk: '', block: 'Blokk', readTime: ' perc',
        image: 'Kép', sources: 'Források', aboutAuthor: 'A szerzőről',
        authorBio: 'A Virtuse alapítója és vezérigazgatója. Bitcoinról, makrogazdaságról és a pénz jövőjéről ír.',
        share: 'Megosztás', shareOn: 'Megosztás:', copyLink: 'Link másolása', copied: 'Link kimásolva',
        copyFailed: 'A másolás nem sikerült. Másolja ki a címet a böngészőből.', moreShare: 'További megosztási lehetőségek',
        nostrCopied: 'Kimásolva. Illessze be Nostr-alkalmazásába.', openPrimal: 'Primal megnyitása', back: '← Összes cikk',
        inStory: 'Ebben a cikkben', onVirtuse: 'A Virtuse-on', ovAlt: 'Bizonytalan? Partnerek összevetése 60 másodperc alatt →',
        ovNote: 'Partnerszolgáltatások. Nem befektetési tanácsadás.',
        capKicker: 'Virtuse Brief', capDek: 'Ami a pénzét mozgatja. Minden hétfőn.',
        bsuStory: 'A Virtuse Brief új száma minden hétfőn a postafiókjában.', bsuClaim: 'Ami a pénzét mozgatja.', bsuTopics: 'Makrogazdaság, piacok, infláció, AI és Bitcoin.',
        bsuEmail: 'E-mail-cím', bsuBtn: 'Ingyenes feliratkozás', bsuFine: 'Angol nyelven. Ingyenes. Leiratkozás egy kattintással. Nem befektetési tanácsadás.', bsuMore: 'A legfrissebb szám megtekintése →',
        more: 'További cikkek', moreAll: 'Összes cikk', readMore: 'Elolvasom',
        emailReq: 'Adja meg e-mail-címét.', sending: 'Küldés', subOk: 'Kész. Nézze meg a postafiókját.',
        subErr: 'A feliratkozás nem sikerült. Próbálja újra.', netErr: 'Hálózati hiba. Próbálja újra.',
        footAbout: 'Rólunk', footTerms: 'Felhasználási feltételek', footPrivacy: 'Adatvédelmi tájékoztató', footCopy: '© 2018–2026 Virtuse Wealth Management, a.s. Minden jog fenntartva.', footOpLabel: 'Üzemeltető', footOpText: ': Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Szlovákia · Cégazonosító (IČO) 36 709 042 · Közösségi adószám SK2022293042 · bejegyezve a Pozsonyi III. Városi Bíróság cégjegyzékébe, Sa szakasz, 4452/B szám · info@virtuse.com',
        errTitle: 'A cikk nem található', errText: 'Lehet, hogy a cikket áthelyezték vagy visszavonták. Böngéssze az archívumot.', errCta: 'Összes cikk'
      },
      services: {
        mining: ['Bitcoin-bányászat ellenőrzött partnerekkel', 'Hosting, felhő és hardver költség és kifizetés szerint összevetve.', 'Partnerek összehasonlítása'],
        treasury: ['Bitcoin a cég mérlegében', 'Letétkezelés, végrehajtás és riportolás cégeknek és family office-oknak.', 'Treasury-partnerek'],
        custody: ['Saját kulcsok, saját kézben', 'Hardvertárcák és multisig megoldások ellenőrzött partnerektől.', 'Letétkezelők összehasonlítása'],
        policy: ['Adózza helyesen a Bitcoint', 'Országonkénti adójelentések adószoftver-partnerektől.', 'Adópartnerek'],
        macro: ['Eladás helyett hitel', 'Bitcoin-fedezetű hitelek ellenőrzött hitelezőktől, évi 5%-tól.', 'Hitelek összehasonlítása'],
        markets: ['Hol vásároljon Bitcoint', 'Ellenőrzött, szabályozott platformok egymás mellett: díjak, őrzés, kivétel.', 'Partnerek összehasonlítása']
      }
    }
  };

  // Pre-rendered /stories/ pages set data-root (path back to the site root),
  // data-slug, data-lang (the story's own language) and data-story (their
  // own clean path). article.html?slug=… leaves them empty; ?lang= always
  // wins so a shared link can carry the reader's interface language.
  var HTML = document.documentElement;
  var ROOT = HTML.getAttribute('data-root') || '';
  var STORY = HTML.getAttribute('data-story') || '';
  var HUB = /^(?:(?:sk|ru)\/)?stories\/[^\/]+\/$/.test(STORY) ? STORY.replace(/[^\/]+\/$/, '') : '';
  var langCode = new URLSearchParams(location.search).get('lang') || HTML.getAttribute('data-lang');
  if (!LANGS[langCode]) langCode = 'en';
  var L = LANGS[langCode];

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function stripHtml(s) { var d = new DOMParser().parseFromString(s || '', 'text/html'); return (d.body.textContent || '').replace(/\s*\[…\]\s*$/, '…').trim(); }

  // Theme toggle, skip link and the CFO nav item / card come from brief-chrome.js
  // (one table for every Brief page); the reader's own strings win.
  var CHROME = window.VB_CHROME_ALL || {};
  var CTL = CHROME[langCode] || CHROME.en || {};
  for (var ck in CTL) if (L.ui[ck] == null) L.ui[ck] = CTL[ck];
  window.VB_CHROME_T = CTL;

  // Latest issue and signup page: Slovak has its own, every other language uses the English ones.
  function applyBriefCta() {
    var dir = langCode === 'sk' ? 'sk/' : '';
    var a = $('briefCtaLink'), f = $('footBrief');
    if (a) a.href = ROOT + dir + 'news.html?utm_source=brief&utm_medium=landing';
    if (f) f.href = ROOT + dir + 'brief.html';
  }

  // Visible author box. EN and SK (approved 2026-12-02): name, role, profile row.
  // No "10x HackerNoon Top Writer" and no writing line. Other languages keep
  // the credential and LinkedIn · HackerNoon. Same rows as stories-build/hubs.mjs.
  var HN_PROFILE = 'https://hackernoon.com/u/ras';
  var AUTHOR_PROFILES = {
    hackernoon: { id: 'authorHackerNoon', href: HN_PROFILE, label: 'HackerNoon' },
    medium: { id: 'authorMedium', href: 'https://rvasilisin.medium.com', label: 'Medium' },
    linkedin: { id: 'authorLinkedIn', href: 'https://www.linkedin.com/in/rastislav-vasilisin-11bb5819/', label: 'LinkedIn' },
    dennikn: { id: 'authorDennikN', href: 'https://dennikn.sk/autor/rvasilisin/', label: 'Denník N' },
    hlavne: { id: 'authorHlavne', href: 'https://blog.hlavnespravy.sk/author/rv/', label: 'Hlavné správy' }
  };
  var AUTHOR_ROWS = {
    en: ['hackernoon', 'medium', 'linkedin'],
    sk: ['hackernoon', 'dennikn', 'hlavne']
  };
  function fillAuthorLinks(links, keys) {
    links.textContent = '';
    keys.forEach(function (key, i) {
      if (i) {
        var sep = document.createElement('span');
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = ' · ';
        links.appendChild(sep);
      }
      var p = AUTHOR_PROFILES[key];
      var a = document.createElement('a');
      a.id = p.id;
      a.href = p.href;
      a.rel = 'me noopener';
      a.target = '_blank';
      a.textContent = p.label;
      links.appendChild(a);
    });
  }
  function applyAuthorCredential() {
    var nameEl = document.querySelector('.author-box .name');
    var links = document.querySelector('.author-box .author-links');
    var row = AUTHOR_ROWS[langCode];
    if (row) {
      if (nameEl) nameEl.textContent = 'Ras Vasilisin';
      if (links) fillAuthorLinks(links, row);
      return;
    }
    if (nameEl && nameEl.textContent.indexOf('10x HackerNoon Top Writer') === -1) {
      nameEl.textContent = '';
      nameEl.appendChild(document.createTextNode('Ras Vasilisin, '));
      var badge = document.createElement('a');
      badge.href = HN_PROFILE;
      badge.rel = 'me noopener';
      badge.target = '_blank';
      badge.textContent = '10x HackerNoon Top Writer';
      nameEl.appendChild(badge);
    }
    if (links) fillAuthorLinks(links, ['linkedin', 'hackernoon']);
  }
  function localizeChrome() {
    document.documentElement.lang = langCode;
    if (L.ui.followVirtuse == null) L.ui.followVirtuse = 'LinkedIn';
    window.VB_UI = L.ui;
    window.VB_LANG = L.worker;
    [].forEach.call(document.querySelectorAll('[data-ui]'), function (n) {
      var v = L.ui[n.getAttribute('data-ui')];
      if (v != null) n.textContent = v;
    });
    [].forEach.call(document.querySelectorAll('[data-ui-ph]'), function (n) {
      var v = L.ui[n.getAttribute('data-ui-ph')];
      if (v != null) n.placeholder = v;
    });
    $('authorBio').textContent = L.ui.authorBio;
    applyAuthorCredential();
    ['navBlog', 'footBlog'].forEach(function (id) { $(id).href = ROOT + L.listPage; });
    // Story pages: breadcrumb, back and "all stories" go to the story's own
    // language hub (stories/, sk/stories/, ru/stories/); article.html to its language's hub.
    ['crumbList', 'backLink', 'moreAll'].forEach(function (id) { $(id).href = ROOT + (HUB || L.listPage); });
    // Hub, legal pages and the service card point at the page language.
    [].forEach.call(document.querySelectorAll('[data-hub]'), function (a) {
      var h = a.getAttribute('data-hub');
      // Virtuse CFO: English at /sophie-cfo.html, other languages at <lang>/cfo.html
      a.href = ROOT + L.dir + (L.dir ? h.replace(/^sophie-cfo\.html/, 'cfo.html') : h);
    });
    $('ovAlt').href = ROOT + (L.concierge ? L.dir : '') + 'concierge.html?utm_source=concierge&utm_medium=article';
    applyBriefCta();
    if (window.VB_THEME_LABEL) window.VB_THEME_LABEL();
  }
  localizeChrome();

  // Minimal allowlist sanitizer for WordPress post bodies. WordPress is
  // first-party, but it is the one place CMS content becomes live HTML on an
  // otherwise static site -- this stops injected markup from executing here.
  function sanitizeHtml(html) {
    var ALLOWED_TAGS = { P: 1, BR: 1, HR: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, STRONG: 1, B: 1, EM: 1, I: 1, U: 1, S: 1, MARK: 1, SUB: 1, SUP: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, CODE: 1, PRE: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, SPAN: 1, DIV: 1, IFRAME: 1 };
    var REMOVE_ENTIRELY = { SCRIPT: 1, STYLE: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, BASE: 1, FORM: 1, INPUT: 1, BUTTON: 1, TEXTAREA: 1, SELECT: 1, NOSCRIPT: 1 };
    var ALLOWED_ATTRS = { A: ['href', 'title', 'target', 'rel'], IMG: ['src', 'alt', 'width', 'height', 'loading', 'srcset', 'sizes'], IFRAME: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'title'], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan'] };
    var GLOBAL_ATTRS = ['class'];
    var ALLOWED_IFRAME_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'open.spotify.com', 'platform.twitter.com', 'twitter.com', 'x.com'];
    function isSafeUrl(url) { try { var u = new URL(url, location.href); return u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mailto:'; } catch (e) { return false; } }
    // Posts from before the blog moved to blog.virtuse.com point images (often only the
    // srcset copies) at www.virtuse.com/wp-content/, which 404s there. Same rule as
    // fixUploadUrls() in stories-build/build.mjs.
    function fixUploadUrls(v) { return v.replace(/(^|,\s*|\s)(?:(?:https?:)?\/\/(?:www\.)?virtuse\.com)?(\/wp-content\/)/gi, '$1https://blog.virtuse.com$2'); }
    var doc = new DOMParser().parseFromString(html || '', 'text/html');
    function clean(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 8) { node.removeChild(child); return; }
        if (child.nodeType !== 1) return;
        var tag = child.tagName;
        if (REMOVE_ENTIRELY[tag]) { node.removeChild(child); return; }
        if (!ALLOWED_TAGS[tag]) { while (child.firstChild) node.insertBefore(child.firstChild, child); node.removeChild(child); return; }
        if (tag === 'IFRAME') {
          var host = ''; try { host = new URL(child.getAttribute('src') || '', location.href).hostname; } catch (e) {}
          if (ALLOWED_IFRAME_HOSTS.indexOf(host) === -1) { node.removeChild(child); return; }
        }
        var allowed = (ALLOWED_ATTRS[tag] || []).concat(GLOBAL_ATTRS);
        Array.prototype.slice.call(child.attributes).forEach(function (attr) {
          var name = attr.name.toLowerCase();
          if (allowed.indexOf(name) === -1) { child.removeAttribute(attr.name); return; }
          var value = attr.value;
          if (name === 'href' || name === 'src' || name === 'srcset') { value = fixUploadUrls(value); if (value !== attr.value) child.setAttribute(attr.name, value); }
          if ((name === 'href' || name === 'src') && !isSafeUrl(value)) child.removeAttribute(attr.name);
        });
        if (tag === 'A') child.setAttribute('rel', 'noopener noreferrer');
        clean(child);
      });
    }
    clean(doc.body);
    // WordPress still has a mistyped personal LinkedIn slug on one old post.
    return doc.body.innerHTML.replace(/rastislav-ras-vasilisin/g, 'rastislav-vasilisin');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function gmt(post) { return new Date((post.date_gmt || post.date) + (post.date_gmt ? 'Z' : '')); }
  function fmtDate(d) { return d.toLocaleDateString(L.locale, { day: 'numeric', month: 'short', year: 'numeric' }); }
  function fmtStamp(d) { return fmtDate(d) + ' · ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ' UTC'; }
  function imgOf(post) { try { return post._embedded['wp:featuredmedia'][0].source_url || ''; } catch (e) { return ''; } }
  function mediaOf(post) { try { return post._embedded['wp:featuredmedia'][0] || null; } catch (e) { return null; } }
  // WordPress keeps smaller copies of every upload (300 / 768 / 1024 / 1536 px).
  // srcset lets a phone take the 768 px copy instead of the full original
  // (Lighthouse: 250-450 KB images, story LCP 5.5 s). Only copies with the same
  // shape as the original; the square crops are left out.
  var HERO_SIZES = '(max-width: 712px) calc(100vw - 32px), 680px';
  var CARD_SIZES = '(max-width: 480px) calc(100vw - 32px), 410px';
  function srcsetOf(m) {
    try {
      var d = m.media_details, ratio = d.width / d.height, seen = {}, out = [];
      var all = Object.keys(d.sizes || {}).map(function (k) { return d.sizes[k]; });
      all.push({ width: d.width, height: d.height, source_url: m.source_url });
      all.forEach(function (x) {
        if (!x || !x.width || !x.height || !x.source_url || seen[x.width]) return;
        if (Math.abs(x.width / x.height - ratio) > 0.02 * ratio) return;
        seen[x.width] = 1; out.push(x.source_url + ' ' + x.width + 'w');
      });
      return out.length > 1 ? out.join(', ') : '';
    } catch (e) { return ''; }
  }
  function setImg(img, post, sizes) {
    var ss = srcsetOf(mediaOf(post));
    if (ss) { img.sizes = sizes; img.srcset = ss; } else img.removeAttribute('srcset');
    img.src = imgOf(post);
  }
  function minutes(html) { return Math.max(1, Math.round(stripHtml(html).split(/\s+/).length / 220)); }

  function inferDesk(post) { return window.VB_inferDesk(post); }

  function showError() {
    var root = $('articleRoot');
    root.textContent = '';
    var box = el('div', 'error-state');
    box.appendChild(el('p', 'story-kicker', 'Virtuse Brief'));
    box.appendChild(el('h1', null, L.ui.errTitle));
    box.appendChild(el('p', null, L.ui.errText));
    var a = el('a', 'btn', L.ui.errCta); a.href = ROOT + L.listPage;
    box.appendChild(a);
    root.appendChild(box);
  }

  // Every distinct external link gets a numbered marker and a Sources entry.
  function buildSources(body) {
    var list = $('sourcesList'), seen = {}, n = 0;
    [].forEach.call(body.querySelectorAll('a[href]'), function (a) {
      var u; try { u = new URL(a.href); } catch (e) { return; }
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (!/^https?:$/.test(u.protocol) || /(^|\.)virtuse\.com$/.test(u.hostname)) return;
      var key = u.href.replace(/#.*$/, '');
      if (!seen[key]) {
        n++; seen[key] = n;
        var li = el('li'); li.id = 'src-' + n;
        li.appendChild(el('span', 'n', pad2(n)));
        var wrap = el('span');
        var link = el('a', null, stripHtml(a.textContent) || u.hostname.replace(/^www\./, ''));
        link.href = u.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
        wrap.appendChild(link);
        wrap.appendChild(el('span', 'host', u.hostname.replace(/^www\./, '')));
        li.appendChild(wrap); list.appendChild(li);
      }
      var sup = el('sup', 'fn'); var ref = el('a', null, pad2(seen[key])); ref.href = '#src-' + seen[key];
      sup.appendChild(ref);
      a.parentNode.insertBefore(sup, a.nextSibling);
    });
    $('sources').hidden = n === 0;
  }

  function buildToc(body) {
    // Section level = the highest heading level the post actually uses
    // (older posts use h3/h4 for sections). It gets the desk-rule styling.
    var heads = [];
    ['h2', 'h3', 'h4'].some(function (t) { heads = body.querySelectorAll(t); return heads.length > 0; });
    [].forEach.call(heads, function (h) { h.classList.add('sec-head'); });
    if (heads.length < 2) return;
    var list = $('tocList'), links = [];
    [].forEach.call(heads, function (h, i) {
      h.id = h.id || 'sec-' + (i + 1);
      var li = el('li'), a = el('a', null, stripHtml(h.textContent));
      a.href = '#' + h.id; li.appendChild(a); list.appendChild(li); links.push(a);
    });
    $('toc').hidden = false;
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '0px 0px -70% 0px' });
    [].forEach.call(heads, function (h) { io.observe(h); });
  }

  function setService(desk) {
    var s = L.services[desk.id];
    $('ovTitle').textContent = s[0];
    $('ovDek').textContent = s[1];
    var cta = $('ovCta');
    cta.textContent = s[2];
    cta.href = ROOT + L.dir + desk.href + '?utm_source=brief&utm_medium=article&utm_content=' + desk.id;
  }

  function renderArticle(post) {
    var title = stripHtml(post.title.rendered);
    var desk = inferDesk(post);
    var deskName = L.desks[desk.id];
    var when = gmt(post);
    document.title = title + ' · Virtuse Brief';

    $('storyKicker').textContent = deskName;
    $('articleTitle').textContent = title;
    // Dek only from a hand-written excerpt. WordPress auto-excerpts are just
    // the first 55 words of the body ending in [&hellip;], which would repeat
    // the opening paragraph right below.
    var rawEx = (post.excerpt && post.excerpt.rendered) || '';
    var dek = /\[(&hellip;|…)\]\s*(<\/p>)?\s*$/.test(rawEx) ? '' : stripHtml(rawEx);
    var dekEl = $('articleDek');
    if (dek) { dekEl.textContent = dek; dekEl.hidden = false; } else dekEl.remove();
    $('bylineDesk').textContent = deskName + L.ui.desk;
    $('bylineDate').textContent = fmtStamp(when);
    $('bylineRead').textContent = minutes(post.content.rendered) + L.ui.readTime;

    // Block height at publication time, from mempool.space.
    fetch('https://mempool.space/api/v1/mining/blocks/timestamp/' + Math.floor(when.getTime() / 1000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (b) { if (b && b.height) { var s = $('bylineBlock'); s.textContent = L.ui.block + ' ' + b.height.toLocaleString(L.locale); s.hidden = false; } })
      .catch(function () {});

    var src = imgOf(post);
    if (src) {
      setImg($('heroImg'), post, HERO_SIZES); $('heroImg').alt = title;
      $('articleHero').hidden = false;
      var m = mediaOf(post);
      // Only the media caption (credit line) -- alt text is a description, not a credit.
      var cap = m ? stripHtml(m.caption && m.caption.rendered) : '';
      // WordPress fills the caption from embedded JPEG metadata; AI-generated
      // images carry a ~1,000-char "Signature: …" string there. Not a credit.
      if (/^signature\s*:/i.test(cap) || (cap.length > 120 && !/\s/.test(cap))) cap = '';
      if (cap) { $('heroCap').textContent = L.ui.image + ': ' + cap; $('heroCap').hidden = false; }
    }

    var body = $('articleBody');
    // Story pages arrive with the body pre-rendered by stories-build
    // (data-modified = the version it was built from). Keep it unless
    // WordPress has a newer version: no flash, no image reload.
    if (body.getAttribute('data-modified') !== String(post.modified_gmt || '')) body.innerHTML = sanitizeHtml(post.content.rendered);
    body.querySelectorAll('iframe').forEach(function (f) {
      if (f.parentElement.classList.contains('wp-block-embed') || f.parentElement.classList.contains('video-wrap')) return;
      var w = el('div', 'video-wrap'); f.parentNode.insertBefore(w, f); w.appendChild(f);
    });
    buildToc(body);      // before sources, so footnote numbers stay out of TOC labels
    buildSources(body);
    setService(desk);
    resolveSharePath(post).then(function (path) {
      setupShare(title, path);
      // article.html?slug=…: point the canonical at the story's static page once it exists,
      // else at the WordPress original (the server sends noindex for this temporary copy)
      var c = !STORY && document.querySelector('link[rel="canonical"]');
      if (c) c.href = path ? 'https://virtuse.com/' + path : post.link;
    });
  }

  // Share. Links always point at production (never localhost), keep the
  // story language, and carry utm_source=<network> so shares show in GA.
  var ICONS = {
    x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.5l11.2 14.5z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1-.02 5 2.5 2.5 0 0 1 .02-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9V21H9z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3l-3.2 15c-.2 1.1-.9 1.3-1.8.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9L1.7 12c-1-.3-1-1 .2-1.5L20.5 3.4c.9-.3 1.6.2 1.4.9z"/></svg>',
    reddit: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 8.5c3.9 0 7 2.2 7 5s-3.1 5-7 5-7-2.2-7-5 3.1-5 7-5zM9.5 12.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm5 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM9.2 16.1c.8.6 1.8.9 2.8.9s2-.3 2.8-.9l-.6-.7c-.6.4-1.4.6-2.2.6s-1.6-.2-2.2-.6z"/><circle cx="5" cy="10.8" r="1.7"/><circle cx="19" cy="10.8" r="1.7"/><circle cx="17.6" cy="4.6" r="1.4"/><path d="M12.5 8.6l1-5 3.1.7-.2.9-2.1-.4-.8 3.8z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.3C16.7 2.2 15.6 2 14.4 2 11.8 2 10 3.6 10 6.5v2H7.3v3.6H10V22h4v-9.9h2.9l.4-3.6H14z"/></svg>',
    nostr: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="8.5" cy="15" rx="6.5" ry="4.2"/><path d="M11.6 13.4c.9-2.8 1.6-5.6 2-8.4l2 .3c-.4 3-1.1 5.9-2.1 8.8z"/><circle cx="15.6" cy="4.4" r="2.3"/><path d="M17.4 3.5l4.6 1.3-4.4 1.4z"/><path d="M7 18.5l-1.2 4.2h1.5l1.2-4zM10.6 18.6l.9 4.1h1.5l-1-4.3z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/></svg>'
  };
  var NETWORKS = [
    { id: 'x',        name: 'X',        href: function (u, t) { return 'https://x.com/intent/tweet?text=' + encodeURIComponent(t) + '&url=' + encodeURIComponent(u); } },
    { id: 'linkedin', name: 'LinkedIn', href: function (u) { return 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(u); } },
    { id: 'telegram', name: 'Telegram', href: function (u, t) { return 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t); } },
    { id: 'reddit',   name: 'Reddit',   href: function (u, t) { return 'https://www.reddit.com/submit?url=' + encodeURIComponent(u) + '&title=' + encodeURIComponent(t); } },
    { id: 'facebook', name: 'Facebook', href: function (u) { return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(u); } }
  ];
  var toastTimer = null;
  function toast(text, link) {
    var t = $('shareToast');
    t.textContent = '';
    t.appendChild(document.createTextNode(text));
    if (link) { var a = el('a', null, link.label + ' →'); a.href = link.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; t.appendChild(a); }
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, link ? 5000 : 2200);
  }
  function track(network) { (window.dataLayer = window.dataLayer || []).push({ event: 'article_share', share_network: network, article_slug: slug }); }
  // Clipboard API first; if the browser refuses, fall back to execCommand.
  function legacyCopy(text) {
    var ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  // Clean path of a story's pre-rendered page (same rule as
  // stories-build/build.mjs): stories/<slug>/ for English, sk/stories/ and
  // ru/stories/ for stories from those feeds; non-ASCII slugs use the post id.
  function storyPath(post) {
    var own = L.lang === 'en' ? 'en' : langCode;
    var key = /^[a-z0-9-]+$/.test(post.slug) ? post.slug : String(post.id);
    return (own === 'en' ? '' : own + '/') + 'stories/' + key + '/';
  }
  // Share the pre-rendered page (it carries this story's own preview card).
  // On article.html the page may not exist yet for a story published after
  // the last build, so check first and fall back to article.html.
  function resolveSharePath(post) {
    if (STORY) return Promise.resolve(STORY);
    var path = storyPath(post);
    return fetch(ROOT + path, { method: 'HEAD' })
      .then(function (r) { return r.ok ? path : null; })
      .catch(function () { return null; });
  }

  function setupShare(title, sharePath) {
    var base = /(^|\.)virtuse\.com$/.test(location.hostname) ? location.origin : 'https://virtuse.com';
    var own = L.lang === 'en' ? 'en' : langCode;
    function url(src) {
      var q = 'utm_source=' + src + '&utm_medium=social_share&utm_campaign=brief_article';
      if (sharePath) return base + '/' + sharePath + '?' + (langCode !== own ? 'lang=' + langCode + '&' : '') + q;
      var hub = (langCode === 'sk' || langCode === 'ru') ? langCode + '/stories/' : 'stories/';
      return base + '/' + hub + '?' + q;
    }
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var canNative = !!navigator.share;

    [].forEach.call(document.querySelectorAll('[data-share-slot]'), function (slot) {
      slot.textContent = '';
      NETWORKS.forEach(function (n) {
        var a = el('a'); a.href = n.href(url(n.id), title); a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label', L.ui.shareOn + ' ' + n.name); a.title = n.name; a.innerHTML = ICONS[n.id];
        a.addEventListener('click', function () { track(n.id); });
        slot.appendChild(a);
      });
      // Nostr has no web share intent: phones get the system share sheet
      // (Primal, Damus, Amethyst register as targets); elsewhere the note
      // text is copied for pasting into any Nostr client.
      var nb = el('button'); nb.type = 'button'; nb.setAttribute('aria-label', L.ui.shareOn + ' Nostr'); nb.title = 'Nostr'; nb.innerHTML = ICONS.nostr;
      nb.addEventListener('click', function () {
        track('nostr');
        if (touch && canNative) { navigator.share({ title: title, text: title, url: url('nostr') }).catch(function () {}); return; }
        copyText(title + '\n\n' + url('nostr')).then(function () {
          toast(L.ui.nostrCopied, { label: L.ui.openPrimal, href: 'https://primal.net/home' });
        }).catch(function () { toast(L.ui.copyFailed); });
      });
      slot.appendChild(nb);
      var cb = el('button'); cb.type = 'button'; cb.setAttribute('aria-label', L.ui.copyLink); cb.title = L.ui.copyLink; cb.innerHTML = ICONS.copy;
      cb.addEventListener('click', function () {
        track('copy');
        copyText(url('copy')).then(function () { toast(L.ui.copied); }).catch(function () { toast(L.ui.copyFailed); });
      });
      slot.appendChild(cb);
      if (canNative && touch) {
        var mb = el('button'); mb.type = 'button'; mb.setAttribute('aria-label', L.ui.moreShare); mb.title = L.ui.moreShare; mb.innerHTML = ICONS.more;
        mb.addEventListener('click', function () { track('native'); navigator.share({ title: title, url: url('native') }).catch(function () {}); });
        slot.appendChild(mb);
      }
    });
  }

  function renderMore(posts, currentId) {
    var grid = $('moreGrid');
    posts.filter(function (p) { return p.id !== currentId; }).slice(0, 3).forEach(function (p) {
      var a = el('a', 'blog-card');
      a.href = ROOT + storyPath(p);
      var src = imgOf(p);
      if (src) { var img = el('img'); img.loading = 'lazy'; setImg(img, p, CARD_SIZES); img.alt = ''; a.appendChild(img); }
      var b = el('div', 'blog-card-body');
      var t = el('time', null, L.desks[inferDesk(p).id] + ' · ' + fmtDate(gmt(p)));
      b.appendChild(t);
      b.appendChild(el('h3', null, stripHtml(p.title.rendered)));
      b.appendChild(el('span', 'read', L.ui.readMore + ' →'));
      a.appendChild(b); grid.appendChild(a);
    });
    if (grid.children.length) $('moreDesk').hidden = false;
  }

  var slug = new URLSearchParams(location.search).get('slug') || HTML.getAttribute('data-slug');
  if (!slug) { showError(); return; }

  // WPML falls back to a cookie/session language when lang is missing, so
  // every request (English included) sends an explicit lang param.
  function fetchAndRender() {
    var lp = L.lang ? '&lang=' + L.lang : '';
    return fetch(L.api + '?slug=' + encodeURIComponent(slug) + '&_embed=wp:featuredmedia' + lp)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (posts) {
        if (!posts.length) return false;
        renderArticle(posts[0]);
        fetch(L.api + '?categories=' + L.category + '&per_page=4&_embed=wp:featuredmedia&orderby=date&order=desc' + lp)
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (recent) { renderMore(recent, posts[0].id); })
          .catch(function () {});
        return true;
      });
  }

  // The server 301s article.html?slug= to the story page, or to the language hub when
  // that page is not on disk (Bod C). This reader still renders a post if it is opened
  // directly. A slug WordPress does not know goes to the stories hub. Story pages and
  // network errors keep the error box.
  var askedLang = langCode;
  function notFound() {
    if (STORY) { showError(); return; }
    location.replace(ROOT + (askedLang === 'sk' || askedLang === 'ru' ? askedLang + '/' : '') + 'stories/');
  }
  fetchAndRender().then(function (found) {
    if (found) return;
    // Not translated yet: fall back to the English original.
    if (L.lang !== 'en') {
      langCode = 'en'; L = LANGS.en; localizeChrome();
      return fetchAndRender().then(function (ok) { if (!ok) notFound(); });
    }
    notFound();
  }).catch(showError);
})();

/* Brief subscribe pop-up (story pages only), loaded from the site root
   so the ~400 story pages need no new script tag. */
(function () {
  var root = document.documentElement.getAttribute('data-root') || '';
  var s = document.createElement('script');
  s.src = root + 'brief-popup.js?v=20261116t';
  s.defer = true;
  document.body.appendChild(s);
})();
