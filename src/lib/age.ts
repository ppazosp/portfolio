// Shared by the build (home page, social card) and the browser, so it must
// not import anything build-only.
/** my birthday; the age on the site is worked out from it */
export const born = '2004-05-18';

/** full years since `born`, as of `now` */
export function age(now = new Date()) {
  const [y, m, d] = born.split('-').map(Number);
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  return now.getFullYear() - y - (before ? 1 : 0);
}
