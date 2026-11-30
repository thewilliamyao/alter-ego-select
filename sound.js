/* Sound for the select screen (index.html and poster.html): the background music, a tick when the cursor moves to a
   fighter, a hit when one is picked with the announcer calling their name, and a lower tick when a pick is undone.
   The files and the music's loop points come from audio/audio.js (tools/build_audio.cjs makes all of audio/).

   Browsers only allow sound after a click, tap or key press, so the music starts with the first one. M, or the round
   speaker button in the bottom right corner, turns the sound off and on (remembered on this device). With a mouse the
   button hides when the pointer rests, like the pointer itself, so it stays out of screen recordings.

   AlterEgoSound.init({ speaker })   speaker: what speaker.js returned; its pump then follows the music's beat
   .move(fast) .bump() .back() .pick(dir)   pick also has the announcer call that fighter's name (dir: roster dir)
   .toggle()   .on   .state() (for tests) */
(() => {
  const A = window.ALTER_EGO_AUDIO;
  const LEVEL = { music: .5, sfx: .85, voice: 1, duck: .3 };   // duck: the music's share while the announcer talks
  const BEAT2 = A && A.music ? 8 * 60000 / (A.music.bpm || 120) : 4000;   // two bars in ms: the speaker's beat loop
  const VOICE_AT = .3;     // s after the hit that the announcer starts
  const KEY = 'alterEgoSound';
  let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  let ctx = null, master, musicBus, sfxBus, voiceBus, btn = null, speaker = null, ran = false;
  let music = null, musicT0 = 0, voice = null, lastMove = 0, syncT = null;
  const buf = {}, pending = {}, log = [];

  function context() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !A) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = LEVEL.music; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = LEVEL.sfx; sfxBus.connect(master);
    voiceBus = ctx.createGain(); voiceBus.gain.value = LEVEL.voice; voiceBus.connect(master);
    ctx.onstatechange = () => { if (ctx.state === 'running') { ran = true; startMusic(); } paint(); };
    if (ctx.state === 'running') ran = true;   // some browsers allow sound at once on a site you've used a lot
    return ctx;
  }
  function load(name, url) {
    if (buf[name]) return Promise.resolve(buf[name]);
    if (pending[name]) return pending[name];
    if (!url || !context()) return Promise.resolve(null);
    pending[name] = fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)))   // the callback form works on older Safari too
      .then(b => { buf[name] = Object.assign({ b }, name === 'music' ? {} : trim(b)); delete pending[name]; return buf[name]; })
      .catch(e => { delete pending[name]; console.warn('sound: could not load', url, e); return null; });
    return pending[name];
  }
  // an MP3 starts with a few ms of encoder silence: skip it. body: where the loud part ends (the rest is echo and hall)
  function trim(b) {
    const d = b.getChannelData(0); let pk = 0, i0 = 0, i1 = 0;
    for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 2e-3) { i0 = i; break; }
    for (let i = d.length - 1; i > 0; i--) if (Math.abs(d[i]) > pk * .25) { i1 = i; break; }
    return { lead: Math.max(0, i0 / b.sampleRate - .002), body: Math.max(.2, (i1 - i0) / b.sampleRate) };
  }
  function play(name, { at = 0, rate = 1, gain = 1, bus = sfxBus } = {}) {
    const x = buf[name];
    if (!x || !ctx || !on) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = x.b; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g).connect(bus); s.start(Math.max(ctx.currentTime, at), x.lead);
    log.push([name, +rate.toFixed(3)]); if (log.length > 50) log.shift();
    return { s, g, x };
  }
  function stop(v) {   // fade out over a few ms instead of a click
    if (!v) return;
    const t = ctx.currentTime;
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .015);
    try { v.s.stop(t + .12); } catch (e) {}
  }

  /* ---------------- music ---------------- */
  function startMusic() {
    if (music || !on || !ctx || ctx.state !== 'running') return;
    const m = A.music, x = buf.music;
    if (!x) { load('music', m.src).then(r => r && startMusic()); return; }
    const s = ctx.createBufferSource(), fade = ctx.createGain(), t = ctx.currentTime + .05;
    s.buffer = x.b; s.loop = true; s.loopStart = m.loopStart; s.loopEnd = m.loopEnd;   // a seamless loop (24 bars since Nov 30)
    fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + .8);
    s.connect(fade).connect(musicBus); s.start(t, m.loopStart);
    music = s; musicT0 = t;
    log.push(['music', 1]);
    clearInterval(syncT); syncT = setInterval(sync, 1000); setTimeout(sync, 120);
  }
  function heard() {   // the context time of what's coming out of the speakers now
    if (ctx.getOutputTimestamp) {
      const o = ctx.getOutputTimestamp();
      if (o.contextTime > 0 && o.performanceTime > 0) return o.contextTime + (performance.now() - o.performanceTime) / 1000;
    }
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  }
  // the speaker under RANDOM pumps to the same two-bar beat as the music: keep it on the music's beat
  function sync() { if (music && speaker && speaker.phase && ctx.state === 'running') speaker.phase((heard() - musicT0 + (A.music.beatAt || 0)) * 1000); }
  function duck(t, len) {
    const g = musicBus.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(LEVEL.music * LEVEL.duck, t, .05); g.setTargetAtTime(LEVEL.music, t + len, .35);
  }

  /* ---------------- the page's events ---------------- */
  function move(fast) {   // the cursor lands on a fighter (fast: RANDOM's roulette flicking past)
    if (!ctx) return;
    const now = performance.now(); if (now - lastMove < 25) return; lastMove = now;
    play('move', fast ? { rate: 1.12, gain: .55 } : { rate: .97 + Math.random() * .06 });
  }
  function bump() { play('move', { rate: .62, gain: .6 }); }   // no fighter that way
  function back() { stop(voice); voice = null; play('back'); }
  function pick(dir) {
    if (!ctx || !on) return;
    const t = ctx.currentTime + .01, name = 'name:' + dir;
    play('pick', { at: t });
    stop(voice); voice = null;
    const say = x => {
      if (!x || ctx.currentTime > t + VOICE_AT + .6) return;   // came too late: skip it
      voice = play(name, { at: t + VOICE_AT, bus: voiceBus });
      if (voice) duck(Math.max(ctx.currentTime, t + VOICE_AT - .05), x.body + .25);
    };
    if (buf[name]) say(buf[name]); else if (A.names && A.names[dir]) load(name, A.names[dir]).then(say);
  }

  /* ---------------- on / off ---------------- */
  function unlock() {
    if (!context()) return;
    if (on && navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhone: play with the ring switch on silent
    if (on && ctx.state !== 'running') ctx.resume().then(() => { ran = true; startMusic(); paint(); }, () => {});
    if (!unlock.done) {
      unlock.done = true;
      if (A.names) Object.keys(A.names).forEach((d, i) => setTimeout(() => load('name:' + d, A.names[d]), 200 + i * 60));
    }
  }
  function toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    if (context()) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(on ? 1 : 0, t, .03);
      if (on) unlock();
      else {
        setTimeout(() => { if (!on && ctx.state === 'running') ctx.suspend(); }, 200);
        if (navigator.audioSession) try { navigator.audioSession.type = 'auto'; } catch (e) {}   // let other apps' sound back in
      }
    }
    paint();
  }
  function paint() {
    if (!btn) return;
    const locked = on && !(ran && ctx && ctx.state === 'running');
    btn.classList.toggle('off', !on);
    btn.classList.toggle('locked', locked);
    const label = !on ? 'Sound off (M)' : locked ? 'Sound: click or tap to start' : 'Sound on (M)';
    btn.title = label; btn.setAttribute('aria-label', label); btn.setAttribute('aria-pressed', String(on));
  }
  function button() {
    const css = document.createElement('style');
    css.textContent = `
.ae-snd{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:1000;width:44px;height:44px;
  margin:0;padding:0;border-radius:50%;border:2px solid #c4e31c;background:rgba(10,10,9,.74);color:#c4e31c;display:grid;place-items:center;cursor:pointer;
  box-shadow:0 0 0 2px rgba(232,64,143,.6),0 4px 14px rgba(0,0,0,.55);transition:opacity .35s ease,transform .12s ease;-webkit-tap-highlight-color:transparent;outline:none}
.ae-snd:focus-visible{box-shadow:0 0 0 3px #fff}
.ae-snd:active{transform:scale(.9)}
.ae-snd svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ae-snd .cone{fill:currentColor}
.ae-snd .x{display:none}
.ae-snd.off{color:#e8408f;border-color:#e8408f;box-shadow:0 0 0 2px rgba(196,227,28,.35),0 4px 14px rgba(0,0,0,.55)}
.ae-snd.off .w{display:none}
.ae-snd.off .x{display:inline}
.ae-snd.locked::after{content:'';position:absolute;inset:-7px;border-radius:50%;border:2px solid #c4e31c;animation:aeSndPing 1.5s ease-out infinite;pointer-events:none}
@keyframes aeSndPing{from{transform:scale(.8);opacity:.9}to{transform:scale(1.3);opacity:0}}
.ae-snd.rest{opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){.ae-snd.locked::after{animation:none;opacity:.6}}`;
    document.head.appendChild(css);
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ae-snd';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cone" d="M3 9.5h3.6L11.5 5v14l-4.9-4.5H3z"/>'
      + '<path class="w" d="M15.2 9a4.2 4.2 0 0 1 0 6"/><path class="w" d="M18 6.3a8 8 0 0 1 0 11.4"/><path class="x" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg>';
    // its own clicks: the first one only starts the sound (it's on but the browser was holding it back)
    btn.addEventListener('click', e => { e.stopPropagation(); if (on && !ran) { unlock(); return; } toggle(); });
    for (const ev of ['pointerdown', 'pointerup', 'pointerenter', 'contextmenu']) btn.addEventListener(ev, e => e.stopPropagation());
    document.body.appendChild(btn);
    // with a mouse, hide it while the pointer rests (the pages hide the pointer then too); touch screens always show it
    let restT = null;
    const wake = e => {
      if (e && e.pointerType && e.pointerType !== 'mouse') return;
      btn.classList.remove('rest'); clearTimeout(restT);
      if (matchMedia('(hover: hover)').matches) restT = setTimeout(() => btn.classList.add('rest'), 1500);
    };
    addEventListener('pointermove', wake, { passive: true });
    wake();
    paint();
  }

  function init(opts = {}) {
    speaker = opts.speaker || null;
    if (!A) return api;
    if (context()) {
      load('music', A.music.src).then(r => r && startMusic());
      for (const [k, url] of Object.entries(A.sfx || {})) load(k, url);
    }
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(ev, unlock, { capture: true, passive: true });
    addEventListener('keydown', e => {
      if ((e.key === 'm' || e.key === 'M') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { if (on && !ran) unlock(); else toggle(); }
    });
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) { if (ctx.state === 'running') ctx.suspend(); }
      else if (on && ran) ctx.resume().catch(() => {});
    });
    button();
    return api;
  }
  const api = { init, move, bump, back, pick, toggle, get on() { return on; },
    state: () => ({ on, ran, ctx: ctx && ctx.state, music: !!music, loaded: Object.keys(buf), log: log.slice(),
      beatMs: music && ctx ? (((heard() - musicT0 + (A.music.beatAt || 0)) * 1000) % BEAT2 + BEAT2) % BEAT2 : null, beatPeriod: BEAT2 }) };
  window.AlterEgoSound = api;
})();
