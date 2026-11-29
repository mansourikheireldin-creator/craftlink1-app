import { resolveApiUrl } from '../api-url';

describe('resolveApiUrl', () => {
  it('swaps a stale LAN IP for the current dev host, keeping port and path', () => {
    expect(resolveApiUrl('http://172.27.162.146:3000', '10.208.118.146')).toBe(
      'http://10.208.118.146:3000',
    );
    expect(resolveApiUrl('http://192.168.1.5:3000/base/', '192.168.1.9')).toBe(
      'http://192.168.1.9:3000/base',
    );
  });

  it('points localhost at the dev host, so a phone reaches the PC', () => {
    expect(resolveApiUrl('http://localhost:3000', '10.0.0.7')).toBe('http://10.0.0.7:3000');
  });

  it('uses localhost in the browser', () => {
    expect(resolveApiUrl('http://172.27.162.146:3000', 'localhost')).toBe('http://localhost:3000');
  });

  it('never rewrites a public URL', () => {
    expect(resolveApiUrl('https://api.craft.dz', '10.0.0.7')).toBe('https://api.craft.dz');
    expect(resolveApiUrl('http://172.32.0.1:3000', '10.0.0.7')).toBe('http://172.32.0.1:3000');
  });

  it('leaves the URL as written outside development', () => {
    expect(resolveApiUrl('http://172.27.162.146:3000/', null)).toBe('http://172.27.162.146:3000');
  });

  it('returns undefined when the variable is missing or empty', () => {
    expect(resolveApiUrl(undefined, '10.0.0.7')).toBeUndefined();
    expect(resolveApiUrl('  ', '10.0.0.7')).toBeUndefined();
  });
});
