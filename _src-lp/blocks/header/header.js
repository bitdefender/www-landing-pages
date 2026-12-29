import {
  getMetadata, decorateIcons2, decorateButtons, normalizeSectionMetadata, toClassName,
} from '../../scripts/lib-franklin.js';
import {
  adobeMcAppendVisitorId, getLocalizedResourceUrl, getDefaultBaseUrl, getDefaultSection, getLocale,
} from '../../scripts/utils.js';
import { getDefaultLanguage } from '../../scripts/target.js';
import userPromise from '../../scripts/user.js';
import createAccountMenu from './account-menu.js';

/**
 * signs in users that Login already has signed in, without a prompt (once per tab),
 * as the www-websites header does; switched on by the login-enabled metadata
 * @returns {Promise<{firstname?: string, email?: string} | null>} the signed-in user's info
 */
async function loginFunctionality() {
  if (getMetadata('login-enabled') !== 'true') {
    return null;
  }

  try {
    const user = await userPromise;
    await user.login();
    return await user.info;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn(error);
    return null;
  }
}

/**
 * @param {string} href
 * @returns {boolean} whether the link goes to Bitdefender Central, directly or through Login
 */
function isCentralLink(href) {
  const { hostname, pathname } = new URL(href, window.location.href);
  return hostname === 'central.bitdefender.com'
    || (hostname === 'login.bitdefender.com' && pathname.startsWith('/central/'));
}

/**
 * the initials the www-websites mega menu avatar shows: from the first name or,
 * without one, from the letters of the email
 * @param {string} [firstname]
 * @param {string} [email]
 * @returns {string}
 */
function getUserInitials(firstname, email) {
  if (firstname?.trim()) {
    const [first, second] = firstname.trim().split(/\s+/);
    return `${first.charAt(0)}${second ? second.charAt(0) : first.charAt(1)}`.toUpperCase();
  }

  return (email || '').split('@')[0].replace(/[^a-zA-Z]+/g, '').slice(0, 2).toUpperCase();
}

/**
 * replaces the header's Central links with the signed-in user's avatar, which
 * opens the account menu, like the www.bitdefender.com mega menu
 * @param {Element} block The header block element
 * @param {{firstname?: string, email?: string} | null} userData
 */
async function showUserAvatar(block, userData) {
  const initials = userData && getUserInitials(userData.firstname, userData.email);
  if (!initials) {
    return;
  }

  const user = await userPromise;
  const centralLinks = [...block.querySelectorAll('a[href]')].filter((link) => isCentralLink(link.href));

  centralLinks.forEach((link, index) => {
    const { button, panel } = createAccountMenu({
      id: `account-menu-${index}`,
      initials,
      name: userData.firstname || userData.email,
      user,
    });
    link.replaceWith(button, panel);
  });

  // the menu's links are new: give them the visitor IDs the header's links got (others are skipped)
  if (centralLinks.length) {
    adobeMcAppendVisitorId('header');
  }
}

/**
 * extracts the span svg's from the nav html
 * @param {string} html The nav html
 * @returns {Promise<HTMLElement[]>} The span svg elements
 */
async function extractSpanSvgs(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  await decorateIcons2(div);
  return div.querySelectorAll('span.icon');
}

/**
 * checks if the header is the revolut header
 * @param {HTMLElement[]} spanSvgs The span svg elements
 * @param {Element} block The header block element
 * @returns {void}
 */
function checkForRevolut(spanSvgs, block) {
  if (spanSvgs.length === 2 && spanSvgs[1].classList.contains('icon-revolut')) {
    spanSvgs.map((svg) => svg.classList.add('reverse-filter'));
    block.closest('.header-wrapper').classList.add('rev-header');
  }
}

/**
 * the nav as rendering version 1 delivers it: version 2 puts the Style metadata of the nav's
 * sections in their class and the other rows in data-* attributes, which are taken off here
 * @param {string} html The nav html
 * @returns {{html: string, classes: string[], metadata: string}} the nav html, the classes of
 * its sections and the text of their other metadata
 */
function readNav(html) {
  const nav = new DOMParser().parseFromString(html, 'text/html').body;
  const sections = [...nav.querySelectorAll(':scope > div')].filter((section) => section.attributes.length);
  if (!sections.length) return { html, classes: [], metadata: '' };

  const classes = sections.flatMap((section) => [...section.classList]);
  const metadata = sections.map((section) => {
    normalizeSectionMetadata(section);
    return Object.values(section.dataset).join(' ');
  }).join(' ');
  sections.forEach((section) => [...section.attributes].forEach(({ name }) => section.removeAttribute(name)));
  return { html: nav.innerHTML, classes, metadata };
}

function createButton(element) {
  const elementCopy = element.cloneNode(true);
  const p = document.createElement('p');
  p.className = 'button-container';
  p.appendChild(elementCopy);
  return p;
}

/**
 * decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // not awaited: the header renders meanwhile and gets the avatar once both are done
  const signedInUser = loginFunctionality();

  // header logo should be svg
  // fetch nav content
  const navMeta = getMetadata('nav');
  const linklessNav = getMetadata('linkless-nav');
  const navPath = navMeta ? new URL(navMeta).pathname : getLocalizedResourceUrl('nav');
  const resp = await fetch(`${navPath}.plain.html`);

  if (resp.ok) {
    const nav = readNav(await resp.text());
    const { html } = nav;
    const hasNavStyle = (style) => html.includes(style)
      || nav.classes.some((navClass) => navClass.includes(toClassName(style)));
    const spanSvg = [...await extractSpanSvgs(html)];
    // DEX-20933 - if section is business should redirect to the bd business
    let homeUrl = getDefaultBaseUrl();
    const locale = getLocale(getDefaultLanguage());
    homeUrl += locale;
    if (getDefaultSection() === 'business') {
      homeUrl += '/business';
    }

    const headerWrapper = block.closest('header');

    checkForRevolut(spanSvg, block);

    block.classList.add('lp-header', 'py-3');
    if (hasNavStyle('bigger-logo')) {
      headerWrapper.classList.add('biggerLogo');
    }

    if (window.location.href.indexOf('scuderiaferrari') !== -1) {
      headerWrapper.id = 'headerFerrari';
      headerWrapper.classList.add('headerSpurs', 'dark');
      block.innerHTML = html;

      const lpHeader = block.closest('.lp-header');
      lpHeader.addEventListener('click', () => {
        lpHeader.classList.toggle('active', !lpHeader.classList.contains('active'));
      });

      block.querySelector('.section-metadata')?.remove();
    } else if (hasNavStyle('blue-logo')) {
      headerWrapper.id = 'headerBlue';
      if (hasNavStyle('affiliate')) {
        headerWrapper.classList.add('affiliate');
      }

      if (hasNavStyle('employee-benefits')) {
        headerWrapper.classList.add('employee-benefits');
      }

      block.innerHTML = html;
      const partnerLink = (block.querySelector('.section-metadata')?.textContent ?? nav.metadata)
        .match(/https?:\/\/\S+/)?.[0];

      const logoEl = block.querySelector('p');
      logoEl.classList.add('main-logo');
      const imgEl = block.querySelectorAll('img');
      let anchorEl = `<a title="Bitdefender" href="${linklessNav ? '#' : homeUrl}">${imgEl[0].cloneNode(true).outerHTML}</a>`;
      if (partnerLink) {
        const partnerEl = block.querySelector('p:not(.main-logo)');
        partnerEl.classList.add('partner-logo');
        const partnerImg = partnerEl.querySelector('img');
        if (partnerImg) {
          partnerEl.innerHTML = `<a title="Partner" ${partnerLink ? 'target=_blank' : ''} href="${partnerLink ?? '#'}">${partnerImg.cloneNode(true).outerHTML}</a>`;
        }
      }

      if (hasNavStyle('no-link')) {
        headerWrapper.classList.add('no-link');
        anchorEl = imgEl[0].cloneNode(true).outerHTML;
      }

      // clear first paragraf
      logoEl.innerHTML = '';
      // add the new content logo with anchor
      logoEl.innerHTML = anchorEl;

      block.querySelector('.section-metadata')?.remove();
    } else if (hasNavStyle('custom_nav') || hasNavStyle('custom_nav_white')) {
      headerWrapper.classList.add('customNav');
      if (hasNavStyle('custom_nav')) headerWrapper.classList.add('dark');
      if (hasNavStyle('custom_nav_white')) headerWrapper.classList.add('white');
      if (hasNavStyle('custom_nav_blue')) headerWrapper.classList.add('blue');
      if (hasNavStyle('they-wear-our-faces')) {
        headerWrapper.classList.add('they-wear-our-faces');
        block.innerHTML = html;
        let logo = block.querySelector('img').getAttribute('src');
        const headerDiv = block.querySelector('p');
        headerDiv.className = 'd-flex justify-content-between';

        const anchorEl = document.createElement('a');
        anchorEl.href = linklessNav ? '#' : homeUrl;
        anchorEl.innerHTML = `<img src="${logo}" alt="Bitdefender">`;

        const link = block.querySelector('a');
        link.outerHTML = createButton(link).outerHTML;
        decorateButtons(block);
        logo = anchorEl;
        block.querySelector('.section-metadata')?.remove();
        return;
      }
      block.innerHTML = html;

      const logo = block.querySelector('img').getAttribute('src');
      const logoEl = block.querySelector('p');
      const anchorEl = document.createElement('a');
      anchorEl.className = 'd-flex justify-content-between';
      anchorEl.href = linklessNav ? '#' : homeUrl;
      anchorEl.innerHTML = `<img src="${logo}" alt="Bitdefender">`;
      logoEl.outerHTML = anchorEl.outerHTML;

      block.querySelector('.section-metadata')?.remove();
    } else {
      headerWrapper.classList.add('dark');
      block.innerHTML = `
      <a class="d-flex justify-content-between" href="${linklessNav ? '#' : homeUrl}">
        ${spanSvg.map((svg) => `
            ${svg.outerHTML}
        `).join('')}
      </a>`;
    }

    const headerColor = getMetadata('header-color');
    if (headerColor) headerWrapper.style.backgroundColor = headerColor;

    adobeMcAppendVisitorId('header');
    signedInUser.then((userData) => showUserAvatar(block, userData));
  }
}
