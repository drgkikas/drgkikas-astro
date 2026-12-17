// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import fs from 'fs';
import path from 'path';
import { getPageDates, normalizePath } from './src/utils/page-dates.mjs';

// Source-file dates per URL (from git history) for sitemap lastmod and schema dateModified
const pageDates = getPageDates();

// Helper to dynamically find all rTMS URLs from markdown content files at build time
function getRtmsUrls() {
  const urls = [];
  const baseDir = './src/content/rtms';
  
  if (!fs.existsSync(baseDir)) return urls;
  
  function walk(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isDirectory()) {
        walk(fullPath);
      } else if (file.endsWith('.md')) {
        const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
        const slug = relPath.slice(0, -3); // Remove .md extension
        
        if (slug.startsWith('en/')) {
          urls.push(`https://drgkikas.com/en/rtms/${slug.slice(3)}`);
        } else if (slug.startsWith('it/')) {
          urls.push(`https://drgkikas.com/it/rtms/${slug.slice(3)}`);
        } else {
          urls.push(`https://drgkikas.com/rtms/${slug}`);
        }
      }
    }
  }
  
  walk(baseDir);
  return urls;
}

// https://astro.build/config
export default defineConfig({
  output: 'server',
  trailingSlash: 'never',
  site: 'https://drgkikas.com',
  redirects: {
    '/diataraxes/dipoliki-diataraxi': '/diataraxes/dipoliki-diatarachi',
    '/ypiresies/rtms': '/rtms',
    '/ypiresies/psychotherapy': '/ypiresies/psychotherapeia',
    '/en/ypiresies/psychotherapy': '/en/ypiresies/psychotherapeia',
    '/it/ypiresies/psychotherapy': '/it/ypiresies/psychotherapeia',
    '/pgx': '/ypiresies/pgx',
    '/arthra-blog/cocaine': '/arthra-blog/κοκαΐνη',
    '/arthra-blog/κοκαινη': '/arthra-blog/κοκαΐνη',
    '/arthra-blog/diadiktyaki-apati-psychologikes-synepeies': '/arthra-blog/διαδικτυακή-απάτη-ψυχολογικές-συνέπειες',
    '/arthra-blog/διαδικτυακη-απατη-ψυχολογικες-συνεπειες': '/arthra-blog/διαδικτυακή-απάτη-ψυχολογικές-συνέπειες',
  },
  adapter: cloudflare({
    imageService: 'passthrough',
    platformProxy: { enabled: false }
  }),
  vite: {
    plugins: [tailwindcss()],
    define: {
      __PAGE_DATES__: JSON.stringify(pageDates)
    }
  },
  integrations: [react(), sitemap({
    filter: (page) => (!page.endsWith('/pgx') || page.endsWith('/ypiresies/pgx')) && !page.includes('/ypiresies/rtms'),
    customPages: getRtmsUrls(),
    serialize(item) {
      // Strip trailing slash so sitemap URLs match canonical link tags
      if (item.url.endsWith('/') && item.url !== 'https://drgkikas.com/') {
        item.url = item.url.slice(0, -1);
      }
      const dates = pageDates[normalizePath(new URL(item.url).pathname)];
      if (dates) item.lastmod = dates.modified;
      return item;
    }
  })],
  i18n: {
    defaultLocale: 'el',
    locales: ['el', 'en', 'it'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
// update for github desktop