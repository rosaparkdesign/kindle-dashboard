/* ES5 only. The settings page. window.DEVICE does the work on the Kindle; without it, nothing of this shows.
   DEVICE.can lists what works, and rows for anything else are left out. */
(function () {
  var MOST = 24, state = {}, changes = 0, joining = 0, sure, device = window.DEVICE;
  function el(id) { return document.getElementById(id); }
  function say(name, text) {
    var place = el('set-' + name).getElementsByTagName('span')[0];
    if (place.innerHTML !== text) { place.innerHTML = ''; place.appendChild(document.createTextNode(text)); }
  }
  function can(name) {
    if ((name === 'sleep' || name === 'phone') && !window.SAVED) { return false; } /* the scripts for these are not on this Kindle yet */
    if (name === 'text') { return true; } /* needs nothing from the Kindle */
    for (var i = 0; device && i < device.can.length; i++) { if (device.can[i] === name) { return true; } }
    return false;
  }
  function rows() {
    var all = [], node;
    for (node = el('settings').firstChild; node; node = node.nextSibling) { if (/^set/.test(node.className)) { all.push(node); } }
    return all;
  }
  function draw() {
    say('airplane', state.airplane === undefined ? '' : state.airplane ? 'On' : 'Off');
    say('wifi', state.wifi === undefined ? '' : state.wifi || (state.airplane ? 'Off' : new Date().getTime() < joining ? 'Connecting' : 'Not connected'));
    say('light', state.light === undefined ? '' : String(state.light));
    say('sleep', state.sleep === undefined ? '' : state.sleep === 'art' && savedArt() ? 'Saved art' : 'Drawings');
    say('battery', state.battery === undefined ? '' : state.battery + '%');
  }
  /* An answer can take seconds. If something was tapped meanwhile, it describes the past, so drop it. */
  function read() {
    var asked = changes, heard = false, i;
    device.read(function (now) { heard = true; if (asked === changes) { state = now; draw(); } });
    /* Taps do nothing until the Kindle has said how things stand, so say so if it never does. */
    setTimeout(function () {
      if (heard || state.airplane !== undefined) { return; }
      for (i = 0; i < 3; i++) { say(['airplane', 'wifi', 'battery'][i], 'No answer'); }
      say('light', '?');
    }, 8000);
  }
  window.showSettings = function () {
    if (!device) { return; }
    sure = false;
    say('text', textSize());
    say('restart', '');
    say('refresh', '');
    read();
  };
  window.airplaneOn = function () { return !!state.airplane; };
  window.fitSettings = function (height) {
    var all = rows(), shown = 0, i, tall;
    for (i = 0; i < all.length; i++) { if (all[i].style.display !== 'none') { shown++; } }
    tall = Math.min(110, Math.floor((height - el('settings').firstChild.offsetHeight) / shown));
    for (i = 0; i < all.length; i++) { all[i].style.height = all[i].style.lineHeight = tall + 'px'; }
  };
  window.setting = function (name) {
    if (name !== 'restart') { sure = false; say('restart', ''); }
    if (name === 'airplane') {
      if (state.airplane === undefined) { return false; } /* not known yet, so there is nothing to turn around */
      changes++;
      state.airplane = !state.airplane;
      state.wifi = '';
      joining = state.airplane ? 0 : new Date().getTime() + 18000; /* Wi-Fi takes up to 20 seconds to come back */
      draw();
      device.airplane(state.airplane);
      setTimeout(read, 4000);
      if (!state.airplane) { setTimeout(read, 12000); setTimeout(read, 20000); }
    } else if (name === 'sleep') {
      if (state.sleep === undefined) { return false; }
      if (!savedArt()) { say('sleep', 'Save some art first'); return false; }
      changes++;
      state.sleep = state.sleep === 'art' ? 'drawings' : 'art';
      draw();
      device.sleep(state.sleep);
    } else if (name === 'phone') { return go('phone');
    } else if (name === 'refresh') {
      if (state.airplane) { say('refresh', 'Needs Wi-Fi'); return false; }
      say('refresh', 'Started');
      device.refresh();
    } else if (name === 'restart') {
      if (sure) { say('restart', 'Restarting'); device.restart(); } else { sure = true; say('restart', 'Tap again'); }
    } else if (name === 'wifi' && can('networks')) { return go('networks'); }
    return false;
  };
  window.setLight = function (by) {
    var level = Math.max(0, Math.min(MOST, (state.light || 0) + by * 2));
    if (state.light === undefined || level === state.light) { return false; }
    changes++;
    state.light = level;
    draw();
    device.light(level);
    return false;
  };
  window.setText = function (by) {
    if (stepText(by)) { say('text', textSize()); resized(); }
    return false;
  };
  (function () {
    var all = rows(), i;
    for (i = 0; i < all.length; i++) { if (!can(all[i].id.slice(4))) { all[i].style.display = 'none'; } }
    if (device && device.can.length) { el('gear').className = 'on'; }
  }());
}());
