/* Draws the hand-drawn pictures into static/. Needs Playwright: node art/ink.js */
const path = require('path');
const { chromium } = require('playwright');
const out = path.join(__dirname, '../static');

const cup = `<path d="M18 48 Q17 88 34 92 L62 92 Q78 88 78 47 Q48 52 18 48Z"/><path d="M78 56 Q99 52 95 68 Q91 80 75 76"/><path d="M8 97 Q50 103 92 96"/><path d="M36 38 Q28 30 37 23 Q46 15 37 7"/><path d="M57 38 Q49 30 58 22 Q66 14 58 8"/>`;

/* An egg-shaped fellow with two leaves on his head. */
const egg = (face, arms) => `<path d="M80 50 Q43 52 37 105 Q33 158 80 159 Q128 158 123 104 Q117 51 80 50Z"/>
<path d="M80 50 Q79 36 82 27"/><path d="M82 28 Q60 28 57 9 Q78 8 82 28Z"/><path d="M82 28 Q86 8 107 12 Q104 30 82 28Z"/>
<path d="M65 159 L64 182 L51 183"/><path d="M95 159 L97 182 L111 182"/>${face}${arms}`;
const dot = (x, y, r = 3.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`;
const nose = `<path d="M80 90 Q73 106 83 106"/>`;

const pics = {
  think: [160, 190, egg(dot(66, 88) + dot(97, 86) + nose + `<path d="M72 119 L91 117"/><path d="M59 78 L71 76 M91 73 L103 76"/>`,
    `<path d="M39 118 Q20 126 27 143"/><path d="M122 116 Q146 134 128 144 Q112 142 104 128"/>`)],
  happy: [160, 190, egg(`<path d="M59 90 Q65 80 72 90 M90 89 Q96 79 103 89"/>` + nose + `<path d="M64 114 Q80 138 98 113Z"/>`,
    `<path d="M39 104 Q16 92 18 68 M18 68 L10 62 M18 68 L22 59"/><path d="M122 104 Q146 92 143 68 M143 68 L137 60 M143 68 L151 61"/>`)],
  sad: [160, 190, egg(dot(66, 92) + dot(96, 92) + nose + `<path d="M68 126 Q80 114 94 125"/><path d="M57 82 L70 77 M91 77 L104 82"/>`,
    `<path d="M38 116 Q24 132 27 154"/><path d="M122 116 Q137 132 134 154"/>`)],
  end: [100, 106, cup],
  tile: [60, 60, `<path d="M5 7 Q30 3 55 6 Q57 30 54 55 Q30 57 6 54 Q3 30 5 7Z"/>`],
  near: [60, 60, `<path d="M5 7 Q30 3 55 6 Q57 30 54 55 Q30 57 6 54 Q3 30 5 7Z"/><g stroke-width="1.6" stroke="#999"><path d="M6 20 L20 6 M6 34 L34 6 M6 48 L48 6 M13 54 L54 13 M27 54 L54 27 M41 54 L54 41"/></g>`],
  hit: [60, 60, `<path fill="#000" d="M5 7 Q30 3 55 6 Q57 30 54 55 Q30 57 6 54 Q3 30 5 7Z"/>`],
  tab: [180, 70, `<path fill="#000" d="M10 8 Q90 3 171 7 Q176 36 170 62 Q90 67 9 63 Q4 34 10 8Z"/>`],
  down: [44, 44, `<path d="M8 15 Q16 25 22 31 Q30 23 36 14"/>`],
  prev: [44, 44, `<path d="M28 8 Q18 16 13 22 Q20 30 29 36"/>`],
  next: [44, 44, `<path d="M16 8 Q26 16 31 22 Q24 30 15 36"/>`],
};

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  for (const [name, [w, h, art]] of Object.entries(pics)) {
    await tab.setViewportSize({ width: w, height: h });
    await tab.setContent(`<body style="margin:0"><svg width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">
      <filter id="w" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>
      <g filter="url(#w)">${art}</g></svg>`);
    await tab.screenshot({ path: path.join(out, name + '.png') });
  }
  await browser.close();
})();
