// Sound controls for a web build (Unity or Unreal): mute button, volume slider, and the keys M, - and =.
// The game's sound is sent through one volume control just before the speakers, so the engine needs no changes.
// Load it before the game starts. It mounts in an element with id="audio-controls" if the page has one, else in the top right corner.
(function () {
  'use strict';
  var KEY = 'fincrest-sound', saved = {}, gates = new WeakMap(), live = [], root, button, slider, text;
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* storage is blocked in this view */ }
  var volume = typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.8, muted = saved.muted === true;

  // ---- everything the game connects to the speakers goes through a volume control first
  var connect = AudioNode.prototype.connect, disconnect = AudioNode.prototype.disconnect;
  function level() { return muted ? 0 : volume * volume; }           // squared, so half way sounds about half as loud
  function gateFor(out) {
    var context = out.context, gate = gates.get(context);
    if (!gate) { gate = context.createGain(); gate.gain.value = level(); connect.call(gate, out); gates.set(context, gate); live.push(gate); }
    return gate;
  }
  function isSpeakers(node) { return node instanceof AudioDestinationNode && node.context instanceof AudioContext; }
  AudioNode.prototype.connect = function (to) {
    if (!isSpeakers(to)) return connect.apply(this, arguments);
    var args = Array.prototype.slice.call(arguments); args[0] = gateFor(to); connect.apply(this, args); return to;
  };
  AudioNode.prototype.disconnect = function (to) {
    if (!isSpeakers(to)) return disconnect.apply(this, arguments);
    var args = Array.prototype.slice.call(arguments); args[0] = gateFor(to); return disconnect.apply(this, args);
  };

  function apply() {
    live = live.filter(function (g) { return g.context.state !== 'closed'; });
    live.forEach(function (g) { g.gain.setTargetAtTime(level(), g.context.currentTime, 0.02); });   // a short fade, so it never clicks
    try { localStorage.setItem(KEY, JSON.stringify({ volume: volume, muted: muted })); } catch (e) { /* not remembered here */ }
    draw();
  }
  function draw() {
    if (!root) return;
    var off = muted || volume === 0, pct = Math.round(volume * 100);
    root.classList.toggle('off', off);
    button.setAttribute('aria-label', off ? 'Turn sound on' : 'Mute sound'); button.title = (off ? 'Turn sound on' : 'Mute sound') + ' (M)';
    slider.value = pct; slider.style.setProperty('--fill', pct + '%'); slider.setAttribute('aria-valuetext', off ? 'Muted' : pct + '%');
    text.textContent = off ? 'Muted' : pct + '%';
  }
  function toggle() { if (muted || volume === 0) { muted = false; if (volume === 0) volume = 0.5; } else muted = true; apply(); }
  function set(v) { volume = Math.min(1, Math.max(0, Math.round(v * 100) / 100)); muted = false; apply(); }

  // ---- keys. Taken here, before the game sees them, so the button always shows the real state
  function onKey(e) {
    if (root && root.contains(e.target)) { e.stopImmediatePropagation(); if (e.code !== 'KeyM') return; }   // arrow keys on the slider must not steer him
    if (e.ctrlKey || e.metaKey || e.altKey || !/^(KeyM|Minus|Equal|NumpadSubtract|NumpadAdd)$/.test(e.code)) return;
    e.stopImmediatePropagation(); e.preventDefault(); if (e.type !== 'keydown') return;
    if (e.code === 'KeyM') { if (!e.repeat) toggle(); } else set(volume + (/Minus|Subtract/.test(e.code) ? -0.05 : 0.05));
  }
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);

  function build() {
    var css = document.createElement('style');
    css.textContent =
      '.gc-audio{display:inline-flex;align-items:center;gap:8px;color:#e8efe6;font:500 13px "IBM Plex Sans","Segoe UI",system-ui,sans-serif}' +
      '.gc-audio.corner{position:fixed;bottom:16px;right:16px;z-index:4;padding:6px 12px 6px 6px;border-radius:8px;background:rgba(12,16,18,.72)}' +
      '.gc-audio .gc-mute{display:grid;place-items:center;width:36px;height:32px;padding:0;border:1px solid #2e3a42;border-radius:6px;background:#1c252b;color:inherit;cursor:pointer}' +
      '.gc-audio .gc-mute:hover{border-color:#c2c65a}.gc-audio .gc-mute:focus-visible,.gc-audio input:focus-visible{outline:2px solid #c2c65a;outline-offset:2px}' +
      '.gc-audio svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
      '.gc-audio .gc-x,.gc-audio.off .gc-w{display:none}.gc-audio.off .gc-x{display:inline}' +
      '.gc-audio input{-webkit-appearance:none;appearance:none;width:110px;height:20px;margin:0;background:none;cursor:pointer;border-radius:4px}' +
      '.gc-audio input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,#c2c65a var(--fill),#3a474f var(--fill))}' +
      '.gc-audio input::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#e8efe6}' +
      '.gc-audio input::-moz-range-track{height:4px;border-radius:2px;background:#3a474f}.gc-audio input::-moz-range-progress{height:4px;border-radius:2px;background:#c2c65a}' +
      '.gc-audio input::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:#e8efe6}' +
      '.gc-audio.off input{opacity:.5}.gc-audio .gc-t{min-width:44px;font-variant-numeric:tabular-nums;color:#b9c6bb}';
    document.head.appendChild(css);
    var slot = document.getElementById('audio-controls');
    root = document.createElement('div'); root.className = 'gc-audio' + (slot ? '' : ' corner'); root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Sound');
    root.innerHTML = '<button type="button" class="gc-mute"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="gc-w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="gc-x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>' +
      '<input type="range" min="0" max="100" step="1" aria-label="Volume" title="Volume (- and =)"><span class="gc-t" aria-hidden="true"></span>';
    button = root.querySelector('button'); slider = root.querySelector('input'); text = root.querySelector('.gc-t');
    var game = null;                                                   // give the keyboard back to the game after a mouse click here
    root.addEventListener('pointerdown', function () { var a = document.activeElement; game = a && a.tagName === 'CANVAS' ? a : null; }, true);
    function back() { if (game) { game.focus({ preventScroll: true }); game = null; } }
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'touchstart', 'touchend'].forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    button.addEventListener('click', function () { toggle(); back(); });
    slider.addEventListener('input', function () { set(slider.value / 100); }); slider.addEventListener('change', back);
    (slot || document.body).appendChild(root); draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
