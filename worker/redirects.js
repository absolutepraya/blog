// Pure redirect rules, kept free of Worker globals so Node can test them.

// /posts/ is Hugo's automatic section list. The home page already lists every post, so send it there.
const REDIRECTS = new Map([
  ['/posts', '/'],
  ['/posts/', '/'],
]);

/** Returns the path to permanently redirect to, or null to serve the request normally. */
export function redirectPath(pathname) {
  return REDIRECTS.get(pathname) ?? null;
}
