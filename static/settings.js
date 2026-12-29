/* ES5 only. The settings page. window.DEVICE does the work on the Kindle; without it, nothing of this shows.
   DEVICE.can lists what works, and rows for anything else are left out. */
(function () {
  var MOST = 24, state = {}, sure, device = window.DEVICE;
  function el(id) { return document.getElementById(id); }
  function say(name, text) {
    var place = el('set-' + name).getElementsByTagName('span')[0];
    if (place.innerHTML !== text) { place.innerHTML = ''; place.appendChild(document.createTextNode(text)); }
  }
  function can(name) {
    for (var i = 0; device && i < device.can.length; i++) { if (device.can[i] === name) { return true; } }
    return false;
  }
  function rows() {
    var all = [], node;
    for (node = el('settings').firstChild; node; node = node.nextSibling) { if (node.className === 'set') { all.push(node); } }
    return all;
  }
  function draw() {
    say('airplane', state.airplane === undefined ? '' : state.airplane ? 'On' : 'Off');
    say('wifi', state.wifi === undefined ? '' : state.wifi || (state.airplane ? 'Off' : 'Not connected'));
    say('light', state.light === undefined ? '' : String(state.light));
    say('battery', state.battery === undefined ? '' : state.battery + '%');
  }
  function read() { device.read(function (now) { state = now; draw(); }); }
  window.showSettings = function () {
    if (!device) { return; }
    sure = false;
    say('restart', '');
    say('refresh', '');
    read();
  };
  window.fitSettings = function (height) {
    var all = rows(), shown = 0, i, tall;
    for (i = 0; i < all.length; i++) { if (all[i].style.display !== 'none') { shown++; } }
    tall = Math.min(110, Math.floor((height - el('settings').firstChild.offsetHeight) / shown));
    for (i = 0; i < all.length; i++) { all[i].style.height = all[i].style.lineHeight = tall + 'px'; }
  };
  window.setting = function (name) {
    if (name !== 'restart') { sure = false; say('restart', ''); }
    if (name === 'airplane') {
      state.airplane = !state.airplane;
      if (state.airplane) { state.wifi = ''; } else { delete state.wifi; }
      draw();
      device.airplane(state.airplane);
      setTimeout(read, 4000); /* the Kindle needs a moment to change over */
    } else if (name === 'refresh') {
      if (state.airplane) { say('refresh', 'Needs Wi-Fi'); return false; }
      say('refresh', 'Started');
      device.refresh();
    } else if (name === 'restart') {
      if (sure) { say('restart', 'Restarting'); device.restart(); } else { sure = true; say('restart', 'Tap again'); }
    } else if (name !== 'battery') { device.open(name); }
    return false;
  };
  window.setLight = function (by) {
    var level = Math.max(0, Math.min(MOST, (state.light || 0) + by * 2));
    if (state.light === undefined || level === state.light) { return false; }
    state.light = level;
    draw();
    device.light(level);
    return false;
  };
  (function () {
    var all = rows(), i;
    for (i = 0; i < all.length; i++) { if (!can(all[i].id.slice(4))) { all[i].style.display = 'none'; } }
    if (device && device.can.length) { el('gear').className = 'on'; }
  }());
}());
