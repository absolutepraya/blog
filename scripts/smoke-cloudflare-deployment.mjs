import { access, readdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
const target = args.find((value) => !value.startsWith('--'));
const isProduction = args.includes('--production');
const deploymentAttempts = 30;

if (!target) {
  throw new Error('Usage: node scripts/smoke-cloudflare-deployment.mjs <base-url> [--production]');
}

const baseUrl = new URL(target);
baseUrl.pathname = '/';

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

async function findFirstFile(directory, predicate) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await findFirstFile(file, predicate);
      if (nested) return nested;
    } else if (predicate(entry.name)) {
      return file;
    }
  }
  return undefined;
}

async function requireFile(file) {
  try {
    await access(file, constants.R_OK);
  } catch {
    fail(`Expected generated file is missing: ${file}`);
  }
}

function deployedPath(file) {
  return `/${relative('public', file).split(sep).join('/')}`;
}

async function request(pathname, options = {}) {
  const url = new URL(pathname, baseUrl);
  let lastError;
  for (let attempt = 1; attempt <= deploymentAttempts; attempt += 1) {
    try {
      const response = await fetch(url, { redirect: 'manual', ...options });
      if (response.status < 500 || attempt === deploymentAttempts) return response;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw lastError ?? new Error(`Unable to request ${url}`);
}

async function assertResponse(pathname, expectedStatus, expectedContentType) {
  let response;
  for (let attempt = 1; attempt <= deploymentAttempts; attempt += 1) {
    response = await request(pathname);
    if (response.status === expectedStatus || attempt === deploymentAttempts) break;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  assert(response.status === expectedStatus, `${pathname} returned ${response.status}, expected ${expectedStatus}`);
  if (expectedContentType) {
    assert(
      response.headers.get('content-type')?.includes(expectedContentType),
      `${pathname} has content type ${response.headers.get('content-type')}, expected ${expectedContentType}`,
    );
  }
  return response;
}

await Promise.all([
  requireFile('public/index.html'),
  requireFile('public/index.md'),
  requireFile('public/index.xml'),
  requireFile('public/feed.json'),
  requireFile('public/sitemap.xml'),
  requireFile('public/robots.txt'),
  requireFile('public/404.html'),
]);

const socialCard = await findFirstFile('public/social', (name) => name.endsWith('.png'));
const image = await findFirstFile('public/images', (name) => /\.(avif|jpe?g|png|webp|svg)$/i.test(name));
const stylesheet = await findFirstFile('public/css', (name) => name.endsWith('.css'));
const sketchScript = await findFirstFile('public/js', (name) => name.startsWith('mermaid-sketch') && name.endsWith('.js'));
assert(socialCard, 'Expected at least one generated social card');
assert(image, 'Expected at least one generated image');
assert(stylesheet, 'Expected at least one generated stylesheet');
assert(sketchScript, 'Expected the generated Mermaid sketch script');

const home = await assertResponse('/', 200, 'text/html');
const canonical = home.text ? await home.text() : '';
assert(canonical.includes('rel=canonical href=https://blog.abhipraya.dev/'), 'Home canonical URL is incorrect');

// A freshly deployed Worker can answer 404 for a few seconds, so retry until the redirect appears.
let aboutRedirect = await request('/about');
for (let attempt = 1; attempt < deploymentAttempts && ![301, 302, 307, 308].includes(aboutRedirect.status); attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 2_000));
  aboutRedirect = await request('/about');
}
assert([301, 302, 307, 308].includes(aboutRedirect.status), `/about returned ${aboutRedirect.status}, expected a redirect`);
assert(new URL(aboutRedirect.headers.get('location'), baseUrl).pathname === '/about/', '/about does not redirect to /about/');

const postsRedirect = await request('/posts/');
assert(postsRedirect.status === 301, `/posts/ returned ${postsRedirect.status}, expected 301`);
assert(new URL(postsRedirect.headers.get('location'), baseUrl).pathname === '/', '/posts/ does not redirect to /');

const about = await assertResponse('/about/', 200, 'text/html');
const post = await assertResponse('/posts/agents-dev-setup-on-macbook/', 200, 'text/html');
assert((await about.text()).includes('rel=canonical href=https://blog.abhipraya.dev/about/'), 'About canonical URL is incorrect');
assert((await post.text()).includes('rel=canonical href=https://blog.abhipraya.dev/posts/agents-dev-setup-on-macbook/'), 'Post canonical URL is incorrect');
const feed = await assertResponse('/index.xml', 200, 'application/xml');
const portfolioFeed = await assertResponse('/feed.json', 200, 'application/json');
assert(portfolioFeed.headers.get('access-control-allow-origin') === '*', 'Portfolio feed is missing public CORS access');
const portfolioPosts = (await portfolioFeed.json()).posts;
assert(Array.isArray(portfolioPosts) && portfolioPosts.length <= 3, 'Portfolio feed must contain at most three articles');
for (const item of portfolioPosts) {
  const url = new URL(item.url);
  assert(url.origin === 'https://blog.abhipraya.dev' && url.pathname.startsWith('/posts/'), 'Portfolio feed contains a non-post URL');
  assert(item.title && item.description && Number.isFinite(Date.parse(item.date)), 'Portfolio feed is missing article metadata');
  const article = await assertResponse(url.pathname, 200, 'text/html');
  const html = await article.text();
  assert(html.includes(item.image), 'Portfolio image differs from article metadata');
}
const markdownHome = await request('/', { headers: { accept: 'text/markdown' } });
assert(markdownHome.status === 200, `/ returned ${markdownHome.status} for Accept: text/markdown, expected 200`);
assert(markdownHome.headers.get('content-type')?.includes('text/markdown'), 'Markdown negotiation did not return text/markdown');
assert(markdownHome.headers.get('vary')?.toLowerCase().includes('accept'), 'Markdown response is missing Vary: Accept');
assert(Number(markdownHome.headers.get('x-markdown-tokens')) > 0, 'Markdown response is missing x-markdown-tokens');
assert((await markdownHome.text()).startsWith('# '), 'Markdown home does not start with a heading');
const markdownPost = await request('/posts/agents-dev-setup-on-macbook/', { headers: { accept: 'text/markdown' } });
assert(markdownPost.headers.get('content-type')?.includes('text/markdown'), 'Post did not negotiate to markdown');
const browserHome = await request('/', { headers: { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } });
assert(browserHome.headers.get('content-type')?.includes('text/html'), 'Browser Accept header no longer returns HTML');

const sitemap = await assertResponse('/sitemap.xml', 200, 'application/xml');
const robots = await assertResponse('/robots.txt', 200, 'text/plain');
const font = await assertResponse('/fonts/ubuntu-400.woff2', 200, 'font/woff2');
const diagramFont = await assertResponse('/fonts/shantell-sans-400.woff2', 200, 'font/woff2');
const css = await assertResponse(deployedPath(stylesheet), 200, 'text/css');
const sketch = await assertResponse(deployedPath(sketchScript), 200, 'javascript');
await assertResponse(deployedPath(image), 200, undefined);
await assertResponse(deployedPath(socialCard), 200, 'image/png');
await assertResponse('/private/', 200, 'text/html');

const missing = await assertResponse('/__cloudflare-migration-missing__/', 404, 'text/html');
const privatePage = await request('/private/');
const privateBody = await privatePage.text();
assert(privateBody.includes('noindex, nofollow, noimageindex'), 'Private index page is missing its noindex directive');
assert((await missing.text()).includes('Page not found'), '404 page does not use the Hugo template');

for (const [name, expected] of Object.entries({
  'strict-transport-security': 'max-age=63072000',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'cache-control': 'public, max-age=0, must-revalidate',
})) {
  assert(home.headers.get(name)?.includes(expected), `Home response is missing ${name}: ${expected}`);
}

const imageResponse = await request(deployedPath(image));
assert(imageResponse.headers.get('cache-control')?.includes('max-age=604800'), 'Image cache policy is incorrect');
const socialResponse = await request(deployedPath(socialCard));
assert(socialResponse.headers.get('cache-control')?.includes('max-age=0'), 'Social-card cache policy is incorrect');
assert(css.headers.get('cache-control')?.includes('max-age=31536000'), 'Stylesheet cache policy is incorrect');
assert(font.headers.get('cache-control')?.includes('max-age=31536000'), 'Font cache policy is incorrect');
assert(diagramFont.headers.get('cache-control')?.includes('max-age=31536000'), 'Diagram font cache policy is incorrect');
assert(sketch.headers.get('cache-control')?.includes('max-age=31536000'), 'Sketch script cache policy is incorrect');
for (const [pathname, response] of Object.entries({
  '/index.xml': feed,
  '/feed.json': portfolioFeed,
  '/sitemap.xml': sitemap,
  '/robots.txt': robots,
  '/__cloudflare-migration-missing__/': missing,
})) {
  assert(response.headers.get('cache-control')?.includes('max-age=0'), `${pathname} cache policy is incorrect`);
}

if (isProduction) {
  assert(!home.headers.get('server')?.toLowerCase().includes('vercel'), 'Production is still served by Vercel');

  let analyticsBody = canonical;
  for (let attempt = 1; attempt <= deploymentAttempts; attempt += 1) {
    const hasHostnameGuard = /window\.location\.hostname\s*!==\s*["']blog\.abhipraya\.dev["']/.test(analyticsBody);
    const hasBeaconLoader = analyticsBody.includes('static.cloudflareinsights.com/beacon.min.js');
    if (hasHostnameGuard && hasBeaconLoader) break;

    if (attempt === deploymentAttempts) {
      fail('Production is missing the hostname-gated Cloudflare Web Analytics beacon');
    }

    await new Promise((resolve) => setTimeout(resolve, 2_000));
    analyticsBody = await (await assertResponse('/', 200, 'text/html')).text();
  }
}

console.log(`Cloudflare deployment smoke test passed for ${baseUrl.origin}`);
