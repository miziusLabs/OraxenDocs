const labsTheme = ({background, plain, key, string, number, boolean, comment, punctuation}) => ({
  plain: {backgroundColor: background, color: plain},
  styles: [
    {types: ['comment', 'prolog', 'doctype', 'cdata'], style: {color: comment, fontStyle: 'italic'}},
    {types: ['punctuation', 'operator'], style: {color: punctuation}},
    {types: ['atrule', 'property', 'key', 'attr-name', 'tag', 'selector', 'function', 'class-name'], style: {color: key}},
    {types: ['string', 'char', 'attr-value', 'url', 'inserted'], style: {color: string}},
    {types: ['number', 'constant', 'symbol', 'variable'], style: {color: number}},
    {types: ['boolean', 'null', 'keyword', 'important', 'builtin'], style: {color: boolean}},
    {types: ['deleted'], style: {color: '#d93636'}},
  ],
});

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'Oraxen Documentation',
  tagline: 'Create custom content for Minecraft.',
  favicon: 'favicon.ico',
  headTags: [
    {
      tagName: 'script',
      attributes: {},
      innerHTML:
        "(()=>{if(!document.fonts)return;const r=document.documentElement;r.classList.add('fonts-loading');const d=()=>{clearTimeout(t);r.classList.remove('fonts-loading')};const t=setTimeout(d,4000);document.addEventListener('DOMContentLoaded',()=>{document.body.getBoundingClientRect();document.fonts.ready.then(d,d)},{once:true})})()",
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'icon',
        type: 'image/png',
        sizes: '32x32',
        href: '/favicon-32x32.png',
      },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'icon',
        type: 'image/png',
        sizes: '16x16',
        href: '/favicon-16x16.png',
      },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: '/apple-touch-icon.png',
      },
    },
  ],
  future: {v4: true},
  url: 'https://docs.oraxen.com',
  baseUrl: '/',
  organizationName: 'oraxen',
  projectName: 'docs.oraxen.com',
  onBrokenLinks: 'throw',
  i18n: {defaultLocale: 'en', locales: ['en']},
  plugins: [
    './plugins/raw-docs',
    ['@easyops-cn/docusaurus-search-local', {
      docsRouteBasePath: '/',
      indexBlog: false,
      indexPages: false,
      language: ['en'],
      hashed: true,
      searchBarPosition: 'right',
      searchResultContextMaxLength: 100,
      explicitSearchResultPath: true,
    }],
  ],
  presets: [['classic', {
    docs: {
      sidebarPath: './sidebars.js',
      routeBasePath: '/',
      editUrl: 'https://github.com/oraxen/docs.oraxen.com/edit/main/',
    },
    blog: false,
    theme: {customCss: './src/css/custom.css'},
  }]],
  themeConfig: {
    announcementBar: {
      id: 'bedrockgen-support',
      content: '<strong>NEW</strong>; Oraxen now supports Bedrock and Geyser through the <a href="/compatibility/bedrock/bedrockgen/">BedrockGen addon</a>.',
      isCloseable: true,
    },
    colorMode: {respectPrefersColorScheme: true},
    navbar: {
      title: 'Oraxen',
      logo: {alt: 'Oraxen logo', src: 'img/logo.png'},
      items: [{type: 'search', position: 'right'}],
    },
    prism: {
      theme: labsTheme({background: '#f3f3f3', plain: '#171717', key: '#2e7de9', string: '#587539', number: '#b15c00', boolean: '#9854f1', comment: '#8c8fa1', punctuation: '#737373'}),
      darkTheme: labsTheme({background: '#1a1a1a', plain: '#ededed', key: '#7aa2f7', string: '#9ece6a', number: '#ff9e64', boolean: '#bb9af7', comment: '#6f737b', punctuation: '#8a8a8a'}),
      additionalLanguages: ['java', 'groovy', 'powershell', 'batch', 'yaml'],
    },
  },
};

export default config;
