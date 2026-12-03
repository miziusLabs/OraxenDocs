import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useIsBrowser from '@docusaurus/useIsBrowser';
import clsx from 'clsx';
import {miniSearchOptions} from '../../search/options';
import {runSearch, groupByPage, expandedTerms} from '../../search/client';
import styles from './styles.module.css';

function isWordStart(text, at) {
  if (at === 0) {
    return true;
  }
  return !/[a-z0-9]/i.test(text[at - 1]);
}

function highlight(text, terms) {
  if (!terms.length) {
    return text;
  }
  const lower = text.toLowerCase();
  const ranges = [];
  for (const term of terms) {
    let from = 0;
    for (;;) {
      const at = lower.indexOf(term, from);
      if (at === -1) {
        break;
      }
      if (isWordStart(lower, at)) {
        ranges.push([at, at + term.length]);
      }
      from = at + term.length;
    }
  }
  if (!ranges.length) {
    return text;
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push([...range]);
    }
  }
  const out = [];
  let pos = 0;
  merged.forEach(([start, end], i) => {
    if (start > pos) {
      out.push(text.slice(pos, start));
    }
    out.push(<mark key={i}>{text.slice(start, end)}</mark>);
    pos = end;
  });
  if (pos < text.length) {
    out.push(text.slice(pos));
  }
  return out;
}

function makeSnippet(text, terms) {
  if (!text) {
    return null;
  }
  const lower = text.toLowerCase();
  let first = -1;
  for (const term of terms) {
    const at = lower.indexOf(term);
    if (at !== -1 && (first === -1 || at < first)) {
      first = at;
    }
  }
  const width = 120;
  let start = 0;
  if (first !== -1 && first > width / 2) {
    start = first - Math.floor(width / 3);
  }
  let snippet = text.slice(start, start + width).trim();
  if (start > 0) {
    snippet = `…${snippet}`;
  }
  if (start + width < text.length) {
    snippet = `${snippet}…`;
  }
  return highlight(snippet, terms);
}


function isPlainLeftClick(event) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export default function SearchBar() {
  const isBrowser = useIsBrowser();
  const history = useHistory();
  const location = useLocation();
  const indexUrl = useBaseUrl('/search-index.json');
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const stateRef = useRef({status: 'idle', mini: null, data: null, promise: null});
  const [status, setStatus] = useState('idle');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState([]);
  const listId = useRef(`search-listbox-${Math.random().toString(36).slice(2)}`).current;

  const load = useCallback(() => {
    const state = stateRef.current;
    if (state.promise) {
      return state.promise;
    }
    state.promise = (async () => {
      setStatus('loading');
      try {
        const [{default: MiniSearch}, response] = await Promise.all([
          import('minisearch'),
          fetch(indexUrl),
        ]);
        if (!response.ok) {
          throw new Error(`index fetch failed: ${response.status}`);
        }
        const data = await response.json();
        const mini = MiniSearch.loadJSON(data.index, miniSearchOptions);
        state.mini = mini;
        state.data = data;
        state.status = 'ready';
        setStatus('ready');
      } catch {
        state.status = 'unavailable';
        setStatus('unavailable');
      }
    })();
    return state.promise;
  }, [indexUrl]);

  // Preload on hover/focus of the wrapper.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return undefined;
    }
    const preload = () => load();
    wrapper.addEventListener('pointerenter', preload);
    return () => wrapper.removeEventListener('pointerenter', preload);
  }, [load]);

  // Run search when query changes.
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setActive(-1);
      return undefined;
    }
    let cancelled = false;
    const handle = setTimeout(async () => {
      await load();
      if (cancelled) {
        return;
      }
      const state = stateRef.current;
      if (state.status !== 'ready') {
        return;
      }
      const hits = runSearch(state.mini, query, state.data);
      const terms = expandedTerms(query);
      const grouped = groupByPage(hits, state.data, terms);
      for (const group of grouped) {
        group.terms = terms;
      }
      if (!cancelled) {
        setResults(grouped);
        setActive(-1);
      }
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, load]);

  // Flatten rows for keyboard navigation.
  const rows = useMemo(() => {
    const flat = [];
    results.forEach((group, gi) => {
      flat.push({type: 'page', url: group.page.url, group: gi});
      group.sections.forEach((section, si) => {
        flat.push({type: 'section', url: section.section.url, group: gi, section: si});
      });
    });
    return flat;
  }, [results]);

  const close = useCallback(() => {
    setOpen(false);
    setActive(-1);
  }, []);

  const navigate = useCallback(
    (url) => {
      close();
      setQuery('');
      inputRef.current?.blur();
      history.push(url);
    },
    [close, history],
  );

  // Close on outside click and on navigation.
  useEffect(() => {
    const onClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        close();
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [close]);

  useEffect(() => {
    close();
  }, [location.pathname, location.hash, close]);

  // Global shortcuts: Cmd/Ctrl+K and '/'.
  useEffect(() => {
    if (!isBrowser) {
      return undefined;
    }
    const onKey = (event) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (event.key === '/' && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isBrowser]);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!rows.length) {
        return;
      }
      setOpen(true);
      setActive((current) => {
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const next = current + delta;
        if (next < 0) {
          return rows.length - 1;
        }
        return next % rows.length;
      });
    } else if (event.key === 'Enter') {
      const target = active >= 0 ? rows[active] : rows[0];
      if (open && target) {
        event.preventDefault();
        navigate(target.url);
      }
    } else if (event.key === 'Escape') {
      close();
      inputRef.current?.blur();
    }
  };

  useEffect(() => {
    if (active >= 0) {
      document
        .getElementById(`${listId}-option-${active}`)
        ?.scrollIntoView({block: 'nearest'});
    }
  }, [active, listId]);

  const showDropdown = open && query.trim().length > 0;
  const loading = status === 'loading' || (status === 'idle' && query.trim().length > 0);
  const isMac = isBrowser && /mac/i.test(window.navigator?.platform || '');

  let rowIndex = -1;

  return (
    <div className={clsx('navbar__search', styles.searchBar)} ref={wrapperRef}>
      <svg aria-hidden="true" className={styles.searchIcon} focusable="false" viewBox="0 0 16 16">
        <path
          fill="currentColor"
          d="M6.02945 10.20327a4.17382 4.17382 0 1 1 4.17382-4.17382 4.15609 4.15609 0 0 1-4.17382 4.17382Zm9.69195 4.2199-4.8225-4.82338A5.88021 5.88021 0 0 0 12.058 6.02856 6.00467 6.00467 0 1 0 9.59979 10.8989l4.82338 4.82338a.89729.89729 0 0 0 1.29912 0 .89749.89749 0 0 0-.00087-1.29909Z"
        />
      </svg>
      <input
        ref={inputRef}
        type="search"
        placeholder="Search"
        aria-label="Search"
        className={clsx('navbar__search-input', styles.input)}
        value={query}
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-option-${active}` : undefined}
        aria-autocomplete="list"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          load();
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <kbd className={styles.hint}>{isMac ? '⌘' : 'Ctrl'} K</kbd>
      {showDropdown && (
        <div className={styles.dropdown} role="listbox" id={listId} aria-label="Search results">
          {status === 'unavailable' && (
            <div className={styles.message}>Search is available in production builds</div>
          )}
          {status !== 'unavailable' && loading && results.length === 0 && (
            <div className={styles.message}>Loading search index…</div>
          )}
          {status === 'ready' && !loading && results.length === 0 && (
            <div className={styles.message}>No results for “{query.trim()}”</div>
          )}
          {results.map((group, gi) => {
            const rowsOut = [];
            rowIndex += 1;
            const pageRowIndex = rowIndex;
            rowsOut.push(
              <a
                key={`p-${gi}`}
                id={`${listId}-option-${pageRowIndex}`}
                role="option"
                aria-selected={active === pageRowIndex}
                href={group.page.url}
                className={clsx(styles.pageRow, active === pageRowIndex && styles.activeRow)}
                onClick={(event) => {
                  if (isPlainLeftClick(event)) {
                    event.preventDefault();
                    navigate(group.page.url);
                  }
                }}>
                <span className={styles.rowHeader}>
                  <span className={styles.rowTitle}>{group.page.displayTitle}</span>
                  {group.page.breadcrumb && (
                    <span className={styles.rowBreadcrumb}>{group.page.breadcrumb}</span>
                  )}
                </span>
                {group.page.description && (
                  <span className={styles.rowDescription}>{group.page.description}</span>
                )}
              </a>,
            );
            for (const [si, hit] of group.sections.entries()) {
              rowIndex += 1;
              const sectionRowIndex = rowIndex;
              rowsOut.push(
                <a
                  key={`s-${gi}-${si}`}
                  id={`${listId}-option-${sectionRowIndex}`}
                  role="option"
                  aria-selected={active === sectionRowIndex}
                  href={hit.section.url}
                  className={clsx(styles.sectionRow, active === sectionRowIndex && styles.activeRow)}
                  onClick={(event) => {
                    if (isPlainLeftClick(event)) {
                      event.preventDefault();
                      navigate(hit.section.url);
                    }
                  }}>
                  <span className={styles.sectionHeading}>
                    {highlight(hit.section.heading, [...new Set([...hit.terms, ...group.terms])])}
                  </span>
                  <span className={styles.snippet}>{makeSnippet(hit.section.text, [...new Set([...hit.terms, ...group.terms])])}</span>
                </a>,
              );
            }
            return <React.Fragment key={gi}>{rowsOut}</React.Fragment>;
          })}
        </div>
      )}
    </div>
  );
}
