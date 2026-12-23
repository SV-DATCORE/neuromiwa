import { expect, it } from 'vitest';
import { politique, proteger } from './entetes.mjs';

const PAGE = '<html><head><title>x</title></head><body><script src="/a.js"></script><script>un()</script><script id="d">deux()</script></body></html>';
it('autorise par empreinte les seuls scripts écrits à la construction', () => {
  expect(politique(PAGE).match(/'sha256-/g)).toHaveLength(2);
  expect(politique(PAGE)).not.toMatch(/unsafe-inline|'unsafe-eval'|https?:/);
});
it('protège la page avant tout script, une seule fois', () => {
  const protegee = proteger(PAGE);
  expect(protegee.indexOf('Content-Security-Policy')).toBeLessThan(protegee.indexOf('<script'));
  expect(() => proteger(protegee)).toThrow(/déjà/);
  expect(() => proteger('<p>')).toThrow(/en-tête/);
});
