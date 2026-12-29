/* ES5 only. What the settings page can do on a real Kindle. Its Pillow service may read and change settings, so
   small pieces of code are sent there, as the Kindle's own menus do. kindle/daily/watch.sh does the rest. */
(function () {
  var ME = 'com.dailypage.kindle', asked = 0;
  if (window.DEVICE || !window.kindle || !window.kindle.messaging || location.protocol !== 'file:') { return; }

  function pillow(code) {
    try {
      window.kindle.messaging.sendMessage('com.lab126.pillow', 'interrogatePillow', { pillowId: 'default_status_bar', 'function': code });
    } catch (e) { /* the page then shows the old state again */ }
  }
  function tell(what) { pillow("nativeBridge.sendLipcEvent('com.lab126.pillow','dailyPage','" + what + "');"); }
  function open(app) {
    try { window.kindle.appmgr.start(app); } catch (e) { /* try the other way */ }
    pillow("nativeBridge.setLipcProperty('com.lab126.appmgrd','start','app://" + app + "');");
  }
  function clean(raw) {
    var out = {};
    if (raw.wireless === 0 || raw.wireless === 1) { out.airplane = raw.wireless === 0; }
    if (typeof raw.wifi === 'string') { out.wifi = raw.wifi; }
    if (raw.light >= 0) { out.light = Math.min(24, raw.light); }
    if (raw.battery >= 0) { out.battery = raw.battery; }
    return out;
  }
  function read(done) {
    var key = 'dailyState' + (asked += 1), over = false;
    function answer(raw) {
      if (over) { return; }
      try { raw = clean(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch (e) { return; }
      over = true;
      done(raw);
    }
    try { window.kindle.messaging.receiveMessage(key, function (name, value) { answer(value); }); } catch (e) { /* see below */ }
    pillow("(function(){var o={},n;" +
      "try{o.wireless=nativeBridge.getIntLipcProperty('com.lab126.cmd','wirelessEnable');}catch(e){}" +
      "try{o.light=nativeBridge.getIntLipcProperty('com.lab126.powerd','flIntensity');}catch(e){}" +
      "try{o.battery=nativeBridge.getIntLipcProperty('com.lab126.powerd','battLevel');}catch(e){}" +
      "try{n=nativeBridge.accessHasharrayProperty('com.lab126.wifid','currentEssid');if(n&&n.length){n=n[0];}" +
      "o.wifi=n&&n.essid&&n.connected==='yes'?String(n.essid):'';}catch(e){}" +
      "nativeBridge.setLipcProperty('" + ME + "','" + key + "',JSON.stringify(o));}());");
    /* If no answer comes back, have watch.sh write one to a file. */
    setTimeout(function () {
      if (over) { return; }
      tell('state');
      window.gotState = answer;
      setTimeout(function () {
        var script = document.createElement('script');
        script.src = 'state.js?' + new Date().getTime();
        document.body.appendChild(script);
      }, 1500);
    }, 1200);
  }
  window.DEVICE = {
    can: ['airplane', 'wifi', 'light', 'battery', 'refresh', 'browser', 'settings', 'restart'],
    read: read,
    airplane: function (on) { pillow("nativeBridge.setIntLipcProperty('com.lab126.cmd','wirelessEnable'," + (on ? 0 : 1) + ");"); },
    light: function (level) { pillow("nativeBridge.setIntLipcProperty('com.lab126.powerd','flIntensity'," + Math.max(0, Math.min(24, Math.round(level))) + ");"); },
    refresh: function () { tell('refresh'); },
    restart: function () { tell('restart'); },
    /* Wi-Fi networks are chosen inside the Kindle's own settings. */
    open: function (name) { open(name === 'browser' ? 'com.lab126.browser' : 'com.lab126.booklet.settings'); }
  };
}());
