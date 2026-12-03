// Shared MiniSearch configuration for the build-time indexer (plugins/search)
// and the client-side search UI (src/theme/SearchBar).

export const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'is', 'on',
  'with', 'how', 'do', 'i', 'by', 'it', 'as', 'at', 'be',
]);

function stem(term) {
  if (term.length <= 3) {
    return term;
  }
  if (term.endsWith('ies')) {
    return `${term.slice(0, -3)}y`;
  }
  if (term.endsWith('sses')) {
    return term.slice(0, -2);
  }
  if (/(?:[sxz]|ch|sh)es$/.test(term)) {
    return term.slice(0, -2);
  }
  if (
    term.endsWith('s') &&
    !term.endsWith('ss') &&
    !term.endsWith('us') &&
    !term.endsWith('is')
  ) {
    return term.slice(0, -1);
  }
  return term;
}

export function processTerm(term) {
  const lower = term.toLowerCase();
  if (STOP_WORDS.has(lower)) {
    return null;
  }
  return stem(lower);
}

function splitCamel(part) {
  return part
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(' ');
}

function pushUnique(out, seen, term) {
  if (term && !seen.has(term)) {
    seen.add(term);
    out.push(term);
  }
}

// Index-side tokenizer: splits on non-alphanumerics, and additionally emits
// the joined form of snake_case/kebab-case/dotted identifiers and
// camelCase/PascalCase splits plus their lowercased whole.
export function tokenize(text) {
  const out = [];
  const runs = text.match(/[A-Za-z0-9]+(?:[_.-][A-Za-z0-9]+)*/g) || [];
  for (const run of runs) {
    const seen = new Set();
    const parts = run.split(/[_.-]/);
    const allPieces = [];
    for (const part of parts) {
      const pieces = splitCamel(part);
      for (const piece of pieces) {
        pushUnique(out, seen, piece);
      }
      allPieces.push(...pieces);
      if (pieces.length > 1) {
        pushUnique(out, seen, part.toLowerCase());
      }
    }
    if (parts.length > 1) {
      pushUnique(out, seen, allPieces.join('').toLowerCase());
    }
  }
  return out;
}

// Query-side tokenizer: plain split on non-alphanumerics, no splitting or
// joining. Joined/camel forms live in the index, so a query like
// "modelengine" stays a single term that can match them.
export function tokenizeQuery(text) {
  return text.split(/[^A-Za-z0-9]+/).filter(Boolean);
}

// Returns the text with the concatenation of each adjacent word pair
// appended, so that e.g. the heading "String block" also matches the query
// "stringblock". Applied to title/heading/keywords fields only.
export function withConcatenatedPairs(text) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const pairs = [];
  for (let i = 0; i + 1 < words.length; i += 1) {
    pairs.push(words[i] + words[i + 1]);
  }
  return pairs.length ? `${text} ${pairs.join(' ')}` : text;
}

export const searchFields = ['title', 'heading', 'keywords', 'description', 'text', 'code'];

export const miniSearchOptions = {
  fields: searchFields,
  storeFields: [],
  tokenize,
  processTerm,
};

export const searchBoosts = {
  title: 8,
  heading: 5,
  keywords: 5,
  description: 2,
  text: 1,
  code: 0.5,
};

export function makeSearchOptions(combineWith) {
  return {
    boost: searchBoosts,
    prefix: (term, i, terms) => i === terms.length - 1,
    fuzzy: (term) => (term.length >= 5 ? 0.2 : false),
    tokenize: tokenizeQuery,
    processTerm,
    combineWith,
  };
}
