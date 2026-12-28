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
  // Bear with the paper, cat asleep on books, tall bird stacking letters.
  scene: [690, 330, `
  <path d="M6 318 Q180 314 350 318 T684 316"/>
  <g>
    <path d="M62 317 Q20 300 30 236 Q38 182 76 160"/>
    <path d="M76 160 Q56 142 60 108 Q66 58 122 58 Q182 60 184 112 Q184 146 164 162"/>
    <path d="M70 78 Q48 74 54 52 Q66 34 88 62"/><path d="M160 66 Q172 38 190 50 Q202 68 178 84"/>
    ${dot(103, 105, 4.5)}${dot(143, 105, 4.5)}
    <path d="M108 128 Q109 116 124 116 Q139 117 138 128 Q134 141 123 141 Q110 140 108 128Z"/><path d="M116 122 Q124 120 131 122 Q128 131 123 131 Q118 130 116 122Z" fill="#000"/>
    <path d="M84 98 Q82 86 100 86 Q121 86 119 104 Q117 121 101 121 Q85 119 84 98Z"/><path d="M128 104 Q126 87 144 86 Q163 87 162 104 Q160 120 145 121 Q130 120 128 104Z"/><path d="M119 101 Q124 97 128 101"/>
    <path d="M52 178 L122 192 L196 176 L200 276 L124 292 L46 278Z" fill="#fff"/>
    <path d="M122 192 L124 292"/>
    <path d="M64 196 L110 204 M64 208 L110 216"/><path d="M64 224 L86 228 L86 256 L64 252Z"/><path d="M95 230 L111 233 M95 241 L111 244 M95 252 L111 255 M64 265 L111 273"/>
    <path d="M136 205 L186 195 M136 219 L186 209 M136 231 L186 221 M136 243 L170 236"/><path d="M136 256 L186 246 L186 264 L136 274Z"/>
    <path d="M40 222 Q38 206 53 208 Q63 212 60 224 Q56 236 46 233" fill="#fff"/><path d="M205 222 Q208 206 193 207 Q184 211 187 223 Q191 234 201 232" fill="#fff"/>
    <path d="M205 222 Q216 266 204 292"/>
    <path d="M62 317 Q54 290 80 290 Q104 292 104 317"/><path d="M146 317 Q146 290 170 290 Q196 292 190 317"/><path d="M74 303 Q80 298 87 303 M162 303 Q168 298 175 303"/>
  </g>
  <g>
    <path d="M270 316 L271 292 L402 291 Q394 303 403 316"/><path d="M281 304 L390 303"/>
    <path d="M284 291 Q292 280 283 268 L414 266 L413 290"/><path d="M296 279 L404 278"/>
    <path d="M264 267 L265 244 L392 243 Q384 254 393 266"/><path d="M276 255 L380 254"/>
    <path d="M276 243 Q262 206 296 192 Q340 176 372 200 Q392 220 384 243"/>
    <path d="M276 243 Q258 236 260 212 L258 190 L272 200 Q282 196 292 200 L306 190 L305 214 Q306 236 288 243" fill="#fff"/>
    <path d="M267 217 Q271 222 276 217 M288 217 Q292 222 297 217"/><path d="M279 224 L285 224 L282 228Z" fill="#000"/><path d="M282 228 L282 232"/>
    <path d="M266 226 L250 224 M266 230 L251 234 M299 226 L315 223 M299 230 L314 234"/>
    <path d="M384 240 Q416 246 420 224 Q421 208 408 210"/>
    <path d="M330 187 L333 202 M344 188 L346 203 M358 192 L357 206"/>
    <path d="M318 168 L334 168 L318 182 L334 182"/><path d="M344 144 L364 144 L345 162 L365 162"/>
  </g>
  <g>
    <path d="M468 316 L469 272 L513 271 L513 316"/><path d="M482 308 L491 281 L500 308 M485 299 L497 299"/>
    <path d="M518 316 L518 272 L562 272 L563 316"/><path d="M533 308 L533 281 Q549 280 547 288 Q546 294 534 294 Q551 294 550 301 Q549 309 533 308"/>
    <path d="M492 270 L494 227 L537 228 L537 270"/><path d="M526 242 Q519 234 509 240 Q502 250 509 259 Q518 266 527 257"/>
    <path d="M600 214 Q577 226 582 252 Q592 278 624 274 Q652 268 672 236 Q644 238 632 220 L630 116"/>
    <path d="M600 214 Q606 190 603 118"/>
    <path d="M603 118 Q596 86 620 82 Q644 84 638 112 Q636 118 630 122"/>
    ${dot(616, 101, 4)}
    <path d="M600 98 Q574 100 558 116 Q582 122 603 113"/>
    <path d="M594 85 Q620 72 648 84"/><path d="M604 80 Q602 52 622 51 Q641 53 638 79"/><path d="M604 70 Q620 64 639 70"/>
    <path d="M611 236 Q618 258 646 252"/>
    <path d="M607 275 L606 315 M606 315 L592 317 M606 313 L616 317"/><path d="M626 274 L630 315 M630 315 L617 317 M630 313 L642 317"/>
    <path d="M541 120 L547 162 L505 168 L499 126Z" fill="#fff"/><path d="M514 134 L517 157 Q534 156 531 143 Q527 131 514 134Z"/>
    <path d="M559 117 L543 127"/>
  </g>`],
  // Pigeon hurrying in with the paper.
  news: [200, 150, `<path d="M64 62 Q62 30 92 28 Q120 30 118 60 Q140 62 158 84 L192 78 L176 104 Q150 126 112 122 Q66 118 64 62Z"/>
  ${dot(84, 52, 4)}<path d="M65 54 Q48 56 40 66 Q54 72 66 68"/><path d="M98 78 Q104 108 146 98 Q130 92 128 78"/>
  <path d="M42 62 L12 56 L8 92 L44 100 L46 68"/><path d="M16 66 L36 70 M15 75 L36 79 M14 84 L30 87"/>
  <path d="M98 122 L88 142 L74 141 M120 122 L132 140 L120 145"/><path d="M92 28 Q90 16 80 14 M92 28 Q96 16 106 16"/><path d="M172 118 L190 120 M166 130 L182 136"/>`],
  // Bookworm.
  reads: [200, 150, `<path d="M100 96 Q62 76 14 88 L16 140 Q64 128 100 144 Q138 127 186 138 L186 87 Q138 76 100 96 L100 144"/>
  <path d="M30 102 Q56 97 84 107 M30 115 Q56 110 84 120"/><path d="M118 106 Q142 97 170 101 M118 119 Q142 110 170 114"/>
  <path d="M82 90 Q88 72 78 58 Q62 26 96 16 Q130 18 122 48 Q112 64 118 90" fill="#fff"/><path d="M80 63 Q98 71 115 62 M84 76 Q100 83 115 75"/>
  <path d="M77 40 Q76 30 87 30 Q98 31 97 41 Q95 50 86 50 Q77 49 77 40Z"/><path d="M103 41 Q103 30 113 31 Q123 32 122 42 Q120 51 111 50 Q103 49 103 41Z"/><path d="M97 40 L103 40"/>
  ${dot(87, 41, 3)}${dot(112, 41, 3)}<path d="M94 55 Q100 60 106 55"/><path d="M88 18 Q82 4 72 8 M106 18 Q112 3 122 8"/>`],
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
  prev: [44, 44, `<path d="M28 8 Q18 16 13 22 Q20 30 29 36"/>`],
  next: [44, 44, `<path d="M16 8 Q26 16 31 22 Q24 30 15 36"/>`],
  // Wordmark, one pen line per letter group.
  logo: [330, 84, `<path d="M36 34 Q14 28 12 46 Q14 62 28 56 Q38 48 38 10 Q36 44 44 56 Q50 60 56 52"/>
  <path d="M84 36 Q62 30 60 46 Q62 60 74 56 Q84 50 85 36 Q83 54 91 57 Q98 57 102 48 L105 36 Q102 54 109 57 Q118 56 124 34 Q130 6 122 8 Q114 14 118 46 Q121 60 132 54 L139 36 Q138 54 148 54 Q157 50 160 36 Q160 66 149 76 Q138 80 140 70 Q148 58 170 52"/>${dot(106, 22, 2.8)}
  <path d="M192 36 Q194 56 190 78 M193 44 Q204 28 214 38 Q220 54 206 58 Q196 58 193 50"/>
  <path d="M248 37 Q228 30 225 46 Q227 60 238 56 Q248 50 249 37 Q247 54 256 56 Q263 54 268 46"/>
  <path d="M291 37 Q272 30 269 45 Q271 58 282 55 Q291 50 292 37 Q293 66 283 76 Q271 80 272 69 Q280 58 298 50 Q318 42 312 34 Q300 32 299 46 Q302 62 322 52"/>`],
};

// Nav icons, in black and in white for the tab you are on.
const icons = {
  news: `<path d="M5 7 L30 6 L30 34 L6 34Z"/><path d="M30 14 L36 14 L36 31 Q34 35 30 34"/><path d="M11 13 L24 13 M11 20 L16 20 L16 27 L11 27Z M21 20 L25 20 M21 27 L25 27"/>`,
  reads: `<path d="M20 11 Q12 5 3 8 L3 32 Q12 29 20 35 Q28 29 37 32 L37 8 Q28 5 20 11 L20 34"/><path d="M8 15 L14 16 M8 22 L14 23 M26 16 L32 15 M26 23 L32 22"/>`,
  word: `<path d="M6 6 L34 5 L35 34 L6 35Z"/><path d="M14 28 L20 12 L26 28 M16 23 L24 23"/>`,
  books: `<path d="M5 35 L5 9 L13 9 L13 35Z M13 35 L13 5 L21 5 L21 35Z"/><path d="M23 11 L30 8 L37 33 L30 35Z M5 28 L13 28 M13 12 L21 12"/>`,
};
for (const [name, art] of Object.entries(icons)) {
  pics['nav-' + name] = [40, 40, art];
  pics['nav-' + name + '-on'] = [40, 40, `<g stroke="#fff">${art}</g>`];
}

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  for (const [name, [w, h, art]] of Object.entries(pics)) {
    await tab.setViewportSize({ width: w, height: h });
    const thick = name === 'scene' ? 2.7 : name === 'logo' ? 3.4 : 2.8;
    await tab.setContent(`<body style="margin:0;background:${name.startsWith('nav') ? 'none' : '#fff'}"><svg width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="${thick}" stroke-linecap="round" stroke-linejoin="round" style="display:block">
      <filter id="w" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${name === 'logo' ? 2.5 : name.startsWith('nav') ? 2 : 4.5}" xChannelSelector="R" yChannelSelector="G"/></filter>
      <g filter="url(#w)">${art}</g></svg>`);
    await tab.screenshot({ path: path.join(out, name + '.png'), omitBackground: name.startsWith('nav') });
  }
  await browser.close();
})();
