import { estimateTokens, markdownAssetPath, prefersMarkdown } from './negotiate.js';
import { redirectPath } from './redirects.js';

// Serves the static Hugo build and answers "Accept: text/markdown" with the matching generated index.md.
export default {
  async fetch(request, env) {
    const readOnly = request.method === 'GET' || request.method === 'HEAD';

    if (readOnly) {
      const target = redirectPath(new URL(request.url).pathname);
      if (target) return Response.redirect(new URL(target, request.url).toString(), 301);
    }

    if (readOnly && prefersMarkdown(request.headers.get('accept'))) {
      const assetPath = markdownAssetPath(new URL(request.url).pathname);
      if (assetPath) {
        const assetUrl = new URL(request.url);
        assetUrl.pathname = assetPath;
        assetUrl.search = '';
        const asset = await env.ASSETS.fetch(new Request(assetUrl, { method: 'GET' }));
        const isHtml = asset.headers.get('content-type')?.includes('text/html');
        if (asset.ok && !isHtml) {
          const text = await asset.text();
          const headers = new Headers(asset.headers);
          headers.set('Content-Type', 'text/markdown; charset=utf-8');
          headers.set('x-markdown-tokens', String(estimateTokens(text)));
          headers.delete('content-length');
          headers.append('Vary', 'Accept');
          return new Response(request.method === 'HEAD' ? null : text, { status: 200, headers });
        }
      }
    }

    const response = await env.ASSETS.fetch(request);
    if (response.headers.get('content-type')?.includes('text/html')) {
      const varied = new Response(response.body, response);
      varied.headers.append('Vary', 'Accept');
      return varied;
    }
    return response;
  },
};
