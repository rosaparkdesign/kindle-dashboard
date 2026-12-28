/* ES5 only. Runs before anything is drawn: e-ink shows a ghost of the old layout if sizes change later. */
(function () {
  var size = Math.max(14, Math.round((window.innerWidth || 758) / 28));
  window.LINE = Math.round(size * 1.4);
  document.write('<style>body{font-size:' + size + 'px;line-height:' + window.LINE + 'px}</style>');
  document.documentElement.className = location.protocol === 'file:' ? 'js offline' : 'js';
}());
