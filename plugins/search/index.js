import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import * as cheerio from 'cheerio';
import MiniSearch from 'minisearch';
import {miniSearchOptions, withConcatenatedPairs} from '../../src/search/options.js';

const EMOJI_PREFIX = /^[\s\p{Extended_Pictographic}\p{So}\p{Sk}\uFE0F\u200D]+/u;
const ZERO_WIDTH = /[\u200B\u200C\u200D\uFEFF]/g;

function stripEmoji(text) {
  return text.replace(ZERO_WIDTH, '').replace(EMOJI_PREFIX, '').trim();
}

function cleanText(text) {
  return text.replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim();
}

function extractSections($, container) {
  const sections = [];
  let current = null;

  const startSection = (heading, anchor) => {
    current = {heading: heading || '', anchor: anchor || '', textParts: [], codeParts: []};
    sections.push(current);
  };
  startSection('', '');

  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.type === 'text') {
        current.textParts.push(node.data);
        continue;
      }
      if (node.type !== 'tag') {
        continue;
      }
      const tag = node.tagName;
      const className = node.attribs?.class || '';
      if (tag === 'h1') {
        continue;
      }
      if (tag === 'h2' || tag === 'h3') {
        const clone = $(node).clone();
        clone.find('.hash-link').remove();
        startSection(stripEmoji(cleanText(clone.text())), node.attribs?.id || '');
        continue;
      }
      if (tag === 'pre') {
        const code = $(node).text().trim();
        if (code) {
          current.codeParts.push(code);
        }
        continue;
      }
      if (tag === 'button' || tag === 'script' || tag === 'style' || className.includes('hash-link')) {
        continue;
      }
      if (tag === 'code') {
        const code = $(node).text().trim();
        if (code) {
          current.codeParts.push(code);
        }
      }
      walk($(node).contents().toArray());
      if (['p', 'li', 'div', 'tr', 'table', 'ul', 'ol', 'details', 'summary', 'br', 'blockquote', 'section', 'figure'].includes(tag)) {
        current.textParts.push(' ');
      }
    }
  };

  walk(container.contents().toArray());

  for (const section of sections) {
    section.text = cleanText(section.textParts.join(' '));
    section.code = [...new Set(section.codeParts)].join('\n');
    delete section.textParts;
    delete section.codeParts;
  }
  return sections;
}

export default function searchPlugin() {
  let docs = [];

  return {
    name: 'search',
    allContentLoaded({allContent}) {
      const docsContent = allContent['docusaurus-plugin-content-docs']?.default;
      if (!docsContent) {
        throw new Error('The search plugin requires the default Docusaurus docs plugin.');
      }

      docs = docsContent.loadedVersions.flatMap((version) => version.docs);
    },
    async postBuild({outDir}) {
      const pages = [];
      const sectionsOut = [];
      const documents = [];

      for (const doc of docs) {
        const permalink = doc.permalink.replace(/\/$/, '') || '/';
        const htmlPath = permalink === '/'
          ? path.join(outDir, 'index.html')
          : path.join(outDir, permalink.replace(/^\//, ''), 'index.html');

        let html;
        try {
          html = await readFile(htmlPath, 'utf8');
        } catch {
          continue;
        }
        const $ = cheerio.load(html);
        const article = $('article').first();
        if (!article.length) {
          continue;
        }

        const h1clone = article.find('h1').first().clone();
        h1clone.find('.hash-link').remove();
        const displayTitle = cleanText(h1clone.text()) || cleanText($('head title').first().text());
        const title = stripEmoji(displayTitle);
        const description = $('meta[name=description]').attr('content') || '';
        const keywords = $('meta[name=keywords]').attr('content') || '';

        const breadcrumb = [];
        $('.menu__list-item-collapsible > a.menu__link--active').each((i, el) => {
          if ($(el).attr('aria-current') === 'page') {
            return;
          }
          const label = stripEmoji(cleanText($(el).text()));
          if (label && breadcrumb[breadcrumb.length - 1] !== label) {
            breadcrumb.push(label);
          }
        });

        const container = article.find('.markdown').first();
        const pageIndex = pages.length;
        pages.push({
          title,
          displayTitle,
          breadcrumb: breadcrumb.join(' › '),
          url: permalink,
          description,
        });

        const sections = extractSections($, container.length ? container : article);
        sections.forEach((section, sectionIndex) => {
          const isIntro = sectionIndex === 0 && !section.heading;
          const url = section.anchor ? `${permalink}#${section.anchor}` : permalink;
          const id = sectionsOut.length;
          sectionsOut.push({
            page: pageIndex,
            url,
            heading: section.heading,
            text: section.text.slice(0, 600),
          });
          documents.push({
            id,
            page: pageIndex,
            title: withConcatenatedPairs(title),
            heading: withConcatenatedPairs(section.heading),
            keywords: isIntro ? withConcatenatedPairs(keywords) : '',
            description: isIntro ? description : '',
            text: section.text,
            code: section.code,
          });
        });
      }

      const mini = new MiniSearch(miniSearchOptions);
      mini.addAll(documents);

      const payload = JSON.stringify({
        index: JSON.stringify(mini),
        pages,
        sections: sectionsOut,
      });
      await writeFile(path.join(outDir, 'search-index.json'), payload);

      const {gzipSync} = await import('node:zlib');
      const gzipped = gzipSync(payload).length;
      console.log(
        `[search] indexed ${pages.length} pages, ${sectionsOut.length} sections; ` +
        `search-index.json ${(payload.length / 1024).toFixed(1)} KiB raw, ${(gzipped / 1024).toFixed(1)} KiB gzipped`,
      );
    },
  };
}
