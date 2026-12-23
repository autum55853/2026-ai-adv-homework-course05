import { describe, expect, it } from 'vitest';
import { devServerUrl } from '../../src/shared/dev-server-url';

describe('devServerUrl', () => {
  it('未打包且為 http://localhost 時回傳該網址', () => {
    expect(devServerUrl(false, 'http://localhost:5173')).toBe('http://localhost:5173/');
  });

  it('未設定（undefined）時回傳 null', () => {
    expect(devServerUrl(false, undefined)).toBeNull();
  });

  it('空字串與非法網址回傳 null，不丟例外', () => {
    expect(devServerUrl(false, '')).toBeNull();
    expect(devServerUrl(false, 'not a url')).toBeNull();
  });

  it('已打包時一律回傳 null', () => {
    expect(devServerUrl(true, 'http://localhost:5173')).toBeNull();
  });

  it('https 回傳 null', () => {
    expect(devServerUrl(false, 'https://localhost:5173')).toBeNull();
  });

  it('非 localhost 主機回傳 null（含 localhost.evil.com 與 127.0.0.1）', () => {
    expect(devServerUrl(false, 'http://localhost.evil.com:5173')).toBeNull();
    expect(devServerUrl(false, 'http://127.0.0.1:5173')).toBeNull();
    expect(devServerUrl(false, 'http://example.com')).toBeNull();
  });
});
