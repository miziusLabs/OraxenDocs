// Pure search logic shared by the SearchBar component (and testable in Node).
import {makeSearchOptions, tokenize, tokenizeQuery, processTerm} from './options.js';

export function queryTerms(query) {
  return tokenizeQuery(query)
    .map((t) => processTerm(t))
    .filter(Boolean);
}

function mergeResults(target, source) {
  for (const r of source) {
    const existing = target.get(r.id);
    if (!existing || r.score > existing.score) {
      target.set(r.id, {
        id: r.id,
        score: r.score,
        terms: [...new Set([...(existing?.terms || []), ...r.terms])],
      });
    } else {
      existing.terms = [...new Set([...existing.terms, ...r.terms])];
    }
  }
}

function searchRound(mini, query, combineWith, fuzzy) {
  const merged = new Map();
  const options = {...makeSearchOptions(combineWith), fuzzy};
  mergeResults(merged, mini.search(query, options));
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    mergeResults(merged, mini.search(words.join(''), options));
  }
  return merged;
}

function distinctPages(results, data) {
  const pages = new Set();
  for (const r of results.keys()) {
    const section = data?.sections[r];
    if (section) {
      pages.add(section.page);
    }
  }
  return pages.size;
}

export function runSearch(mini, query, data) {
  for (const combineWith of ['AND', 'OR']) {
    // Exact/prefix matching first; fuzzy only as a fallback when few pages match.
    const merged = searchRound(mini, query, combineWith, false);
    if (distinctPages([...merged.keys()], data) < 3) {
      const fuzzyHits = searchRound(mini, query, combineWith, (term) => (term.length >= 5 ? 0.2 : false));
      for (const [id, hit] of fuzzyHits) {
        hit.score *= 0.5;
      }
      mergeResults(merged, [...fuzzyHits.values()]);
    }
    if (merged.size) {
      return [...merged.values()];
    }
  }
  return [];
}

export function expandedTerms(query) {
  const terms = queryTerms(query);
  if (terms.length > 1) {
    const joined = processTerm(terms.join(''));
    if (joined && !terms.includes(joined)) {
      terms.push(joined);
    }
  }
  return terms;
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) {
    return 99;
  }
  const dp = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) {
    dp[0][j] = j;
  }
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

// Mirror of the index-side fuzzy matching, so fuzzy-matched queries (typos)
// also count as title matches when grouping.
function termMatches(queryTerm, titleToken) {
  if (queryTerm === titleToken) {
    return true;
  }
  if (queryTerm.length >= 5 && titleToken.length >= 5) {
    const maxLen = Math.max(queryTerm.length, titleToken.length);
    return editDistance(queryTerm, titleToken) <= Math.max(1, Math.floor(maxLen * 0.2));
  }
  return false;
}

export function groupByPage(results, data, terms) {
  const byPage = new Map();
  for (const r of results) {
    const section = data.sections[r.id];
    if (!section) {
      continue;
    }
    if (!byPage.has(section.page)) {
      byPage.set(section.page, []);
    }
    byPage.get(section.page).push({...r, section});
  }

  // Query terms excluding the concatenated form of the others.
  const baseTerms = terms.filter((t) => {
    if (terms.length < 2) {
      return true;
    }
    const others = [...new Set(terms.filter((o) => o !== t))];
    return t !== others.join('');
  });

  const grouped = [];
  for (const [pageIndex, hits] of byPage) {
    const page = data.pages[pageIndex];
    // Tokenize the title the same way the index does, so camel/snake splits count.
    const titleTokens = new Set(
      tokenize(page.title).map((t) => processTerm(t)).filter(Boolean),
    );
    const titleMatchesAll = terms.length > 0 && terms.every((t) => titleTokens.has(t));
    const matchedTitleCount = [...titleTokens].filter((t) => terms.some((q) => termMatches(q, t))).length;
    const coverage = titleTokens.size ? matchedTitleCount / titleTokens.size : 0;
    const exactTitle =
      titleTokens.size > 0 &&
      titleTokens.size === baseTerms.length &&
      [...titleTokens].every((t) => baseTerms.some((q) => termMatches(q, t)));

    const scored = hits.map((hit) => {
      const isIntro = !hit.section.heading;
      const score = hit.score * (isIntro && titleMatchesAll ? 1.5 : 1);
      return {...hit, score, isIntro};
    });
    scored.sort((a, b) => b.score - a.score);
    let best = 0;
    let rest = 0;
    scored.forEach((hit, i) => {
      if (i === 0) {
        best = hit.score;
      } else {
        rest += hit.score;
      }
    });
    let pageScore = best + 0.4 * rest;
    pageScore *= 1 + coverage;
    if (exactTitle) {
      pageScore *= 2;
    }
    grouped.push({
      page,
      pageIndex,
      score: pageScore,
      sections: scored.filter((h) => !h.isIntro).slice(0, 2),
    });
  }
  grouped.sort((a, b) => b.score - a.score);
  return grouped.slice(0, 8);
}
