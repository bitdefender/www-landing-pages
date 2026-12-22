import { waitFor } from '@testing-library/dom';
import decorate from '../header.js';
import { getAccountMenuTexts } from '../account-menu.js';
import userPromise from '../../../scripts/user.js';

const CENTRAL_LOGIN_URL = 'https://login.bitdefender.com/central/login.html?lang=en_US&redirect_url=https:%2F%2Fcentral.bitdefender.com';

// the blue-logo nav from /pages/consumer/en/new/lp-brand-4pr-individual-dlp-2/nav
const blueLogoNav = `
  <div>
    <p><picture><img src="./media_logo.png" alt="" width="300" height="43"></picture></p>
    <p><a href="${CENTRAL_LOGIN_URL}">Bitdefender Central Login</a></p>
    <div class="section-metadata">
      <div><div>style</div><div>blue-logo</div></div>
    </div>
  </div>`;

describe('header block', () => {
  let user;
  let block;

  const setLoginEnabled = () => {
    const meta = document.createElement('meta');
    meta.name = 'login-enabled';
    meta.content = 'true';
    document.head.append(meta);
  };

  const getCentralLink = () => block.querySelector('a[href*="login.bitdefender.com/central"]');
  const getAvatar = () => block.querySelector('button.user-avatar');

  // an own property, so it works whether or not the installed dex-utils has logout()
  const stubLogout = (logoutResult = true) => {
    Object.defineProperty(user, 'logout', {
      configurable: true, writable: true, value: vi.fn().mockResolvedValue(logoutResult),
    });
  };

  const signIn = async (userData = { firstname: 'ana maria', email: 'ana@example.com' }) => {
    setLoginEnabled();
    vi.spyOn(user, 'info', 'get').mockResolvedValue(userData);
    await decorate(block);
    await waitFor(() => expect(getAvatar()).not.toBeNull());
    return block.querySelector('.account-menu');
  };

  beforeEach(async () => {
    user = await userPromise;
    vi.spyOn(user, 'login').mockResolvedValue();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(blueLogoNav));

    document.head.querySelector('meta[name="login-enabled"]')?.remove();
    document.body.innerHTML = '<header><div class="header block"></div></header>';
    block = document.querySelector('.header.block');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete user.logout;
  });

  it('replaces the Central link with an avatar that opens the account menu', async () => {
    stubLogout();
    const menu = await signIn();

    const avatar = getAvatar();
    expect(user.login).toHaveBeenCalled();
    expect(getCentralLink()).toBeNull();
    expect(avatar.textContent).toBe('AM');
    expect(avatar.title).toBe('ana maria');
    expect(avatar.getAttribute('aria-label')).toBe('Hello, ana maria');
    expect(avatar.getAttribute('popovertarget')).toBe(menu.id);
    expect(menu.getAttribute('popover')).toBe('auto');
    expect(menu.querySelector('.account-menu__title').textContent).toBe('Hello, ana maria');
    expect(block.querySelector('.main-logo a').classList.contains('user-avatar')).toBe(false);

    const rows = [...menu.querySelectorAll('.account-menu__link')];
    expect(rows.map((row) => row.textContent.trim()))
      .toEqual(['Bitdefender Central', 'Bitdefender Account', 'Sessions', 'Settings', 'Log out']);
    expect(rows.slice(0, 4).map((row) => row.getAttribute('href'))).toEqual([
      'https://central.bitdefender.com/',
      'https://account.bitdefender.com/',
      'https://central.bitdefender.com/account/sessions',
      'https://central.bitdefender.com/account/settings',
    ]);
    expect(rows[4].tagName).toBe('BUTTON');
  });

  it('takes the initials from the email when there is no first name', async () => {
    stubLogout();
    await signIn({ firstname: '', email: 'j.doe42@example.com' });

    expect(getAvatar().textContent).toBe('JD');
    expect(getAvatar().title).toBe('j.doe42@example.com');
  });

  it('shows the name as text, not markup', async () => {
    stubLogout();
    const menu = await signIn({ firstname: '<img src=x onerror=alert(1)>', email: 'ana@example.com' });

    expect(menu.querySelector('img')).toBeNull();
    expect(menu.querySelector('.account-menu__title').textContent).toBe('Hello, <img src=x onerror=alert(1)>');
  });

  it('puts the name where the greeting has {NAME}, as typed', async () => {
    stubLogout();
    // $& would be the matched text in a replacement string
    const menu = await signIn({ firstname: 'Ana $& Co', email: 'ana@example.com' });

    expect(menu.querySelector('.account-menu__title').textContent).toBe('Hello, Ana $& Co');
  });

  it('logs out at the login service, then reloads the page', async () => {
    stubLogout(true);
    const menu = await signIn();
    const logoutButton = menu.querySelector('[data-logout]');
    // jsdom can't navigate: it reports the reload as a "Not implemented" error
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    logoutButton.click();

    await waitFor(() => expect(consoleError.mock.calls.flat().map(String).join(' '))
      .toContain('Not implemented: navigation'));
    expect(user.logout).toHaveBeenCalledTimes(1);
    expect(logoutButton.disabled).toBe(true);
  });

  it('lets the user try again when the logout fails', async () => {
    stubLogout(false);
    const menu = await signIn();
    const logoutButton = menu.querySelector('[data-logout]');

    logoutButton.click();

    await waitFor(() => expect(user.logout).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(logoutButton.disabled).toBe(false));
  });

  it('keeps the Central link when nobody is signed in', async () => {
    setLoginEnabled();
    vi.spyOn(user, 'info', 'get').mockResolvedValue(null);

    await decorate(block);
    await new Promise((resolve) => { setTimeout(resolve); });

    expect(getCentralLink().textContent).toBe('Bitdefender Central Login');
    expect(getCentralLink().classList.contains('user-avatar')).toBe(false);
  });

  it('does nothing without the login-enabled metadata', async () => {
    vi.spyOn(user, 'info', 'get').mockResolvedValue({ firstname: 'Ana', email: 'ana@example.com' });

    await decorate(block);
    await new Promise((resolve) => { setTimeout(resolve); });

    expect(user.login).not.toHaveBeenCalled();
    expect(getCentralLink().textContent).toBe('Bitdefender Central Login');
  });
});

const v1Nav = (content, rows) => `
  <div>
    ${content}
    <div class="section-metadata">
      ${rows.map(([key, value]) => `<div><div>${key}</div><div>${value}</div></div>`).join('')}
    </div>
  </div>`;

const v2Nav = (content, attributes) => `<div ${attributes}>${content}</div>`;

const LOGOS = '<p><picture><img src="./media_logo.png" alt=""></picture></p><p><picture><img src="./media_partner.png" alt=""></picture></p>';
const LOGO_AND_LINK = `<p><picture><img src="./media_logo.png" alt=""></picture></p><p><a href="${CENTRAL_LOGIN_URL}">Login</a></p>`;
const ICON = '<p><span class="icon icon-logo-white"></span></p>';

describe('header from a rendering version 1 and version 2 nav', () => {
  const render = async (nav) => {
    document.body.innerHTML = '<header><div class="header block"></div></header>';
    const block = document.querySelector('.header.block');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => new Response(String(url).endsWith('.svg') ? '<svg></svg>' : nav));
    await decorate(block);
    const header = block.closest('header');
    return {
      id: header.id,
      classes: [...header.classList],
      block: block.className,
      html: block.innerHTML.replace(/>\s+</g, '><').trim(),
    };
  };

  beforeEach(() => {
    window.hlx = { ...window.hlx, codeBasePath: '' };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState({}, '', '/');
  });

  it.each([
    ['blue logo, affiliate, partner link', { id: 'headerBlue', classes: ['affiliate'] },
      v1Nav(LOGOS, [['Robots', 'noindex, nofollow'], ['style', 'blue-logo, affiliate'], ['Partner', '<a href="https://partner.example/offer?a=1">https://partner.example/offer?a=1</a>']]),
      v2Nav(LOGOS, 'class="blue-logo affiliate" data-robots="noindex,nofollow" data-partner="https://partner.example/offer?a=1"')],
    ['blue logo, bigger logo, no link, employee benefits', { id: 'headerBlue', classes: ['biggerLogo', 'employee-benefits', 'no-link'] },
      v1Nav(LOGOS, [['style', 'blue-logo, bigger-logo, no-link, employee-benefits']]),
      v2Nav(LOGOS, 'class="blue-logo bigger-logo no-link employee-benefits"')],
    ['custom nav', { id: '', classes: ['customNav', 'dark'] },
      v1Nav(LOGO_AND_LINK, [['Robots', 'noindex, nofollow'], ['style', 'custom_nav']]),
      v2Nav(LOGO_AND_LINK, 'class="custom-nav" data-robots="noindex,nofollow"')],
    ['white custom nav', { id: '', classes: ['customNav', 'dark', 'white'] },
      v1Nav(LOGO_AND_LINK, [['style', 'custom_nav_white']]),
      v2Nav(LOGO_AND_LINK, 'class="custom-nav-white"')],
    ['blue custom nav', { id: '', classes: ['customNav', 'dark', 'blue'] },
      v1Nav(LOGO_AND_LINK, [['style', 'custom_nav_blue']]),
      v2Nav(LOGO_AND_LINK, 'class="custom-nav-blue"')],
    ['they wear our faces', { id: '', classes: ['customNav', 'dark', 'they-wear-our-faces'] },
      v1Nav(LOGO_AND_LINK, [['style', 'custom_nav, they-wear-our-faces']]),
      v2Nav(LOGO_AND_LINK, 'class="custom-nav they-wear-our-faces"')],
    ['no style', { id: '', classes: ['dark'] },
      v1Nav(ICON, [['Robots', 'noindex, nofollow']]),
      v2Nav(ICON, 'data-robots="noindex,nofollow"')],
  ])('%s', async (_, expected, v1, v2) => {
    const fromV1 = await render(v1);
    const fromV2 = await render(v2);

    expect(fromV2).toEqual(fromV1);
    expect(fromV1.id).toBe(expected.id);
    expect(fromV1.classes.sort()).toEqual(expected.classes.sort());
    expect(fromV2.html).not.toContain('section-metadata');
    expect(fromV2.html).not.toMatch(/<div (class|data-)/);
  });

  it('links the partner logo on both', async () => {
    const partnerLink = (html) => new DOMParser().parseFromString(html, 'text/html').querySelector('.partner-logo a')?.getAttribute('href');
    const v1 = v1Nav(LOGOS, [['style', 'blue-logo'], ['Partner', '<a href="https://partner.example/">https://partner.example/</a>']]);
    const v2 = v2Nav(LOGOS, 'class="blue-logo" data-partner="https://partner.example/"');

    expect(partnerLink((await render(v1)).html)).toBe('https://partner.example/');
    expect(partnerLink((await render(v2)).html)).toBe('https://partner.example/');
  });

  it('decorates the Ferrari nav, which has no section metadata', async () => {
    window.history.replaceState({}, '', '/consumer/en/new/scuderiaferrari/');
    const nav = `<div><ul><li><a href="https://www.bitdefender.com/">${ICON}</a></li></ul></div>`;

    const header = await render(nav);

    expect(header.id).toBe('headerFerrari');
    expect(header.classes).toEqual(expect.arrayContaining(['headerSpurs', 'dark']));
  });
});

describe('account menu texts', () => {
  it('follows the page language, in English when there is no translation', () => {
    expect(getAccountMenuTexts('ro')).toEqual({
      hello: 'Salut, {NAME}', account: 'Bitdefender Cont', sessions: 'Sesiuni', settings: 'Setări', logout: 'Deconectare',
    });
    expect(getAccountMenuTexts('se').logout).toBe('Logga ut');
    expect(getAccountMenuTexts('br').settings).toBe('Configurações');
    expect(getAccountMenuTexts('pt').settings).toBe('Definições');
    expect(getAccountMenuTexts('zh-tw').logout).toBe('登出');
    // jp pages have texts of their own
    expect(getAccountMenuTexts('jp')).not.toEqual(getAccountMenuTexts('en'));
    expect(getAccountMenuTexts('be').logout).toBe('Log out');
    expect(getAccountMenuTexts('xx').logout).toBe('Log out');
  });
});
