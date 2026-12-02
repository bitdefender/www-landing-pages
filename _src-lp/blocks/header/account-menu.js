import { getDefaultLanguage } from '../../scripts/target.js';

// LPs have no string translations; these match the www.bitdefender.com mega menu
// (the AEM i18n dictionaries)
const TEXTS = {
  en: ['Hello', 'Bitdefender Account', 'Sessions', 'Settings', 'Log out'],
  de: ['Hallo', 'Bitdefender-Konto', 'Sitzungen', 'Einstellungen', 'Abmelden'],
  es: ['Hola', 'Cuenta de Bitdefender', 'Sesiones', 'Configuración', 'Cerrar sesión'],
  fr: ['Bonjour', 'Compte Bitdefender', 'Session', 'Paramètres', 'Se déconnecter'],
  it: ['Salve', 'Account Bitdefender', 'Sessioni', 'Impostazioni', 'Esci'],
  nl: ['Hallo', 'Bitdefender-account', 'Sessies', 'Instellingen', 'Afmelden'],
  'pt-br': ['Olá', 'Conta Bitdefender', 'Sessões', 'Configurações', 'Sair'],
  'pt-pt': ['Olá', 'Conta Bitdefender', 'Sessão', 'Definições', 'Terminar sessão'],
  ro: ['Salut', 'Bitdefender Cont', 'Sesiuni', 'Setări', 'Deconectare'],
  sv: ['Hej', 'Bitdefender-konto', 'Sessioner', 'Inställningar', 'Logga ut'],
  'zh-tw': ['您好', 'Bitdefender 帳戶', '工作階段', '設定', '登出'],
};

// LP languages (Constants.LOCALISATIONS) whose texts go by another key; be pages are en-us
const TEXTS_KEY = {
  au: 'en', be: 'en', uk: 'en', br: 'pt-br', pt: 'pt-pt', se: 'sv',
};

// the Eclipse design system icons (Figma), as in the www.bitdefender.com mega menu
const ICON_PATHS = {
  central: '<path d="M5 8C5.55228 8 6 7.55228 6 7C6 6.44772 5.55228 6 5 6C4.44772 6 4 6.44772 4 7C4 7.55228 4.44772 8 5 8Z"/><path d="M9 7C9 7.55228 8.55228 8 8 8C7.44772 8 7 7.55228 7 7C7 6.44772 7.44772 6 8 6C8.55228 6 9 6.44772 9 7Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M18.6655 18.6306V18.6646L18.6703 18.6671C19.4108 18.7362 20.0978 19.0827 20.5936 19.6371C21.0894 20.1914 21.3436 20.9126 21.3436 21.6563C21.3436 24.25 19 25.1875 16.6605 25.1875H12.2009V14.8394C12.2009 14.278 12.1037 14.1589 11.3406 13.5367L10.7063 12.9972V12.8125H17.025C18.8915 12.8125 20.8138 13.668 20.8138 15.9233C20.8138 17.3207 19.9414 18.2466 18.6655 18.6306ZM16.2157 14.6984H14.4003V17.8432H16.4077C17.3191 17.8432 17.8197 17.6731 18.1843 17.3231C18.323 17.1899 18.4324 17.0293 18.5056 16.8514C18.5789 16.6736 18.6143 16.4825 18.6096 16.2902C18.6193 16.0934 18.5875 15.8967 18.5163 15.7129C18.4452 15.5291 18.3362 15.3623 18.1964 15.2233C17.8246 14.8685 17.4455 14.6984 16.2157 14.6984ZM14.4003 23.2967H16.4272V23.2992C17.5597 23.2992 19.1345 23.1072 19.1345 21.4813C19.1345 20.1884 18.2961 19.7339 16.5147 19.7339H14.4003V23.2967Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M4 3C2.34315 3 1 4.34314 1 6V26C1 27.6569 2.34315 29 4 29H28C29.6569 29 31 27.6569 31 26V6C31 4.34315 29.6569 3 28 3H4ZM3 6C3 5.44772 3.44772 5 4 5H28C28.5523 5 29 5.44772 29 6V9H3V6ZM3 11V26C3 26.5523 3.44772 27 4 27H28C28.5523 27 29 26.5523 29 26V11H3Z"/>',
  account: '<path fill-rule="evenodd" clip-rule="evenodd" d="M16 2C23.732 2 30 8.26801 30 16C30 23.732 23.732 30 16 30C8.26801 30 2 23.732 2 16C2 8.26801 8.26801 2 16 2ZM14.4062 20.8125C14.1125 21.7266 13.3897 22.4669 12.4365 22.7617L11.5703 23.0293C10.6366 23.3182 10 24.1818 10 25.1592V26.3906C11.7654 27.4123 13.8136 28 16 28C18.1864 28 20.2346 27.4123 22 26.3906V25.1592C22 24.1818 21.3634 23.3182 20.4297 23.0293L19.5635 22.7617C18.6188 22.4695 17.9002 21.7398 17.6016 20.8369C17.0932 21.0061 16.5714 21.0957 16.0391 21.0957C15.4823 21.0957 14.9372 20.9973 14.4062 20.8125ZM16 4C9.37258 4 4 9.37258 4 16C4 19.557 5.54919 22.7508 8.00781 24.9482C8.09547 23.1817 9.27553 21.6463 10.9795 21.1191L11.8457 20.8506C12.2644 20.7209 12.5498 20.3339 12.5498 19.8955V19.7451C10.8536 18.2952 10.0996 16.0578 10.0996 13.2773C10.0997 10.8445 11.1289 9.23247 12.4229 8.25684C13.6666 7.31908 15.1097 7 16 7C16.8903 7 18.3334 7.31908 19.5771 8.25684C20.8711 9.23247 21.9003 10.8445 21.9004 13.2773C21.9004 16.0578 21.1464 18.2952 19.4502 19.7451V19.8955C19.4502 20.3339 19.7356 20.7209 20.1543 20.8506L21.0205 21.1191C22.7245 21.6463 23.9035 23.1817 23.9912 24.9482C26.4501 22.7508 28 19.5573 28 16C28 9.37258 22.6274 4 16 4ZM16 9C15.4903 9 14.4832 9.20894 13.627 9.85449C12.8212 10.4621 12.0997 11.4887 12.0996 13.2773C12.0996 15.9082 12.8562 17.5305 14.1328 18.4473L14.2393 18.5234C14.8852 18.9247 15.481 19.0956 16.0391 19.0957C16.4903 19.0957 16.9675 18.9841 17.4756 18.7285L17.8672 18.4473C19.1438 17.5305 19.9004 15.9082 19.9004 13.2773C19.9003 11.4887 19.1788 10.4621 18.373 9.85449C17.5168 9.20894 16.5097 9 16 9Z"/>',
  sessions: '<path d="M21.0858 14.5836L25.1717 10.4977L5 10.4985L5 8.49867L25.1717 8.49787L21.089 4.41421L22.5032 3L29 9.49776L22.5 15.9978L21.0858 14.5836Z"/><path d="M10.9142 27.5836L6.82832 23.4977L27 23.4985L27 21.4987L6.82832 21.4979L10.911 17.4142L9.49677 16L3 22.4978L9.5 28.9978L10.9142 27.5836Z"/>',
  settings: '<path fill-rule="evenodd" clip-rule="evenodd" d="M21 16C21 18.7614 18.7614 21 16 21C13.2386 21 11 18.7614 11 16C11 13.2386 13.2386 11 16 11C18.7614 11 21 13.2386 21 16ZM19 16C19 17.6569 17.6569 19 16 19C14.3431 19 13 17.6569 13 16C13 14.3431 14.3431 13 16 13C17.6569 13 19 14.3431 19 16Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M13.269 2.28989C15.0844 2.09331 16.9156 2.09331 18.731 2.28989L19.3125 2.35286L20.5457 5.23378C20.7052 5.60634 20.9788 5.91869 21.3271 6.12587C21.6915 6.34262 22.1113 6.44792 22.5349 6.42877L25.8784 6.2776L26.1939 6.72501C27.2644 8.24315 28.1754 9.86775 28.9123 11.573L29.1329 12.0836L27.3698 14.7435C27.1286 15.1073 27 15.5341 27 15.9706C27 16.4106 27.1276 16.841 27.3675 17.2099L29.1306 19.9217L28.9123 20.427C28.1754 22.1322 27.2644 23.7569 26.1939 25.275L25.8761 25.7256L22.3968 25.5473C21.9758 25.5257 21.5577 25.6292 21.1954 25.8448C20.8601 26.0442 20.6017 26.3508 20.4619 26.7151L19.3382 29.6444L18.731 29.7101C16.9156 29.9067 15.0844 29.9067 13.269 29.7101L12.6875 29.6471L11.4354 26.7222C11.2803 26.3599 11.0232 26.0506 10.6953 25.8321C10.3871 25.6266 10.0209 25.5259 9.65097 25.5448L6.12385 25.7256L5.80609 25.275C4.73554 23.7569 3.82459 22.1323 3.0877 20.427L2.86933 19.9217L4.63253 17.2099C4.87235 16.841 4.99999 16.4106 4.99999 15.9706C4.99999 15.5341 4.87138 15.1073 4.63021 14.7435L2.86707 12.0836L3.0877 11.573C3.82458 9.86776 4.73554 8.24315 5.80609 6.72501L6.12159 6.2776L9.46514 6.42877C9.88867 6.44792 10.3085 6.34262 10.6729 6.12587C11.0212 5.91869 11.2948 5.60634 11.4543 5.23378L12.6875 2.35286L13.269 2.28989ZM14.0625 4.22292L13.2929 6.02085C12.9668 6.78255 12.4075 7.42116 11.6954 7.84475C10.9953 8.2612 10.1886 8.46352 9.3748 8.42673L7.13208 8.32533C6.37087 9.45628 5.70346 10.6476 5.13655 11.8875L6.29723 13.6385C6.75556 14.3299 6.99999 15.1411 6.99999 15.9706C6.99999 16.7976 6.76005 17.6068 6.30927 18.3001L5.13418 20.1074C5.70105 21.3479 6.36853 22.5399 7.12989 23.6714L9.5486 23.5475C10.3478 23.5065 11.1389 23.7241 11.8047 24.168C12.4556 24.6019 12.9662 25.2159 13.274 25.9351L14.0625 27.7771C15.3433 27.8836 16.6307 27.8844 17.9116 27.7792L18.5946 25.9988C18.8953 25.2149 19.4513 24.5551 20.1729 24.1259C20.8745 23.7085 21.6839 23.5081 22.4992 23.5499L24.8701 23.6714C25.6315 22.5399 26.2989 21.3479 26.8658 20.1074L25.6907 18.3001C25.2399 17.6068 25 16.7976 25 15.9706C25 15.1411 25.2444 14.3299 25.7028 13.6385L26.8634 11.8875C26.2965 10.6476 25.6291 9.45628 24.8679 8.32533L22.6252 8.42673C21.8114 8.46352 21.0047 8.2612 20.3046 7.84475C19.5925 7.42116 19.0332 6.78255 18.7071 6.02085L17.9374 4.22292C16.648 4.11564 15.3519 4.11564 14.0625 4.22292Z"/>',
  logout: '<path d="M7.51464 7.51472C12.2009 2.82843 19.7989 2.82843 24.4852 7.51472L25.8994 6.10051C20.4321 0.633165 11.5678 0.633165 6.10042 6.1005C0.633083 11.5678 0.633083 20.4322 6.10042 25.8995C11.5678 31.3668 20.4321 31.3668 25.8994 25.8995L24.4852 24.4853C19.7989 29.1716 12.2009 29.1716 7.51464 24.4853C2.82835 19.799 2.82835 12.201 7.51464 7.51472Z"/><path d="M20.2218 11.0514L24.1716 15.0013L10.0293 15.0013V17.0011L24.1716 17.0011L20.2218 20.9509L21.636 22.3651L28 16.0012L21.636 9.63721L20.2218 11.0514Z"/>',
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
 * @param {string} name icon key in ICON_PATHS
 * @param {string} label the row's text
 * @returns {string} the row's content
 */
const rowContent = (name, label) => `
  <svg class="account-menu__icon" width="24" height="24" viewBox="0 0 32 32" fill="currentColor"
    aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>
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
  const greeting = `${texts.hello}, ${name}`;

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
      <li><a class="account-menu__link" href="https://central.bitdefender.com/">${rowContent('central', 'Bitdefender Central')}</a></li>
      <li><a class="account-menu__link" href="https://account.bitdefender.com/">${rowContent('account', texts.account)}</a></li>
      <li><a class="account-menu__link" href="https://central.bitdefender.com/account/sessions">${rowContent('sessions', texts.sessions)}</a></li>
      <li><a class="account-menu__link" href="https://central.bitdefender.com/account/settings">${rowContent('settings', texts.settings)}</a></li>
      <li><button type="button" class="account-menu__link" data-logout>${rowContent('logout', texts.logout)}</button></li>
    </ul>`;
  // the name comes from the user's account, so it goes in as text
  panel.querySelector('.account-menu__title').textContent = greeting;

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
