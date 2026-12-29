import { decorateIcons2 } from '../../scripts/lib-franklin.js';
import { getDefaultLanguage } from '../../scripts/target.js';

// LPs have no string translations; these match the www.bitdefender.com mega menu. The greeting
// marks where the name goes with {NAME}, as each language needs
const TEXTS = {
  en: ['Hello, {NAME}', 'Bitdefender Account', 'Sessions', 'Settings', 'Log out'],
  de: ['Hallo, {NAME}', 'Bitdefender-Konto', 'Sitzungen', 'Einstellungen', 'Abmelden'],
  es: ['Hola, {NAME}', 'Cuenta de Bitdefender', 'Sesiones', 'Configuración', 'Cerrar sesión'],
  fr: ['Bonjour, {NAME}', 'Compte Bitdefender', 'Session', 'Paramètres', 'Se déconnecter'],
  it: ['Salve, {NAME}', 'Account Bitdefender', 'Sessioni', 'Impostazioni', 'Esci'],
  ja: ['こんにちは、{NAME}さん', 'Bitdefender アカウント', 'セッション', '設定', 'ログアウト'],
  nl: ['Hallo, {NAME}', 'Bitdefender-account', 'Sessies', 'Instellingen', 'Afmelden'],
  'pt-br': ['Olá, {NAME}', 'Conta Bitdefender', 'Sessões', 'Configurações', 'Sair'],
  'pt-pt': ['Olá, {NAME}', 'Conta Bitdefender', 'Sessão', 'Definições', 'Terminar sessão'],
  ro: ['Salut, {NAME}', 'Bitdefender Cont', 'Sesiuni', 'Setări', 'Deconectare'],
  sv: ['Hej, {NAME}', 'Bitdefender-konto', 'Sessioner', 'Inställningar', 'Logga ut'],
  'zh-tw': ['您好，{NAME}', 'Bitdefender 帳戶', '工作階段', '設定', '登出'],
};

// LP languages (Constants.LOCALISATIONS) whose texts go by another key; be pages are en-us
const TEXTS_KEY = {
  au: 'en', be: 'en', uk: 'en', br: 'pt-br', jp: 'ja', pt: 'pt-pt', se: 'sv',
};

/**
 * @param {string} [language] an LP language (Constants.LOCALISATIONS key)
 * @returns {{hello: string, account: string, sessions: string, settings: string, logout: string}}
 */
export function getAccountMenuTexts(language = getDefaultLanguage()) {
  const [hello, account, sessions, settings, logout] = TEXTS[TEXTS_KEY[language] || language]
    || TEXTS.en;
  return {
    hello, account, sessions, settings, logout,
  };
}

/**
 * @param {string} icon the icon's file in /icons: the Eclipse design system icons (Figma),
 *   as in the www.bitdefender.com mega menu
 * @param {string} label the row's text
 * @returns {string} the row's content
 */
const rowContent = (icon, label) => `
  <span class="icon icon-${icon} account-menu__icon" aria-hidden="true"></span>
  <span>${label}</span>`;

/**
 * places the panel under its trigger, right-aligned, for browsers without CSS
 * anchor positioning (the stylesheet does it for the others)
 * @param {HTMLElement} trigger
 * @param {HTMLElement} panel
 */
function positionPanel(trigger, panel) {
  const { bottom, right } = trigger.getBoundingClientRect();
  panel.style.top = `${bottom + 12}px`;
  panel.style.right = `${Math.max(document.documentElement.clientWidth - right, 16)}px`;
}

/**
 * the signed-in user's avatar button and the account menu it opens, as in
 * the www.bitdefender.com mega menu: Central, Bitdefender Account, Sessions,
 * Settings and Log out
 * @param {object} options
 * @param {string} options.id the panel id, unique on the page
 * @param {string} options.initials the avatar text
 * @param {string} options.name the signed-in user's first name or email
 * @param {{logout: () => Promise<boolean>}} options.user dex-utils User
 * @returns {{button: HTMLButtonElement, panel: HTMLElement}}
 */
export default function createAccountMenu({
  id, initials, name, user,
}) {
  const texts = getAccountMenuTexts();
  const greeting = texts.hello.replaceAll('{NAME}', () => name);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'user-avatar';
  button.textContent = initials;
  button.title = name;
  button.setAttribute('aria-label', greeting);
  button.setAttribute('popovertarget', id);

  const panel = document.createElement('nav');
  panel.id = id;
  panel.className = 'account-menu';
  panel.setAttribute('popover', 'auto');
  panel.setAttribute('aria-labelledby', `${id}-title`);
  panel.innerHTML = `
    <p class="account-menu__title" id="${id}-title"></p>
    <ul class="account-menu__list">
      <li><a class="account-menu__link" href="https://central.bitdefender.com/">${rowContent('account-central', 'Bitdefender Central')}</a></li>
      <li><a class="account-menu__link" href="https://account.bitdefender.com/">${rowContent('account-user', texts.account)}</a></li>
      <li><a class="account-menu__link" href="https://central.bitdefender.com/account/sessions">${rowContent('account-sessions', texts.sessions)}</a></li>
      <li><a class="account-menu__link" href="https://central.bitdefender.com/account/settings">${rowContent('account-settings', texts.settings)}</a></li>
      <li><button type="button" class="account-menu__link" data-logout>${rowContent('account-logout', texts.logout)}</button></li>
    </ul>`;
  // the name comes from the user's account, so it goes in as text
  panel.querySelector('.account-menu__title').textContent = greeting;
  // the icons are decorative: the rows work while they load, or if they don't
  decorateIcons2(panel).catch(() => {});

  const logoutButton = panel.querySelector('[data-logout]');
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    if (await user.logout()) {
      window.location.reload();
    } else {
      logoutButton.disabled = false;
    }
  });

  if ('popover' in HTMLElement.prototype) {
    // without CSS anchor positioning, place the panel from script before it renders
    panel.addEventListener('beforetoggle', (event) => {
      if (event.newState === 'open' && !CSS.supports('position-area', 'block-end')) {
        positionPanel(button, panel);
      }
    });
  } else {
    // browsers without the Popover API (Safari before 17) get a plain toggle
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) {
        positionPanel(button, panel);
      }
    });
  }

  return { button, panel };
}
