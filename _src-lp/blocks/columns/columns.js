/* eslint-disable object-curly-newline */
import { getDatasetFromSection, matchHeights, matchWidths, parseStoreProduct, wrapChildrenWithStoreContext } from '../../scripts/utils.js';

export default function decorate(block) {
  const cols = [...block.firstElementChild.children];
  block.classList.add(`columns-${cols.length}-cols`);
  const metaData = getDatasetFromSection(block);

  const { backgroundColor, textColor, linksOpenInNewTab, product } = metaData;
  if (backgroundColor) block.style.backgroundColor = backgroundColor;
  if (textColor) block.style.color = textColor;

  const storeProduct = product && product.length ? parseStoreProduct(product) : null;
  if (storeProduct) {
    const button = block.querySelector('p.button-container a');
    if (button) {
      button.className = 'button primary await-loader';
      button.setAttribute('data-store-render', '');
      button.setAttribute('data-store-buy-link', storeProduct.trialDuration);
    }
  }

  // if comparison table and mobile
  let comparisonMobile = false;
  if (block.closest('.section').classList.contains('comparison') && window.innerWidth < 768) comparisonMobile = true;

  let secondCol = null;

  [...block.children].forEach((row, key) => {
    [...row.children].forEach((col, idx) => {
      const pic = col.querySelector('picture');

      if (pic && !block.closest('.section')?.classList.contains('compare-columns')) {
        const picWrapper = pic.closest('div');

        if (picWrapper && picWrapper.children.length === 1) {
          picWrapper.classList.add(
            'columns-img-col',
            `columns-img-col--${idx % 2 === 0 ? 'right' : 'left'}`,
          );
        }
      } else {
        col.innerHTML = `
        <div class="text-content text-content-${key}">
          ${col.innerHTML}
        </div>
      `;
      }

      if (comparisonMobile) {
        if (key === 0 && idx === 1) secondCol = col;

        if (key === 1 && idx === 0 && secondCol) {
          col.innerHTML += secondCol.innerHTML;
          secondCol.remove();
        }
      }
    });
  });

  if (linksOpenInNewTab === 'true') {
    block.querySelectorAll('.button-container > a').forEach((anchorEl) => {
      anchorEl.target = '_blank';
      anchorEl.rel = 'noopener noreferrer';
    });
  }

  // special handling for dynamic image block, present in the
  // they-wear-our-faces campaign
  // this is a bit hacky, please do not extend this pattern
  if (block.classList.contains('dynamic-image')) {
    const buttonContainerLink = block.querySelector('.button-container a');
    const buttonContainerSibling = buttonContainerLink.parentElement.nextElementSibling;
    if (buttonContainerLink && buttonContainerSibling) {
      buttonContainerLink.classList.add('same-width');
      buttonContainerSibling.classList.add('same-width');
      matchWidths(block, '.same-width', 991);
    }
  }

  matchHeights(block, 'h4');
  matchHeights(block, '.feature-cards img');

  // match height for each li in compare-columns
  if (block.closest('.section')?.classList.contains('compare-columns')) {
    const lists = block.querySelectorAll('ul');

    if (lists.length === 2) {
      const firstItems = lists[0].querySelectorAll('li');
      const secondItems = lists[1].querySelectorAll('li');

      const matchListItems = () => {
        firstItems.forEach((firstItem, index) => {
          const secondItem = secondItems[index];

          if (!secondItem) return;

          firstItem.style.minHeight = '';
          secondItem.style.minHeight = '';

          if (window.innerWidth >= 990) {
            const maxHeight = Math.max(
              firstItem.offsetHeight,
              secondItem.offsetHeight,
            );

            firstItem.style.minHeight = `${maxHeight}px`;
            secondItem.style.minHeight = `${maxHeight}px`;
          }
        });
      };

      requestAnimationFrame(() => {
        requestAnimationFrame(matchListItems);
      });

      window.addEventListener('resize', matchListItems);
    }
  }

  // added last: the columns are re-rendered above and some logic relies on the button's parent
  const storeButton = storeProduct && block.querySelector('a[data-store-buy-link]');
  if (storeButton) {
    const { productId, devices, subscription } = storeProduct;
    wrapChildrenWithStoreContext(storeButton.parentElement, {
      productId, devices, subscription, storeEvent: 'info',
    });
  }
}
