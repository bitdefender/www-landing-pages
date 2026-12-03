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
