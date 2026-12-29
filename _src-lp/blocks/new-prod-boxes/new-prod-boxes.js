/* eslint-disable indent */
/* eslint-disable no-nested-ternary */
import {
  matchHeights,
  maxDiscountHtml,
  parseStoreProduct,
  wrapChildrenWithProduct,
  wrapChildrenWithStoreContext,
} from '../../scripts/utils.js';
import Constants from '../../scripts/constants.js';

// the VPN that can be added to a product as a bundle
const VPN_BUNDLE = { productId: 'vpn', devices: '10', subscription: '1' };

const NO_DISCOUNT = '!it.option.price.ownDiscounted';

// markup rendered by the store
const storePrice = (price, className = '') => `<span${className ? ` class="${className}"` : ''} data-store-render data-store-price="${price}"></span>`;
const storeDiscount = (discount, className = '') => `<span${className ? ` class="${className}"` : ''} data-store-render data-store-discount="${discount}"></span>`;
// Eta templates are hidden by the await-loader until the store renders them (see the scss)
const storeTemplate = (value, className) => `<span class="${className} await-loader">{{= it.option.price.${value} }}</span>`;

const percentHtml = (className = '') => storeDiscount('percentage', className);
const saveHtml = () => storeDiscount('value');
const newPriceHtml = (className = '') => storePrice('discounted||full', className);
const newPriceMonthlyHtml = (className = '') => storePrice('discounted-monthly||full-monthly', className);
const oldPriceHtml = (className = '') => storePrice('full', className);
const oldPriceMonthlyHtml = (className = '') => storePrice('full-monthly', className);

/**
 * Buy link rendered by the store. An authored link keeps its URL, the store only adds
 * the product data (data-product, data-buy-price...), see keepAuthoredHref.
 * @param {string} [href] authored link
 * @param {string} [trialDuration]
 * @returns {string}
 */
const buyLinkAttributes = (href, trialDuration) => `href="${href || '#'}" ${href ? `data-authored-href="${href}"` : ''} data-store-render data-store-buy-link="${trialDuration || ''}"`;

/**
 * The store sets the href of every buy link it renders, the authored one is put back.
 * @param {HTMLAnchorElement} link
 */
function keepAuthoredHref(link) {
  const { authoredHref } = link.dataset;
  new MutationObserver(() => {
    if (link.getAttribute('href') !== authoredHref) link.setAttribute('href', authoredHref);
  }).observe(link, { attributes: true, attributeFilter: ['href'] });
}

function hideWhenNoDiscount(element, hideType = '') {
  // the first rule wins, e.g. a paragraph removed because of its old price stays removed
  if (!element || element.hasAttribute('data-store-hide')) return;
  element.setAttribute('data-store-hide', NO_DISCOUNT);
  if (hideType) element.setAttribute('data-store-hide-type', hideType);
}

/**
 * Reproduces what the legacy price engine did to a product box without a discount:
 * old prices (or their paragraph) are removed and discount texts are hidden.
 * @param {HTMLElement} element
 */
function addNoDiscountRules(element) {
  element.querySelectorAll('.prod-oldprice, .billed-oldprice').forEach((oldPrice) => {
    const paragraph = !oldPrice.closest('label') && oldPrice.closest('p');
    if (paragraph) {
      hideWhenNoDiscount(paragraph);
    } else if (!oldPrice.parentElement?.classList.contains('billed')) {
      hideWhenNoDiscount(oldPrice);
    }
  });

  element.querySelectorAll('[data-store-discount]').forEach((discount) => {
    if (discount.closest('.red-buy-button')) {
      // only the discount is hidden, the button keeps its text
      hideWhenNoDiscount(discount);
    } else if (discount.closest('.prod-percent')) {
      hideWhenNoDiscount(discount.closest('.prod-percent'), 'visibility');
    } else if (discount.dataset.storeDiscount === 'value' && discount.closest('.billed')) {
      hideWhenNoDiscount(discount, 'visibility');
    } else {
      hideWhenNoDiscount(discount.closest('p') || discount.parentElement, 'visibility');
    }
  });
}

function updateTagsMargin(block) {
  const greenTags = block.querySelectorAll('.greenTag2');
  let greenTagsHeight = 0;
  greenTags.forEach((tag) => {
    if (greenTagsHeight < tag.offsetHeight) greenTagsHeight = tag.offsetHeight;
    block.style.setProperty('--green-tag-height', `${greenTagsHeight}px`);
  });
}

function initializeSlider(block) {
  const slidesContainer = block.closest('.slider-container');
  const slidesWrapper = slidesContainer.querySelector('.slides-wrapper');
  const slides = slidesWrapper.querySelectorAll('.slide');
  const leftArrow = slidesContainer.querySelector('.arrow.left');
  const rightArrow = slidesContainer.querySelector('.arrow.right');
  const bullets = slidesContainer.querySelectorAll('.bulletsSlider .bullet');

  if (!slides.length || !leftArrow || !rightArrow) return;

  // The track scrolls natively with scroll-snap. CSS handles smooth scrolling
  // and reduced motion, and keeps the slide snapped after a rotation. Slides
  // are full width, so the scroll position gives the current slide.
  const last = slides.length - 1;
  const slideAt = () => Math.min(
    last,
    Math.round(slidesWrapper.scrollLeft / slidesWrapper.clientWidth),
  );
  // slide an arrow or bullet is scrolling to, so quick taps build on it
  let target = null;
  let shown;

  const updateControls = (index) => {
    if (index === shown) return;
    shown = index;
    bullets.forEach((bullet, i) => bullet.classList.toggle('active', i === index));
    leftArrow.disabled = index === 0;
    rightArrow.disabled = index === last;
    leftArrow.classList.toggle('inactive', index === 0);
    rightArrow.classList.toggle('inactive', index === last);
  };

  const goTo = (index) => {
    if (index < 0 || index > last || index === (target ?? slideAt())) return;
    target = index;
    updateControls(index);
    slidesWrapper.scrollTo({ left: index * slidesWrapper.clientWidth });
  };

  const settle = () => {
    target = null;
    updateControls(slideAt());
  };

  slidesWrapper.addEventListener('scroll', () => {
    if (target === null) updateControls(slideAt());
  }, { passive: true });

  if ('onscrollend' in window) {
    slidesWrapper.addEventListener('scrollend', settle);
  } else {
    // Safari before 26.2 has no scrollend
    let settleTimer;
    slidesWrapper.addEventListener('scroll', () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 100);
    }, { passive: true });
  }

  leftArrow.addEventListener('click', () => goTo((target ?? slideAt()) - 1));
  rightArrow.addEventListener('click', () => goTo((target ?? slideAt()) + 1));
  bullets.forEach((bullet, i) => bullet.addEventListener('click', () => goTo(i)));

  updateControls(0);
}

function extractBuyLinks(tdElement) {
  if (!tdElement) return [];
  const result = [];
  const paragraphs = tdElement.querySelectorAll('p');
  if (paragraphs.length > 0) {
    // Process p
    paragraphs.forEach((p) => {
      const link = p.querySelector('a');
      if (link) {
        result.push({
          text: link.innerText.trim(),
          href: link.getAttribute('href'),
        });
      } else {
        const text = p.textContent.trim();
        if (text) {
          result.push({ text, href: null });
        }
      }
    });
  } else {
    // process td
    tdElement.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim() || tdElement.textContent;
        if (text) {
          result.push({ text, href: tdElement.querySelector('a')?.getAttribute('href') || null });
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName.toLowerCase() === 'a') {
          result.push({
            text: node.innerText.trim(),
            href: node.getAttribute('href'),
          });
        } else {
          node.childNodes.forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
              const text = child.textContent.trim();
              if (text) result.push({ text, href: null });
            } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName.toLowerCase() === 'a') {
              result.push({
                text: child.innerText.trim(),
                href: child.getAttribute('href'),
              });
            }
          });
        }
      }
    });
  }

  return result;
}

function replacePill(content, regExp, pillClass) {
  const pillText = content.match(regExp);

  const icon = content.match(/(?<!<span[^>]*\b(?:blue-pill|green-pill)\b[^>]*>[^<]*?)<span class="[^"]*\bicon\b[^"]*">.*?<\/span>/g);
  let updatedContent = content;

  if (pillText) {
    // Remove original icon if found
    if (icon) {
      updatedContent = updatedContent.replace(icon[0], '');
    }

    // Create the pill element
    const pillElement = document.createElement('span');
    pillElement.classList.add(pillClass);
    pillElement.innerHTML = `${pillText[1]}${icon ? icon[0] : ''}`;

    // Replace the ?pill or ?green-pill directive with the new pill HTML
    updatedContent = updatedContent.replace(pillText[0], pillElement.outerHTML);
  }

  return updatedContent;
}

export default function decorate(block) {
  const parentSection = block.closest('.section');
  const metaData = parentSection.dataset;
  const {
    products, priceType, optionsType, type, textBulina, individual, titleText, subtitleFamily, trialSaveText, subText, set, openModalButton, switchText, replaceBuyLinks,
  } = metaData;
  const isShowMoreShowLess = block.closest('.section').classList.contains('show-more-show-less');
  const productsAsList = products && products.split(',');

  let trialLinks = false;
  if (parentSection.classList.contains('trial-links')) trialLinks = true;

  let switchCheckbox;

  if (productsAsList.length) {
    const defaultContentWrapperElements = parentSection.querySelector('.default-content-wrapper')?.children;
    let individualSwitchText;
    let familySwitchText;
    if (defaultContentWrapperElements) {
      [...defaultContentWrapperElements].forEach((element) => {
        if (element.innerHTML.includes('&lt;slider-1 ')) {
          element.innerHTML = element.innerHTML.replace('&lt;slider-1 ', '');
          individualSwitchText = element.innerHTML;
          element.remove();
        }
        if (element.innerHTML.includes('&lt;slider-2 ')) {
          element.innerHTML = element.innerHTML.replace('&lt;slider-2 ', '');
          familySwitchText = element.innerHTML;
          element.remove();
        }
      });
    }

    const titleBox = document.createElement('div');
    if (titleText || subText) {
      titleBox.classList.add('titleBox');
      titleBox.innerHTML = `
      ${titleText ? `<h2>${titleText}</h2>` : ''}
      ${subText ? `<p>${subText}</p>` : ''}`;

      if (titleBox.innerHTML.includes('0%')) {
        titleBox.innerHTML = titleBox.innerHTML.replace('0%', maxDiscountHtml());
      }

      block.parentNode.insertBefore(titleBox, block);
    }

    const switchBox = document.createElement('div');
    if (individualSwitchText && familySwitchText) {
      const partsIndividual = individualSwitchText.split('|');
      const partsFamily = familySwitchText.split('|');
      const individualSubtitle = partsIndividual.slice(1).join('|');
      const familySubtitle = partsFamily.slice(1).join('|');
      switchBox.classList.add('switchBox');
      switchBox.innerHTML = `
        ${switchText ? `<div class="switch-text"><strong>${switchText}</strong></div>` : ''}
        <label class="switch">
          
          <input type="checkbox" id="switchCheckbox">
          <span class="slider round">
          </span>
          <span class="label right">
            <span class="d-flex">${partsIndividual[0]}</span>
            ${individualSubtitle ? `<hr><p>${individualSubtitle}</p>` : ''}
          </span>

          <span class="label left">
            <span class="d-flex">${partsFamily[0]}</span>
            ${familySubtitle ? `<hr><p>${familySubtitle}</p>` : ''}
          </span>
        </label>
      `;

      // Get the checkbox inside the switchBox
      switchCheckbox = switchBox.querySelector('#switchCheckbox');

      // Check if individualSwitchText includes 'reverted'
      const updateSwitchState = () => {
        const isFamily = switchCheckbox.checked;

        block.querySelectorAll('.family-box').forEach((box) => {
          box.style.display = isFamily ? 'block' : 'none';
        });

        block.querySelectorAll('.individual-box').forEach((box) => {
          box.style.display = isFamily ? 'none' : 'block';
        });

        const section = block.closest('.section');

        section.classList.toggle('selected-family', isFamily);
        section.classList.toggle('selected-individual', !isFamily);

        updateTagsMargin(block);
      };

      if (individual === 'reverted') {
        switchCheckbox.checked = true;
      }

      // aplică starea inițială
      updateSwitchState();

      switchCheckbox.addEventListener('change', () => {
        if (set === 'height') {
          [1, 2, 3].forEach((i) => {
            matchHeights(block, `.benefitsLists > ul:nth-of-type(${i})`);
          });
        }

        updateSwitchState();
      });
    }

    if (individualSwitchText && familySwitchText) {
      block.parentNode.insertBefore(switchBox, block);
    }

    if (subtitleFamily) {
      const subtitle = document.createElement('div');
      subtitle.className = 'subtitle-blue subtitle-family';
      subtitle.innerText = subtitleFamily;
      block.parentNode.insertBefore(subtitle, block);
    }

    if (type === 'mobileSlider') {
      block.parentNode.classList.add('slider-container');
      block.classList.add('slides-wrapper');
    }

    const children = [...block.children];
    // clean up old elements before building the new prodcuct boxes
    block.innerHTML = '';

    // the boxes hidden by the individual / family switch don't send analytics events
    const familyFirst = individual === 'reverted' || parentSection.classList.contains('reverted');
    const hiddenBoxClass = familyFirst ? 'individual-box' : 'family-box';

    children.forEach((prod, key) => {
      const [greenTag, title, blueTag, subtitle, saveOldPrice, price, billed, buyLink, underBuyLink, benefitsLists] = [...prod.querySelectorAll('tbody > tr')];
      // authors sometimes leave empty rows in the block
      if (!buyLink) return;

      const [prodName = '', prodUsers, prodYears] = (productsAsList[key] ?? '').split('/');
      const {
        productId, devices, subscription, trialDuration,
      } = parseStoreProduct(productsAsList[key]);
      const onSelectorClass = `${productId}-${prodUsers}${prodYears}`;
      const buyLinkText = buyLink.innerText.trim();
      const buyLinksObj = extractBuyLinks(buyLink);
      const disabled1stBox = parentSection.classList.contains('disable-first-box') && key === 0;
      // products of the radio buttons / dropdown options, in the order of their price boxes
      const optionProducts = [];

      // create procent - bulina
      let divBulina = '';
      let vpnInfoContent = '<div class="vpn-info-container"></div>';
      if (textBulina) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = textBulina.replace('0%', percentHtml('div-percent'));
        divBulina = `<div class='bulina'>${tempDiv.innerHTML}</div>`;
      }
      // if we have vpn

      if (billed?.innerText.includes('[vpn_box]')) {
        const billedUL = billed.querySelector('ul');
        /* eslint-disable-next-line no-unused-vars */
        const [alias, text1, text2, vpnInfo] = billedUL.querySelectorAll('li');
        const modifiedText1 = text1?.innerHTML.replace('0', newPriceHtml('billed-newprice')) || '';
        const modifiedText2 = text2?.innerHTML.replace('0', oldPriceHtml('billed-oldprice')).replace('0%', percentHtml()) || '';
        if (vpnInfo) {
          const vpnInfoText = vpnInfo.innerText;
          if (vpnInfoText.trim()) {
            vpnInfoContent = `<div class="vpn-info-container"><div class='vpn-icon'></div><ul>${vpnInfoText.split(',').map((info) => `<li>${info.trim()}</li>`).join('')}</ul></div>`;
          }
        }

        let labelId = `checkboxVPN-${onSelectorClass}`;
        if (block.querySelector(`#${labelId}`)) {
          labelId = `${labelId}-1`;
        }

        const vpnContent = `
          <input id="${labelId}" type="checkbox" value="">
          <label for="${labelId}">
            <span>${modifiedText1} ${modifiedText2}</span>
          </label>
        `;

        const vpnBox = document.createElement('div');
        vpnBox.classList = 'vpn_box await-loader';
        vpnBox.innerHTML = `<div>${vpnContent}</div>`;

        billedUL.before(vpnBox);
        billedUL.remove();
      }

      const featuresSet = benefitsLists?.querySelectorAll('table');
      let featureList;
      if (featuresSet) {
        featureList = Array.from(featuresSet).map((table) => {
          const trList = Array.from(table.querySelectorAll('tr'));

          const liString = trList.map((tr) => {
            const tdList = Array.from(tr.querySelectorAll('td'));

            // Extract the content of the first <td> to be placed outside the <li>
            let firstTdContent = tdList.length > 0 && tdList[0].textContent.trim() !== '' ? `${tdList[0].innerHTML}` : '';

            // Extract the content of the second <td> (if present) inside a <span>
            const secondTdContent = tdList.length > 1 && tdList[1].textContent.trim() !== '' ? `<span class="white-pill-content">${tdList[1].innerHTML}</span>` : '';

            // Create the <li> combining the first and second td content
            let liClass = '';
            if (firstTdContent === '') liClass += 'd-none';
            if (tdList.length > 1 && tdList[1].textContent.trim() !== '') liClass += 'hasTooltip';

            // &lt reffers to '<' character
            if (firstTdContent.indexOf('&lt;-') !== -1 || firstTdContent.indexOf('&lt;') !== -1) {
              liClass += ' has_arrow';
              firstTdContent = firstTdContent.replace('&lt;-', '');
            }

            // &gt reffers to '>' character
            if (firstTdContent.indexOf('-&gt;') !== -1 || firstTdContent.indexOf('&gt;') !== -1) {
              liClass += ' has_arrow_right';
              firstTdContent = firstTdContent.replace('-&gt;', '<span class="arrow-right"></span>');
            }

            if (firstTdContent.indexOf('?pill') !== -1) {
              const pillRegExp = /\?pill (\w+)/;
              firstTdContent = replacePill(firstTdContent, pillRegExp, 'blue-pill');
            }

            if (firstTdContent.indexOf('?green-pill') !== -1) {
              const greenPillRegExp = /\?green-pill (\w+)/;
              firstTdContent = replacePill(firstTdContent, greenPillRegExp, 'green-pill');
            }

            if (firstTdContent.indexOf('-x-') !== -1) {
              liClass += ' nocheck';
              firstTdContent = firstTdContent.replace('-x-', '');
            }

            if (firstTdContent.indexOf('**') !== -1) {
              liClass += ' deactivated';
              firstTdContent = firstTdContent.replace('**', '');
            }
            const liContent = `<li class="${liClass}">${firstTdContent}${secondTdContent}</li>`;

            return liContent;
          }).join('');

          return `<ul>${liString.replace('[.]', '')}</ul>`;
        });
      }

      if (title && title.innerHTML.indexOf('href') !== -1) {
        title.innerHTML = `<a href="${title.querySelector('tr a').getAttribute('href')}" title="${title.innerText}">${title.querySelector('tr a').innerHTML}</a>`;
      }

      let percentOff;
      let textUnderOldPrice;

      if (saveOldPrice) {
        const allPriceTd = saveOldPrice.querySelectorAll('td');
        const allPricesTdArr = Array.from(allPriceTd)[1];
        const [percentText, textUnder] = allPricesTdArr.innerHTML.split('||');

        percentOff = percentText.replace('0%', percentHtml());

        if (!percentText.includes('0%') && allPricesTdArr.innerText.includes('0')) {
          percentOff = percentText.replace('0', saveHtml());
        }

        if (!percentText.includes('0%') && !percentText.includes('0')) {
          percentOff = percentText;
        }

        if (textUnder) {
          textUnderOldPrice = textUnder.replace('0', newPriceHtml());
        }
      }

      const optionList = subtitle?.querySelector('ul');
      const combinedPricesBox = document.createElement('div');
      if (optionList) {
        const optionSelector = document.createElement('select');
        optionList.querySelectorAll('li').forEach((li, idx) => {
          const buyLinkObj = buyLinksObj[idx] || buyLinksObj[0];
          const [labelText, variationText, bluePill] = li.textContent.trim().split('+');
          const [pname, pusers, pyears] = variationText.split('/');
          const selectorClass = `${pname.trim()}-${pusers}${pyears}`;
          const value = variationText.trim();
          optionProducts.push(parseStoreProduct(value));

          const isChecked = idx === 0 ? 'checked' : '';

          percentOff = Array.from(saveOldPrice.querySelectorAll('td'))[1].innerText.replace('0%', percentHtml());
          if (!saveOldPrice.querySelectorAll('td')[1].innerText.includes('0%') && saveOldPrice.querySelectorAll('td')[1].innerText.includes('0')) {
            percentOff = Array.from(saveOldPrice.querySelectorAll('td'))[1].innerText.replace('0', saveHtml());
          }
          if (!saveOldPrice.querySelectorAll('td')[1].innerText.includes('0%') && !saveOldPrice.querySelectorAll('td')[1].innerText.includes('0')) {
            percentOff = saveOldPrice.querySelectorAll('td')[1].innerText;
          }

          li.setAttribute('data-selector-u', `u_${selectorClass}`);
          li.setAttribute('data-value-u', pusers);
          li.setAttribute('data-selector-y', `y_${selectorClass}`);
          li.setAttribute('data-value-y', pyears);

          if (optionsType && optionsType === 'dropdown') {
            if (!optionSelector.id) optionSelector.id = `optionSelector_${pname.trim()}`;
            optionSelector.innerHTML += `<option name="${pname.trim()}" id="${value}" value="${selectorClass}" data-selector-u="u_${selectorClass}" data-value-u="u_${pusers}" data-selector-y="y_${selectorClass}" data-value-y="u_${pyears}" ${idx === 0 ? 'selected' : ''}>${labelText.trim()}</option>`;
          } else {
            const priceSpan = type === 'dropdown-benefits'
              ? `${oldPriceHtml('prod-oldprice')}${newPriceHtml('prod-newprice radio-price')}`
              : '';

            if (type === 'dropdown-benefits') {
              li.innerHTML = `
                <label for="${value}">${priceSpan}${labelText.trim()} ${bluePill ? `<span class="blue-pill-tag">+${bluePill}</span>` : ''}</label>
                <input type="radio" name="card-radio-${key}" id="${value}" value="${selectorClass}" ${isChecked}>
              `;
            } else {
              li.innerHTML = `
                <input type="radio" name="card-radio-${key}" id="${value}" value="${selectorClass}" ${isChecked}>
                <label for="${value}">${labelText.trim()}</label>
              `;
            }
          }

          combinedPricesBox.innerHTML += `<div class="combinedPricesBox combinedPricesBox-${selectorClass}" ${idx !== 0 ? 'style="display: none;"' : ''}>
            <div class="save_price_box await-loader">
              ${oldPriceHtml('prod-oldprice')}
              <strong class="save prod-percent">${percentOff}</strong>
            </div>
            <div class="prices_box await-loader">
              ${newPriceHtml('prod-newprice')}
              <sup>${price.innerText.trim().replace('0', '')}</sup>
            </div>

              ${billed ? ` <div class="billed">
                ${billed?.innerText.includes('0') ? billed?.innerHTML.replace('0', newPriceHtml('billed-newprice')) : billed.innerHTML}
              </div>` : billed?.innerText}

              ${replaceBuyLinks ? `<div class="buy-btn${!buyLinkObj.text ? ' no-text' : ''}">
                <a class="red-buy-button" ${buyLinkAttributes(buyLinkObj.href, optionProducts[idx].trialDuration)} title="Bitdefender">
                  ${buyLinkObj.text.includes('0%') ? buyLinkObj.text.replace('0%', percentHtml()) : buyLinkObj.text}
                </a>
              </div>` : `<div class="buy-btn${!buyLinkText ? ' no-text' : ''}">
                <a class="red-buy-button await-loader" href="#" data-store-render data-store-buy-link="${optionProducts[idx].trialDuration}" title="Bitdefender">
                  ${buyLinkText.includes('0%') ? buyLinkText.replace('0%', percentHtml()) : buyLinkText}
                </a>
                </div>`}
            </div>`;
        });

        if (optionsType && optionsType === 'dropdown') {
          block.classList.add('optionsDropdown');
          optionList.innerHTML = '';
          optionList.appendChild(optionSelector);
        }
      }

      const newBlueTag = document.createElement('div');
      if (blueTag) {
        let blueTagChildren = blueTag.children;
        blueTagChildren = Array.from(blueTagChildren);
        blueTagChildren?.forEach((child) => {
          // create a different blueTag element
          child.innerHTML.split('||').forEach((tag, idx) => {
            newBlueTag.innerHTML += `<div class="blueTag" ${(isShowMoreShowLess && idx !== 0) ? 'style="display:none"' : ''}>${tag}</div>`;
          });
        });
      }

      const buyLinkObj = buyLinksObj[key] || buyLinksObj[0];
      const [alias, selector, btnText] = (buyLinkObj?.text || '').trim().split('|');
      let demoBtn = '';
      if (alias.trim() === 'popup') {
        demoBtn = `<span class="demoBtn" data-show="${selector}" onclick="document.querySelector('.${selector.replace(/\s+/g, '')}').style.display = 'block'">${btnText}</span>`;
      }

      let mainPriceHtml = newPriceHtml('prod-newprice');
      if (priceType === 'monthly') {
        mainPriceHtml = newPriceMonthlyHtml('prod-newprice');
      } else if (priceType) {
        // the legacy engine never filled a price for other price types
        mainPriceHtml = '<span class="prod-newprice"></span>';
      } else if (trialLinks) {
        // trial: the price is shown as 0 in the product currency
        mainPriceHtml = storeTemplate('zero', 'prod-newprice');
      }

      const cardWrapper = document.createElement('div');
      cardWrapper.innerHTML = `
        <div class="prod_box${greenTag?.innerText.trim() && ' hasGreenTag'} index${key} ${individual ? (key < productsAsList.length / 2 && 'individual-box') || 'family-box' : ''}${type === 'mobileSlider' ? ' slide' : ''}">
          <div class="inner_prod_box ${parentSection.classList.contains(`blue-header-${key + 1}`) ? 'blue-header' : ''}">
          ${divBulina}
            ${greenTag?.innerText.trim() ? `<div class="greenTag2">${greenTag.innerText.trim()}</div>` : ''}
            <div class="header-box">
              <div class="inner-header-box">
                ${title.innerText.trim() ? `<h2>${title.innerHTML}</h2>` : ''}
                <div class="tag-subtitle">
                  ${newBlueTag.innerText.trim() ? `<div class="blueTagsWrapper">${newBlueTag.innerHTML.trim()}</div>` : ''}
                  ${subtitle.innerText.trim() ? `<div class="subtitle">${subtitle.innerHTML.trim()}</div>` : ''}
                </div>
              </div>
              <hr />

              ${combinedPricesBox && combinedPricesBox.innerText ? combinedPricesBox.innerHTML : `
                ${saveOldPrice?.innerText.trim() && `<div class="save_price_box await-loader">
                  ${oldPriceHtml('prod-oldprice')}
                  <strong class="percent prod-percent">
                    ${percentOff}
                  </strong>
                </div>`}
                ${textUnderOldPrice ? `<div class="text_under_oldprice">${textUnderOldPrice}</div>` : ''}

                ${priceType === 'combined' && price.innerText.trim() ? `<div class="prices_box await-loader">
                  ${!onSelectorClass.includes('monthly') && !Constants.MONTHLY_PRODUCTS.includes(prodName.trim()) ? newPriceMonthlyHtml('prod-newprice') : newPriceHtml('prod-newprice')}
                  <sup>${price.innerHTML.trim().replace('0', '')}</sup>
                </div>` : `<div class="prices_box await-loader">
                  ${mainPriceHtml}
                  <sup>${price?.innerHTML.trim().replace('0', '')}</sup>
                </div>`}

          ${billed ? (() => {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = billed.innerHTML.replace(/\[percent\]/g, percentHtml());
            const firstP = tempDiv.querySelector('p');
            if (firstP) {
              firstP.innerHTML = firstP.innerHTML
                .replace(/(^|[^0-9])0([^0-9%]|$)/g, `$1${newPriceHtml('billed-newprice')}$2`)
                .replace(/\[percent\]/g, percentHtml())
                .replace(/\[discmonthly\]/g, newPriceMonthlyHtml('billed-newprice'))
                .replace(/\[discyearly\]/g, storeTemplate('discountedYearly', 'billed-newprice'))
                .replace(/\[fullmonthly\]/g, oldPriceMonthlyHtml('billed-oldprice'))
                .replace(/\[fullyearly\]/g, storeTemplate('fullYearly', 'billed-oldprice'))
                .replace(/\[fullprice\]/g, oldPriceHtml('billed-oldprice'))
                .replace(/\[discprice\]/g, newPriceHtml('billed-newprice'))
                .replace(/\[saveprice\]/g, saveHtml())
                .replace(/\*(.*?)\*/g, '<br><span class="black-text">$1</span>');
            } else {
              tempDiv.innerHTML = tempDiv.innerHTML
                .replace(/(^|[^0-9])0([^0-9%]|$)/g, `$1${newPriceHtml('billed-newprice')}$2`)
                .replace(/\[percent\]/g, percentHtml())
                .replace(/\[discmonthly\]/g, newPriceMonthlyHtml('billed-newprice'))
                .replace(/\[discyearly\]/g, storeTemplate('discountedYearly', 'billed-newprice'))
                .replace(/\[fullmonthly\]/g, oldPriceMonthlyHtml('billed-oldprice'))
                .replace(/\[fullyearly\]/g, storeTemplate('fullYearly', 'billed-oldprice'))
                .replace(/\[fullprice\]/g, oldPriceHtml('billed-oldprice'))
                .replace(/\[discprice\]/g, newPriceHtml('billed-newprice'))
                .replace(/\[saveprice\]/g, saveHtml())
                .replace(/\*(.*?)\*/g, '<br><span class="black-text">$1</span>');
            }
            return `<div class="billed">${tempDiv.innerHTML}</div>`;
          })() : ''}
            </div><!-- end header-box --> 

              ${trialSaveText ? `<div class="save-trial-text"><hr><div>${trialSaveText.replace(/0%/g, percentHtml())}</div></div>` : ''}
              ${vpnInfoContent && vpnInfoContent}
              
              ${disabled1stBox ? `<div class="buy-btn${!buyLinkText ? ' no-text' : ''}">
                <button class="red-buy-button">${buyLinkText.includes('0%') ? buyLinkText.replace('0%', percentHtml()) : buyLinkText}
                </button>
              </div>`
            : replaceBuyLinks ? `<div class="buy-btn${!buyLinkObj.text ? ' no-text' : ''}">
                <a class="red-buy-button" ${buyLinkAttributes(buyLinkObj.href, trialDuration)} title="Bitdefender">${buyLinkObj.text.includes('0%') ? buyLinkObj.text.replace('0%', percentHtml()) : buyLinkObj.text}</a>
              </div>`
              : `<div class="buy-btn${!buyLinkText ? ' no-text' : ''}">
                  <a class="red-buy-button await-loader" href="#" data-store-render data-store-buy-link="${trialDuration}" title="Bitdefender">${buyLinkText.includes('0%') ? buyLinkText.replace('0%', percentHtml()) : buyLinkText}</a>
                </div>`}

              ${openModalButton ? `<a class="open-modal-button">${openModalButton}</a>` : ''}
            `}

            <div class="underBuyLink"> ${underBuyLink?.innerText.trim() ? `${demoBtn !== '' ? demoBtn : underBuyLink?.innerHTML.trim()}` : ''} </div>
            <hr />
            ${benefitsLists?.innerText.trim() ? `<div class="benefitsLists">${featureList}</div>` : ''}
          </div>
      </div>`;
      const card = cardWrapper.firstElementChild;

      addNoDiscountRules(card);
      card.querySelectorAll('a[data-authored-href]').forEach(keepAuthoredHref);

      // the VPN checkbox adds the VPN to the product as a bundle,
      // the label shows the prices of the VPN alone
      card.querySelectorAll('.vpn_box input[type="checkbox"]').forEach((checkbox) => {
        checkbox.setAttribute('data-store-action', '');
        checkbox.setAttribute('data-store-set-bundle', '');
        checkbox.setAttribute('data-store-set-id', VPN_BUNDLE.productId);
        checkbox.setAttribute('data-store-set-devices', VPN_BUNDLE.devices);
        checkbox.setAttribute('data-store-set-subscription', VPN_BUNDLE.subscription);
      });
      card.querySelectorAll('.vpn_box label').forEach((label) => {
        wrapChildrenWithStoreContext(label, {
          ...VPN_BUNDLE,
          ignoreEventsParent: true,
          storeEvent: '',
        });
      });

      // each radio button / dropdown option has its own product
      card.querySelectorAll('.combinedPricesBox').forEach((pricesBox, idx) => {
        if (!optionProducts[idx]) return;
        wrapChildrenWithProduct(pricesBox, { ...optionProducts[idx], storeEvent: '' });
      });
      [...(card.querySelector('.subtitle ul')?.children || [])].forEach((li, idx) => {
        if (!optionProducts[idx] || !li.querySelector('.radio-price')) return;
        wrapChildrenWithProduct(li, { ...optionProducts[idx], storeEvent: '' });
      });

      if (productId) {
        wrapChildrenWithStoreContext(card, {
          productId,
          devices,
          subscription,
          ignoreEventsParent: true,
          storeEvent: card.classList.contains(hiddenBoxClass) ? '' : 'info',
        });
      }

      block.appendChild(card);
    });

    if (type === 'mobileSlider') {
      const arrowsSlider = document.createElement('div');
      arrowsSlider.className = 'arrowsSlider';
      arrowsSlider.innerHTML = `<button class="arrow left" aria-label="Previous Product"></button>
        <button class="arrow right" aria-label="Next Product"></button>`;
      block.parentNode.appendChild(arrowsSlider);

      const bulletsSlider = document.createElement('div');
      bulletsSlider.className = 'bulletsSlider';
      bulletsSlider.innerHTML = `<div class="bullets">
        ${[...block.querySelectorAll('.prod_box')].map((prod, idx) => `<span class="bullet" data-index="${idx}"></span>`).join('')}
      </div>`;
      block.parentNode.appendChild(bulletsSlider);
    }
  } else {
    block.innerHTML = `
    <div class="container-fluid">
      add some products
    </div>`;
  }

  function toggleElements(elements, { display = null, addClass = null, removeClass = null }) {
    elements.forEach((element) => {
      if (display !== null) element.style.display = display;
      if (addClass) element.classList.add(addClass);
      if (removeClass) element.classList.remove(removeClass);
    });
  }

  function modifyAdobeDataLayer() {
    const campaignEvent = window.adobeDataLayer.find((event) => event.event === 'campaign product');

    if (campaignEvent && Array.isArray(campaignEvent.product.info)) {
      const storedPrices = JSON.parse(localStorage.getItem('originalPrices')) || {};

      campaignEvent.product.info.forEach((product) => {
        // Save original values if not already saved
        if (!storedPrices[product.ID]) {
          storedPrices[product.ID] = {
            discountValue: product.discountValue,
            grossPrice: product.grossPrice,
          };
        }

        product.discountRate = 0;
        product.discountValue = 0;
        product.grossPrice = product.basePrice;
      });
      localStorage.setItem('originalPrices', JSON.stringify(storedPrices));
    }
  }

  function restoreOriginalPrices() {
    const storedPrices = JSON.parse(localStorage.getItem('originalPrices')) || {};
    const campaignEvent = window.adobeDataLayer.find((event) => event.event === 'campaign product');

    if (campaignEvent && Array.isArray(campaignEvent.product.info)) {
      campaignEvent.product.info.forEach((product) => {
        if (storedPrices[product.ID]) {
          product.discountValue = storedPrices[product.ID].discountValue;
          product.grossPrice = storedPrices[product.ID].grossPrice || storedPrices[product.ID].priceWithTax;
          product.discountRate = Math.floor((product.discountValue / product.basePrice) * 100);
        }
      });
    }
  }

  function restoreCouponsToButtons() {
    const removedCoupons = JSON.parse(localStorage.getItem('removedCoupons')) || {};
    block.querySelectorAll('[data-store-buy-link]').forEach((button) => {
      const originalUrl = removedCoupons[button.href];

      if (originalUrl) {
        button.href = originalUrl;
      }
    });
  }

  function applyDiscount(modalButtons, pricesBoxes, discountsBoxes, billedBoxes) {
    toggleElements(modalButtons, { display: 'none' });
    toggleElements([...pricesBoxes, ...discountsBoxes], { addClass: 'await-loader' });

    setTimeout(() => {
      toggleElements([...pricesBoxes, ...discountsBoxes], { removeClass: 'await-loader', display: 'flex' });
      toggleElements(billedBoxes, { display: 'block' });

      pricesBoxes.forEach((box) => {
        const newSpan = document.createElement('span');
        newSpan.classList.add('additional-price-info');
        newSpan.textContent = 'With your discount applied';
        box.appendChild(newSpan);
      });

      discountsBoxes.forEach((element) => {
        const spanElement = element.querySelector('span');
        if (spanElement) toggleElements([spanElement], { display: 'block', removeClass: 'main-price' });

        const strongElement = element.querySelector('strong');
        if (strongElement) toggleElements([strongElement], { display: 'flex' });
      });
      restoreOriginalPrices();
      restoreCouponsToButtons();
    }, 3000);
  }

  if (openModalButton) {
    const modalButtons = block.querySelectorAll('.open-modal-button');
    modalButtons.forEach((button) => {
      button.addEventListener('click', () => {
        document.dispatchEvent(new Event('openModalEvent'));
      });
    });

    const discountsBoxes = Array.from(block.querySelectorAll('.save_price_box'));
    const pricesBoxes = Array.from(block.querySelectorAll('.prices_box'));
    const billedBoxes = Array.from(block.querySelectorAll('.billed'));

    toggleElements([...billedBoxes, ...pricesBoxes], { display: 'none' });

    discountsBoxes.forEach((element) => {
      const spanElement = element.querySelector('span');
      if (spanElement) spanElement.classList.add('main-price');

      const strongElement = element.querySelector('strong');
      if (strongElement) strongElement.style.display = 'none';
    });

    document.addEventListener('formSubmittedEvent', () => {
      applyDiscount(modalButtons, pricesBoxes, discountsBoxes, billedBoxes);
    });

    if (localStorage.getItem('discountApplied') === 'true') {
      applyDiscount(modalButtons, pricesBoxes, discountsBoxes, billedBoxes);
    }

    const observer = new MutationObserver(() => {
      if (window.adobeDataLayer?.some((event) => event.event === 'page loaded')) {
        localStorage.removeItem('removedCoupons');
        const removedCoupons = {}; // Reset storage object
        let couponsWereRemoved = false;

        document.querySelectorAll('[data-store-buy-link]').forEach((button) => {
          const url = button.href;
          const couponMatch = url.match(/(COUPON=[^&]*&?)/);

          if (couponMatch) {
            const cleanUrl = url.replace(couponMatch[1], '').replace(/[?&]$/, '');

            if (!removedCoupons[cleanUrl]) {
              removedCoupons[cleanUrl] = url; // Store original URL
            }

            localStorage.setItem('removedCoupons', JSON.stringify(removedCoupons));

            button.href = cleanUrl;
            couponsWereRemoved = true;
          }
        });

        if (couponsWereRemoved) {
          localStorage.setItem('couponRemoved', 'true');
        }
        modifyAdobeDataLayer();
        observer.disconnect(); // Stop observing after first execution
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  }

  const targetNode = block;
  matchHeights(targetNode, '.tag-subtitle');
  matchHeights(targetNode, '.billed');
  matchHeights(targetNode, '.save_price_box');
  matchHeights(targetNode, '.subtitle');
  matchHeights(targetNode, '.subtitle p:first-of-type');
  matchHeights(targetNode, 'h2');
  matchHeights(targetNode, '.underBuyLink');
  matchHeights(targetNode, '.save-trial-text');
  matchHeights(targetNode, '.vpn-info-container');
  matchHeights(targetNode, '.benefitsLists >  ul:first-of-type');
  matchHeights(targetNode, '.benefitsLists > ul:first-of-type > li:first-of-type');

  // set max height for benefits
  if (set && set === 'height') {
    [1, 2, 3].forEach((i) => {
      matchHeights(targetNode, `.benefitsLists > ul:nth-of-type(${i})`);
    });
  }

  block.addEventListener('change', (event) => {
    const { target } = event;
    if (target.type === 'radio' || target.type === 'select-one') {
      const {
        selectorU,
        valueU,
        selectorY,
        valueY,
      } = target.closest('li')?.dataset || target.options[target.selectedIndex]?.dataset || {};

      target.closest('.inner_prod_box').querySelectorAll('.combinedPricesBox').forEach((item) => {
        item.style.display = 'none';
      });

      if (isShowMoreShowLess) {
        const tagSubtitle = target.closest('.tag-subtitle');
        if (tagSubtitle) {
          const blueTags = [...tagSubtitle.querySelectorAll('.blueTag')];

          const visibleTag = blueTags.find((tag) => window.getComputedStyle(tag).display !== 'none');
          const hiddenTag = blueTags.find((tag) => window.getComputedStyle(tag).display === 'none');

          if (visibleTag && hiddenTag) {
            visibleTag.style.display = 'none';
            hiddenTag.style.display = 'flex';
          }
        }
      }
      target.closest('.inner_prod_box').querySelector(`.combinedPricesBox-${target.value}`).style.display = 'block';

      if (selectorU && selectorY) {
        const selectorUsers = block.querySelector(`#${selectorU}`);
        const selectorYears = block.querySelector(`#${selectorY}`);

        if (selectorUsers) selectorUsers.value = valueU;
        if (selectorYears) selectorYears.value = valueY;
      }
    }
  });

  // slider:
  if (type === 'mobileSlider') initializeSlider(block);
  function updateMargin() {
    const switchTextEl = block.parentElement?.querySelector('.switch-text');
    const switchBoxEl = block.parentElement?.querySelector('.switchBox');

    if (switchTextEl && switchBoxEl) {
      if (window.innerWidth >= 989) {
        switchBoxEl.style.marginLeft = `-${switchTextEl.offsetWidth}px`;
      } else {
        switchBoxEl.style.marginLeft = 'unset'; // Reset margin for small screens
      }
    }
  }

  if (type === 'dropdown-benefits') {
    const benefitsLists = block.querySelectorAll('.benefitsLists');
    benefitsLists.forEach((list) => {
      const listItems = list.querySelectorAll('li');
      if (listItems.length === 0) return;
      const firstLi = listItems[0];
      const secondLi = listItems[4];
      // Add dropdown icon
      if (!isShowMoreShowLess) {
        firstLi.innerHTML += '<svg style="height: 20px; margin-left: 0.5rem; transition: transform 0.3s;" aria-hidden="true" focusable="false" data-prefix="fas" data-icon="chevron-down" class="svg-inline--fa fa-chevron-down fa-w-14" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512"><path fill="currentColor" d="M207.029 381.476L12.686 187.132c-9.373-9.373-9.373-24.569 0-33.941l22.667-22.667c9.357-9.357 24.522-9.375 33.901-.04L224 284.505l154.745-154.021c9.379-9.335 24.544-9.317 33.901.04l22.667 22.667c9.373 9.373 9.373 24.569 0 33.941L240.971 381.476c-9.373 9.372-24.569 9.372-33.942 0z"></path></svg>';
      }
      // Hide all li except first
      listItems.forEach((li, index) => {
        if (isShowMoreShowLess ? index > 4 : index > 0) li.style.display = 'none';
      });

      const innerBoxes = block.querySelectorAll('.inner_prod_box');
      innerBoxes.forEach((box) => {
        box.style.height = 'auto';
      });

      // Set expanded flag individually on the list element
      list.dataset.expanded = 'false';

      // Toggle this specific list only
      const toggleList = isShowMoreShowLess ? secondLi : firstLi;
      toggleList.classList.add('list-toggle');
      if (isShowMoreShowLess) toggleList.nextElementSibling.classList.add('list-toggle');
    });
  }

  // next frame, to avoid the "ResizeObserver loop" error
  const resizeObserver = new ResizeObserver(() => requestAnimationFrame(() => {
    updateMargin();
    updateTagsMargin(block);
  }));
  resizeObserver.observe(block.parentElement || block);
  window.addEventListener('resize', updateMargin);
  setTimeout(() => updateMargin(), 0);

  if (switchCheckbox && individual === 'reverted') {
    switchCheckbox.checked = true;
    switchCheckbox.dispatchEvent(new Event('change'));
  }

  block.addEventListener('click', (e) => {
    const clickedButton = e.target.closest('.list-toggle');
    if (!clickedButton) return;

    const list = clickedButton.closest('.benefitsLists');
    const listItems = list.querySelectorAll('li');

    const section = block.closest('.section');
    const hasShowMoreLogic = section.classList.contains('show-more-show-less');
    const threshold = hasShowMoreLogic ? 4 : 0;

    list.style.flexDirection = list.style.flexDirection === 'column' ? '' : 'column';
    const isExpanded = list.dataset.expanded === 'true';
    const newExpanded = !isExpanded;
    list.dataset.expanded = newExpanded.toString();

    listItems.forEach((li, index) => {
      const shouldBeVisible = newExpanded || index <= threshold;
      li.style.display = shouldBeVisible ? 'block' : 'none';
    });

    // Handle toggle visibility: show one .list-toggle and hide the other
    const toggleButtons = list.querySelectorAll('.list-toggle');
    if (isShowMoreShowLess) {
      toggleButtons.forEach((btn) => {
        btn.style.display = btn === clickedButton ? 'none' : 'flex';
      });
    }

    // Rotate the icon inside the clicked button, if present
    const icon = clickedButton.querySelector('svg');
    if (icon) icon.style.transform = newExpanded ? 'rotate(180deg)' : 'rotate(0deg)';
  });
}
