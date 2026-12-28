import { describe, it, expect } from 'vitest';
import { unwrapListItemParagraphs } from '../../_src-lp/scripts/lib-franklin.js';

const PICTURE = '<picture><img src="./media_1a2b3c.png" alt=""></picture>';

const unwrap = (html) => {
  const main = document.createElement('main');
  main.innerHTML = html;
  unwrapListItemParagraphs(main);
  return main.innerHTML.replace(/\s*\n\s*/g, '');
};

describe('paragraphs in list items', () => {
  it.each([
    ['an image and its text',
      `<ul><li>\n<p>${PICTURE}</p>\n<p>Premium VPN included</p>\n</li></ul>`,
      `<ul><li>${PICTURE}Premium VPN included</li></ul>`],
    ['a linked image and its text',
      `<ul><li><p><a href="/x">${PICTURE}</a></p><p>Premium VPN included</p></li></ul>`,
      `<ul><li><a href="/x">${PICTURE}</a>Premium VPN included</li></ul>`],
    ['the text above a nested list',
      '<ul><li><p><strong>Includes:</strong></p><ul><li>Password Manager</li><li>VPN</li></ul></li></ul>',
      '<ul><li><strong>Includes:</strong><ul><li>Password Manager</li><li>VPN</li></ul></li></ul>'],
    ['an image under a bold text',
      `<ul><li><p><strong>Unlimited VPN traffic</strong></p><p>${PICTURE}</p></li></ul>`,
      `<ul><li><strong>Unlimited VPN traffic</strong><br>${PICTURE}</li></ul>`],
    ['an image under a plain text',
      `<ul><li><p>Unlimited VPN traffic</p><p>${PICTURE}</p></li></ul>`,
      `<ul><li>Unlimited VPN traffic<br>${PICTURE}</li></ul>`],
    ['an image and two paragraphs',
      `<ul><li><p>${PICTURE}</p><p>One</p><p>Two</p></li></ul>`,
      `<ul><li>${PICTURE}One<br>Two</li></ul>`],
    ['a paragraph after a nested list',
      '<ul><li><p>One</p><ul><li>a</li></ul><p>Two</p></li></ul>',
      '<ul><li>One<ul><li>a</li></ul>Two</li></ul>'],
  ])('unwraps %s', (_, html, expected) => {
    expect(unwrap(html)).toBe(expected);
  });

  it('leaves list items without paragraphs and paragraphs outside lists as they are', () => {
    const html = `<p>Text</p><ul><li>${PICTURE}VPN</li><li><strong>Bold</strong><br>${PICTURE}</li></ul><table><tbody><tr><td><p>Cell</p></td></tr></tbody></table>`;

    expect(unwrap(html)).toBe(html);
  });
});
