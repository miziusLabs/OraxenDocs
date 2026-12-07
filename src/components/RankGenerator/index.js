import React, {useLayoutEffect, useRef, useState} from 'react';
import CodeBlock from '@theme/CodeBlock';
import {SelectField} from '../GuiVisualizer';
import base from '../GuiVisualizer/styles.module.css';
import own from './styles.module.css';

const styles = {...base, ...own, tool: `${base.tool} ${own.tool}`};
const glyphs = (source) => Object.fromEntries(Object.entries(source).map(([key, rows]) => [key, rows.split(' ')]));
const FONT = glyphs({
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.',
  E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..', G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#',
  I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
  M: '#...# ##.## #.#.# #...# #...#', N: '#..# ##.# #.## #..# #..#', O: '.#. #.# #.# #.# .#.',
  P: '##. #.# ##. #.. #..', Q: '.#. #.# #.# #.# .##', R: '##. #.# ##. #.# #.#', S: '.## #.. .#. ..# ##.',
  T: '### .#. .#. .#. .#.', U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#...# #...# #.#.# ##.## #...#',
  X: '#.# #.# .#. #.# #.#', Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###',
  0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '##. ..# .#. #.. ###', 3: '##. ..# .#. ..# ##.',
  4: '#.# #.# ### ..# ..#', 5: '### #.. ##. ..# ##.', 6: '.## #.. ### #.# ###', 7: '### ..# .#. .#. .#.',
  8: '### #.# ### #.# ###', 9: '### #.# ### ..# ##.', '+': '... .#. ### .#. ...', '-': '... ... ### ... ...',
  '!': '# # # . #', '.': '. . . . #', ' ': '.. .. .. .. ..',
});
const ICONS = {
  none: null,
  ...glyphs({
    crown: '...#... #..#..# ##.#.## ####### ####### .#####.',
    star: '...#... ..###.. ####### .#####. .##.##. .#...#.',
    heart: '.##.##. ####### ####### .#####. ..###.. ...#...',
    sword: '....## ...### #.###. .###.. .##... #..#..',
    shield: '####### ####### .#####. .#####. ..###.. ...#...',
    gem: '.#####. ####### .#####. ..###.. ...#...',
    flame: '...#.. ..##.. .###.# ###### ###### .####.',
    bolt: '...## ..##. .#### ..##. .##.. #....',
  }),
};
const PRESETS = [
  {name: 'Owner', color: '#c62828', icon: 'crown'},
  {name: 'Admin', color: '#ef6c00', icon: 'shield'},
  {name: 'Mod', color: '#1e63d6', icon: 'sword'},
  {name: 'Helper', color: '#2e9d4f', icon: 'heart'},
  {name: 'Builder', color: '#b07a1e', icon: 'bolt'},
  {name: 'VIP', color: '#e0b000', icon: 'star'},
  {name: 'MVP', color: '#1ba8b8', icon: 'gem'},
  {name: 'Elite', color: '#8e3ad6', icon: 'flame'},
  {name: 'Member', color: '#6b7280', icon: 'none'},
];
const HEIGHT = 11;
const hex = (color) => [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
const mix = (color, target, amount) => {
  const [a, b] = [hex(color), hex(target)];
  return '#' + a.map((value, index) => Math.round(value + (b[index] - value) * amount).toString(16).padStart(2, '0')).join('');
};

function render(canvas, {text, icon, color, textColor, iconColor, outline, rounded, textShadow, iconShadow}) {
  const chars = [...text.toUpperCase()].filter((char) => FONT[char]);
  const textWidth = chars.reduce((width, char) => width + FONT[char][0].length + 1, 0) - (chars.length ? 1 : 0);
  const shape = ICONS[icon];
  const iconGap = iconShadow ? 2 : 1;
  const contentWidth = (shape ? shape[0].length + (chars.length ? iconGap : 0) : 0) + textWidth;
  const padding = outline ? 3 : 2;
  const trailing = (chars.length ? textShadow : shape && iconShadow) ? 1 : 0;
  const width = Math.max(contentWidth + trailing, 1) + padding * 2;
  canvas.width = width;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, HEIGHT);
  const fill = (style, x, y, w = 1, h = 1) => {context.fillStyle = style; context.fillRect(x, y, w, h);};
  fill(mix(color, '#ffffff', .25), 0, 0, width, 5);
  fill(color, 0, 5, width, HEIGHT - 5);
  fill(mix(color, '#ffffff', .45), 0, outline ? 1 : 0, width, 1);
  fill(mix(color, '#000000', .2), 0, HEIGHT - (outline ? 2 : 1), width, 1);
  if (outline) {
    const border = mix(color, '#000000', .55);
    fill(border, 0, 0, width); fill(border, 0, HEIGHT - 1, width);
    fill(border, 0, 0, 1, HEIGHT); fill(border, width - 1, 0, 1, HEIGHT);
  }
  if (rounded) [[0, 0], [width - 1, 0], [0, HEIGHT - 1], [width - 1, HEIGHT - 1]].forEach(([x, y]) => context.clearRect(x, y, 1, 1));
  const shadow = mix(color, '#000000', .6);
  const pixels = (rows, x, y, style) => rows.forEach((row, dy) => [...row].forEach((pixel, dx) => {
    if (pixel === '#') fill(style, x + dx, y + dy);
  }));
  const draw = (rows, x, y, style, cast) => {if (cast) pixels(rows, x + 1, y + 1, shadow); pixels(rows, x, y, style);};
  let x = padding;
  if (shape) {draw(shape, x, 3 + Math.floor((5 - shape.length) / 2), iconColor, iconShadow); x += shape[0].length + iconGap;}
  chars.forEach((char) => {draw(FONT[char], x, 3, textColor, textShadow); x += FONT[char][0].length + 1;});
  return width;
}

export default function RankGenerator() {
  const [preset, setPreset] = useState('Owner');
  const [text, setText] = useState('Owner');
  const [icon, setIcon] = useState('crown');
  const [color, setColor] = useState('#c62828');
  const [textColor, setTextColor] = useState('#ffffff');
  const [iconColor, setIconColor] = useState('#ffd54a');
  const [outline, setOutline] = useState(false);
  const [rounded, setRounded] = useState(true);
  const [textShadow, setTextShadow] = useState(true);
  const [iconShadow, setIconShadow] = useState(true);
  const [zoom, setZoom] = useState(8);
  const [glyph, setGlyph] = useState('rank_owner');
  const [path, setPath] = useState('ranks/owner');
  const [width, setWidth] = useState(0);
  const canvas = useRef(null);
  useLayoutEffect(() => {
    setWidth(render(canvas.current, {text, icon, color, textColor, iconColor, outline, rounded, textShadow, iconShadow}));
  }, [text, icon, color, textColor, iconColor, outline, rounded, textShadow, iconShadow]);
  const unsupported = [...new Set([...text.toUpperCase()].filter((char) => !FONT[char]))];
  const validGlyph = /^[a-z0-9_]+$/.test(glyph);
  const validPath = /^[a-z0-9_./-]+$/.test(path) && !path.startsWith('/') && !path.split('/').includes('..');
  const file = path.split('/').pop() || 'rank';
  const yaml = `${glyph}:\n  texture: ${JSON.stringify(path)}\n  ascent: 8\n  height: ${HEIGHT}`;

  function applyPreset(next) {
    const slug = next.name.toLowerCase();
    setPreset(next.name); setText(next.name); setIcon(next.icon); setColor(next.color); setOutline(false);
    setGlyph(`rank_${slug}`); setPath(`ranks/${slug}`);
  }

  return <div className={`${styles.tool} skeleton-block`}>
    <div className={styles.preview}>
      <div className={styles.toolbar}>
        <button type="button" className={`${styles.upload} ${styles.download}`} disabled={!validPath} onClick={() => {
          const link = document.createElement('a');
          link.download = file + '.png';
          link.href = canvas.current.toDataURL('image/png');
          link.click();
        }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2v8m-3-3 3 3 3-3M2 10v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3" />
          </svg>
          Download PNG
        </button>
        <SelectField label="Preview zoom" value={zoom} values={[4, 6, 8, 12]} format={(value) => value + '×'} onChange={setZoom} />
      </div>
      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} style={{width: width * zoom, aspectRatio: `${width} / ${HEIGHT}`}} role="img"
          aria-label={`${text} rank preview, ${width} by ${HEIGHT} pixels`} />
      </div>
      <div className={styles.presets} role="group" aria-label="Presets">
        {PRESETS.map((item) => <button key={item.name} type="button" aria-pressed={preset === item.name}
          onClick={() => applyPreset(item)}>{item.name}</button>)}
      </div>
    </div>
    <div className={styles.controls}>
      <fieldset><legend>Rank</legend>
        <label className={styles.field}>Text<input type="text" value={text} maxLength={16} spellCheck={false}
          onChange={(event) => {setText(event.target.value); setPreset(null);}} /></label>
        <div className={styles.field} role="radiogroup" aria-label="Icon">Icon
          <div className={styles.icons}>
            {Object.entries(ICONS).map(([name, rows]) => <button key={name} type="button" role="radio" aria-checked={icon === name}
              onClick={() => {setIcon(name); setPreset(null);}}>
              <svg width="21" height="21" viewBox="-0.5 -0.5 8 8" aria-hidden="true" shapeRendering="crispEdges">
                {rows ? rows.flatMap((row, y) => [...row].map((pixel, x) => pixel === '#'
                  && <rect key={`${x}-${y}`} x={x + (7 - row.length) / 2} y={y + (7 - rows.length) / 2} width="1" height="1" fill="currentColor" />))
                  : <path d="M1 1 6 6M6 1 1 6" stroke="currentColor" strokeWidth=".8" fill="none" />}
              </svg>
              {name[0].toUpperCase() + name.slice(1)}
            </button>)}
          </div>
        </div>
      </fieldset>
      <fieldset><legend>Style</legend>
        <div className={styles.colors}>
          <label className={styles.field}>Badge<input type="color" value={color} onChange={(event) => {setColor(event.target.value); setPreset(null);}} /></label>
          <label className={styles.field}>Text<input type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} /></label>
          <label className={styles.field}>Icon<input type="color" value={iconColor} onChange={(event) => setIconColor(event.target.value)} /></label>
        </div>
        <label className={styles.toggle}><input type="checkbox" checked={outline} onChange={(event) => setOutline(event.target.checked)} /> Outline</label>
        <label className={styles.toggle}><input type="checkbox" checked={rounded} onChange={(event) => setRounded(event.target.checked)} /> Rounded corners</label>
        <label className={styles.toggle}><input type="checkbox" checked={textShadow} onChange={(event) => setTextShadow(event.target.checked)} /> Text shadow</label>
        <label className={styles.toggle}><input type="checkbox" checked={iconShadow} onChange={(event) => setIconShadow(event.target.checked)} /> Icon shadow</label>
      </fieldset>
      <fieldset><legend>Configuration</legend>
        <label className={styles.field}>Glyph ID<input type="text" value={glyph} spellCheck={false} onChange={(event) => setGlyph(event.target.value)} /></label>
        <label className={styles.field}>Texture path<input type="text" value={path} spellCheck={false} onChange={(event) => setPath(event.target.value)} /></label>
      </fieldset>
    </div>
    {unsupported.length > 0 && <p role="alert" className={styles.error}>Unsupported characters are skipped: {unsupported.join(' ')}. Use letters, numbers, spaces, and + - ! .</p>}
    {!validGlyph && <p role="alert" className={styles.error}>Use lowercase letters, numbers, and underscores for the glyph ID.</p>}
    {!validPath && <p role="alert" className={styles.error}>Use a relative texture path with lowercase letters, numbers, underscores, dots, hyphens, or slashes. Parent directory paths are not allowed.</p>}
    {validGlyph && validPath && <div className={styles.output}>
      <div><h3>Output</h3><CodeBlock language="yaml">{yaml}</CodeBlock></div>
      <div><h3>Usage</h3><CodeBlock language="text">{`<white><glyph:${glyph}></white>`}</CodeBlock>
        <p className={styles.help}>Use this in chat formats, tab prefixes, or any text with MiniMessage support.</p></div>
    </div>}
  </div>;
}
