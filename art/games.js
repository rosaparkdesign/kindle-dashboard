/* Draws the pictures for the Game tab into static/: the memory cards, the minefield and the three choices.
   Needs Playwright: node art/games.js [NAME...]. The backgrounds are clear, so they also work on grey squares. */
const path = require('path');
const { chromium } = require('playwright');
const out = path.join(__dirname, '../static');

const dot = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`;
const spot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="none"/>`;
const line = (d) => `<path d="${d}"/>`;
const shape = (d) => `<path d="${d}" fill="#fff"/>`;
const black = (d) => `<path d="${d}" fill="#000"/>`;
const smile = (x, y, w = 9) => line(`M${x - w} ${y} Q${x} ${y + w} ${x + w} ${y}`);
const eyes = (x, y, gap, r) => dot(x - gap, y, r) + dot(x + gap, y, r);

/* Every card has its own outline and its own amount of black, so no two are easy to mix up. */
const cards = {
  cat: black('M22 128 Q14 84 30 62 L26 16 L54 38 Q70 34 86 38 L114 16 L110 62 Q126 84 118 128Z')
    + spot(51, 72, 11) + spot(89, 72, 11) + dot(53, 73, 5) + dot(87, 73, 5) + '<path d="M63 90 L77 90 L70 98Z" fill="#fff" stroke="none"/>'
    + '<path d="M38 94 L14 90 M38 102 L16 108 M102 94 L126 90 M102 102 L124 108" stroke="#000"/><path d="M58 106 Q64 112 70 105 Q76 112 82 106" stroke="#fff"/>',
  bear: shape('M34 46 Q12 40 18 22 Q32 8 50 26 M106 46 Q128 40 122 22 Q108 8 90 26') + shape('M70 20 Q20 22 18 74 Q20 126 70 126 Q120 126 122 74 Q120 22 70 20Z')
    + eyes(70, 62, 24, 4.6) + shape('M70 74 Q42 76 44 96 Q50 114 70 114 Q90 114 96 96 Q98 76 70 74Z') + black('M60 82 Q70 78 80 82 Q78 92 70 93 Q62 92 60 82Z') + line('M70 93 L70 99') + smile(70, 99, 8),
  owl: shape('M24 26 Q44 34 70 32 Q96 34 116 26 Q124 60 118 94 Q108 130 70 130 Q32 130 22 94 Q16 60 24 26Z')
    + '<circle cx="48" cy="60" r="20" fill="#fff"/><circle cx="92" cy="60" r="20" fill="#fff"/>' + dot(50, 60, 9) + dot(90, 60, 9) + spot(53, 57, 3) + spot(93, 57, 3) + black('M63 74 L77 74 L70 88Z')
    + line('M46 100 Q52 108 58 100 M64 100 Q70 108 76 100 M82 100 Q88 108 94 100 M56 114 Q62 121 68 114 M74 114 Q80 121 86 114'),
  frog: shape('M26 58 Q18 26 42 22 Q62 24 60 44 L80 44 Q78 24 98 22 Q122 26 114 58 Q134 78 126 100 Q112 122 70 122 Q28 122 14 100 Q6 78 26 58Z')
    + dot(42, 42, 7) + dot(98, 42, 7) + line('M30 84 Q70 114 110 84') + dot(62, 70, 2.5) + dot(78, 70, 2.5),
  snail: shape('M8 122 Q60 130 104 122 Q132 116 130 86 Q128 66 114 66 Q102 72 104 90 Q100 106 84 108Z') + shape('M86 112 Q104 80 82 52 Q56 32 30 52 Q8 78 24 112 Q54 120 86 112Z')
    + line('M56 112 Q28 104 34 80 Q44 60 64 68 Q78 80 68 94 Q54 100 50 86') + line('M112 66 Q108 50 100 42 M122 68 Q126 50 134 44') + dot(100, 41, 4) + dot(133, 43, 4) + dot(118, 84, 3.4) + line('M112 96 Q118 101 125 95'),
  fish: shape('M12 72 Q34 30 78 36 Q98 42 104 62 L130 40 Q122 70 132 104 L104 82 Q94 106 70 110 Q32 110 12 72Z') + black('M62 36 Q70 72 62 110 L78 108 Q86 72 78 36Z') + dot(36, 66, 5) + line('M22 84 Q32 90 40 84') + line('M96 58 Q90 72 96 86'),
  cup: shape('M18 50 Q16 118 40 126 L78 126 Q102 118 100 50 Q60 58 18 50Z') + line('M100 62 Q132 56 126 84 Q120 102 97 98') + eyes(58, 82, 16, 4.4) + smile(58, 94) + line('M44 38 Q36 28 44 20 Q52 12 44 4 M72 38 Q64 28 72 20 Q80 12 72 4'),
  cactus: shape('M50 96 L50 34 Q52 10 70 10 Q88 10 90 34 L90 96Z') + shape('M50 78 Q22 80 22 50 Q24 38 36 42 Q38 60 50 60 M90 66 Q118 68 118 38 Q116 26 104 30 Q102 48 90 48') + shape('M36 96 L104 96 L96 132 L44 132Z')
    + eyes(70, 48, 9, 4) + smile(70, 58, 7) + line('M62 24 L62 30 M78 24 L78 30 M62 78 L62 84 M78 78 L78 84'),
  moon: black('M92 12 Q30 14 24 70 Q28 126 90 130 Q104 128 114 120 Q70 108 70 70 Q72 34 112 24 Q104 14 92 12Z')
    + '<path d="M36 66 Q42 72 48 66" stroke="#fff"/><path d="M46 88 Q54 92 60 86" stroke="#fff"/>' + black('M108 54 L112 66 L124 70 L112 74 L108 86 L104 74 L92 70 L104 66Z'),
  cloud: shape('M36 88 Q8 86 12 62 Q18 44 38 48 Q42 18 72 18 Q98 20 102 44 Q130 44 130 66 Q128 88 104 88Z') + eyes(68, 56, 15, 4.4) + smile(68, 66) + line('M36 102 L30 120 M62 102 L56 126 M88 102 L82 120 M112 102 L106 126'),
  strawberry: black('M70 42 Q16 28 18 72 Q26 114 70 134 Q114 114 122 72 Q124 28 70 42Z') + shape('M70 44 Q50 56 34 42 Q44 28 58 32 Q58 16 70 8 Q82 16 82 32 Q96 28 106 42 Q90 56 70 44Z')
    + [[36, 66], [70, 64], [104, 66], [52, 84], [88, 84], [42, 98], [70, 102], [98, 98], [70, 122]].map(([x, y]) => spot(x, y, 3.6)).join(''),
  bee: shape('M66 54 Q38 34 50 14 Q68 4 78 22 Q82 38 76 54 Q82 24 102 16 Q122 20 114 40 Q104 54 88 58') + shape('M12 86 Q18 52 66 52 Q122 54 126 88 Q120 122 66 122 Q18 120 12 86Z')
    + black('M54 53 Q46 86 54 121 L70 122 Q62 86 70 53Z M88 56 Q82 86 88 119 L104 114 Q100 86 104 62Z') + dot(30, 80, 4.6) + line('M24 94 Q32 101 40 95') + line('M26 60 Q18 46 6 46 M36 56 Q32 42 22 36'),
  whale: shape('M10 82 Q14 46 58 46 Q92 48 104 76 Q110 84 114 70 Q98 60 100 44 Q114 44 120 56 Q124 42 136 42 Q136 62 124 72 Q124 122 70 124 Q12 124 10 82Z')
    + line('M12 94 Q40 108 76 96') + dot(38, 78, 4.6) + line('M56 36 Q56 22 44 20 M56 36 Q56 22 68 18 M56 36 L56 26') + line('M34 104 L34 118 M50 106 L50 122 M66 104 L66 122'),
  mushroom: shape('M50 74 Q50 104 42 124 Q70 136 98 124 Q90 104 90 74Z') + black('M10 76 Q12 14 70 12 Q128 14 130 76 Q70 88 10 76Z') + spot(44, 44, 10) + spot(84, 32, 8) + spot(104, 58, 9) + spot(70, 62, 7) + eyes(70, 98, 9, 3.8) + smile(70, 108, 6),
  sun: '<circle cx="70" cy="70" r="34" fill="#fff"/>' + eyes(70, 65, 13, 4.4) + smile(70, 77, 10) + line('M70 24 L70 6 M70 116 L70 134 M24 70 L6 70 M116 70 L134 70 M37 37 L24 24 M103 37 L116 24 M37 103 L24 116 M103 103 L116 116'),
  penguin: black('M70 8 Q34 10 34 48 Q18 78 24 110 Q40 130 70 130 Q100 130 116 110 Q122 78 106 48 Q106 10 70 8Z') + '<path d="M70 40 Q58 26 46 36 Q40 50 50 62 Q32 96 52 118 Q70 124 88 118 Q108 96 90 62 Q100 50 94 36 Q82 26 70 40Z" fill="#fff" stroke="none"/>'
    + eyes(70, 48, 12, 4) + shape('M62 58 L78 58 L70 69Z') + line('M44 131 L62 131 M78 131 L96 131'),
};
const tile = (x, y, letter) => `<rect x="${x}" y="${y}" width="52" height="52" fill="${letter ? '#000' : '#fff'}"/>`;
const flag = line('M24 58 L22 8') + black('M24 10 Q40 4 54 18 Q40 22 25 32Z') + line('M14 58 L34 58');
const mine = line('M32 8 L32 56 M8 32 L56 32 M15 15 L49 49 M49 15 L15 49') + dot(32, 32, 18) + spot(25, 29, 3.8) + spot(39, 29, 3.8) + '<path d="M25 41 Q32 35 39 41" stroke="#fff" stroke-width="2.6"/>';

/* name: [width, height, pen, wobble, art] */
const pics = {
  flag: [64, 64, 3.6, 2, flag],
  mine: [64, 64, 3.4, 2, mine],
  'pick-word': [210, 150, 3, 4, tile(20, 50) + tile(79, 46, 1) + tile(138, 50) + line('M36 90 L46 62 L56 90 M40 81 L52 81') + '<path d="M96 58 L96 86 M96 58 Q114 58 110 66 Q108 71 97 71 Q114 72 113 79 Q111 87 96 86" stroke="#fff"/>' + line('M176 66 Q160 58 156 76 Q158 94 176 86')],
  'pick-pairs': [210, 150, 3, 4, `<g transform="rotate(-9 60 75)"><rect x="18" y="24" width="82" height="104" fill="#ddd"/></g><g transform="rotate(7 140 75)"><rect x="104" y="22" width="86" height="106" fill="#fff"/><g transform="translate(112 40) scale(.5)" stroke-width="5">${cards.cat}</g></g>`],
  'pick-mines': [210, 150, 3, 4, `<g transform="translate(18 22) scale(1.75)" stroke-width="1.9">${mine}</g><g transform="translate(124 34) scale(1.5)" stroke-width="2.1">${flag}</g>`],
};
for (const name in cards) { pics['card-' + name] = [140, 140, 3.8, 4, cards[name]]; }

(async () => {
  const names = process.argv.slice(2);
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  for (const name of names.length ? names : Object.keys(pics)) {
    const [w, h, pen, wobble, art] = pics[name];
    await tab.setViewportSize({ width: w, height: h });
    await tab.setContent(`<body style="margin:0"><svg width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="${pen}" stroke-linecap="round" stroke-linejoin="round" style="display:block">
      <filter id="w" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${wobble}" xChannelSelector="R" yChannelSelector="G"/></filter>
      <g filter="url(#w)">${art}</g></svg>`);
    await tab.screenshot({ path: path.join(out, name + '.png'), omitBackground: true });
  }
  await browser.close();
})();
