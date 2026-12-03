import { bannerTarget } from '../banners';

describe('bannerTarget', () => {
  it('opens in-app paths inside the app and https links in the browser', () => {
    expect(bannerTarget('/search?craft=plumber')).toEqual({ kind: 'app', path: '/search?craft=plumber' });
    expect(bannerTarget('https://example.com')).toEqual({ kind: 'web', url: 'https://example.com' });
  });

  it('ignores missing, protocol-relative and non-https links', () => {
    expect(bannerTarget(null)).toBeNull();
    expect(bannerTarget('//evil.example')).toBeNull();
    expect(bannerTarget('http://example.com')).toBeNull();
    expect(bannerTarget('javascript:alert(1)')).toBeNull();
  });
});
