import { describe, expect, it } from 'vitest';
import { escapeHtml, sanitizeAvatarUrl } from '../../src/ui/escape-html.ts';

describe('escape-html XSS guards', () => {
  it('escapes HTML special characters and handles nullish inputs', () => {
    expect(escapeHtml(`<img src=x onerror="alert('xss')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;'
    );
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(42)).toBe('42');
  });

  it('allows only safe avatar URL schemes and rejects javascript/svg payloads', () => {
    expect(sanitizeAvatarUrl('https://cdn.example.com/a.png?x=1&y=2')).toBe(
      'https://cdn.example.com/a.png?x=1&amp;y=2'
    );
    expect(sanitizeAvatarUrl('./assets/avatar.png')).toBe('./assets/avatar.png');
    expect(sanitizeAvatarUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(
      'data:image/webp;base64,UklGRh4AAABXRUJQ'
    );
    expect(sanitizeAvatarUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeAvatarUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeAvatarUrl('./../../secret.png')).toBeNull();
    expect(sanitizeAvatarUrl('')).toBeNull();
  });
});
