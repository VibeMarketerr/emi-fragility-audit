/**
 * Placeholder tokens in index.html, robots.txt and sitemap.xml are resolved at build time,
 * so the same source works on any GitHub account and under any custom domain.
 *
 *   __SITE_URL__  where the site will live, with a trailing slash (canonical URL, share card)
 *   __REPO_URL__  the GitHub repository, without a trailing slash
 */
export function resolveTokens(env = {}) {
  const site = (env.SITE_URL || 'http://localhost:4173/').replace(/\/*$/, '/');
  const repo = (env.REPO_URL || 'https://github.com/VibeMarketerr/emi-fragility-audit').replace(/\/+$/, '');
  return { __SITE_URL__: site, __REPO_URL__: repo };
}

export function applyTokens(text, tokens) {
  return Object.entries(tokens).reduce((out, [token, value]) => out.split(token).join(value), text);
}
