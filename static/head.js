/* ES5 only. Runs before anything is drawn: e-ink shows a ghost of the old layout if sizes change later.
   The text size is chosen in the settings and kept on the device. */
(function () {
  var STEPS = [31, 28, 25, 22], NAMES = ['Small', 'Medium', 'Large', 'Extra large'], step; /* screen width divided by text size */
  function size() { return Math.max(14, Math.round((window.innerWidth || 758) / STEPS[step])); }
  try { step = STEPS.indexOf(+localStorage.text); } catch (e) { step = -1; }
  if (step < 0) { step = 1; }
  window.LINE = Math.round(size() * 1.4);
  document.write('<style>body{font-size:' + size() + 'px;line-height:' + window.LINE + 'px}</style>');
  document.documentElement.className = location.protocol === 'file:' ? 'js offline' : 'js';
  window.textSize = function () { return NAMES[step]; };
  /* One step smaller or larger. False when there is none. */
  window.stepText = function (by) {
    if (!STEPS[step + by]) { return false; }
    step += by;
    try { localStorage.text = STEPS[step]; } catch (e) { /* it lasts until the page is loaded again */ }
    window.LINE = Math.round(size() * 1.4);
    document.body.style.fontSize = size() + 'px';
    document.body.style.lineHeight = window.LINE + 'px';
    return true;
  };
}());
