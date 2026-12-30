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

/* A magnifying glass over a letter. */
const lens = (glass, letter) => `<circle cx="18.5" cy="18.5" r="15.5" fill="${glass}" stroke-width="3.2"/><path d="M30 30 L41 41" stroke-width="3.8"/>
  <path d="M23.5 13 L23.5 25 M23.5 19 A5.3 5.7 0 1 0 23.5 19.4" stroke="${letter}" stroke-width="2.8"/>`;
const heart = (fill) => `<path d="M22 36.5 Q4 24 3.5 13.5 Q4 3.5 13 3.2 Q20 3.6 22.3 10.5 Q25 3.2 32 3.4 Q40.6 4.4 40.4 14 Q39 25 22 36.5Z" stroke-width="3.2"${fill}/>`;

const pics = {
  // Pigeon hurrying in with the paper.
  news: [200, 150, `<path d="M64 62 Q62 30 92 28 Q120 30 118 60 Q140 62 158 84 L192 78 L176 104 Q150 126 112 122 Q66 118 64 62Z"/>
  ${dot(84, 52, 4)}<path d="M65 54 Q48 56 40 66 Q54 72 66 68"/><path d="M98 78 Q104 108 146 98 Q130 92 128 78"/>
  <path d="M42 62 L12 56 L8 92 L44 100 L46 68"/><path d="M16 66 L36 70 M15 75 L36 79 M14 84 L30 87"/>
  <path d="M98 122 L88 142 L74 141 M120 122 L132 140 L120 145"/><path d="M92 28 Q90 16 80 14 M92 28 Q96 16 106 16"/><path d="M172 118 L190 120 M166 130 L182 136"/>`],
  // Light bulb for the settings page.
  settings: [170, 150, `<path d="M70 104 Q70 90 56 78 Q40 58 54 36 Q70 16 94 22 Q122 30 120 58 Q118 74 106 84 Q98 92 99 104Z"/>
  ${dot(76, 56)}${dot(98, 56)}<path d="M80 68 Q87 76 94 68"/><path d="M69 106 L101 105 L100 116 L70 117Z M72 119 L99 118 L96 128 L76 129Z M80 130 Q86 138 92 130"/>
  <path d="M30 58 L14 60 M38 28 L26 16 M86 8 L85 -4 M132 26 L144 14 M140 58 L157 57 M130 88 L143 98 M42 90 L29 99"/>`],
  // Little radio for the Wi-Fi page.
  wifi: [170, 150, `<path d="M36 72 Q84 64 134 70 Q142 100 135 134 Q84 141 37 135 Q29 102 36 72Z"/><path d="M86 67 Q84 52 86 40"/>${dot(86, 36, 4)}
  <path d="M70 46 Q62 34 71 22 M102 46 Q110 34 102 22 M57 54 Q42 34 58 12 M115 54 Q130 34 115 12"/>${dot(70, 96)}${dot(101, 96)}<path d="M76 110 Q86 120 96 109"/>
  <path d="M56 138 L55 148 L46 149 M114 138 L115 148 L124 148"/>`],
  // Small pictures that open the articles, in turn.
  'spot-0': [200, 150, `<path d="M100 96 Q62 76 14 88 L16 140 Q64 128 100 144 Q138 127 186 138 L186 87 Q138 76 100 96 L100 144"/>
  <path d="M30 102 Q56 97 84 107 M30 115 Q56 110 84 120"/><path d="M118 106 Q142 97 170 101 M118 119 Q142 110 170 114"/>
  <path d="M82 90 Q88 72 78 58 Q62 26 96 16 Q130 18 122 48 Q112 64 118 90" fill="#fff"/><path d="M80 63 Q98 71 115 62 M84 76 Q100 83 115 75"/>
  <path d="M77 40 Q76 30 87 30 Q98 31 97 41 Q95 50 86 50 Q77 49 77 40Z"/><path d="M103 41 Q103 30 113 31 Q123 32 122 42 Q120 51 111 50 Q103 49 103 41Z"/><path d="M97 40 L103 40"/>
  ${dot(87, 41, 3)}${dot(112, 41, 3)}<path d="M94 55 Q100 60 106 55"/><path d="M88 18 Q82 4 72 8 M106 18 Q112 3 122 8"/>`],
  'spot-1': [153, 150, `<g stroke-width="3.6" transform="scale(0.78) translate(-238 -130)"><g>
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
  </g></g>`],
  // Snail with a book on its back.
  'spot-2': [200, 150, `<path d="M14 132 Q60 140 150 134 Q184 130 180 104 Q178 84 168 74"/><path d="M14 132 Q34 116 52 118"/><path d="M168 74 Q150 78 150 96 Q150 112 138 118"/>
  <path d="M50 118 Q34 84 62 64 Q100 46 126 76 Q144 104 128 120"/><path d="M92 118 Q64 112 68 90 Q76 72 98 78 Q114 88 104 102 Q92 110 86 98 Q88 90 95 92"/>
  <path d="M168 74 Q166 58 158 50 M172 76 Q178 60 186 54"/><circle cx="157" cy="47" r="3.6" fill="#000" stroke="none"/><circle cx="188" cy="51" r="3.6" fill="#000" stroke="none"/><path d="M160 100 Q166 106 173 101"/>
  <path d="M60 60 L54 38 L112 24 L120 48 M54 38 L62 28 L114 16 L112 24"/><path d="M66 44 L100 36"/>`],
  'spot-3': [109, 157, `<g stroke-width="5.0" transform="scale(0.56) translate(-20 -42)"><g>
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
  </g></g>`],
  // Potted plant with a face.
  'spot-4': [130, 160, `<path d="M34 92 L96 91 L88 148 L43 149Z"/><path d="M28 78 L102 77 L101 92 L29 93Z"/><circle cx="54" cy="112" r="3.4" fill="#000" stroke="none"/><circle cx="77" cy="112" r="3.4" fill="#000" stroke="none"/><path d="M58 125 Q66 133 74 124"/>
  <path d="M65 77 Q64 46 66 22"/><path d="M66 24 Q46 20 48 2 Q66 4 66 24Z"/><path d="M66 38 Q86 38 92 20 Q70 18 66 38Z"/><path d="M65 58 Q42 60 30 40 Q56 34 65 58Z"/><path d="M65 66 Q88 70 104 52 Q80 44 65 66Z"/>`],
  'spot-5': [120, 155, `<g stroke-width="5.0" transform="scale(0.56) translate(-462 -46)"><g>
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
  </g></g>`],
  // Fish in a bowl.
  'spot-6': [160, 150, `<path d="M48 22 Q80 16 112 21"/><path d="M48 22 Q50 32 42 38 Q8 62 20 102 Q32 134 62 138 L100 138 Q134 132 142 100 Q148 60 118 38 Q110 32 112 21"/><path d="M20 62 Q36 54 50 62 Q66 70 82 62 Q98 54 114 62 Q128 68 140 60"/>
  <path d="M46 96 Q62 76 88 86 Q98 90 102 96 Q92 112 72 112 Q54 110 46 96Z"/><path d="M102 96 L120 84 Q116 98 121 110 L102 96"/><circle cx="62" cy="93" r="3.2" fill="#000" stroke="none"/><path d="M80 88 Q74 97 80 107"/><path d="M34 82 Q31 78 35 76 M38 72 Q36 68 40 67"/>`],
  think: [160, 190, egg(dot(66, 88) + dot(97, 86) + nose + `<path d="M72 119 L91 117"/><path d="M59 78 L71 76 M91 73 L103 76"/>`,
    `<path d="M39 118 Q20 126 27 143"/><path d="M122 116 Q146 134 128 144 Q112 142 104 128"/>`)],
  happy: [160, 190, egg(`<path d="M59 90 Q65 80 72 90 M90 89 Q96 79 103 89"/>` + nose + `<path d="M64 114 Q80 138 98 113Z"/>`,
    `<path d="M39 104 Q16 92 18 68 M18 68 L10 62 M18 68 L22 59"/><path d="M122 104 Q146 92 143 68 M143 68 L137 60 M143 68 L151 61"/>`)],
  sad: [160, 190, egg(dot(66, 92) + dot(96, 92) + nose + `<path d="M68 126 Q80 114 94 125"/><path d="M57 82 L70 77 M91 77 L104 82"/>`,
    `<path d="M38 116 Q24 132 27 154"/><path d="M122 116 Q137 132 134 154"/>`)],
  end: [100, 106, cup],
  // Buttons, drawn without the wobble.
  renew: [38, 38, '<path d="M31.5 12 A14.5 14.5 0 1 0 33.5 20" stroke-width="3.2"/><path d="M32.5 3.5 L32.5 13 L23 13" stroke-width="3.2"/>', true],
  back: [24, 40, '<path d="M20 4 L4 20 L20 36" stroke-width="3.6"/>', true],
  heart: [44, 40, heart(''), true],
  'heart-full': [44, 40, heart(' fill="#000"'), true],
  share: [40, 44, '<path d="M13 16.5 L6 17 L5.5 40 L34.5 40.5 L34 17 L27 16.5" stroke-width="3.2"/><path d="M20 29 L20 3.5 M11.5 11.5 L20 3 L28.5 11.5" stroke-width="3.2"/>', true],
  sent: [40, 44, '<path d="M5 23.5 L15.5 34 L35.5 10" stroke-width="3.4"/>', true],
  look: [44, 44, lens('none', '#000'), true],
  'look-on': [44, 44, lens('#000', '#fff'), true],
  dots: [10, 38, dot(5, 5, 3.6) + dot(5, 19, 3.6) + dot(5, 33, 3.6), true],
};

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  for (const [name, [w, h, art, plain]] of Object.entries(pics)) {
    await tab.setViewportSize({ width: w, height: h });
    await tab.setContent(`<body style="margin:0"><svg width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">
      <filter id="w" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>
      <g ${plain ? '' : 'filter="url(#w)"'}>${art}</g></svg>`);
    await tab.screenshot({ path: path.join(out, name + '.png') });
  }
  await browser.close();
})();
