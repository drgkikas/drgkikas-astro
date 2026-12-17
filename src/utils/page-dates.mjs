// Build-time helper: maps each public URL path to the dates of its source file
// (first and last git commit). Used for sitemap <lastmod> and schema dateModified.
// If git history is missing or shallow, it returns an empty map: no dates are
// emitted rather than invented ones.
import { execSync } from 'node:child_process';

const LOCALES = ['en', 'it'];

function fileToPath(file) {
  let m;
  // Static .astro pages (dynamic [param] templates are skipped: their content files count)
  if ((m = file.match(/^src\/pages\/(.+)\.astro$/)) && !file.includes('[')) {
    let p = '/' + m[1];
    p = p.replace(/\/index$/, '') || '/';
    return p;
  }
  if ((m = file.match(/^src\/content\/(blog|disorders|rtms|services)\/(.+)\.md$/))) {
    const [, coll, rel] = m;
    let locale = '';
    let slug = rel;
    const first = rel.split('/')[0];
    if (LOCALES.includes(first)) {
      locale = '/' + first;
      slug = rel.slice(first.length + 1);
    }
    const base = { blog: '/arthra-blog', disorders: '/diataraxes', rtms: '/rtms', services: '/ypiresies' }[coll];
    if (coll === 'blog' && locale) return null;
    if (coll === 'services' && (locale || slug === 'rtms')) return null; // en/it services are .astro pages
    return `${locale}${base}/${slug}`;
  }
  return null;
}

export function normalizePath(p) {
  let s = p;
  try { s = decodeURI(s); } catch {}
  s = s.toLowerCase();
  if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s || '/';
}

export function getPageDates() {
  const map = {};
  try {
    let shallow = execSync('git rev-parse --is-shallow-repository', { encoding: 'utf8' }).trim();
    // CI builds (Cloudflare Workers Builds / Pages) clone shallowly: fetch the full history once
    if (shallow !== 'false' && (process.env.WORKERS_CI || process.env.CF_PAGES || process.env.CI)) {
      try {
        execSync('git fetch --unshallow --quiet', { stdio: 'ignore', timeout: 120000 });
        shallow = execSync('git rev-parse --is-shallow-repository', { encoding: 'utf8' }).trim();
      } catch {}
    }
    if (shallow !== 'false') {
      console.warn('[page-dates] git history is shallow: sitemap lastmod and schema dates skipped');
      return map;
    }
    const log = execSync(
      'git -c core.quotepath=false log --format=@@%cI --name-only -- src/pages src/content',
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    );
    let date = null;
    for (const line of log.split('\n')) {
      const l = line.trim();
      if (!l) continue;
      if (l.startsWith('@@')) { date = l.slice(2); continue; }
      const path = fileToPath(l);
      if (!path || !date) continue;
      const key = normalizePath(path);
      // log is newest first: first sighting = modified, last sighting = published
      if (!map[key]) map[key] = { modified: date, published: date };
      else map[key].published = date;
    }
  } catch {
    console.warn('[page-dates] git not available: sitemap lastmod and schema dates skipped');
    return {};
  }
  console.log(`[page-dates] dates for ${Object.keys(map).length} paths`);
  return map;
}
