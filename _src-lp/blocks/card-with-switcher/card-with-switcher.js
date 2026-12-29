import { parseStoreProduct, wrapChildrenWithProduct } from '../../scripts/utils.js';

export default function decorate(block) {
  const section = block.closest('.section');
  const { products } = section.dataset;

  if (!products) return;

  const productList = products
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const productData = productList.map((product) => parseStoreProduct(product));

  /**
   * Each product has its own price, save and buy elements, toggled by the switcher.
   * Only the price of the product visible by default is reported to analytics.
   */
  const wrapWithProduct = (element, index, storeEvent = '') => {
    const {
      productId, devices, subscription,
    } = productData[index];
    wrapChildrenWithProduct(element, {
      productId, devices, subscription, storeEvent,
    });
  };

  const content = block.children[1];
  const right = block.children[2];

  if (!content || !right) return;

  const tables = [...right.querySelectorAll('table')];

  const switcherTable = tables[0];
  const priceTable = tables[1];
  const buyTable = tables[2];

  if (!switcherTable || !priceTable || !buyTable) return;

  /*
   * Initial selected product (1-based in dataset)
   */
  const selectedProduct = Math.min(
    productList.length - 1,
    Math.max(0, Number(section.dataset.selected || 1) - 1),
  );

  /*
   * Convert table to div
   */
  const convertTable = (table, className) => {
    const wrapper = document.createElement('div');

    wrapper.className = className;

    [...table.querySelectorAll(':scope > tbody > tr > td, :scope > tr > td')]
      .forEach((td) => {
        const cell = document.createElement('div');

        cell.innerHTML = td.innerHTML;

        wrapper.append(cell);
      });

    table.replaceWith(wrapper);

    return wrapper;
  };

  /* Convert tables */
  const switcher = convertTable(
    switcherTable,
    'card-switcher',
  );

  const price = convertTable(
    priceTable,
    'card-switcher-price-container',
  );

  const buy = convertTable(
    buyTable,
    'card-switcher-buy-container',
  );

  /*
   * Extract price and save cells before creating the row
   */
  const priceCells = [...price.children];

  const priceCell = priceCells[0];
  const saveCell = priceCells[1];

  if (!priceCell) return;

  /*
   * Price + switcher row
   */
  const priceSwitcherRow = document.createElement('div');

  priceSwitcherRow.className = 'card-switcher-price-row';

  price.parentNode.insertBefore(priceSwitcherRow, price);

  /*
   * Move save container outside the price row
   */
  if (saveCell) {
    priceSwitcherRow.before(saveCell);
  }

  priceSwitcherRow.append(price, switcher);

  /*
   * Switcher
   */
  const switcherCells = [...switcher.children];

  switcherCells.forEach((cell, index) => {
    cell.classList.add('card-switcher-cell');
    cell.dataset.product = index;
    cell.classList.toggle('active', index === selectedProduct);
  });

  /*
   * Text variants
   */
  content.querySelectorAll('li').forEach((li) => {
    if (!li.textContent.includes('|')) return;

    const values = li.textContent.split('|').map((v) => v.trim());

    li.innerHTML = values.map((value, index) => `
      <span
        class="card-switcher-value"
        data-product="${index}"
        ${index !== selectedProduct ? 'hidden' : ''}
      >
        ${value}
      </span>
    `).join('');
  });

  /*
   * Prices
   */
  priceCell.innerHTML = productData.map((product, index) => `
    <div
      class="card-switcher-price"
      data-product="${index}"
      ${index !== selectedProduct ? 'hidden' : ''}
    >
      <span class="prod-newprice" data-store-render data-store-price="discounted||full"></span>
    </div>
  `).join('');
  priceCell.querySelectorAll('.card-switcher-price').forEach((element, index) => {
    wrapWithProduct(element, index, index === selectedProduct ? 'info' : '');
  });

  /*
   * Save prices
   */
  if (saveCell) {
    const saveTxt = saveCell.innerText;

    saveCell.innerHTML = productData.map((product, index) => `
      <div
        class="card-switcher-save"
        data-product="${index}"
        ${index !== selectedProduct ? 'hidden' : ''}
      >
        <div class="card-old-save-price">
          <span class="prod-oldprice" data-store-render data-store-price="full" data-store-hide="!it.option.price.discounted"></span>
          <span class="prod-save" data-store-hide="!it.option.price.discounted" data-store-hide-type="visibility">
            ${saveTxt.replace('0', '<span data-store-render data-store-discount="value"></span>')}
          </span>
        </div>
      </div>
    `).join('');
    saveCell.querySelectorAll('.card-switcher-save').forEach((element, index) => {
      wrapWithProduct(element, index);
    });
  }

  /*
   * Buy buttons
   */
  const existingButtons = [...buy.querySelectorAll('a')];
  const buttonText = buy.textContent.trim();

  buy.innerHTML = '';

  if (existingButtons.length) {
    existingButtons.forEach((button, index) => {
      const wrapper = document.createElement('div');

      wrapper.className = 'card-switcher-buy';
      wrapper.dataset.product = index;
      wrapper.hidden = index !== selectedProduct;

      const newButton = button.cloneNode(true);

      newButton.classList.add('red-buy-button');

      wrapper.append(newButton);
      buy.append(wrapper);
    });
  } else {
    productData.forEach((product, index) => {
      const wrapper = document.createElement('div');

      wrapper.className = 'card-switcher-buy';
      wrapper.dataset.product = index;
      wrapper.hidden = index !== selectedProduct;

      wrapper.innerHTML = `
        <a
          href="#"
          class="red-buy-button await-loader"
          data-store-render
          data-store-buy-link="${product.trialDuration}"
        >
          ${buttonText}
        </a>
      `;

      wrapWithProduct(wrapper, index);
      buy.append(wrapper);
    });
  }

  /*
   * Switch
   */
  switcher.addEventListener('click', (event) => {
    const cell = event.target.closest('.card-switcher-cell');

    if (!cell || !switcher.contains(cell)) return;

    const selected = Number(cell.dataset.product);

    /* Active switcher */
    switcherCells.forEach((item) => {
      item.classList.toggle(
        'active',
        Number(item.dataset.product) === selected,
      );
    });

    /* Text */
    block.querySelectorAll('.card-switcher-value').forEach((item) => {
      item.hidden = Number(item.dataset.product) !== selected;
    });

    /* Price */
    block.querySelectorAll('.card-switcher-price').forEach((item) => {
      item.hidden = Number(item.dataset.product) !== selected;
    });

    /* Save */
    block.querySelectorAll('.card-switcher-save').forEach((item) => {
      item.hidden = Number(item.dataset.product) !== selected;
    });

    /* Buy */
    buy.querySelectorAll('.card-switcher-buy').forEach((item) => {
      item.hidden = Number(item.dataset.product) !== selected;
    });
  });
}
