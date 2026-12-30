// app.json is the source of truth. This adds only what a build decides:
// APP_VARIANT=beta (pull requests) installs beside the released app with its own data;
// ANDROID_VERSION_CODE is the CI run number.
module.exports = ({ config }) => {
  const { APP_VARIANT, ANDROID_VERSION_CODE } = process.env;
  if (APP_VARIANT && APP_VARIANT !== 'beta') throw new Error(`APP_VARIANT must be beta or unset, got ${APP_VARIANT}`);
  if (ANDROID_VERSION_CODE && !/^[1-9]\d*$/.test(ANDROID_VERSION_CODE)) throw new Error('ANDROID_VERSION_CODE must be a positive integer');
  const out = { ...config, ios: { ...config.ios }, android: { ...config.android } };
  if (APP_VARIANT === 'beta') {
    out.name = `${config.name} Beta`;
    out.ios.bundleIdentifier += '.beta';
    out.android.package += '.beta';
  }
  if (ANDROID_VERSION_CODE) out.android.versionCode = Number(ANDROID_VERSION_CODE);
  return out;
};
