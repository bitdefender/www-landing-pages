import {
  addScript,
  getBackgroundImageUrl,
  getLocalizedResourceUrl,
  getPagesPrefix,
  setTrialLinks,
} from "../../_src-lp/scripts/utils.js";

describe('utils.js', () => {
  describe('addScript function', () => {
    let scriptTag;
    const mockCallback = vi.fn();
    const scriptUrl = 'https://example.com/script.js';
    const scriptData = { test: 'value' };

    beforeEach(() => {
      document.body.innerHTML = '';
      scriptTag = null;
      mockCallback.mockClear();
    });

    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('should add a script tag to the document body', () => {
      addScript(scriptUrl);
      scriptTag = document.querySelector(`script[src="${scriptUrl}"]`);
      expect(scriptTag).not.toBeNull();
    });

    it('should add a script tag with the correct src', () => {
      addScript(scriptUrl);
      scriptTag = document.querySelector(`script[src="${scriptUrl}"]`);
      expect(scriptTag.src).toEqual(scriptUrl);
    });

    it('should add a script tag with correct type when type is provided', () => {
      const type = 'async';
      addScript(scriptUrl, {}, type);
      scriptTag = document.querySelector(`script[src="${scriptUrl}"]`);
      expect(scriptTag.getAttribute(type)).toBeTruthy();
    });

    it('should set the correct data attributes when data is provided', () => {
      addScript(scriptUrl, scriptData);
      scriptTag = document.querySelector(`script[src="${scriptUrl}"]`);
      expect(scriptTag.dataset.test).toEqual('value');
    });

    it('should not set data attributes when data is not an object', () => {
      addScript(scriptUrl, 'notAnObject');
      scriptTag = document.querySelector(`script[src="${scriptUrl}"]`);
      expect(scriptTag.dataset.test).toBeUndefined();
    });
  });

  describe('paths of the landing pages own site', () => {
    const { location } = window;
    const setLocation = (url) => Object.defineProperty(window, 'location', { value: new URL(url), configurable: true, writable: true });

    afterEach(() => {
      Object.defineProperty(window, 'location', { value: location, configurable: true, writable: true });
      vi.restoreAllMocks();
    });

    it.each([
      ['https://www.bitdefender.com/pages/consumer/en/new/ts5d', '/pages'],
      ['https://stage.bitdefender.com/pages/consumer/en/new/ts5d', '/pages'],
      ['https://main--www-landing-pages--bitdefender.aem.live/consumer/en/new/ts5d', ''],
      ['https://stage--da-www-landing-pages--bitdefender.aem.page/consumer/en/new/ts5d', ''],
      ['http://localhost:3000/consumer/en/new/ts5d', ''],
    ])('on %s start with "%s"', (url, prefix) => {
      setLocation(url);

      expect(getPagesPrefix()).toBe(prefix);
    });

    it('loads the trial links from /pages on stage and leaves the page as it is when they are missing', async () => {
      setLocation('https://stage.bitdefender.com/pages/consumer/en/new/trial/ts-trial-1m/ext/');
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 404 });

      await expect(setTrialLinks(undefined, undefined, '30')).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledWith('/pages/triallinks.json');
    });
  });

  describe('getLocalizedResourceUrl', () => {
    beforeEach(() => {
      window = Object.create(window);
      Object.defineProperty(window, 'location', {
        value: {
          pathname: ''
        },
        writable: true
      });
    })

    it('should generate resource path from folder when pathname ends with slash', () => {
      const pathname = "/consumer/en/new/ps-ts-vpn-opt/";
      window.location.pathname = pathname;

      const footerPath = getLocalizedResourceUrl('footer');

      expect(footerPath).toEqual(`${pathname}footer`);
    });

    it('should generate resource path from region language when pathname does not end with slash', () => {
      const regionPathNameBasePath = '/consumer/it';

      window.location.pathname = `${regionPathNameBasePath}/new/ps-ts-vpn-opt`;

      const footerPath = getLocalizedResourceUrl('footer');

      expect(footerPath).toEqual(`${regionPathNameBasePath}/footer`);
    });
  });

  describe('getBackgroundImageUrl', () => {
    it('should keep the EDS resize/WebP params for media_ images', () => {
      expect(getBackgroundImageUrl('./media_1a2b.jpeg?width=750&format=jpeg&optimize=medium'))
        .toEqual('./media_1a2b.jpeg?width=2000&format=webply&optimize=medium');
      expect(getBackgroundImageUrl('/lp/media_1a2b.PNG'))
        .toEqual('/lp/media_1a2b.PNG?width=2000&format=webply&optimize=medium');
    });

    it('should only strip the query string from other images', () => {
      expect(getBackgroundImageUrl('./media_1a2b.svg?width=750')).toEqual('./media_1a2b.svg');
      expect(getBackgroundImageUrl('https://example.com/bg.jpg?v=2')).toEqual('https://example.com/bg.jpg');
    });

    it('should return empty values unchanged', () => {
      expect(getBackgroundImageUrl(undefined)).toBeUndefined();
      expect(getBackgroundImageUrl(null)).toBeNull();
    });
  });
});
