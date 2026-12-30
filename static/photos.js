/* ES5 only. Photos inside stories. private.js leaves an empty block where each belongs. The files arrive after the text,
   so a photo is looked for only when its story is opened, and its block, caption included, shows only once it is there. */
(function () {
  var TALLEST = 540, SMALLEST = 200, shown;
  function blocks(doc) { return doc.querySelectorAll('.photo'); }
  /* Let go of the pictures of a story that was left: a few large ones can fill the Kindle's memory. Their room stays. */
  function drop(doc) {
    var all = blocks(doc), i, frame;
    for (i = 0; i < all.length; i++) { frame = all[i].firstChild; if (frame.firstChild) { frame.removeChild(frame.firstChild); } }
  }
  function look(block, done) {
    var picture = new Image(), over = false;
    function end(good) {
      if (over) { return; }
      over = true;
      done({ block: block, picture: picture, good: good && picture.naturalWidth >= SMALLEST });
    }
    picture.onload = function () { end(true); };
    picture.onerror = function () { end(false); };
    picture.src = block.getAttribute('data-file') + '?' + new Date().getTime(); /* it may have been missing a moment ago */
  }
  function hang(doc, found) {
    var changed = false, i, one, frame, wide, scale, tall;
    for (i = 0; i < found.length; i++) {
      one = found[i];
      frame = one.block.firstChild;
      if (!one.good) {
        if (one.block.style.display === 'block') { one.block.style.display = 'none'; changed = true; }
        continue;
      }
      wide = doc.offsetWidth;
      scale = Math.min(wide / one.picture.naturalWidth, TALLEST / one.picture.naturalHeight, 1.4);
      tall = Math.round(one.picture.naturalHeight * scale);
      one.picture.style.width = Math.round(one.picture.naturalWidth * scale) + 'px';
      one.picture.style.height = tall + 'px';
      if (one.block.style.display !== 'block' || frame.offsetHeight !== tall) { changed = true; }
      frame.style.height = tall + 'px';
      one.block.style.display = 'block';
      frame.innerHTML = '';
      frame.appendChild(one.picture);
    }
    return changed;
  }
  /* All of a story's photos appear at once, so that the page is laid out again only once. */
  window.showPhotos = function (doc) {
    var all = blocks(doc), found = [], i;
    if (shown && shown !== doc) { drop(shown); }
    shown = all.length ? doc : undefined;
    function got(one) {
      found.push(one);
      if (found.length === all.length && shown === doc) { settle(function () { return hang(doc, found); }); }
    }
    for (i = 0; i < all.length; i++) { look(all[i], got); }
  };
}());
