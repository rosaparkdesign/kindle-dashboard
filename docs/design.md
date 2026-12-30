# Design

Choices already made, mostly by trying them on the Kindle. Changing one is fine when both people agree.

## The feel

- It should feel like the owners' own device. No Kindle screens where we can avoid them: settings, Wi-Fi and the bookshelf are our own pages. The reading screen, system pop-ups and startup logo stay Amazon's.
- Calm: lots of white, few choices, nothing that explains itself at length.
- Hand-drawn: thin pen lines and small, friendly, original characters. Pixel art was considered and not chosen. Solemn news stories get no drawing.
- Familjen Grotesk everywhere, with one exception: the body text of stories, articles and poems is Newsreader, a serif like print. Titles, dates, captions, art works and the News grid stay in Familjen Grotesk; a serif was tried there and removed.

## Plain controls

- The bottom bar is text only: Inspo, News, Games, Books. The current tab is black, the others grey. No boxes, fills or icons.
- No arrows, page numbers, previews of the next article or separator lines. Two exceptions: thin lines between stories on the News page, and a back chevron on pages opened from another page.
- Every screen has 44 px of room at the top.

## Pages

- **Home:** a greeting for the time of day, one fact and one drawing, centred. A tap brings a new fact. Three dots at the top right open the settings.
- **News:** a strict, filled newspaper grid with the date as its title, photos where available, and a refresh button. One screen, seven stories, one per topic. Each opens the **full article**, never a summary.
- **Photos in stories:** full width and grey, at most 540 px tall, with a small caption that keeps the photographer's name. News puts the front page's photo first, unless the story has it already. A photo that isn't there leaves no gap. No ads, and no appeals for gifts or newsletters: `BUTTONS` in `static/private.js` lists the ones to leave out.
- **Inspo:** a stream that never ends. Of every 14 pieces, six are art or design, four poems and four articles, never two articles or two poems together. Nothing comes back until everything of its kind has been seen. It opens on the piece last reached. A poem has the word "Poem" at the top left, then title, poet and dates; a line that has to wrap is indented, and two poems never follow each other. The source sits at the top left, above the title. A work shows its picture in the middle, then title, maker, year, place and why it matters.
- **Beside the source, in Inspo:** a heart at the top right keeps the piece, a second tap lets it go. A work also has a share icon, which sends it to the phone and turns into a tick. Only icons here: the owner found words in this row too much, so there are none unless sending failed. The row stays on every page of an article.
- **Saved:** opens from the heart beside the three dots on the home page. A wall of squares, three in a row, newest first: art as its picture, poems and articles as their title. A saved piece is a full copy, so it opens without Wi-Fi. Emptying the heart there takes effect on leaving, so a slip can be undone.
- **Your phone** (in the settings): how to get links on a phone, with a test. The first tap on the share icon leads there.
- **Games:** five-letter word, memory pairs, Minesweeper. An unfinished game is kept; a finished one gives way to a new one. The button for another word is called "Another". Never show the words "practice word".
- **Settings:** each row shows its present value on the right. Text size has four steps, from Small to Extra large; it changes every page except the News grid, and is remembered.
- **Sleep:** eight drawings, `static/sleep-0.png` to `sleep-7.png`. The settings can change them for saved art: up to eight works, whole, on white, the newest always among them and the others by turns from day to day.

- **Looking up a word:** two quick taps on a word open its meaning in a box over the text, which any tap closes. The magnifying glass at the top right does the same with one tap: it turns black, and the next tap chooses the word. It can go once two taps are known to work on the Kindle. A single tap on a word waits 0.4 seconds for a second one before it turns the page; a tap beside the words doesn't. It works in News stories and everything in Inspo, without Wi-Fi.
- **Poets:** the underlined name under a poem's title opens a page about the poet: a portrait if we have one, where and when they lived, and three short paragraphs.

## Gestures

- A tap on the top 72 px goes home from anywhere, so put nothing else to tap there. Only the back chevron, the three dots and the heart beside them, a piece's magnifying glass, share icon and heart, and News's refresh button are exceptions.
- In an article, tap the right side to turn the page and the left side to go back.
- In Inspo, swipe up or tap the bottom quarter for the next piece.
- Kindle apps get no touch or drag events. Swipes arrive through `kindle.gestures.onswipe`, which `kindle/daily/config.xml` turns on.
- Long press isn't known to work, which is why Minesweeper has a Dig / Flag switch.

## Limits of the screen

- 758x1024, greyscale, slow e-ink. It must also fit 758x905.
- Avoid animation and needless redraws: they flicker.
- Tap targets should be about 10 mm (86 px) or more.
- Sleep pictures must be exactly 758x1024, 8-bit grey, with no transparency.
- Drawings come from `art/*.js`. Edit those and run them, for example `node art/ink.js`. Don't edit the PNG files by hand.

## The simulator

Keep it bare: the Kindle's screen, centred, and only the controls it needs. No drawing of the device and no explanations.
