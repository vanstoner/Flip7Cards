import { afterEach, expect, test } from 'vitest';
import base from '../app.json';
import configure from '../app.config.js';

afterEach(() => {
  delete process.env.APP_VARIANT;
  delete process.env.ANDROID_VERSION_CODE;
});
const build = () => configure({ config: base.expo });

test('a release keeps the identity in app.json', () => {
  expect(build()).toEqual(base.expo);
});
test('a beta installs beside the release', () => {
  process.env.APP_VARIANT = 'beta';
  process.env.ANDROID_VERSION_CODE = '12';
  const c = build();
  expect(c.name).toBe('Flip7Cards Beta');
  expect(c.android.package).toBe('com.vanstoner.flip7cards.beta');
  expect(c.ios.bundleIdentifier).toBe('com.vanstoner.flip7cards.beta');
  expect(c.android.versionCode).toBe(12);
  expect(base.expo.android.package).toBe('com.vanstoner.flip7cards');
});
test('a mistyped variant or version code stops the build', () => {
  process.env.APP_VARIANT = 'betta';
  expect(build).toThrow();
  process.env.APP_VARIANT = '';
  process.env.ANDROID_VERSION_CODE = '1.2';
  expect(build).toThrow();
});
