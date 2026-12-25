// The player on the home page: the app's keys, buttons and words on an episode that this
// script draws by itself. There is no video file, no sound, and nothing is sent.
(() => {
  "use strict";
  const part = document.querySelector("#player");
  const frame = part?.querySelector('[data-win="player"] .screen');
  if (!frame) return;
  const { PI, sin, cos, sqrt, min, max, abs, floor, ceil, round, hypot } = Math;
  const lang = ["en", "ar", "ru"].includes(document.documentElement.lang) ? document.documentElement.lang : "en";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => min(max(v, a), b);
  const soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // The same "random" numbers (0 to 1) every time.
  const noise = (i, k) => {
    let v = (Math.imul(i, 0x9e3779b9) ^ Math.imul(k, 0x85ebca6b)) >>> 0;
    v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d) >>> 0;
    v = Math.imul(v ^ (v >>> 12), 0x297a2d39) >>> 0;
    return ((v ^ (v >>> 15)) & 0xffffff) / 16777216;
  };

  /** An episode, its opening and its ending (s). */
  const LONG = 1440, FPS = 24, OPENS = [90, 180], ENDS = [1320, 1410];
  const inside = (t, [from, to]) => t >= from && t < to;

  // ----------------------------------------------------------------- the film
  // Everything in it follows from the time alone, so any moment can be drawn at once.

  const rgb = (s) => { const v = parseInt(s, 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const pack = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const WHITE = rgb("fff6ee"), PINK = rgb("ff91b7"), AMBER = rgb("ffd98a");
  // Ordered dots, so that a few colours make a soft sky.
  const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const grain = (x, y) => GRID[(y & 3) * 4 + (x & 3)];
  // From sunset to dawn: when, the sky from its top to its foot, the hills, what is near.
  const NIGHT = [
    [0, "35285e", "a2496f", "ffb56b", "6d3b66", "2a1e3f"],
    [0.1, "221d4a", "6b3768", "e87e6b", "4c2f5c", "1f1937"],
    [0.22, "10122e", "262552", "6a4273", "2a2750", "14142c"],
    [0.45, "0a0c20", "131a3d", "263463", "192048", "0d1024"],
    [0.78, "090b1e", "121a40", "24386b", "18234c", "0c1024"],
    [0.9, "1d2a5c", "5a5390", "f0917f", "3f3c70", "1a1c3c"],
    [1, "4f83c4", "a9bfe6", "ffe0b5", "6d7cb0", "2d3560"],
  ].map(([at, ...all]) => [at, ...all.map(rgb)]);
  /** The three episodes: clear, rain, snow. */
  const WEATHER = [null, [...["10172a", "1c2740", "3a4a68", "1a243f", "0a0f1e"].map(rgb), 0.74], [...["222b4a", "414d76", "a3aecd", "39446e", "161c36"].map(rgb), 0.62]];
  const tone = (n, ep) => {
    let i = 1;
    while (i < NIGHT.length - 1 && NIGHT[i][0] < n) i++;
    const a = NIGHT[i - 1], b = NIGHT[i], t = clamp((n - a[0]) / (b[0] - a[0])), over = WEATHER[ep];
    return [1, 2, 3, 4, 5].map((k) => { const c = mix(a[k], b[k], t); return over ? mix(c, over[k - 1], over[5]) : c; });
  };
  // Letters of five columns, seven dots high.
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const FONT = "7E1111117E7F494949363E414141227F4141221C7F494949417F090909013E4149497A7F0808087F00417F41002040413F017F081422417F404040407F020C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946464949493101017F01013F4040403F1F2040201F3F4038403F6314081463070870080761514945433E5149453E00427F400042615149462141454B311814127F1027454545393C4A49493001710905033649494936064949291E";

  const sleeper = new Image();
  sleeper.src = new URL("mascot.png", document.querySelector('script[src*="player.js"]').src).href;

  const film = (canvas) => {
    const pen = canvas.getContext("2d");
    let w = 0, h = 0, image, buf, back, kept = "";
    const size = (wide, high) => {
      if (wide === w && high === h) return;
      canvas.width = w = wide; canvas.height = h = high;
      image = pen.createImageData(w, h);
      buf = new Uint32Array(image.data.buffer);
      back = new Uint32Array(w * h);
      kept = "";
    };
    const px = (x, y, c) => { x = floor(x); y = floor(y); if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = c; };
    const box = (x, y, wide, high, c) => {
      const a = max(floor(x), 0), b = min(floor(x) + wide, w);
      if (b > a) for (let j = max(floor(y), 0); j < min(floor(y) + high, h); j++) buf.fill(c, j * w + a, j * w + b);
    };
    const disc = (cx, cy, r, c, much = 1) => {
      for (let y = -ceil(r); y <= r; y++) for (let x = -ceil(r); x <= r; x++) {
        const far = hypot(x, y) / r;
        if (far < 1 && (much === 1 || grain(floor(cx + x), floor(cy + y)) < much * (1 - far))) px(cx + x, cy + y, c);
      }
    };
    /** A cable between two points; it hangs by `sag`. */
    const cable = (x0, y0, x1, y1, sag, c) => {
      let last = null;
      for (let x = max(floor(x0), 0); x <= min(x1, w); x++) {
        const u = (x - x0) / (x1 - x0), y = round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
        for (let j = last === null ? y : min(last + (last < y), y); j <= max(last === null ? y : last - (last > y), y); j++) px(x, j, c);
        last = y;
      }
    };
    const text = (s, x, y, size_, c) => {
      for (const letter of s) {
        const at = LETTERS.indexOf(letter);
        for (let col = 0; at >= 0 && col < 5; col++) {
          const bits = parseInt(FONT.substr(at * 10 + col * 2, 2), 16);
          for (let row = 0; row < 7; row++) if (bits & (1 << row)) box(x + col * size_, y + row * size_, size_, size_, c);
        }
        if (letter === "_") box(x, y + 7 * size_, 5 * size_, size_, c);
        x += 6 * size_;
      }
    };
    const long = (s, size_) => (s.length * 6 - 1) * size_;
    const sprites = [];
    const asleep = (x, y, T, by = 1) => sprites.push([floor(T * 6.25) % 6, floor(x), floor(y), by]);

    const heaven = (key, top, mid, low, foot) => {
      if (kept !== key) {
        kept = key;
        const BANDS = 16, bands = [];
        for (let b = 0; b <= BANDS; b++) { const t = b / BANDS; bands.push(pack(t < 0.62 ? mix(top, mid, t / 0.62) : mix(mid, low, (t - 0.62) / 0.38))); }
        for (let y = 0, i = 0; y < h; y++) { const t = min(y / foot, 1) * BANDS; for (let x = 0; x < w; x++) back[i++] = bands[min(floor(t + grain(x, y)), BANDS)]; }
      }
      buf.set(back);
    };
    const starry = (T, much, sky, foot) => {
      if (much <= 0) return;
      for (let i = 0; i < 95; i++) {
        const x = floor(noise(i, 1) * w), y = floor(noise(i, 2) * foot * 0.92), big = noise(i, 3);
        const light = much * (0.3 + 0.7 * big) * (noise(i, floor(T * 2.5 + i)) < 0.14 ? 0.45 : 1), c = pack(mix(sky, WHITE, light));
        px(x, y, c);
        if (big > 0.93) { const d = pack(mix(sky, WHITE, light * 0.4)); px(x - 1, y, d); px(x + 1, y, d); px(x, y - 1, d); px(x, y + 1, d); }
      }
    };
    const cloud = (x, y, wide, c, seed) => {
      for (let k = 0; k < 5; k++) {
        const r = wide * (0.1 + 0.12 * noise(seed, k)), cx = x + wide * (0.16 + 0.17 * k), top = floor(y - r * 0.7);
        for (let j = top; j < y; j++) for (let i = floor(cx - r); i < cx + r; i++) {
          const far = hypot((i - cx) / r, (j - y) / (r * 0.75));
          if (far < 0.8 || (far < 1 && grain(i, j) < 0.5)) px(i, j, c);
        }
      }
    };
    const pole = (x, top, s, c, edge) => {
      const thick = max(round(5 * s), 1);
      box(x, top, thick, h, c);
      box(x, top, 1, h, edge);
      const hooks = [];
      for (const [down, wide] of [[6, 34], [16, 26]]) {
        const y = top + down * s, half = (wide / 2) * s;
        box(x + thick / 2 - half, y, max(round(half * 2), 3), max(round(2 * s), 1), c);
        for (const at of [-0.92, -0.5, 0.5, 0.92]) {
          const hook = x + thick / 2 + half * at;
          if (s > 0.6) box(hook - 1, y - 3, 2, 3, edge); else if (s > 0.3) px(hook, y - 1, edge);
          hooks.push([hook, y - (s > 0.6 ? 3 : 1)]);
        }
      }
      if (s > 0.6) {
        box(x + thick, top + 27, 9, 13, c); box(x + thick + 1, top + 25, 7, 2, c); box(x + thick, top + 28, 1, 11, edge);
        for (let k = 0; k < 9; k++) box(x - 2, top + 58 + k * 7, thick + 4, 1, c);
      }
      return hooks;
    };
    const TOWER = 26;
    /** Buildings from a height down; a window goes dark when its hour comes. */
    const houses = (T, seed, foot, low, high, c, edge, lit, cell, snow) => {
      let x = -floor(noise(seed, 0) * 12);
      for (let i = 1; x < w; i++) {
        const wide = round(12 + TOWER * noise(seed, i)), tall = round(low + (high - low) * noise(seed + 1, i) ** 1.4), top = foot - tall;
        box(x, top, wide, h - top, c);
        box(x, top, wide, 1, edge);
        const kind = noise(seed + 2, i);
        if (cell > 1 && kind > 0.6) { box(x + 4, top - 6, 7, 5, c); box(x + 5, top - 1, 1, 1, c); box(x + 9, top - 1, 1, 1, c); box(x + 4, top - 6, 7, 1, edge); }
        else if (cell > 1 && kind > 0.3) { box(x + wide - 5, top - 9, 1, 9, c); box(x + wide - 8, top - 7, 6, 1, c); box(x + wide - 7, top - 5, 4, 1, c); }
        if (snow) { box(x - (cell > 1), top - 1, wide + 2 * (cell > 1), cell > 1 ? 2 : 1, snow); }
        const gap = cell + 2;
        for (let y = top + gap; y < h; y += gap + 1) for (let k = x + 2; k < x + wide - cell - 1; k += gap) {
          const own = (k + 500) * 131 + y * 7 + seed;
          // One of them does not sleep: a screen is on in there.
          if (cell > 1 && i === 4 && k === x + 2 && y === top + gap) box(k, y, cell, cell, pack([rgb("9fd6ff"), rgb("6fa8ff"), rgb("cfe8ff"), rgb("ff9fc4")][floor(noise(floor(T * 4), 9) * 4)]));
          else if (noise(own, 5) < lit) box(k, y, cell, cell, pack(mix(noise(own, 6) > 0.86 ? rgb("9fd6ff") : AMBER, rgb("ff9d5c"), noise(own, 7) * 0.6)));
        }
        x += wide + (cell > 1 ? 1 + round(5 * noise(seed + 3, i)) : 0);
      }
    };
    const train = (T, deck, near) => {
      const at = (T % 60) - 1, CARS = 4, CAR = 46;
      if (at < 0 || at > 12) return;
      const head = w + 8 - (at / 12) * (w + CARS * (CAR + 2) + 46), body = pack(mix(near, rgb("dfe3f2"), 0.72)), shade = pack(mix(near, rgb("dfe3f2"), 0.45)), dark = pack(near);
      for (let c = 0; c < CARS; c++) {
        const x = floor(head) + c * (CAR + 2), y = deck - 16;
        box(x + 1, y, CAR - 2, 1, shade);
        box(x, y + 1, CAR, 12, body);
        box(x, y + 10, CAR, 2, pack(PINK));
        box(x + 2, y + 13, CAR - 4, 2, dark);
        for (let k = 0; k < 5; k++) {
          box(x + 4 + k * 8, y + 3, 6, 6, pack(rgb("fff0b8")));
          if (noise(c * 5 + k, 17) > 0.5) { box(x + 6 + k * 8, y + 5, 2, 2, dark); box(x + 5 + k * 8, y + 7, 4, 2, dark); }
        }
        if (c % 2) { cable(x + 18, y, x + 24, y - 6, 0, shade); cable(x + 24, y - 6, x + 28, y, 0, shade); if (noise(floor(T * 8), 3) > 0.86) disc(x + 24, y - 7, 5, pack(rgb("cfe8ff")), 0.9); }
      }
      box(head - 1, deck - 6, 2, 2, pack(WHITE));
      for (let k = 2; k < 34; k++) for (let j = -floor(k / 6); j <= k / 6; j++) if (grain(floor(head) - k, deck - 5 + j) < 0.42 * (1 - k / 34)) px(head - k, deck - 5 + j, pack(AMBER));
    };
    const falls = (T, ep, front) => {
      const c = pack(ep === 1 ? rgb(front ? "a9bede" : "5b6d92") : rgb(front ? "ffffff" : "b9c3e0"));
      if (ep === 1) for (let i = front ? 0 : 90; i < (front ? 90 : 190); i++) {
        const y = ((noise(i, 21) + T * (front ? 1.9 : 1.2) * (0.8 + 0.4 * noise(i, 22))) % 1) * (h + 10) - 5, x = (noise(i, 23) * 1.3 * w - y * 0.28 + w) % (w + 20);
        for (let k = 0; k < (front ? 5 : 3); k++) px(x - k * 0.28, y + k, c);
      }
      if (ep === 2) for (let i = front ? 0 : 60; i < (front ? 60 : 190); i++) {
        const y = ((noise(i, 21) + T * (front ? 0.13 : 0.06) * (0.7 + 0.6 * noise(i, 22))) % 1) * (h + 6) - 3, x = noise(i, 23) * w + sin(T * 0.7 + i) * (front ? 6 : 3);
        box(x, y, front && i % 3 === 0 ? 2 : 1, front && i % 3 === 0 ? 2 : 1, c);
      }
    };
    const umbrella = (x, y) => {
      for (let j = 0; j < 13; j++) {
        const half = sqrt(max(1 - ((13 - j) / 13.5) ** 2, 0)) * 25;
        for (let i = -half; i <= half; i++) {
          if (j > 10 && abs(((i + 25) % 10) - 5) < (j - 10) * 1.6) continue;
          px(x + i, y + j, pack(abs(i) < half * 0.32 ? rgb("ff91b7") : i < 0 ? rgb("ffb1cb") : rgb("d96a94")));
        }
      }
      box(x, y - 3, 1, 3, pack(rgb("e8d9e4")));
      box(x, y + 12, 1, 24, pack(rgb("c9b6c4")));
    };
    const dreams = (x, y, T, c) => {
      for (let k = 0; k < 3; k++) {
        const s = (T / 3.6 + k / 3) % 1, i = x - s * 13 - k, j = y - s * 26, long_ = 3 + round(s * 2);
        if (s > 0.9) continue;
        box(i, j, long_, 1, c); box(i, j + long_ - 1, long_, 1, c);
        for (let m = 0; m < long_; m++) px(i + long_ - 1 - m, j + m, c);
      }
    };

    // The town at night, seen from a roof.
    const town = (ep, T) => {
      const n = T / LONG, foot = h - 24, deck = h - 43, [top, mid, low, far, near] = tone(n, ep);
      heaven(`town ${ep} ${floor(T)}`, top, mid, low, foot);
      const night = soft(0.1, 0.26, n) * (1 - soft(0.84, 0.95, n));
      if (!ep) {
        starry(T, night, mix(top, mid, 0.4), foot);
        const m = (n - 0.06) / 0.86;
        if (m > 0 && m < 1) {
          const x = w * (0.08 + 0.84 * m), y = foot * (0.86 - 0.68 * sin(m * PI)), moon = mix(rgb("ffd7a0"), rgb("fff4dc"), soft(0, 0.2, m));
          disc(x, y, 26, pack(mix(mid, moon, 0.3)), 0.5);
          disc(x, y, 9.5, pack(moon));
          for (const [i, j, r] of [[-3, -2, 2.4], [3, 2, 2.9], [1, -5, 1.6], [-4, 4, 1.6]]) disc(x + i, y + j, r, pack(mix(moon, mid, 0.17)));
        }
        const s = ((T % 60) - 46) / 0.9;
        if (s > 0 && s < 1 && night > 0.2) for (let k = 0; k < 20; k++) if (grain(k, k * 3) > k / 24) px(w * (0.74 - 0.3 * s) + k, foot * (0.12 + 0.34 * s) - k * 0.55, pack(mix(WHITE, mid, k / 24)));
      }
      const puff = pack(mix(mix(mid, low, 0.35), WHITE, ep ? 0.05 : 0.1));
      for (let i = 0; i < (ep ? 9 : 4); i++) {
        const wide = 46 + 44 * noise(i, 31);
        cloud(((noise(i, 32) + T * (0.0016 + 0.0016 * noise(i, 33))) % 1) * (w + 120) - 100, foot * (0.2 + 0.52 * noise(i, 34)), wide, puff, i);
      }
      const hills = pack(mix(far, low, 0.3));
      for (let x = 0; x < w; x++) box(x, foot - 24 - 7 * sin(x * 0.021 + 1) - 4 * sin(x * 0.053 + 2) - 1.5 * sin(x * 0.17), 1, 60, hills);
      const lit = (0.72 - 0.66 * soft(0.14, 0.62, n) + 0.16 * soft(0.86, 1, n)) * soft(-0.02, 0.05, n) * (1 - 0.7 * soft(0.94, 1, n));
      const snow = ep === 2 ? pack(mix(near, rgb("e9eefc"), 0.72)) : 0;
      houses(T, 40, foot - 6, 9, 27, pack(mix(far, near, 0.42)), pack(mix(far, near, 0.2)), lit * 0.8, 1, snow && pack(mix(far, rgb("e9eefc"), 0.4)));
      if (ep) falls(T, ep, false);
      const ink = pack(near), edge = pack(mix(near, low, 0.35)), thread = pack(mix(near, mid, 0.18));
      const third = pole(w * 0.87, foot - 47, 0.34, pack(mix(near, far, 0.35)), pack(mix(near, far, 0.55)));

      // The line on its viaduct, with wires of its own.
      cable(0, deck - 23, w, deck - 23, 0, thread);
      train(T, deck, near);
      box(0, deck - 1, w, 5, ink); box(0, deck - 1, w, 1, edge);
      if (snow) box(0, deck - 2, w, 1, snow);
      for (let x = 10; x < w; x += 38) { box(x, deck + 4, 7, 40, ink); box(x - 3, deck + 4, 13, 2, ink); box(x, deck + 6, 1, 40, edge); }
      for (let x = 29; x < w; x += 76) { box(x, deck - 26, 1, 26, ink); box(x, deck - 26, 8, 1, ink); }

      const second = pole(w * 0.64, foot - 62, 0.58, ink, edge);
      second.forEach(([x, y], i) => cable(x, y, third[i][0], third[i][1], 4, thread));
      houses(T, 60, h - 6, 17, 31, ink, edge, lit, 3, snow);
      const first = pole(w * 0.12, h * 0.08, 1, ink, edge);
      first.forEach(([x, y], i) => { cable(x, y, second[i][0], second[i][1], 11 - (i % 4), ink); cable(-70, y - 5, x, y, 10, ink); });
      // Crows, now and then with something to say.
      for (const [u, i] of [[0.36, 1], [0.4, 2], [0.63, 3]]) {
        const [a, b] = [first[2], second[2]], x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u + 9 * 4 * u * (1 - u), side = noise(floor(T / 3 + i * 0.4), i) > 0.5 ? 1 : -1;
        box(x - 1, y - 4, 3, 3, ink); px(x + 2 * side, y - 4, ink); px(x - 2 * side, y - 2, ink); px(x + side, y - 5, ink); px(x, y - 1, ink);
      }
      // The lamp on the first pole.
      const lampX = w * 0.12 + 20, lampY = h * 0.08 + 52, lamp = soft(0.03, 0.09, n) * (1 - soft(0.93, 0.98, n));
      box(w * 0.12 + 5, lampY - 3, 14, 1, ink); box(lampX - 3, lampY - 3, 8, 2, ink);
      if (lamp > 0) {
        for (let y = 0; y < h - lampY; y++) for (let x = -floor(3 + y * 0.36); x <= 3 + y * 0.36; x++) if (grain(floor(lampX + x), floor(lampY + y)) < 0.27 * lamp * (1 - y / (h - lampY + 14))) px(lampX + x, lampY + y, pack(mix(near, AMBER, 0.55)));
        box(lampX - 2, lampY - 1, 6, 1, pack(WHITE));
      }

      // The roof's edge, and who sleeps there.
      const roof = h - 13, from = floor(w * 0.5), stone = mix(near, far, 0.55);
      box(from, roof, w - from, 20, pack(stone)); box(from, roof, w - from, 1, pack(mix(stone, low, 0.45))); box(from, roof + 3, w - from, 1, pack(mix(stone, near, 0.6))); box(from, roof, 1, 20, pack(mix(stone, low, 0.35)));
      const x = floor(w * 0.72);
      if (ep === 1) {
        umbrella(x + 15, roof - 47);
        for (let i = 0; i < 9; i++) if (noise(i, floor(T * 9 + i * 0.5)) > 0.5) px(from + noise(i, floor(T * 9)) * (w - from), roof - 1 - (i & 1), pack(rgb("a9bede")));
      }
      if (snow) { const deep = 1 + round(3 * n); box(from - 1, roof - deep, w - from + 1, deep + 1, pack(rgb("e9eefc"))); }
      dreams(x + 2, roof - 24, T, pack(WHITE));
      asleep(x, roof - 32 + (snow ? 1 : 0), T);
      if (ep) falls(T, ep, true);
    };

    // The opening. Its pictures change on the beat.
    const planet = (t, cx, cy, R, own, base) => {
      const ring = (front) => {
        for (let i = 0; i < 2600; i++) {
          const r = 1.4 + 0.78 * sqrt(noise(i, 1)), a = noise(i, 2) * 2 * PI + t * 0.5 / r ** 1.5;
          if (r > 1.82 && r < 1.92) continue;
          const x = r * cos(a), z = r * sin(a), y = -z * 0.34, i1 = x * 0.95 + y * 0.31, j1 = y * 0.95 - x * 0.31;
          if ((z > 0) !== front || (z < 0 && i1 * i1 + j1 * j1 < 1)) continue;
          px(cx + i1 * R, cy - j1 * R, noise(i, 3) > 0.45 ? own : pack(mix(base, PINK, 0.55)));
        }
      };
      ring(false);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const u = x / R, v = y / R, q = u * u + v * v;
        if (q > 1) continue;
        const lit = clamp(-0.62 * u - 0.45 * v + 0.62 * sqrt(1 - q)) * (0.8 + 0.2 * sin((v * 0.95 + u * 0.31) * 13)), step = floor(lit * 5 + grain(x + 99, y + 99)) / 5;
        px(cx + x, cy + y, pack(mix(rgb("1d1b3a"), rgb("ffe6d8"), clamp(step))));
      }
      ring(true);
    };
    const opening = (T) => {
      const t = T - OPENS[0], turn = floor(t / 18), at = t % 18, last = t > 84;
      if (at < 6 || last) {
        const s = last ? t - 84 : at, dark = rgb(["1b1838", "2a1638", "12233f", "2c1a2e", "1b1838"][turn] ?? "1b1838");
        buf.fill(pack(dark));
        for (let i = 0; i < 70; i++) {
          const fast = 0.12 + 0.5 * noise(i, 3) ** 2, x = w - ((noise(i, 1) + s * fast) % 1) * (w + 20), long_ = ceil(fast * 18);
          box(x, noise(i, 2) * h, long_, 1, pack(mix(dark, WHITE, 0.25 + fast)));
        }
        planet(s, w / 2, h * 0.47, round(h * (0.24 + 0.012 * s)), pack(PINK), dark);
        const big = max(floor((w * 0.86) / 53), 1), wide = long("THE WIRED", big), x0 = floor((w - wide) / 2), y0 = floor(h * 0.47 - 3.5 * big);
        [..."THE WIRED"].forEach((letter, i) => {
          const since = s - 0.35 - i * 0.11;
          if (since < 0) return;
          const y = y0 - round(max(1 - since / 0.18, 0) * 9), x = x0 + i * 6 * big;
          text(letter, x + 2, y + 2, big, pack(rgb("d94f86")));
          text(letter, x, y, big, pack(WHITE));
        });
      } else if (at < 12) {
        // From a train: the poles run past and the wires rise and fall.
        const s = at - 6 + turn * 6, evening = [["3b2a63", "d9577a", "ffc27a"], ["152a55", "3f7ab0", "ffd9b0"], ["2a1440", "8a2f6b", "ff8f6b"], ["0f1535", "3a3b7a", "f2a0a8"]][turn % 4].map(rgb);
        heaven(`run ${turn}`, ...evening, h * 0.8);
        disc(w * 0.68, h * 0.56, h * 0.21, pack(mix(evening[2], WHITE, 0.55)));
        for (const [speed, high, c] of [[7, 0.72, mix(evening[1], evening[0], 0.45)], [22, 0.8, mix(evening[0], [0, 0, 0], 0.25)]])
          for (let x = 0; x < w; x++) { const u = x + s * speed; box(x, h * high - 7 * sin(u * 0.03) - 4 * sin(u * 0.071 + 1), 1, h, pack(c)); }
        const ink = pack(mix(evening[0], [0, 0, 0], 0.72)), GAP = 104, off = (s * 88) % GAP;
        for (let x = -off - GAP; x < w + GAP; x += GAP) {
          box(x, h * 0.16, 5, h, ink); box(x - 13, h * 0.2, 31, 2, ink); box(x - 10, h * 0.28, 25, 2, ink);
          for (const [i, y, sag] of [[-11, 0.2, 15], [16, 0.2, 17], [-8, 0.28, 13], [13, 0.28, 15], [2, 0.36, 19]]) cable(x + i, h * y, x + i + GAP, h * y, sag, ink);
        }
        for (let i = 0; i < 26; i++) box(w - ((noise(i, 5) + s * 1.1) % 1) * (w + 60), h - 1 - floor(noise(i, 6) * 13), 12 + 26 * noise(i, 7), 1 + (i & 1), ink);
      } else {
        const s = at - 12, flip = at >= 15, [a, b] = [["ff91b7", "3c4271"], ["ffd98a", "7a2f5c"], ["8fd0ff", "2a2f66"], ["ff91b7", "2b1d45"]][(turn * 2 + flip) % 4].map((c) => pack(rgb(c)));
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) buf[i++] = (floor((flip ? x - y : x + y) + s * 46) % 44 + 44) % 44 < 22 ? a : b;
        const word = ["WATCH", "READ", "LIST", "SLEEP", "AGAIN", "WATCH", "READ", "SLEEP", "AGAIN", "WIRED"][(turn * 2 + flip) % 10], big = max(floor((w * 0.56) / long(word, 1)), 1);
        const x = flip ? w * 0.06 : w * 0.94 - long(word, big), y = h * 0.5 - 3.5 * big, bob = abs(sin(s * PI * 2)) * 5;
        text(word, x + 3, y + 3, big, pack(rgb("15122b")));
        text(word, x, y, big, pack(WHITE));
        asleep(flip ? w * 0.94 - 64 : w * 0.06, h * 0.5 - 32 - bob, T, 2);
      }
    };

    const CREDITS = ["THE WIRED", "", "THE SLEEPER", "AS ITSELF", "", "CROWS  3", "TRAINS  1", "WIRES  MANY", "", "DRAWN BY", "THIS PAGE", "", "MADE BY", "KHALIL_56", "", "GOOD NIGHT"];
    const ending = (T) => {
      const t = T - ENDS[0], top = rgb("0b0d22"), mid = rgb("171c42"), low = rgb("3a3a72");
      heaven("end", top, mid, low, h);
      starry(T, 1, mix(top, mid, 0.5), h);
      const x = w * 0.72, y = h * 0.44;
      disc(x, y, h * 0.42, pack(rgb("3b3f7c")), 0.75);
      disc(x, y, h * 0.27, pack(rgb("ffeecb")));
      for (const [i, j, r] of [[-0.09, -0.08, 0.05], [0.1, 0.06, 0.07], [0.03, -0.15, 0.035], [-0.12, 0.09, 0.04]]) disc(x + i * h, y + j * h, r * h, pack(rgb("f2d9b4")));
      const ink = pack(rgb("090a1a")), line = h * 0.72;
      for (const [d, sag] of [[0, 0], [9, 3], [17, 5]]) cable(0, line + d, w, line + d - 5, sag, ink);
      box(w * 0.53, line - 1, w * 0.4, 3, ink);
      asleep(x - 16, line - 33, T);
      dreams(x - 14, line - 24, T, pack(mid));
      CREDITS.forEach((s, i) => text(s, floor(w * 0.07), h + i * 15 - t * ((CREDITS.length * 15 + h) / 88), i % 3 && i ? 1 : 2, pack(i % 3 ? WHITE : PINK)));
    };

    const draw = (ep, T) => {
      sprites.length = 0;
      if (inside(T, OPENS)) opening(T);
      else if (inside(T, ENDS)) ending(T);
      else town(ep, T);
      // Cuts between the parts go through black.
      let light = 1;
      for (const cut of [0, ...OPENS, ...ENDS, LONG]) light = min(light, clamp(abs(T - cut) / 0.5));
      pen.putImageData(image, 0, 0);
      if (sleeper.complete && sleeper.naturalWidth) {
        pen.imageSmoothingEnabled = false;
        for (const [at, x, y, by] of sprites) pen.drawImage(sleeper, at * 32, 0, 32, 32, x, y, 32 * by, 32 * by);
      }
      if (light < 1) {
        pen.fillStyle = "#000";
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grain(x, y) > light) pen.fillRect(x, y, 1, 1);
      }
    };
    /** Fits the picture into a box of this many pixels; every dot of it is a whole square. */
    const fit = (wide, high, goal) => {
      const sharp = devicePixelRatio || 1, k = max(round((high * sharp) / goal), 1);
      size(max(ceil((wide * sharp) / k), 8), max(ceil((high * sharp) / k), 8));
      canvas.style.width = `${(w * k) / sharp}px`;
      canvas.style.height = `${(h * k) / sharp}px`;
      return [w, h];
    };
    return { size, fit, draw, canvas };
  };
  // ---------------------------------------------------------------- the words

  const T = {
    en: {
      region: "Player demo", title: "The WIRED", eps: ["Clear sky", "Rain", "Snow"], ep: (n) => `Episode ${n}`, by: "A demo drawn by this page, without sound.",
      play: "Play", pause: "Pause", line: "Timeline", volume: (n) => `Volume ${n}%`, muted: "Muted", unmuted: "Unmuted", speed: (n) => `Speed ${n}×`,
      sec: (n) => `${n < 0 ? "−" : "+"}${abs(n)} s`, skip: ["Skip intro", "Skip outro"], skipped: ["Intro skipped", "Outro skipped"],
      subs: "Subtitles", none: "No subtitles", audio: "Audio track", tongues: ["English", "Arabic", "Russian", "Japanese"], list: "Episodes", help: "Keyboard shortcuts",
      noNext: "No next episode", noPrev: "No previous episode", over: "Episode finished", next: (s) => `Next: ${s}`, resume: (s) => `Resuming from ${s}`,
      shot: "In the app this goes to Pictures/TheWIRED", full: "Fullscreen", shrink: "Shrink the player", expand: "Expand the player", close: "Close",
      stats: "Playback statistics", rows: ["Picture", "Frames", "Speed", "Video file", "Sound"], drawn: "none, drawn as you watch", mute: "none",
      point: "Point at a key to see what it does.", tap: "Press a key and watch the player.", space: "Space", room: "Room code", friend: "Suhail", theirs: "The friend’s screen: play or pause",
      joined: "joined", chat: { ready: "Ready.", pause: "Why did we stop?", again: "Finally.", 0: "I liked that song.", 1: "Straight to the next one.", back: "Once more? Fine.", on: "Wait, what happened there?", next: "One more, then sleep.", mine: "One second, tea." },
      does: { play: "Play or pause", back5: "Back 5 seconds", on5: "Forward 5 seconds", back10: "Back 10 seconds", on10: "Forward 10 seconds", louder: "Volume up", quieter: "Volume down", mute: "Mute", full: "Fullscreen", esc: "Leave fullscreen, then shrink the player", next: "Next episode", prev: "Previous episode", list: "Episode list", skip: "Skip the intro or outro, or 85 seconds", subs: "Next subtitles", audio: "Next audio track", slower: "Slower", faster: "Faster", normal: "Normal speed", jump: (n) => `Jump to ${n}%`, start: "To the start", end: "Near the end", frameBack: "One frame back", frameOn: "One frame forward", stats: "Playback statistics", help: "All shortcuts", ctrl: "Hold it, then press S for a screenshot", shot: "Take a screenshot" },
    },
    ar: {
      region: "مشغّل تجريبي", title: "The WIRED", eps: ["سماء صافية", "مطر", "ثلج"], ep: (n) => `الحلقة ${n}`, by: "عرض تجريبي ترسمه هذه الصفحة، بلا صوت.",
      play: "تشغيل", pause: "إيقاف مؤقت", line: "شريط التقدّم", volume: (n) => `الصوت ${n}%`, muted: "تم كتم الصوت", unmuted: "تم إلغاء الكتم", speed: (n) => `السرعة ${n}×`,
      sec: (n) => `${n < 0 ? "−" : "+"}${abs(n)} ث`, skip: ["تخطي المقدمة", "تخطي الخاتمة"], skipped: ["تم تخطّي المقدمة", "تم تخطّي الخاتمة"],
      subs: "الترجمة", none: "بدون ترجمة", audio: "المسار الصوتي", tongues: ["الإنجليزية", "العربية", "الروسية", "اليابانية"], list: "الحلقات", help: "اختصارات لوحة المفاتيح",
      noNext: "لا توجد حلقة تالية", noPrev: "لا توجد حلقة سابقة", over: "انتهت الحلقة", next: (s) => `التالية: ${s}`, resume: (s) => `استئناف من ${s}`,
      shot: "في التطبيق تُحفظ اللقطة في Pictures/TheWIRED", full: "ملء الشاشة", shrink: "تصغير المشغّل", expand: "تكبير المشغّل", close: "إغلاق",
      stats: "إحصائيات التشغيل", rows: ["الصورة", "الإطارات", "السرعة", "ملف الفيديو", "الصوت"], drawn: "لا يوجد، يُرسم أثناء المشاهدة", mute: "لا يوجد",
      point: "مرّر على أي مفتاح لتعرف وظيفته.", tap: "اضغط أي مفتاح وراقب المشغّل.", space: "Space", room: "رمز الغرفة", friend: "سهيل", theirs: "شاشة صديقك: تشغيل أو إيقاف",
      joined: "انضم", chat: { ready: "أنا جاهز.", pause: "لماذا توقفنا؟", again: "أخيرًا.", 0: "كانت أغنية جميلة.", 1: "إلى التالية مباشرة.", back: "مرة أخرى؟ حسنًا.", on: "لحظة، ماذا حدث هناك؟", next: "حلقة واحدة ثم ننام.", mine: "ثانية، أجيب الشاي." },
      does: { play: "تشغيل أو إيقاف مؤقت", back5: "رجوع 5 ثوانٍ", on5: "تقديم 5 ثوانٍ", back10: "رجوع 10 ثوانٍ", on10: "تقديم 10 ثوانٍ", louder: "رفع الصوت", quieter: "خفض الصوت", mute: "كتم الصوت", full: "ملء الشاشة", esc: "الخروج من ملء الشاشة ثم تصغير المشغّل", next: "الحلقة التالية", prev: "الحلقة السابقة", list: "قائمة الحلقات", skip: "تخطّي المقدمة أو الخاتمة، أو 85 ثانية", subs: "الترجمة التالية", audio: "المسار الصوتي التالي", slower: "أبطأ", faster: "أسرع", normal: "السرعة الأصلية", jump: (n) => `الانتقال إلى ${n}%`, start: "إلى البداية", end: "قرب النهاية", frameBack: "إطار للخلف", frameOn: "إطار للأمام", stats: "إحصائيات التشغيل", help: "كل الاختصارات", ctrl: "اضغطه ثم اضغط S لالتقاط صورة", shot: "التقاط صورة" },
    },
    ru: {
      region: "Демонстрация плеера", title: "The WIRED", eps: ["Ясное небо", "Дождь", "Снег"], ep: (n) => `Серия ${n}`, by: "Демонстрация: её рисует сама страница, без звука.",
      play: "Пуск", pause: "Пауза", line: "Шкала времени", volume: (n) => `Громкость ${n}%`, muted: "Без звука", unmuted: "Звук включён", speed: (n) => `Скорость ${n}×`,
      sec: (n) => `${n < 0 ? "−" : "+"}${abs(n)} с`, skip: ["Пропустить опенинг", "Пропустить эндинг"], skipped: ["Опенинг пропущен", "Эндинг пропущен"],
      subs: "Субтитры", none: "Без субтитров", audio: "Звуковая дорожка", tongues: ["Английский", "Арабский", "Русский", "Японский"], list: "Серии", help: "Сочетания клавиш",
      noNext: "Следующей серии нет", noPrev: "Предыдущей серии нет", over: "Серия закончилась", next: (s) => `Далее: ${s}`, resume: (s) => `Продолжение с ${s}`,
      shot: "В приложении снимок попадёт в Pictures/TheWIRED", full: "Во весь экран", shrink: "Свернуть плеер", expand: "Развернуть плеер", close: "Закрыть",
      stats: "Статистика воспроизведения", rows: ["Картинка", "Кадры", "Скорость", "Видеофайл", "Звук"], drawn: "нет, рисуется на ходу", mute: "нет",
      point: "Наведите на клавишу, чтобы узнать, что она делает.", tap: "Нажмите клавишу и смотрите на плеер.", space: "Пробел", room: "Код комнаты", friend: "Сухайль", theirs: "Экран друга: пуск или пауза",
      joined: "в комнате", chat: { ready: "Я готов.", pause: "Почему остановились?", again: "Наконец-то.", 0: "А песня была хорошая.", 1: "Сразу к следующей.", back: "Ещё раз? Ладно.", on: "Стой, а что там было?", next: "Ещё одна, и спать.", mine: "Секунду, чай." },
      does: { play: "Пуск или пауза", back5: "Назад на 5 секунд", on5: "Вперёд на 5 секунд", back10: "Назад на 10 секунд", on10: "Вперёд на 10 секунд", louder: "Громче", quieter: "Тише", mute: "Без звука", full: "Во весь экран", esc: "Выйти из полного экрана, затем свернуть плеер", next: "Следующая серия", prev: "Предыдущая серия", list: "Список серий", skip: "Пропустить опенинг, эндинг или 85 секунд", subs: "Следующие субтитры", audio: "Следующая дорожка", slower: "Медленнее", faster: "Быстрее", normal: "Обычная скорость", jump: (n) => `Перейти к ${n}%`, start: "В начало", end: "Почти в конец", frameBack: "Кадр назад", frameOn: "Кадр вперёд", stats: "Статистика воспроизведения", help: "Все клавиши", ctrl: "Нажмите её, затем S, чтобы сделать снимок", shot: "Сделать снимок" },
    },
  }[lang];
  const TONGUES = ["en", "ar", "ru"];
  // Said once a minute, in step with the train and the falling star.
  const TALK = [
    [13.5, 17, "The last train just left.", "مضى القطار الأخير للتو.", "Последний поезд ушёл."],
    [19, 22, "So who is still awake?", "فمن لا يزال مستيقظًا؟", "И кто ещё не спит?"],
    [24, 27.5, "Us, and the wires.", "نحن، والأسلاك.", "Мы и провода."],
    [30, 33.5, "They hum when it gets cold.", "تطنّ عندما يبرد الجو.", "Они гудят, когда холодает."],
    [36, 38.5, "One more episode?", "حلقة أخرى؟", "Ещё серию?"],
    [39.5, 43, "We said that an hour ago.", "قلنا هذا قبل ساعة.", "Мы говорили это час назад."],
  ];
  const LATER = [
    [[46.6, 49.5, "There, a falling star!", "هناك، شهاب!", "Вон, звезда упала!"], [50.5, 54.5, "I wish for a second season.", "أتمنى موسمًا ثانيًا.", "Загадываю второй сезон."]],
    [[46.6, 49.5, "The rain turned the volume up.", "المطر رفع الصوت.", "Дождь прибавил громкость."], [50.5, 54.5, "At least somebody has an umbrella.", "على الأقل مع أحدهم مظلة.", "Хоть у кого-то есть зонт."]],
    [[46.6, 49.5, "Even the trains are quiet now.", "حتى القطارات هادئة الآن.", "Теперь даже поезда тихие."], [50.5, 54.5, "Shh. Somebody is asleep.", "هس. هناك من ينام.", "Тсс. Кто-то спит."]],
  ];
  const SONG = [["♪ Close your eyes, the wires are singing", "♪ أغمض عينيك، فالأسلاك تغنّي", "♪ Закрой глаза, поют провода"], ["♪ Every window is a small screen", "♪ كل نافذة شاشة صغيرة", "♪ Любое окно — это тоже экран"], ["♪ And the night has one more episode", "♪ وفي الليل حلقة أخرى", "♪ У ночи в запасе ещё одна серия"]];
  const spoken = (ep, t) => {
    if (inside(t, OPENS)) { const s = t - OPENS[0]; return s % 6 > 0.4 && s % 6 < 5.6 ? SONG[floor(s / 6) % 3] : null; }
    if (inside(t, ENDS)) return null;
    const at = t % 60;
    return [...TALK, ...LATER[ep]].find((c) => at >= c[0] && at < c[1])?.slice(2) ?? null;
  };

  // --------------------------------------------------------------- the player

  const make = (tag, props = {}, ...inner) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in el ? (el[k] = v) : el.setAttribute(k, v);
    el.append(...inner);
    return el;
  };
  // The app's own icons.
  const ICONS = {
    play: "M7 4.5v15a1 1 0 0 0 1.5.9l11.5-7.5a1 1 0 0 0 0-1.7L8.5 3.6A1 1 0 0 0 7 4.5z",
    pause: "M7.5 4.5h1.6a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7.5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM14.9 4.5h1.6a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-1.6a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z",
    prev: "M19 5v14L8 12zM5 5v14", next: "M5 4.5v15l10-7.5zM19 5v14",
    loud: "M11 5 6.5 9H3v6h3.5L11 19zM15 9a4.2 4.2 0 0 1 0 6M17.8 6.2a8.2 8.2 0 0 1 0 11.6", mute: "M11 5 6.5 9H3v6h3.5L11 19zM15.5 9.5l5 5M20.5 9.5l-5 5",
    subs: "M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM7 11h4M14 11h3M7 15h2M12 15h5",
    audio: "M9 18V5.5l11-2V16M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
    full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", less: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
    close: "M18 6 6 18M6 6l12 12", on: "M13 18l7-6-7-6zM4 18l7-6-7-6z", back: "M11 18l-7-6 7-6zM20 18l-7-6 7-6z",
    help: "M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8",
    shot: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3zM9 13a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  };
  const icon = (name) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    svg.to = (other) => path.setAttribute("d", ICONS[other]);
    return svg;
  };
  const clock = (t) => `${floor(t / 60)}:${String(floor(t % 60)).padStart(2, "0")}`;

  const st = { ep: 0, t: OPENS[0] + 0.6, playing: false, volume: 100, muted: false, speed: 1, subs: TONGUES.indexOf(lang), audio: 3, panel: null, stats: false, mini: false, hold: false };
  const left = [0, 0, 0];

  const button = (name, label, act) => {
    const b = make("button", { type: "button", title: label }, icon(name));
    b.setAttribute("aria-label", label);
    b.addEventListener("click", act);
    return b;
  };
  const slider = (cls, label, most) => {
    const el = make("div", { className: cls, tabIndex: 0 });
    el.setAttribute("role", "slider");
    el.setAttribute("aria-label", label);
    el.setAttribute("aria-valuemin", 0);
    el.setAttribute("aria-valuemax", most);
    return el;
  };
  /** Follows a pointer over a slider; hands over how far along it is, 0 to 1. */
  const slide = (el, move) => {
    const at = (e) => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width); };
    el.addEventListener("pointerdown", (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); move(at(e), true); });
    el.addEventListener("pointermove", (e) => { if (el.hasPointerCapture(e.pointerId)) move(at(e), true); });
    return at;
  };

  const reel = film(make("canvas", { className: "film" }));
  const says = make("p", { className: "says" });
  const osd = make("div", { className: "osd" });
  osd.setAttribute("role", "status");
  const flash = make("div", { className: "flash", ariaHidden: "true" }, icon("play"));
  const glass = make("div", { className: "glass" });
  const heading = make("b"), under = make("span");
  const shrink = button("less", T.shrink, () => acts.esc());
  const grow = button("full", T.expand, () => expand());
  const shut = button("close", T.close, () => { play(false); expand(false); });
  const top = make("div", { className: "head" }, make("div", { className: "name" }, heading, under), shrink, grow, shut);
  const skip = make("button", { type: "button", className: "pass" });
  skip.addEventListener("click", () => acts.skip());
  const track = slider("track", T.line, LONG), done = make("i", { className: "done" });
  for (const [from, to] of [OPENS, ENDS]) {
    const mark = make("i", { className: "mark" });
    mark.style.left = `${(from / LONG) * 100}%`;
    mark.style.width = `${((to - from) / LONG) * 100}%`;
    track.append(mark);
  }
  const peek = film(make("canvas")), peekAt = make("span"), peeks = make("div", { className: "peek", hidden: true }, peek.canvas, peekAt);
  peek.size(192, 108);
  track.append(done, peeks);
  const time = make("span", { className: "time" });
  const [bPlay, bMute] = [button("play", T.play, () => acts.play()), button("loud", T.does.mute, () => acts.mute())];
  const volume = slider("volume", T.volume(100), 100), level = make("i");
  volume.append(level);
  const [bSubs, bAudio, bList, bHelp, bFull] = [["subs", T.subs, "subs"], ["audio", T.audio, "audio"], ["list", T.list, "list"], ["help", T.help, "help"], ["full", T.full, "full"]].map(([i, label, act]) => button(i, label, () => acts[act]()));
  const bSpeed = make("button", { type: "button", className: "rate", title: T.does.faster, textContent: "1×" });
  bSpeed.addEventListener("click", () => speed(st.speed >= 2 ? 0.5 : st.speed + 0.25));
  const buttons = make("div", { className: "row" }, bPlay, button("prev", T.does.prev, () => acts.prev()), button("next", T.does.next, () => acts.next()), bMute, volume, make("span", { className: "gap" }), bSubs, bAudio, bSpeed, bList, bHelp, bFull);
  buttons.children[1].classList.add("spare"); bAudio.classList.add("spare"); bHelp.classList.add("spare");
  const foot = make("div", { className: "tools" }, make("div", { className: "about" }, time), track, buttons);
  const sheet = make("div", { className: "sheet", hidden: true }), facts = make("dl", { className: "stats", hidden: true });
  const player = make("div", { className: "player", tabIndex: 0, dir: "ltr" }, reel.canvas, glass, says, facts, flash, top, foot, skip, osd, sheet);
  player.setAttribute("role", "region");
  player.setAttribute("aria-label", T.region);
  const poster = frame.querySelector("img");
  const recall = make("button", { type: "button", className: "press recall", textContent: T.expand, hidden: true });
  recall.addEventListener("click", () => expand());
  poster.hidden = true;
  frame.classList.add("live");
  frame.append(player, recall);
  frame.after(make("p", { className: "status", textContent: T.by }));

  let hush = 0, added = 0, addedAt = 0, seen = false, awake = 0, kept = null;
  const tell = (name, words) => {
    osd.replaceChildren(icon(name), make("span", { textContent: words, dir: "auto" }));
    osd.classList.add("on");
    clearTimeout(hush);
    hush = setTimeout(() => osd.classList.remove("on"), 1500);
  };
  const blink = (name) => {
    flash.firstChild.to(name);
    if (!still.matches) flash.animate([{ opacity: 1, transform: "scale(0.8)" }, { opacity: 0, transform: "scale(1.5)" }], { duration: 500, easing: "ease-out" });
  };
  /** The buttons go away when nothing moves for a while. */
  const stir = () => {
    player.classList.remove("idle");
    clearTimeout(awake);
    awake = setTimeout(() => { if (st.playing && !st.panel && !foot.matches(":hover, :focus-within")) player.classList.add("idle"); }, 2600);
  };

  const play = (on, shown = false) => {
    if (on === st.playing) return;
    st.playing = on;
    bPlay.firstChild.to(on ? "pause" : "play");
    bPlay.title = on ? T.pause : T.play;
    bPlay.setAttribute("aria-label", bPlay.title);
    if (shown) blink(on ? "play" : "pause");
    stir();
    send();
    ask();
  };
  const seek = (t, why) => {
    const was = st.t;
    st.t = clamp(t, 0, LONG - 1 / FPS);
    send(why ?? (st.t < was - 4 ? "back" : st.t > was + 60 ? "on" : null));
    dirty = true;
    ask();
  };
  const move = (by) => {
    const now = performance.now();
    added = now - addedAt < 800 && added * by > 0 ? added + by : by;
    addedAt = now;
    seek(st.t + by);
    tell(by < 0 ? "back" : "on", T.sec(added));
  };
  const speed = (v) => {
    st.speed = clamp(v, 0.5, 2);
    bSpeed.textContent = `${st.speed}×`;
    tell("on", T.speed(st.speed));
    send();
  };
  const loud = (v) => {
    st.volume = clamp(round(v), 0, 100);
    st.muted = false;
    hear();
    tell(st.volume ? "loud" : "mute", T.volume(st.volume));
  };
  const hear = () => {
    const now = st.muted ? 0 : st.volume;
    level.style.width = `${now}%`;
    volume.setAttribute("aria-valuenow", now);
    volume.setAttribute("aria-valuetext", st.muted ? T.muted : T.volume(st.volume));
    bMute.firstChild.to(now ? "loud" : "mute");
  };
  const enter = (ep, t = 0) => {
    left[st.ep] = st.t;
    st.ep = ep;
    st.t = t;
    names();
    send("next");
    dirty = true;
    ask();
  };
  const jumpTo = (ep) => {
    if (ep < 0 || ep > 2) return tell(ep < 0 ? "prev" : "next", ep < 0 ? T.noPrev : T.noNext);
    const at = left[ep] > 20 && left[ep] < ENDS[0] ? left[ep] : 0;
    enter(ep, at);
    tell("play", at ? T.resume(clock(at)) : `${T.ep(ep + 1)}: ${T.eps[ep]}`);
  };
  const names = () => {
    heading.textContent = T.title;
    under.textContent = `${T.ep(st.ep + 1)}: ${T.eps[st.ep]}`;
  };
  const finish = () => {
    if (st.ep < 2) { const next = st.ep + 1; enter(next); tell("next", T.next(`${T.ep(next + 1)}: ${T.eps[next]}`)); }
    else { st.t = LONG - 1 / FPS; play(false); tell("pause", T.over); }
  };
  const isFull = () => document.fullscreenElement === player || player.classList.contains("full");
  const fill = (on) => {
    player.classList.toggle("full", on);
    document.documentElement.classList.toggle("covered", on);
    (on ? document.body : frame).append(player);
    player.focus({ preventScroll: true });
    fit();
  };

  const show = (what) => {
    st.panel = st.panel === what ? null : what;
    sheet.hidden = !st.panel;
    sheet.replaceChildren();
    stir();
    if (!st.panel) return player.focus({ preventScroll: true });
    const out = button("close", T.close, () => show(st.panel));
    sheet.append(make("div", { className: "title" }, make("b", { textContent: what === "list" ? `${T.list} — ${T.title}` : T.help, dir: "auto" }), out));
    if (what === "help") {
      const table = part.querySelector(".list table").cloneNode(true);
      sheet.append(table);
      sheet.dir = document.documentElement.dir;
      out.focus({ preventScroll: true });
      return;
    }
    sheet.dir = document.documentElement.dir;
    T.eps.forEach((name, ep) => {
      const view = film(make("canvas")), b = make("button", { type: "button" }, view.canvas, make("span", {}, make("b", { textContent: T.ep(ep + 1) }), name, make("small", { textContent: clock(LONG) })));
      view.size(192, 108);
      view.draw(ep, 304);
      if (ep === st.ep) b.setAttribute("aria-current", "true");
      b.addEventListener("click", () => { show("list"); if (ep !== st.ep) jumpTo(ep); play(true); });
      sheet.append(b);
      if (ep === st.ep) b.focus({ preventScroll: true });
    });
  };

  const expand = (back = true) => {
    if (!st.mini) return;
    st.mini = false;
    player.classList.remove("mini");
    frame.append(player);
    poster.hidden = recall.hidden = true;
    if (back) { part.querySelector(".cinema").scrollIntoView({ block: "center" }); player.focus({ preventScroll: true }); }
    fit();
  };
  const shrinkIt = () => {
    st.mini = true;
    player.classList.add("mini");
    document.body.append(player);
    poster.hidden = recall.hidden = false;
    player.focus({ preventScroll: true });
    fit();
  };

  const acts = {
    play: () => play(!st.playing, true),
    back5: () => move(-5), on5: () => move(5), back10: () => move(-10), on10: () => move(10),
    louder: () => loud(st.volume + 5), quieter: () => loud(st.volume - 5),
    mute: () => { st.muted = !st.muted; hear(); tell(st.muted ? "mute" : "loud", st.muted ? T.muted : T.unmuted); },
    full: () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (player.classList.contains("full")) fill(false);
      else {
        if (st.mini) expand(false);
        // Not every browser lends its screen, or says that it will not; then the player fills the page.
        const late = setTimeout(() => { if (!isFull()) fill(true); }, 900);
        player.requestFullscreen?.().then(() => clearTimeout(late), () => { clearTimeout(late); fill(true); });
      }
      player.focus({ preventScroll: true });
    },
    esc: () => {
      if (st.panel) show(st.panel);
      else if (isFull()) acts.full();
      else if (!st.mini) shrinkIt();
    },
    next: () => jumpTo(st.ep + 1), prev: () => jumpTo(st.ep - 1),
    list: () => show("list"), help: () => show("help"),
    stats: () => { st.stats = !st.stats; facts.hidden = !st.stats; dirty = true; ask(); },
    skip: () => {
      const which = [OPENS, ENDS].findIndex((s) => inside(st.t, s));
      if (which < 0) { seek(st.t + 85); return tell("on", T.sec(85)); }
      seek([OPENS, ENDS][which][1] + 0.6, which);
      tell("next", T.skipped[which]);
    },
    subs: () => { st.subs = (st.subs + 1) % 4; dirty = true; ask(); tell("subs", st.subs > 2 ? T.none : `${T.subs}: ${T.tongues[st.subs]}`); },
    audio: () => { st.audio = (st.audio + 1) % 4; tell("audio", `${T.audio}: ${T.tongues[st.audio]}`); },
    slower: () => speed(st.speed - 0.25), faster: () => speed(st.speed + 0.25), normal: () => speed(1),
    start: () => { seek(0); tell("back", clock(0)); }, end: () => { seek(LONG - 8); tell("on", clock(LONG - 8)); },
    frameBack: () => { play(false); seek((round(st.t * FPS) - 1) / FPS + 1e-4, ""); }, frameOn: () => { play(false); seek((round(st.t * FPS) + 1) / FPS + 1e-4, ""); },
    shot: () => {
      if (!still.matches) reel.canvas.animate([{ filter: "brightness(6)" }, { filter: "none" }], { duration: 420, easing: "ease-out" });
      tell("shot", T.shot);
    },
  };
  for (let n = 0; n < 10; n++) acts[`jump${n}`] = () => { seek((n / 10) * LONG + 0.6); tell(n ? "on" : "back", clock(st.t)); };

  // --------------------------------------------------- the picture on the screen

  let dirty = true, drawn = -1, waiting = false, before = 0, spokenNow, second = -1, frames = 0, rate = 0, rated = 0;
  const fit = () => {
    const wide = player.clientWidth, high = player.clientHeight;
    if (!wide || !high) return;
    // The picture keeps its shape on a screen that has another one.
    const w = min(wide, (high * 16) / 9), h = min(high, (wide * 9) / 16);
    const box = [w, h].map(ceil);
    reel.fit(box[0], box[1], 144);
    reel.canvas.style.left = `${(wide - box[0]) / 2}px`;
    reel.canvas.style.top = `${(high - box[1]) / 2}px`;
    reel.canvas.style.clipPath = `inset(0 ${max(parseFloat(reel.canvas.style.width) - box[0], 0)}px ${max(parseFloat(reel.canvas.style.height) - box[1], 0)}px 0)`;
    dirty = true;
    ask();
  };
  const paint = () => {
    const at = floor(st.t * FPS + 1e-3);
    if (at === drawn && !dirty) return;
    drawn = at;
    const t = at / FPS;
    reel.draw(st.ep, t);
    frames++;
    done.style.width = `${(t / LONG) * 100}%`;
    const which = [OPENS, ENDS].findIndex((s) => inside(t, s));
    if (skip.which !== which) {
      skip.which = which;
      skip.hidden = which < 0;
      player.classList.toggle("can", which >= 0);
      if (which >= 0) {
        skip.textContent = T.skip[which];
        player.style.setProperty("--pass", `${skip.offsetWidth}px`);
      }
    }
    const line = st.subs < 3 ? spoken(st.ep, t)?.[st.subs] ?? "" : "";
    if (line !== spokenNow) {
      spokenNow = line;
      says.textContent = line;
      says.lang = TONGUES[st.subs] ?? lang;
      says.dir = st.subs === 1 ? "rtl" : "ltr";
    }
    if (floor(t) !== second || dirty) {
      second = floor(t);
      time.textContent = `${clock(t)} / ${clock(LONG)}`;
      track.setAttribute("aria-valuenow", second);
      track.setAttribute("aria-valuetext", clock(t));
    }
    if (st.stats && (dirty || at % 12 === 0)) {
      const values = [`${reel.canvas.width} × ${reel.canvas.height}`, `${rate} / ${FPS}`, `${st.speed}×`, T.drawn, T.mute];
      facts.replaceChildren(...T.rows.flatMap((r, i) => [make("dt", { textContent: r }), make("dd", { textContent: values[i] })]));
      facts.dir = document.documentElement.dir;
    }
    dirty = false;
  };
  const step = (ms) => {
    waiting = false;
    const passed = min((ms - before) / 1000, 0.25);
    before = ms;
    if (st.playing) {
      st.t += passed * (st.hold ? 2 : st.speed);
      if (st.t >= LONG) finish();
    }
    if (ms - rated > 1000) { rate = round((frames * 1000) / (ms - rated)); frames = 0; rated = ms; }
    paint();
    follow(passed);
    if (st.playing || mate.playing) ask();
  };
  const ask = () => {
    if (waiting || !(seen || st.mini || isFull())) return;
    waiting = true;
    requestAnimationFrame((ms) => { if (ms - before > 400) before = ms - 16; step(ms); });
  };

  // ------------------------------------------------------------ hand and touch

  let touch = false, had = false, holding = 0, tapped = 0, side = 0;
  glass.addEventListener("pointerdown", (e) => {
    touch = e.pointerType === "touch";
    had = player.contains(document.activeElement);
    if (!touch) return;
    holding = setTimeout(() => { st.hold = true; play(true); tell("on", "2×"); clearTimeout(hush); }, 450);
  });
  const release = () => { clearTimeout(holding); if (st.hold) { osd.classList.remove("on"); setTimeout(() => { st.hold = false; }); } };
  for (const end of ["pointerup", "pointercancel", "pointerleave"]) glass.addEventListener(end, release);
  glass.addEventListener("contextmenu", (e) => { if (touch) e.preventDefault(); });
  glass.addEventListener("click", (e) => {
    if (st.hold) return;
    if (!touch) {
      // The first click takes the keys; the next ones play and pause.
      if (!had) { player.focus({ preventScroll: true }); return play(true); }
      return acts.play();
    }
    const b = glass.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, now = performance.now(), where = u < 0.35 ? -1 : u > 0.65 ? 1 : 0;
    if (now - tapped < 340 && where === side) { if (where) move(where * 10); else acts.play(); }
    else if (player.classList.contains("idle")) stir();
    else if (st.playing) player.classList.add("idle");
    else acts.play();
    tapped = now;
    side = where;
  });
  glass.addEventListener("dblclick", () => { if (!touch) acts.full(); });
  player.addEventListener("pointermove", stir);
  player.addEventListener("pointerleave", () => { if (st.playing && !st.panel) player.classList.add("idle"); });
  const along = slide(track, (u) => seek(u * LONG));
  track.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const u = along(e), wide = track.clientWidth;
    peeks.hidden = false;
    peeks.style.left = `${clamp(u * wide, 84, wide - 84)}px`;
    peekAt.textContent = clock(u * LONG);
    peek.draw(st.ep, floor(u * LONG) + 0.5);
  });
  track.addEventListener("pointerleave", () => { peeks.hidden = true; });
  slide(volume, (u) => loud(u * 100));

  // ------------------------------------------------------------------ the keys

  const KEYS = {
    Space: "play", KeyK: "play", ArrowLeft: "back5", ArrowRight: "on5", KeyJ: "back10", KeyL: "on10", ArrowUp: "louder", ArrowDown: "quieter", KeyM: "mute", KeyF: "full", F11: "full", Escape: "esc",
    KeyN: "next", KeyB: "prev", KeyE: "list", KeyS: "skip", KeyC: "subs", KeyA: "audio", BracketLeft: "slower", BracketRight: "faster", Backspace: "normal", Home: "start", End: "end",
    Comma: "frameBack", Period: "frameOn", KeyI: "stats", Slash: "help",
  };
  for (let n = 0; n < 10; n++) KEYS[`Digit${n}`] = KEYS[`Numpad${n}`] = `jump${n}`;
  const does = (act) => (act.startsWith("jump") ? T.does.jump(+act[4] * 10) : T.does[act]);

  // The board: what is printed on each key in English, Arabic and Russian, and its width
  // in quarters of a key. A number alone is a gap.
  const ROWS = [
    "Escape:Esc 4 F1:F1 F2:F2 F3:F3 F4:F4 2 F5:F5 F6:F6 F7:F7 F8:F8 2 F9:F9 F10:F10 F11:F11 F12:F12",
    "Backquote:`|ذ|ё Digit1:1 Digit2:2 Digit3:3 Digit4:4 Digit5:5 Digit6:6 Digit7:7 Digit8:8 Digit9:9 Digit0:0 Minus:- Equal:= Backspace:Backspace~8 2 Insert:Ins Home:Home PageUp:PgUp",
    "Tab:Tab~6 KeyQ:Q|ض|й KeyW:W|ص|ц KeyE:E|ث|у KeyR:R|ق|к KeyT:T|ف|е KeyY:Y|غ|н KeyU:U|ع|г KeyI:I|ه|ш KeyO:O|خ|щ KeyP:P|ح|з BracketLeft:[|ج|х BracketRight:]|د|ъ Backslash:\\~6 2 Delete:Del End:End PageDown:PgDn",
    "CapsLock:Caps~7 KeyA:A|ش|ф KeyS:S|س|ы KeyD:D|ي|в KeyF:F|ب|а KeyG:G|ل|п KeyH:H|ا|р KeyJ:J|ت|о KeyK:K|ن|л KeyL:L|م|д Semicolon:;|ك|ж Quote:'|ط|э Enter:Enter~9",
    "ShiftLeft:Shift~9 KeyZ:Z|ئ|я KeyX:X|ء|ч KeyC:C|ؤ|с KeyV:V|ر|м KeyB:B|لا|и KeyN:N|ى|т KeyM:M|ة|ь Comma:,|و|б Period:.|ز|ю Slash:/|ظ|. ShiftRight:Shift~11 6 ArrowUp:↑",
    `ControlLeft:Ctrl~5 MetaLeft:Win~5 AltLeft:Alt~5 Space:${T.space}~25 AltRight:Alt~5 MetaRight:Win~5 ContextMenu:Menu~5 ControlRight:Ctrl~5 2 ArrowLeft:← ArrowDown:↓ ArrowRight:→`,
  ];
  // A phone has room for one key an action, the useful ones first.
  const FEW = ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyM", "KeyF", "KeyN", "KeyB", "KeyE", "KeyS", "KeyC", "KeyA", "BracketLeft", "BracketRight", "Backspace", "Comma", "Period", "Home", "End", "Digit5", "KeyI", "Slash", "ControlLeft"];
  const board = make("div", { className: "board", dir: "ltr" }), tells = make("p", { className: "tells", textContent: matchMedia("(hover: none)").matches ? T.tap : T.point });
  tells.setAttribute("aria-hidden", "true");
  const caps = new Map();
  let ctrl = false;
  const hold = (on) => {
    ctrl = on;
    const key = caps.get("ControlLeft");
    key.classList.toggle("down", on);
    key.setAttribute("aria-pressed", on);
    caps.get("KeyS").classList.toggle("aim", on);
  };
  const strike = (code) => {
    if (code === "ControlLeft") return hold(!ctrl);
    const act = ctrl && code === "KeyS" ? "shot" : KEYS[code];
    // A list in front would hide what the key does.
    if (st.panel && !["list", "help", "esc"].includes(act)) show(st.panel);
    acts[act]();
    if (ctrl) hold(false);
    explain(code, act);
    const b = caps.get(code)?.getBoundingClientRect();
    if (b?.width && b.top < innerHeight && b.bottom > 0) window.sky?.knock(b.left + b.width / 2, b.top + b.height / 2);
  };
  const explain = (code, act = ctrl && code === "KeyS" ? "shot" : KEYS[code]) => {
    const key = caps.get(code);
    tells.replaceChildren(make("kbd", { textContent: act === "shot" ? "Ctrl+S" : key?.dataset.name ?? "", dir: "ltr" }), ` ${code === "ControlLeft" ? T.does.ctrl : does(act)}`);
  };
  ROWS.forEach((row, r) => {
    let at = 1;
    for (const token of row.split(" ")) {
      if (/^\d+$/.test(token)) { at += +token; continue; }
      const [, code, print, wide = 4] = /^(\w+):(.+?)(?:~(\d+))?$/.exec(token), [latin, arabic, russian] = print.split("|");
      const act = KEYS[code], used = act || code === "ControlLeft", other = lang === "ar" ? arabic : lang === "ru" ? russian : null;
      const key = make(used ? "button" : "span", {}, make("b", { textContent: latin }));
      if (other) key.append(make("i", { textContent: other }));
      key.style.gridArea = `${r + 1} / ${at} / auto / span ${wide}`;
      at += +wide;
      if (used) {
        const words = act ? does(act) : T.does.ctrl;
        key.type = "button";
        key.dataset.name = latin;
        key.setAttribute("aria-label", `${latin}: ${words}`);
        key.classList.toggle("twin", !FEW.includes(code));
        key.style.order = FEW.indexOf(code);
        key.addEventListener("click", () => strike(code));
        for (const near of ["pointerenter", "focus"]) key.addEventListener(near, () => explain(code));
        caps.set(code, key);
      } else key.setAttribute("aria-hidden", "true");
      board.append(key);
    }
  });
  hold(false);
  const keys = make("div", { className: "keys" }, board, tells);
  part.querySelector(".cinema").append(keys);

  const SIGNS = { " ": "Space", "[": "BracketLeft", "]": "BracketRight", ",": "Comma", ".": "Period", "/": "Slash", "?": "Slash" };
  /** By its place, so that every layout works; by its letter when the place is not known. */
  const placed = (e) => e.code || SIGNS[e.key] || (/^\w$/.test(e.key) ? `${/\d/.test(e.key) ? "Digit" : "Key"}${e.key.toUpperCase()}` : e.key);
  const answer = (e) => {
    if (e.altKey || e.metaKey) return;
    // A button that has the focus answers these two by itself.
    if ((e.code === "Space" || e.code === "Enter") && e.target.closest("button")) return;
    const code = placed(e);
    if (st.panel && sheet.contains(e.target) && /^Arrow(Up|Down)$/.test(code)) {
      if (st.panel === "help") return;
      const all = [...sheet.querySelectorAll(":scope > button")], next = all.indexOf(e.target) + (code === "ArrowDown" ? 1 : -1);
      all[clamp(next, 0, all.length - 1)].focus();
      return e.preventDefault();
    }
    if (e.ctrlKey) { if (code !== "KeyS") return; hold(true); }
    if (!KEYS[code]) return;
    if (e.shiftKey && /Digit/.test(code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat || /Arrow|Key[JL]|Comma|Period/.test(code)) strike(code);
    caps.get(code)?.classList.add("down");
    stir();
  };
  player.addEventListener("keydown", answer);
  board.addEventListener("keydown", answer);
  addEventListener("keyup", (e) => caps.get(placed(e))?.classList.remove("down"));
  addEventListener("blur", () => caps.forEach((key) => key.classList.remove("down")));

  // ----------------------------------------------------------- watching together

  const theirs = film(make("canvas", { className: "film" }));
  const mate = { ep: 0, t: st.t, playing: false, speed: 1, drawn: -1 };
  const screen = make("button", { type: "button", className: "theirs", title: T.theirs }, theirs.canvas, make("i", { className: "done" }), icon("pause"));
  screen.setAttribute("aria-label", T.theirs);
  const chat = make("div", { className: "chat" });
  const code = Array.from({ length: 8 }, () => "abcdefghijkmnpqrstuvwxyz23456789"[floor(Math.random() * 32)]).join("");
  const friend = make("div", { className: "win on" },
    make("div", { className: "bar", dir: "ltr" }, make("span", { textContent: "C:\\WIRED\\FRIEND.EXE" })), make("div", { className: "screen" }, screen),
    make("p", { className: "room" }, `${T.room} `, make("code", { textContent: code, dir: "ltr" })), chat);
  friend.dataset.win = "friend";
  part.querySelector(".with").append(friend);
  const talk = (what, note) => {
    chat.append(make("p", { className: note ? "note" : "" }, make("b", { textContent: T.friend }), ` ${what}`));
    while (chat.children.length > 2) chat.firstChild.remove();
  };
  talk(T.joined, true);
  talk(T.chat.ready);
  let quiet = 0, stopped = false, wait = 0, lastSaid = "ready";
  const chatter = (what) => {
    if (what === lastSaid || !T.chat[what] || performance.now() < quiet) return;
    lastSaid = what;
    quiet = performance.now() + 2500;
    setTimeout(() => talk(T.chat[what]), 900);
  };
  /** What happens here reaches the other screen a moment later. */
  const send = (why = null) => {
    const now = { ep: st.ep, t: st.t, playing: st.playing, speed: st.speed }, LATE = 380;
    setTimeout(() => {
      Object.assign(mate, now, { t: now.t + (now.playing ? (LATE / 1000) * now.speed : 0), drawn: -1 });
      screen.classList.toggle("off", !mate.playing);
      ask();
    }, LATE);
    clearTimeout(wait);
    if (!st.playing && seen) wait = setTimeout(() => { stopped = true; chatter("pause"); }, 3000);
    if (st.playing && stopped) { stopped = false; quiet = 0; chatter("again"); }
    if (why !== null) chatter(why);
  };
  screen.addEventListener("click", () => {
    mate.playing = !mate.playing;
    screen.classList.toggle("off", !mate.playing);
    ask();
    if (!mate.playing) { quiet = 0; chatter("mine"); }
    const on = mate.playing;
    setTimeout(() => { play(on, true); clearTimeout(wait); }, 380);
  });
  const follow = (passed) => {
    if (mate.playing) mate.t = min(mate.t + passed * mate.speed, LONG - 1 / FPS);
    const at = floor(mate.t * FPS + 1e-3);
    if (at === mate.drawn || !screen.clientWidth) return;
    mate.drawn = at;
    theirs.fit(screen.clientWidth, screen.clientHeight, 108);
    theirs.draw(mate.ep, at / FPS);
    screen.children[1].style.width = `${(mate.t / LONG) * 100}%`;
  };

  // --------------------------------------------------------------------- start

  names();
  hear();
  stir();
  addEventListener("fullscreenchange", fit);
  new ResizeObserver(() => { mate.drawn = -1; fit(); }).observe(player);
  sleeper.addEventListener("load", () => { dirty = true; mate.drawn = -1; ask(); });
  // It plays while it can be seen, unless somebody stopped it.
  new IntersectionObserver((all) => {
    seen = all[0].isIntersecting;
    if (!seen) return;
    if (kept === null) { kept = true; if (!still.matches) play(true); }
    dirty = true;
    mate.drawn = -1;
    ask();
  }, { threshold: 0.25 }).observe(part.querySelector(".cinema"));

  let paused = false;
  window.player = { view: () => acts.full(), close: () => { paused = st.playing; play(false); }, open: () => { if (paused) play(true); } };
})();
