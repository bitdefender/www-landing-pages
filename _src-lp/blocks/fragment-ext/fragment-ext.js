/*
 * Fragment Block
 * Include content from one Helix page in another.
 * https://www.aem.live/developer/block-collection/fragment
 */

import {
  decorateMain,
} from '../../scripts/scripts.js';

import {
  loadCSS,
} from '../../scripts/lib-franklin.js';

// Authors link www-websites fragments on its preview host (main--www-websites--bitdefender.aem.page).
// On the live site the same fragments and /_src code are served from our own origin, so load them
// from there: otherwise every page view puts dozens of requests on the AEM preview tier and shows
// unpublished www-websites content. Preview and localhost keep the authored host.
const LIVE_HOSTS = ['www.bitdefender.com'];
const WWW_WEBSITES_AEM_HOST = /^[a-z0-9-]+--www-websites--bitdefender\.(aem|hlx)\.(page|live)$/i;

/**
 * Resolves an authored fragment link to the URL to load it from.
 * @param {string} path the authored link
 * @param {Location|URL} [location] the current page's location
 * @returns {string} absolute fragment URL, without a trailing slash
 */
export function resolveFragmentUrl(path, location = window.location) {
  const url = new URL(path, location.href);
  if (LIVE_HOSTS.includes(location.hostname) && WWW_WEBSITES_AEM_HOST.test(url.hostname)) {
    url.protocol = location.protocol;
    url.host = location.host;
  }
  return url.href.replace(/\/$/, '');
}

/**
   * Loads a fragment.
   * @param {string} path The path to the fragment
   * @returns {HTMLElement} The root element of the fragment
   */
async function loadFragment(path) {
  const resp = await fetch(`${path}.plain.html`);
  if (resp.ok) {
    const url = new URL(path);
    const baseUrl = `${url.protocol}//${url.hostname}`;
    const codeBaseUrl = `${baseUrl}/_src`; // specific to www-websites

    const main = document.createElement('main');
    main.innerHTML = await resp.text();
    main
      .querySelectorAll('source')
      // eslint-disable-next-line no-return-assign
      .forEach((source) => source.srcset = new URL(source.getAttribute('srcset'), path).href);

    main
      .querySelectorAll('img')
      // eslint-disable-next-line no-return-assign
      .forEach((image) => image.src = new URL(image.getAttribute('src'), path).href);
    decorateMain(main);
    // add a copy temporarily to the document to ensure multi-section blocks are decorated correctly
    document.body.append(main);

    const blocks = main.querySelectorAll('div.block');
    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      const status = block.dataset.blockStatus;
      if (status !== 'loading' && status !== 'loaded') {
        block.dataset.blockStatus = 'loading';
        const { blockName } = block.dataset;
        const templateConfig = block.closest('.section').dataset.templateConfig;

        try {
          const cssPromises = [
            new Promise((resolve) => {
              loadCSS(`${codeBaseUrl}/blocks/${blockName}/${blockName}.css`, resolve);
            }),
          ];

          if (templateConfig) {
            cssPromises.push(new Promise((resolve) => {
              loadCSS(`${codeBaseUrl}/scripts/template-factories/${templateConfig}.css`, resolve);
              document.body.classList.add(templateConfig);
            }));
          }

          const cssLoaded = Promise.all(cssPromises);
          const decorationComplete = new Promise((resolve) => {
            (async () => {
              try {
                const mod = await import(`${codeBaseUrl}/blocks/${blockName}/${blockName}.js`);
                if (mod.default) {
                  window.hlx.codeBasePath = codeBaseUrl;
                  await mod.default(block);
                }
              } catch (error) {
                // eslint-disable-next-line no-console
                console.log(`failed to load module for ${blockName}`, error);
              }
              resolve();
            })();
          });
          // eslint-disable-next-line no-await-in-loop
          await Promise.all([cssLoaded, decorationComplete]);
        } catch (error) {
          // eslint-disable-next-line no-console
          console.log(`failed to load block ${blockName}`, error);
        }
        block.dataset.blockStatus = 'loaded';
      }
    }

    const sections = [...main.querySelectorAll(':scope > div.section')];
    for (let j = 0; j < sections.length; j += 1) {
      const section = sections[j];
      const status = section.dataset.sectionStatus;
      if (status !== 'loaded') {
        const loadingBlock = section.querySelector('.block[data-block-status="initialized"], .block[data-block-status="loading"]');
        if (loadingBlock) {
          section.dataset.sectionStatus = 'loading';
          break;
        } else {
          section.dataset.sectionStatus = 'loaded';
          section.style.display = null;
        }
      }
    }
    // remove copy
    document.body.removeChild(main);

    return main;
  }

  return null;
}

export default async function decorate(block) {
  const link = block.querySelector('a');
  const authoredPath = link ? link.getAttribute('href') : block.textContent.trim();
  const fragment = authoredPath ? await loadFragment(resolveFragmentUrl(authoredPath)) : null;
  if (fragment) {
    const fragmentSection = fragment.querySelector(':scope .section');
    if (fragmentSection) {
      block.closest('.section').classList.add(...fragmentSection.classList);
      block.closest('.fragment-ext-wrapper').replaceWith(...fragmentSection.childNodes);
    }
  }

  // this gets changed by lib-franklin.js in www-websites, we need to reset it to default for the next blocks
  window.hlx.codeBasePath = '/_src-lp';
}
