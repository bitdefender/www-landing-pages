const decodeUpgrade = (encoded) => {
  if (!encoded) return null;

  try {
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');

    while (base64.length % 4) {
      base64 += '=';
    }

    return atob(base64);
  } catch (error) {
    return null;
  }
};

const getParam = (param) => {
  const params = new URLSearchParams(window.location.search);
  return params.get(param);
};

const createLoader = () => {
  const wrapper = document.createElement('div');
  wrapper.className = 'upgrade-loader';

  const progress = document.createElement('div');
  progress.className = 'upgrade-loader-progress';

  wrapper.append(progress);

  return wrapper;
};

// bitdefender.com and its subdomains (store, checkout, www...)
const ALLOWED_HOST = /^([a-z0-9-]+\.)*bitdefender\.com$/;

// the decoded value comes from the query string, so anyone can write it: only http(s) URLs on
// Bitdefender's own hosts may be navigated to or reach an href (javascript: would run in our origin)
const toSafeUrl = (value) => {
  try {
    const url = new URL(value, window.location.href);
    const isAllowed = ['http:', 'https:'].includes(url.protocol) && ALLOWED_HOST.test(url.hostname);
    return isAllowed ? url.href : null;
  } catch (error) {
    return null;
  }
};

// the encoded cart URL doesn't carry the page's SRC, so forward it unless the cart URL already sets one
const withSrc = (value) => {
  const src = getParam('SRC');
  if (!src) return value;
  try {
    // appended as a string so the rest of the query (e.g. ORDERSTYLE=...=) is not re-encoded
    if (new URL(value, window.location.href).searchParams.has('SRC')) return value;
    const [base, hash] = value.split('#');
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}SRC=${encodeURIComponent(src)}${hash !== undefined ? `#${hash}` : ''}`;
  } catch (error) {
    return value;
  }
};

const isTryFamilyButton = (link) => link.textContent.replace(/\s+/g, '').toLowerCase() === 'tryfamilyforfree';

const setTryFamilyLinks = (root, url) => {
  // marked once set, so later tracking params added by other scripts are not overwritten
  root.querySelectorAll('a:not([data-upgrade-link])').forEach((link) => {
    if (!isTryFamilyButton(link)) return;
    link.href = url;
    link.dataset.upgradeLink = '';
  });
};

// table items are authored as "title<br>description"; wrap the title so it can be styled as its own line
const wrapItemTitles = (block) => {
  block.querySelectorAll('table td:last-child').forEach((cell) => {
    const [first, second] = cell.childNodes;
    if (first?.nodeType !== Node.TEXT_NODE || second?.nodeName !== 'BR') return;
    const title = document.createElement('strong');
    title.textContent = first.textContent.trim();
    first.replaceWith(title);
  });
};

// Variant rows are authored as extra block rows with two cells: "pcode: CODE1, CODE2" | content.
// They are always removed from the page; when the pcode query param matches one, each table, heading
// and text paragraph in its content replaces the default element of the same kind and position.
const VARIANT_TAGS = ['table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'];

const getDirect = (cell, tag) => [...cell.children]
  .filter((el) => el.matches(tag) && !(tag === 'p' && el.querySelector('picture, img')));

const applyPcodeVariant = (block) => {
  const pcode = (getParam('pcode') || '').trim().toLowerCase();
  let defaultCell = null;
  let variantCell = null;

  [...block.children].forEach((row) => {
    const [labelCell, contentCell] = row.children;
    const label = labelCell?.textContent.trim().match(/^pcode\s*[:=]\s*(.+)$/i);
    if (!label || !contentCell) {
      if (!defaultCell) defaultCell = row.firstElementChild;
      return;
    }
    const codes = label[1].split(',').map((code) => code.trim().toLowerCase());
    if (pcode && !variantCell && codes.includes(pcode)) variantCell = contentCell;
    row.remove();
  });

  if (!defaultCell || !variantCell) return;

  VARIANT_TAGS.forEach((tag) => {
    const targets = getDirect(defaultCell, tag);
    getDirect(variantCell, tag).forEach((el, index) => {
      if (targets[index]) targets[index].replaceWith(el);
      else defaultCell.append(el);
    });
  });
};

export default function decorate(block) {
  applyPcodeVariant(block);

  if (block.closest('.superapp')) wrapItemTitles(block);

  const upgrade = getParam('upgrade');
  if (!upgrade) return;

  const decoded = decodeUpgrade(upgrade);
  if (!decoded) return;
  const redirectUrl = toSafeUrl(withSrc(decoded));
  if (!redirectUrl) return;

  // superapp: no auto-redirect, the decoded URL goes on every "Try Family for Free" button instead,
  // including buttons of sections decorated after this block
  if (block.closest('.superapp')) {
    const main = block.closest('main') || document.body;
    setTryFamilyLinks(main, redirectUrl);
    new MutationObserver(() => setTryFamilyLinks(main, redirectUrl)).observe(main, { childList: true, subtree: true });
    return;
  }

  const loader = createLoader();
  block.append(loader);

  const progress = loader.querySelector('.upgrade-loader-progress');

  // reset + trigger animation
  progress.style.width = '0';
  setTimeout(() => {
    progress.style.transition = 'width 8s linear';
    progress.style.width = '100%';
  }, 50);

  setTimeout(() => {
    window.location.href = redirectUrl;
  }, 10000);
}
