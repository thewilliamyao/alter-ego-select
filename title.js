/* The ALTER EGO title, drawn the way Rafia styled the "Alter Egos" poster's title in Photoshop (Dec 1): chrome letters (a
   smooth inner bevel on light grey), a hot pink stroke outside them, a pink outer glow and a black drop shadow under it all.
   Her messages (Discord, Dec 1): "let's use it for the video one too" (the font, Neuropol: the poster's title is Neuropol X
   Bold, its date and place Neuropol X Regular), then "These are the layer effects i put on the poster text btw".

   Her settings are in px of her poster (A4 at 300 dpi), where the title's capitals are about 257 px tall (measured on the
   poster). Here every size is that share of the capitals' height in whatever font draws the title, so it looks the same at any
   size, and in a stand-in font too. Photoshop's bevel can't be done well in CSS, so the title is drawn into a canvas once its
   font has loaded: the distance from each pixel to the letters gives the stroke and the glow and shadow mattes, and a blurred
   copy of the letters is the height map the bevel's light falls on (all in floating point, so no banding).

   AlterEgoTitle.draw(h1, { lines: ['ALTER', 'EGO'], font: "700 168px neuropol-x, Audiowide, sans-serif", lineHeight: .9,
                            letterSpacing: 4, scale: 2 })
   puts a canvas in h1 at the place and size the text would take (the h1 keeps that size; the effects spill out around it,
   as in Photoshop) and keeps the words as h1's label. scale: canvas pixels per CSS pixel. fx: other effects in place of
   Rafia's (each one whole, e.g. { stroke: { size, color } }), for her black-edged "2026". It returns where each line's ink
   is ({ left, right, baseline } in px of the host's box) and the stroke's width, so other text can line up with it. */
(() => {
  // Rafia's layer effects (Photoshop), in px of her poster, where capitals are `cap` px tall
  const RAFIA = {
    cap: 257,
    fill: [242, 242, 242],                                                                      // light grey: the poster's flat tops
    bevel: { size: 38, depth: 3.13, angle: 90, altitude: 30, highlight: .92, shadow: .60 },     // Inner Bevel, Smooth, Up; Screen white, Multiply black
    stroke: { size: 24, color: [255, 0, 170] },                                                 // Outside, #ff00aa
    glow: { size: 63, spread: .09, color: [255, 28, 141], opacity: 1 },                         // Outer Glow, Softer, #ff1c8d
    shadow: { distance: 43, angle: 90, size: 73, spread: .32, color: [0, 0, 0], opacity: 1 },   // Drop Shadow, straight down
  };
  // the bevel's steepness per 100% depth: matched to the poster, whose upright strokes go from ~243 grey in the middle to ~150
  // at their edges (light from above, 30° up)
  const DEPTH_K = 1.84;
  const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;

  // squared Euclidean distance transform (Felzenszwalb & Huttenlocher), in place: f is 0 inside, 1e20 outside
  function edt(f, w, h) {
    const n = Math.max(w, h), g = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const line = len => {
      let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let q = 1; q < len; q++) {
        let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + g[p]; }
    };
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; line(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
    for (let y = 0, o = 0; y < h; y++, o += w) { for (let x = 0; x < w; x++) g[x] = f[o + x]; line(w); for (let x = 0; x < w; x++) f[o + x] = d[x]; }
    return f;
  }
  // a Gaussian blur made of three box blurs (running sums, so its cost doesn't grow with sigma)
  function blur(src, w, h, sigma) {
    let a = Float32Array.from(src);
    if (sigma < .5) return a;
    const nb = 3, wi = Math.sqrt(12 * sigma * sigma / nb + 1); let wl = Math.floor(wi); if (wl % 2 === 0) wl--;
    const m = Math.round((12 * sigma * sigma - nb * wl * wl - 4 * nb * wl - 3 * nb) / (-4 * wl - 4));
    const b = new Float32Array(a.length);
    const pass = (s, t, r, len, lines, step, lineStep) => {
      const inv = 1 / (2 * r + 1);
      for (let l = 0; l < lines; l++) {
        const o = l * lineStep; let acc = 0;
        for (let i = 0; i < Math.min(r, len); i++) acc += s[o + i * step];
        for (let i = 0; i < len; i++) {
          if (i + r < len) acc += s[o + (i + r) * step];
          if (i - r - 1 >= 0) acc -= s[o + (i - r - 1) * step];
          t[o + i * step] = acc * inv;
        }
      }
    };
    for (let j = 0; j < nb; j++) { const r = ((j < m ? wl : wl + 2) - 1) / 2; pass(a, b, r, w, h, 1, w); pass(b, a, r, h, w, w, 1); }
    return a;
  }

  function draw(host, o = {}) {
    const lines = o.lines || ['ALTER', 'EGO'], font = o.font || "700 168px Audiowide, sans-serif", lh = o.lineHeight || .9;
    const spacing = o.letterSpacing || 0, k = Math.max(1, Math.min(o.scale || 2, 3)), fx = Object.assign({}, RAFIA, o.fx || {});
    const size = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [])[1]) || 168;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const LS = 'letterSpacing' in probe;
    if (LS) probe.letterSpacing = spacing + 'px';
    const fm = probe.measureText('ÉHg'), cap = probe.measureText('H').actualBoundingBoxAscent || size * .7;
    const ascent = fm.fontBoundingBoxAscent || size * .9, descent = fm.fontBoundingBoxDescent || size * .25;
    const lineW = s => LS ? probe.measureText(s).width : [...s].reduce((t, ch) => t + probe.measureText(ch).width + spacing, 0);
    const boxW = Math.ceil(Math.max(...lines.map(lineW))), boxH = Math.ceil(lines.length * lh * size);
    const u = cap / fx.cap, sh = fx.shadow, gl = fx.glow, st = fx.stroke, bv = fx.bevel;   // u: px here per px of the poster
    const rad = d => d * Math.PI / 180;
    const sdx = Math.round(-Math.cos(rad(sh.angle)) * sh.distance * u * k), sdy = Math.round(Math.sin(rad(sh.angle)) * sh.distance * u * k);
    const pad = Math.ceil(Math.max(gl.size, sh.size + sh.distance, st.size) * u * 1.15);   // room for what spills out round the text
    const W = Math.ceil((boxW + 2 * pad) * k), H = Math.ceil((boxH + 2 * pad) * k), N = W * H;

    // the letters' coverage, each line in its line box the way CSS places it (half the leading above)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.scale(k, k); g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    if (LS) g.letterSpacing = spacing + 'px';
    const placed = lines.map((s, i) => {
      const y = pad + i * lh * size + (lh * size - (ascent + descent)) / 2 + ascent, m = g.measureText(s);
      if (LS) g.fillText(s, pad, y);
      else { let x = pad; for (const ch of s) { g.fillText(ch, x, y); x += g.measureText(ch).width + spacing; } }
      return { text: s, left: -m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight, baseline: y - pad };
    });
    const src = g.getImageData(0, 0, W, H).data, A = new Float32Array(N);
    for (let i = 0; i < N; i++) A[i] = src[i * 4 + 3] / 255;

    // distance from each pixel outside the letters to the nearest one inside (canvas px)
    const D2 = new Float64Array(N); for (let i = 0; i < N; i++) D2[i] = A[i] >= .5 ? 0 : 1e20;
    edt(D2, W, H);
    const dist = new Float32Array(N); for (let i = 0; i < N; i++) dist[i] = Math.sqrt(D2[i]);
    const grow = r => { const m = new Float32Array(N); for (let i = 0; i < N; i++) { const c = r - dist[i] + 1; m[i] = Math.max(A[i], c < 0 ? 0 : c > 1 ? 1 : c); } return m; };   // r px fatter

    const strokeA = grow(st.size * u * k);
    const glowA = blur(grow(gl.size * gl.spread * u * k), W, H, gl.size * (1 - gl.spread) * u * k / 3);
    const sm = grow(sh.size * sh.spread * u * k), shM = new Float32Array(N);
    for (let y = Math.max(0, sdy); y < Math.min(H, H + sdy); y++) for (let x = Math.max(0, sdx); x < Math.min(W, W + sdx); x++) shM[y * W + x] = sm[(y - sdy) * W + x - sdx];
    const shadowA = blur(shM, W, H, sh.size * (1 - sh.spread) * u * k / 3);

    // the bevel: light from `angle` (90: above), `altitude` degrees up, on a height map rising over `size` px in from the edges
    const sb = Math.max(.75, bv.size * u * k / 2), Hm = blur(A, W, H, sb), Dk = DEPTH_K * bv.depth * sb;
    const Lx = Math.cos(rad(bv.angle)) * Math.cos(rad(bv.altitude)), Ly = -Math.sin(rad(bv.angle)) * Math.cos(rad(bv.altitude)), Lz = Math.sin(rad(bv.altitude));
    const [fr, fg, fb] = fx.fill.map(c => c / 255), [gr, gg, gb] = gl.color.map(c => c / 255), [sr, sg, sbl] = st.color.map(c => c / 255), [dr, dg, db] = sh.color.map(c => c / 255);
    const out = g.createImageData(W, H), o8 = out.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let r = 0, gn = 0, b = 0, a = 0, ca;
      // bottom to top, premultiplied "over": the shadow, the glow, the stroke, the letters
      if ((ca = shadowA[i] * sh.opacity) > .002) { r = dr * ca; gn = dg * ca; b = db * ca; a = ca; }
      if ((ca = clamp(glowA[i] * 2) * gl.opacity) > .002) { r = gr * ca + r * (1 - ca); gn = gg * ca + gn * (1 - ca); b = gb * ca + b * (1 - ca); a = ca + a * (1 - ca); }
      if ((ca = strokeA[i]) > .002) { r = sr * ca + r * (1 - ca); gn = sg * ca + gn * (1 - ca); b = sbl * ca + b * (1 - ca); a = ca + a * (1 - ca); }
      if ((ca = A[i]) > .002) {
        const hx = x > 0 && x < W - 1 ? (Hm[i + 1] - Hm[i - 1]) / 2 : 0, hy = y > 0 && y < H - 1 ? (Hm[i + W] - Hm[i - W]) / 2 : 0;
        const nx = -Dk * hx, ny = -Dk * hy, nl = (nx * Lx + ny * Ly + Lz) / Math.sqrt(nx * nx + ny * ny + 1);
        const hl = bv.highlight * clamp((nl - Lz) / (1 - Lz)), sd = bv.shadow * clamp((Lz - nl) / Lz);
        const tr = fr * (1 - sd), tg = fg * (1 - sd), tb = fb * (1 - sd);   // Multiply black, then Screen white
        r = (tr + (1 - tr) * hl) * ca + r * (1 - ca); gn = (tg + (1 - tg) * hl) * ca + gn * (1 - ca); b = (tb + (1 - tb) * hl) * ca + b * (1 - ca); a = ca + a * (1 - ca);
      }
      if (a > 0) { const j = i * 4; o8[j] = r / a * 255; o8[j + 1] = gn / a * 255; o8[j + 2] = b / a * 255; o8[j + 3] = a * 255; }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(out, 0, 0);

    // in place: the h1 keeps the size its text had; the canvas spills out by `pad` on every side
    cv.className = 'ae-title';
    cv.setAttribute('aria-hidden', 'true');
    Object.assign(cv.style, { position: 'absolute', left: -pad + 'px', top: -pad + 'px', width: W / k + 'px', height: H / k + 'px', pointerEvents: 'none', maxWidth: 'none' });
    host.setAttribute('aria-label', lines.join(' '));
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';   // the canvas is placed against it
    Object.assign(host.style, { width: boxW + 'px', height: boxH + 'px' });
    host.replaceChildren(cv);
    return { canvas: cv, cap, pad, scale: k, box: [boxW, boxH], lines: placed, stroke: st.size * u };
  }

  window.AlterEgoTitle = { draw, RAFIA };
})();
