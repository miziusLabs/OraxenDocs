import React, {useEffect} from 'react';
import {useLocation} from '@docusaurus/router';

function enhanceSummaryLinks() {
  document.querySelectorAll('summary[id]:not(:has(.summary-link))').forEach((summary) => {
    const link = document.createElement('a');
    link.className = 'summary-link';
    link.href = `#${encodeURIComponent(summary.id)}`;
    link.setAttribute('aria-label', 'Open direct link');
    link.setAttribute('title', 'Open direct link');
    link.innerHTML = '<span aria-hidden="true">#</span>';
    link.addEventListener('click', (event) => {
      event.stopPropagation();
    });
    summary.appendChild(link);
  });

  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target?.tagName === 'SUMMARY') target.parentElement.open = true;
}

function addMediaSkeletons() {
  document.querySelectorAll('.markdown img:not([data-skeleton]), .markdown video:not([data-skeleton])').forEach((media) => {
    media.dataset.skeleton = '';
    const isVideo = media.tagName === 'VIDEO';
    if (isVideo ? media.readyState >= 2 : media.complete) return;
    media.classList.add('media-skeleton');
    if (!media.hasAttribute('width') || !media.hasAttribute('height')) media.classList.add('media-skeleton--unsized');
    const reveal = () => media.classList.remove('media-skeleton', 'media-skeleton--unsized');
    media.addEventListener(isVideo ? 'loadeddata' : 'load', reveal, {once: true});
    media.addEventListener('error', reveal, {once: true});
    if (isVideo ? media.readyState >= 2 : media.complete) reveal();
  });
}

function enhanceContent() {
  enhanceSummaryLinks();
  addMediaSkeletons();
}

export default function Root({children}) {
  const location = useLocation();

  useEffect(() => {
    enhanceContent();

    const observer = new MutationObserver(enhanceContent);
    observer.observe(document.body, {childList: true, subtree: true});
    return () => observer.disconnect();
  }, []);

  useEffect(enhanceSummaryLinks, [location.hash]);

  return children;
}
