// The sky behind every page, drawn the way the app draws its backgrounds.
//
// The stars are real: the Pole Star, the Plough and Cassiopeia at the top of the
// page, Orion and Sirius on the way down, Canopus at its foot. In front of them one
// swarm of dots takes the shape of the app's own scenes: Saturn, the waves of the
// calendar, the friends' web, the Earth of the downloads and the settings' galaxy.
// Each part of a page names its scene in data-scene; text is marked with data-clear
// and the dots fade behind it.
(() => {
  "use strict";
  const { PI, sin, cos, sqrt, min, max, abs, floor, ceil, round, exp, pow, hypot } = Math;
  const TAU = 2 * PI;
  const clamp = (v, a = 0, b = 1) => min(max(v, a), b);
  const soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const turn = (t, seconds) => ((t / seconds) % 1) * TAU;

  // The same "random" numbers (0 to 1) every time.
  const noise = (i, k) => {
    let v = (Math.imul(i, 0x9e3779b9) ^ Math.imul(k, 0x85ebca6b)) >>> 0;
    v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d) >>> 0;
    v = Math.imul(v ^ (v >>> 12), 0x297a2d39) >>> 0;
    return ((v ^ (v >>> 15)) & 0xffffff) / 16777216;
  };

  const root = document.documentElement;
  const rtl = root.dir === "rtl";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 860px)");
  /** Dots in the swarm. */
  const MANY = small.matches || (navigator.hardwareConcurrency || 8) < 4 ? 8000 : 24000;

  // ------------------------------------------------------------------ canvas

  const canvas = document.createElement("canvas");
  canvas.className = "sky";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  /** Numbers for each dot on the canvas: x, y, radius, alpha, tint, shape. */
  const EACH = 6;
  const all = new Float32Array((MANY + 5200) * EACH);
  let used = 0;
  /** The page's size, the sharpness of its pixels, and how far it is scrolled. */
  let W = 1, H = 1, sharp = 1, down = 0, along = 0;

  // Tint: 0 soft, 1 the theme's own colour, 2 the text's colour, 3 to 4 a star from
  // bluish to reddish. Shape: 0 a dot, 1 a star with a halo, 2 one with rays; the
  // fraction says how far these reach.
  const dot = (x, y, r, a, tint, shape = 0) => {
    if (a < 0.006 || used >= all.length || x < -40 || y < -40 || x > W + 40 || y > H + 40) return;
    all[used] = x; all[used + 1] = y; all[used + 2] = r;
    all[used + 3] = a; all[used + 4] = tint; all[used + 5] = shape;
    used += EACH;
  };

  const DOTS = [`
    attribute vec4 aDot;
    attribute vec2 aLook;
    uniform vec2 uView;
    uniform float uSharp;
    uniform vec3 uSoft, uOwn, uText;
    uniform vec4 uMouse, uKnock, uClear[8];
    varying vec4 vInk;
    varying vec3 vShape;
    void main() {
      vec2 p = aDot.xy;
      float r = aDot.z, a = aDot.w, kind = floor(aLook.y), reach = fract(aLook.y) * 100.0;
      if (kind < 0.5) {
        // The dots make way for the pointer, and a knock runs through them.
        vec2 d = p - uMouse.xy;
        float far = max(length(d), 0.01);
        p += d / far * uMouse.z * exp(-far * far / (uMouse.w * uMouse.w));
        d = aDot.xy - uKnock.xy;
        far = max(length(d), 0.01);
        float wave = (far - uKnock.z * 620.0) / 52.0;
        wave = exp(-wave * wave) * uKnock.w;
        p += d / far * wave * 24.0;
        r *= 1.0 + wave;
        a = min(1.0, a * (1.0 + wave));
      }
      float clear = 1.0;
      for (int i = 0; i < 8; i++) {
        vec2 q = max(uClear[i].xy - p, p - uClear[i].zw);
        clear = min(clear, mix(0.13, 1.0, smoothstep(-14.0, 54.0, max(q.x, q.y))));
      }
      vec3 ink = mix(mix(uSoft, uOwn, clamp(aLook.x, 0.0, 1.0)), uText, clamp(aLook.x - 1.0, 0.0, 1.0));
      if (aLook.x > 2.5) {
        float warm = aLook.x - 3.0;
        vec3 own = warm < 0.5 ? vec3(0.66, 0.79, 1.0) : vec3(1.0, 0.76, 0.56);
        ink = dot(uText, vec3(1.0)) < 1.5 ? uText : mix(uText, own * max(uText, 0.85), abs(warm - 0.5) * 1.5);
      }
      vInk = vec4(ink, a * clear);
      float half_ = (r + reach) * uSharp + 1.0;
      vShape = vec3(kind, r * uSharp, half_);
      gl_PointSize = half_ * 2.0;
      gl_Position = vec4(p / uView * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    }`, `
    precision mediump float;
    varying vec4 vInk;
    varying vec3 vShape;
    void main() {
      vec2 p = (gl_PointCoord - 0.5) * vShape.z * 2.0;
      float far = length(p), a = clamp(vShape.y - far + 0.5, 0.0, 1.0);
      if (vShape.x > 0.5) {
        float out_ = clamp((far - vShape.y) / max(vShape.z - vShape.y, 0.01), 0.0, 1.0);
        a = max(a, 0.34 * (1.0 - out_) * (1.0 - out_) * (vShape.x > 1.5 ? 1.0 - out_ : 1.0));
        if (vShape.x > 1.5) {
          vec2 q = abs(p), ray = clamp(1.0 - q.yx, 0.0, 1.0) * clamp(1.0 - q / vShape.z, 0.0, 1.0);
          a = max(a, 0.75 * max(ray.x, ray.y));
        }
      }
      a *= vInk.a;
      gl_FragColor = vec4(vInk.rgb * a, a);
    }`];

  // A ball in the thin light of its air, under the dots.
  const BALL = [`
    attribute vec2 aAt;
    uniform vec2 uView;
    uniform vec4 uBall;
    varying vec2 vAt;
    void main() {
      vAt = aAt * 1.42;
      vec2 p = uBall.xy + vAt * vec2(1.0, -1.0) * uBall.z;
      gl_Position = vec4(p / uView * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    }`, `
    precision highp float;
    uniform vec4 uBall;
    uniform vec3 uSoft, uSun;
    uniform float uSharp;
    varying vec2 vAt;
    void main() {
      float far = length(vAt);
      float side = clamp(0.5 + 0.5 * dot(vAt, uSun.xy) / max(far, 0.001) / 0.8, 0.0, 1.0);
      float air = 0.12 + 0.88 * pow(side, 1.5);
      float z = sqrt(max(1.0 - far * far, 0.0));
      float lit = max(dot(vec3(vAt, z), uSun), 0.0);
      float inside = 0.04 + 0.11 * pow(lit, 1.3) + 0.42 * pow(1.0 - z, 4.0) * air;
      float outside = 0.46 * exp(-max(far - 1.0, 0.0) * 19.0) * air * (1.0 - smoothstep(1.15, 1.4, far));
      float a = mix(outside, inside, clamp((1.0 - far) * uBall.z * uSharp + 0.5, 0.0, 1.0)) * uBall.w;
      // Shades this faint would show steps; a little noise hides them.
      a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      a = max(a, 0.0);
      gl_FragColor = vec4(uSoft * a, a);
    }`];

  let gl = null, pen = null, dots = null, ball = null;
  const program = (sources) => {
    const made = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((kind, i) => {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, sources[i]);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    });
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(made, i).name.replace("[0]", "");
      at[name] = gl.getUniformLocation(made, name);
    }
    return { made, at };
  };
  const start = () => {
    dots = program(DOTS);
    ball = program(BALL);
    if (!dots || !ball) return false;
    dots.data = gl.createBuffer();
    dots.dot = gl.getAttribLocation(dots.made, "aDot");
    dots.look = gl.getAttribLocation(dots.made, "aLook");
    ball.data = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ball.data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  };
  const wanted = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
  gl = canvas.getContext("webgl", wanted);
  if (gl && !start()) gl = null;
  // Without it the dots are drawn one by one. A canvas has one kind of context.
  if (!gl) {
    const plain = canvas.cloneNode();
    canvas.replaceWith(plain);
    pen = plain.getContext("2d");
  }
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { start(); wake(); });

  // ------------------------------------------------------------------ colours

  const ink = { soft: [1, 1, 1], own: [1, 1, 1], text: [1, 1, 1] };
  // Asked from an element, not from a painted pixel: a browser that guards privacy makes those up.
  const swatch = document.createElement("i");
  Object.assign(swatch.style, { display: "none", color: "var(--dot)", backgroundColor: "var(--dot-own)", borderTopColor: "var(--fg)" });
  document.body.append(swatch);
  const recolor = () => {
    const now = getComputedStyle(swatch);
    for (const [name, from] of [["soft", "color"], ["own", "backgroundColor"], ["text", "borderTopColor"]]) ink[name] = now[from].match(/[\d.]+/g).slice(0, 3).map((v) => v / 255);
  };

  // ------------------------------------------------------------------- stars

  const [TWINKLES, SHINES, BREATHES, KNOCKS, ECLIPSED, FADES] = [0, 1, 2, 3, 4, 5];
  // Right ascension (hours), declination (degrees), size, warmth, what its light does,
  // and its name in English, Arabic and Russian.
  const PLEIADES = "The Pleiades|الثريا|Плеяды", SWORD = "Orion’s Sword|سيف الجبار|Меч Ориона";
  const SOUTH = [
    [5.919, 7.41, 0.82, 1, BREATHES, "Betelgeuse|منكب الجوزاء|Бетельгейзе"],
    [5.242, -8.2, 0.9, 0.1, SHINES, "Rigel|رجل الجبار|Ригель"],
    [5.418, 6.35, 0.6, 0.1, TWINKLES, "Bellatrix|الناجذ|Беллатрикс"],
    [5.796, -9.67, 0.55, 0.1, TWINKLES, "Saiph|السيف|Саиф"],
    [5.679, -1.94, 0.58, 0.1, TWINKLES, "Alnitak|النطاق|Альнитак"],
    [5.604, -1.2, 0.6, 0.1, TWINKLES, "Alnilam|النظام|Альнилам"],
    [5.533, -0.3, 0.5, 0.1, TWINKLES, "Mintaka|المنطقة|Минтака"],
    [5.588, -5.4, 0.3, 0.4, TWINKLES, SWORD],
    [5.591, -5.91, 0.26, 0.2, TWINKLES, SWORD],
    [6.752, -16.72, 1, 0.15, SHINES, "Sirius|الشعرى اليمانية|Сириус"],
    [6.378, -17.96, 0.5, 0.1, TWINKLES, "Mirzam|المرزم|Мирцам"],
    [7.655, 5.22, 0.75, 0.5, SHINES, "Procyon|الشعرى الشامية|Процион"],
    [6.399, -52.7, 0.95, 0.55, SHINES, "Canopus|سهيل|Канопус"],
    [4.599, 16.51, 0.75, 0.9, BREATHES, "Aldebaran|الدبران|Альдебаран"],
    [5.438, 28.61, 0.5, 0.2, TWINKLES, "Elnath|النطح|Эльнат"],
    [5.575, 22.01, 0.9, 0.3, KNOCKS, "Crab Pulsar|نبّاض السرطان|Пульсар Крабовидной туманности"],
    [3.791, 24.11, 0.42, 0, TWINKLES, PLEIADES], [3.819, 24.05, 0.34, 0, TWINKLES, PLEIADES],
    [3.747, 24.11, 0.34, 0, TWINKLES, PLEIADES], [3.763, 24.37, 0.32, 0, TWINKLES, PLEIADES],
    [3.772, 23.95, 0.32, 0, TWINKLES, PLEIADES], [3.753, 24.47, 0.28, 0, TWINKLES, PLEIADES],
    [5.278, 45.99, 0.8, 0.6, SHINES, "Capella|العيوق|Капелла"],
    [7.577, 31.89, 0.55, 0.3, TWINKLES, "Castor|رأس التوأم المقدم|Кастор"],
    [7.755, 28.03, 0.62, 0.7, TWINKLES, "Pollux|رأس التوأم المؤخر|Поллукс"],
    [3.136, 40.96, 0.62, 0.3, ECLIPSED, "Algol|رأس الغول|Алголь"],
    [2.322, -2.98, 0.6, 1, FADES, "Mira|ميرا|Мира"],
    [3.405, 49.86, 0.5, 0.5, TWINKLES, "Mirfak|المرفق|Мирфак"],
  ];
  const NORTH = [
    [2.53, 89.26, 0.7, 0.5, SHINES, "Polaris|نجم القطب|Полярная звезда"],
    [11.062, 61.75, 0.6, 0.7, TWINKLES, "Dubhe|الدب|Дубхе"],
    [11.031, 56.38, 0.52, 0.3, TWINKLES, "Merak|المراق|Мерак"],
    [11.897, 53.69, 0.5, 0.3, TWINKLES, "Phecda|الفخذ|Фекда"],
    [12.257, 57.03, 0.38, 0.3, TWINKLES, "Megrez|المغرز|Мегрец"],
    [12.9, 55.96, 0.6, 0.3, TWINKLES, "Alioth|الجون|Алиот"],
    [13.399, 54.93, 0.54, 0.3, TWINKLES, "Mizar|المئزر|Мицар"],
    [13.792, 49.31, 0.58, 0.1, TWINKLES, "Alkaid|القائد|Алькаид"],
    [0.153, 59.15, 0.5, 0.5, TWINKLES, "Caph|الكف|Каф"],
    [0.675, 56.54, 0.54, 0.8, TWINKLES, "Schedar|الصدر|Шедар"],
    [0.945, 60.72, 0.56, 0.1, TWINKLES, "Gamma Cassiopeiae|غاما ذات الكرسي|Гамма Кассиопеи"],
    [1.43, 60.24, 0.46, 0.3, TWINKLES, "Ruchbah|الركبة|Рукбах"],
    [1.907, 63.67, 0.38, 0.1, TWINKLES, "Segin|سيغين|Сегин"],
    [18.616, 38.78, 0.88, 0.1, SHINES, "Vega|النسر الواقع|Вега"],
  ];
  const rad = PI / 180;
  // Places on the two charts in degrees from their middle. East is on the left, as it
  // is for someone who looks up; around the pole, the pole is the middle.
  const charted = [
    ...SOUTH.map(([ra, dec, ...rest]) => [(5.2 - ra) * 15 * cos(dec * rad), -(dec + 3), false, ...rest]),
    ...NORTH.map(([ra, dec, ...rest]) => {
      const a = (ra * 15 + 50) * rad;
      return [(90 - dec) * sin(a), -(90 - dec) * cos(a), true, ...rest];
    }),
  ].map(([x, y, north, size, warm, light, names]) => ({ x, y, north, size, warm, light, names: names.split("|"), at: [-99, -99] }));

  // Two waves of different length never look the same twice; now and then a flash.
  const twinkle = (i, t) => {
    const slow = 0.5 + 0.5 * sin(turn(t, 2.4 + 4 * noise(i, 43)) + noise(i, 44) * TAU);
    const quick = 0.5 + 0.5 * sin(turn(t, 0.55 + 0.7 * noise(i, 45)) + noise(i, 46) * TAU);
    return 0.2 + 0.8 * slow * (0.62 + 0.38 * quick);
  };
  const flash = (i, t) => {
    const every = 8 + 22 * noise(i, 47);
    const since = ((t / every + noise(i, 48)) % 1) * every;
    return since < 0.7 ? sin((since / 0.7) * PI) ** 2 : 0;
  };
  const knock = (since) => clamp(since / 0.04) * exp(-since / 0.13);
  const eclipse = (at) => 1 - 0.75 * (1 - clamp((abs(at - 0.5) - 0.05) / 0.06));

  /** Where no star shines through: the middle of a ball and its radius. */
  const hidden = { x: 0, y: 0, r: 0 };
  const behind = (x, y) => hidden.r > 0 && hypot(x - hidden.x, y - hidden.y) < hidden.r * 1.04;

  const nameless = [];
  const stars = (t) => {
    // The sky is higher than the screen and moves up slowly with the page.
    const pan = along * H * 0.95;
    for (const s of nameless) {
      const y = s.y * H * 1.95 - pan, x = s.x * W;
      if (y < -4 || y > H + 4 || behind(x, y)) continue;
      const f = flash(s.i, t), light = twinkle(s.i, t);
      const r = (0.55 + 0.95 * s.size ** 3) * (1 + 0.5 * f);
      const a = min(1, (0.3 + 0.7 * s.size ** 4) * light * 0.8 + 0.5 * f);
      if (s.size > 0.94 || f > 0.3) dot(x, y, r, a, 2, 1.035);
      else dot(x, y, r, a, 2, 1.0001);
    }
    const degree = clamp(min(H / 112, W / 96), 3.4, 12);
    charted.forEach((s, i) => {
      if (s.north && W < 700 && s.names[0] !== "Polaris") { s.at[0] = -99; return; }
      const wide = s.north ? degree * 0.62 : degree;
      const x = W * (s.north ? (rtl ? 0.26 : 0.74) : (rtl ? 0.7 : 0.3)) + s.x * wide;
      const y = (s.north ? H * 0.34 : H * 1.95 - 66 - 49.7 * degree) + s.y * wide - pan;
      s.at[0] = x; s.at[1] = y;
      if (y < -30 || y > H + 30 || x < -30 || x > W + 30 || behind(x, y)) { s.at[0] = -99; return; }
      real(1000 + i, s, x, y, t);
    });
  };
  const real = (i, { size, warm, light }, x, y, t) => {
    const flicker = twinkle(i, t), f = flash(i, t), r = 0.7 + 1.35 * size, tint = 3 + warm;
    if (light === TWINKLES) dot(x, y, r * (1 + 0.3 * f), 0.45 + 0.55 * flicker, tint, 1.03);
    if (light === SHINES) dot(x, y, r, 0.6 + 0.4 * flicker, tint, 2 + (7 + 9 * size) * (0.65 + 0.45 * flicker + 0.4 * f) / 100);
    if (light === BREATHES) {
      const swell = 0.5 + 0.5 * sin(turn(t, 7 + (i % 3)));
      dot(x, y, r * (0.85 + 0.25 * swell), 0.55 + 0.45 * swell, tint, 1 + (4 + 5 * swell) / 100);
    }
    if (light === ECLIPSED) dot(x, y, r, eclipse(turn(t, 14) / TAU) * (0.8 + 0.2 * flicker), tint, 1.035);
    if (light === FADES) dot(x, y, r, (0.5 + 0.5 * sin(turn(t, 38))) ** 2, tint, 1.05);
    if (light === KNOCKS) {
      // The pulsar: two beams go round, and each time one comes past there is a knock.
      const EVERY = 2.4, at = t % EVERY;
      let beat = 0;
      for (const first of [0, 0.42]) {
        const since = at - first;
        if (since < 0) continue;
        beat = max(beat, knock(since));
        const far = min(since / 1.3, 1), wide = 3 + 20 * (1 - (1 - far) ** 2), a = 0.7 * (1 - far) ** 1.6;
        for (let k = 0; k < 40; k++) dot(x + cos((k / 40) * TAU) * wide, y + sin((k / 40) * TAU) * wide, 0.6, a, tint, 1.0001);
      }
      const way = turn(t, EVERY * 2);
      for (let k = 1; k <= 14; k++) {
        const far = 3 + k * 1.7, a = (1 - k / 15) * (0.3 + 0.6 * beat);
        for (const side of [1, -1]) dot(x + side * cos(way) * far, y + side * sin(way) * far * 0.55, 0.7, a, tint, 1.0001);
      }
      dot(x, y, r * (0.85 + 0.7 * beat), 0.65 + 0.35 * beat, tint, 1 + (4 + 6 * beat) / 100);
    }
  };

  // Now and then one of them falls.
  const falling = (t) => {
    const which = floor(t / 13), since = (t - which * 13 - 6 * noise(which, 70)) / 1.1;
    if (since < 0 || since > 1.35 || which < 1) return;
    const x = W * (0.25 + 0.7 * noise(which, 71)), y = H * (0.05 + 0.35 * noise(which, 72));
    const way = PI * (0.7 + 0.14 * noise(which, 73)), long = 220 + 260 * noise(which, 74);
    for (let k = 0; k < 46; k++) {
      const at = since - k * 0.0075;
      if (at < 0 || at > 1) continue;
      dot(x + cos(way) * long * at, y + sin(way) * long * at, 1.25 * (1 - k / 60), (1 - k / 46) ** 1.6 * sin(at * PI) * 0.9, 2, 1.0001);
    }
  };

  // ------------------------------------------------------------------- scenes

  /** From one scene to the next (s). */
  const LONG = 1.7;
  // Each writes x, y, radius, alpha and tint of every dot of the swarm.
  const FIVE = 5;
  const to = new Float32Array(MANY * FIVE), from = new Float32Array(MANY * FIVE), now = new Float32Array(MANY * FIVE);
  const set = (i, x, y, r, a, tint) => {
    const k = i * FIVE;
    to[k] = x; to[k + 1] = y; to[k + 2] = r; to[k + 3] = a; to[k + 4] = tint;
  };
  const once = (make) => { let made; return () => (made ??= make()); };
  /** How far the visitor turned the scene by hand. */
  let spin = 0;

  // What a scene does not need lies along the Milky Way.
  const milky = once(() => {
    const at = new Float32Array(MANY * 4);
    for (let i = 0; i < MANY; i++) {
      const u = noise(i, 80), v = (noise(i, 81) + noise(i, 82) + noise(i, 83) - 1.5) / 1.5;
      const rift = 0.35 + 0.65 * soft(0.02, 0.2, abs(v + 0.12 * sin(u * 8)));
      at.set([u, v, (0.05 + 0.26 * noise(i, 84) ** 2) * rift * (1 - v * v), 0.45 + 0.45 * noise(i, 85)], i * 4);
    }
    return at;
  });
  const rest = (first) => {
    const at = milky(), lift = along * H * 0.5;
    for (let i = first; i < MANY; i++) {
      const k = i * 4, u = at[k], v = at[k + 1];
      const x = (rtl ? 1 - u : u) * W * 1.1 - W * 0.05;
      set(i, x, H * (1.12 - 0.86 * u) + v * H * 0.34 + sin(u * 5) * H * 0.05 - lift, at[k + 3], at[k + 2], u * 1.4);
    }
  };

  // Seen from a little above, then leaning to one side.
  const TILT = 0.36, LEAN = -0.32;
  const [st, ct, sl, cl] = [sin(TILT), cos(TILT), sin(LEAN), cos(LEAN)];
  const IN = 1.36, OUT = 2.22;
  const planet = once(() => {
    const BALLS = round(MANY * 0.52), RING = MANY - BALLS;
    const golden = PI * (3 - sqrt(5)), at = new Float32Array(MANY * 4);
    for (let i = 0; i < BALLS; i++) {
      const y = 1 - (2 * (i + 0.5)) / BALLS, r = sqrt(max(1 - y * y, 0)), a = i * golden;
      // Darker and brighter bands.
      const band = clamp(0.6 + 0.28 * sin(y * 11) + 0.14 * sin(y * 27 + 1), 0.16, 1);
      at.set([r * sin(a), y, r * cos(a), band], i * 4);
    }
    for (let i = 0; i < RING; i++) {
      let r = IN + (OUT - IN) * sqrt(noise(i, 1));
      // Most of it runs in narrow tracks.
      if (noise(i, 3) < 0.72) r = round(r * 34) / 34 + (noise(i, 4) - 0.5) * 0.004;
      // The gap that Cassini saw.
      if (r > 1.83 && r < 1.92) r = r < 1.875 ? 1.83 - (r - 1.83) * 0.6 : 1.92 + (1.92 - r) * 0.6;
      const lit = (r < 1.5 ? 0.3 : r < 1.83 ? 0.95 : 0.62) * (0.55 + 0.45 * noise(i, 5));
      at.set([r, ((i + noise(i, 2)) / RING) * TAU, 1 / pow(r, 1.5), lit], (BALLS + i) * 4);
    }
    return { at, BALLS };
  });
  /** Which dots of the ring are in front of the ball. */
  const front = new Uint8Array(MANY);
  const saturn = (t, { x: cx, y: cy, r: R }) => {
    const { at, BALLS } = planet(), side = rtl ? -1 : 1;
    const a = turn(t, 60) + spin, sp = sin(a), cp = cos(a);
    // The sun, up and to the start side; the same seen from the planet.
    const [vx, vy, vz] = [-0.62, 0.42, 0.66];
    const ux = vx * cl + vy * sl, uy = vy * cl - vx * sl;
    const sx = ux, sy = uy * ct + vz * st, sz = vz * ct - uy * st;
    const size = R * sqrt((4 * PI) / BALLS) * 0.2;
    for (let i = 0, k = 0; i < BALLS; i++, k += 4) {
      const x = at[k] * cp + at[k + 2] * sp, y = at[k + 1], z = at[k + 2] * cp - at[k] * sp;
      const y1 = y * ct - z * st, z1 = y * st + z * ct;
      let alpha = 0;
      if (z1 > 0.02) {
        const lit = max(x * sx + y * sy + z * sz, 0);
        alpha = at[k + 3] * (0.1 + 0.9 * lit) * (0.45 + 0.55 * z1);
        // The ring's shadow on the ball.
        const up = -y / sy;
        if (up > 0) {
          const far = hypot(x + up * sx, z + up * sz);
          if (far > 1.5 && far < 2.16 && (far < 1.83 || far > 1.92)) alpha *= 0.34;
        }
      }
      set(i, cx + side * (x * cl - y1 * sl) * R, cy - (x * sl + y1 * cl) * R, size * (0.55 + 0.45 * z1), alpha, 0);
    }
    const thin = max(R / 260, 0.62);
    for (let i = BALLS, k = BALLS * 4; i < MANY; i++, k += 4) {
      const r = at[k], b = at[k + 1] + (t * TAU * at[k + 2]) / 46 + spin;
      const x = r * cos(b), z = r * sin(b), y1 = -z * st, z1 = z * ct;
      const px = side * (x * cl - y1 * sl), py = x * sl + y1 * cl;
      let alpha = at[k + 3] * (0.62 + 0.38 * (z1 / r + 1) * 0.5);
      front[i] = z1 > 0 ? 1 : 0;
      if (z1 < 0 && px * px + py * py < 1.02) alpha = 0;
      else {
        // The ball's shadow on the ring.
        const on = x * sx + z * sz;
        if (on < 0 && hypot(x - on * sx, on * sy, z - on * sz) < 1) alpha *= 0.12;
      }
      set(i, cx + px * R, cy - py * R, thin * (0.75 + 0.25 * z1 / r), alpha, 1);
    }
  };

  // A sea of dots, from the foot of the page to the horizon.
  const waves = (t, { high, y: foot }) => {
    const rows = MANY > 9000 ? 46 : 28, wide = MANY > 9000 ? 19 : 17;
    const a = turn(t, 11), b = turn(t, 17), c = turn(t, 29);
    let i = 0;
    for (let row = 0; row < rows; row++) {
      const far = row / (rows - 1), depth = 1 / (1 + 2.6 * far), step = wide * pow(depth, 0.8);
      const base = foot - high * (0.02 + (0.74 * (1 - depth)) / (1 - 1 / 3.6));
      const half = ceil(W / 2 / step) + 1, v = far * 12.6, shrink = pow(depth, -0.2) * wide / 150;
      for (let n = -half; n <= half && i < MANY; n++, i++) {
        const x = n + (row % 2 ? 0.5 : 0), u = x * shrink;
        // Three swells of different lengths over one another.
        const top = sin(u + v + a) * 0.5 + sin(u * 0.55 - v * 0.8 + b) * 0.35 + sin(u * 1.9 + v * 0.3 - c) * 0.15;
        const crest = 0.5 + 0.5 * top;
        set(i, W / 2 + x * step, base - top * high * 0.088 * depth, (0.62 + 1.05 * crest) * pow(depth, 0.55),
          (0.14 + 0.66 * crest) * (1 - far * 0.86), soft(0.45, 0.95, crest));
      }
    }
    rest(i);
  };

  // A spiral galaxy seen from the side.
  const spiral = once(() => {
    const at = new Float32Array(MANY * 4);
    for (let i = 0; i < MANY; i++) {
      const bulge = i % 4 === 0;
      const r = bulge ? 0.24 * pow(noise(i, 1), 1.4) : 0.06 + 0.94 * pow(noise(i, 1), 0.72);
      const spread = (noise(i, 2) + noise(i, 3) - 1) * (bulge ? PI : 0.75 - 0.25 * r);
      at.set([r, ((i % 3) * TAU) / 3 + r * 5.4 + spread, (noise(i, 4) + noise(i, 5) - 1) * (bulge ? 0.12 : 0.035), 0.25 + 0.75 * noise(i, 6)], i * 4);
    }
    return at;
  });
  const galaxy = (t, { x: cx, y: cy, r: R }) => {
    const at = spiral(), phi = -turn(t, 150) - spin, side = rtl ? -1 : 1;
    const [s1, c1, s2, c2] = [sin(1.08), cos(1.08), sin(0.2), cos(0.2)];
    // On a wide page the same dots lie further apart, so they shine more.
    const more = clamp(W / 1100, 1, 1.45);
    for (let i = 0, k = 0; i < MANY; i++, k += 4) {
      const r = at[k], a = at[k + 1] - phi, x = r * cos(a), z = r * sin(a), thick = at[k + 2], bright = at[k + 3];
      const y = thick * c1 - z * c1, near = 0.75 + 0.25 * (z * s1 + thick);
      const glow = 0.22 + 0.9 * pow(1 - r, 1.2);
      set(i, cx + side * (x * c2 - y * s2) * R, cy + (x * s2 + y * c2) * R, (0.5 + 0.7 * bright) * near * sqrt(more),
        min(bright * glow * near * more, 1), r < 0.24 ? 2 - r * 4 : bright > 0.8 ? 1 : max(1 - r * 1.3, 0));
    }
  };

  // Points that drift, with a thread between those that are near.
  const NODES = MANY > 9000 ? 74 : 34, node = new Float32Array(NODES * 2);
  const web = (t) => {
    const reach = max(0.135 * W, 118);
    for (let i = 0; i < NODES; i++) {
      const sway = (k, seconds) => sin(turn(t, seconds + 30 * noise(i, k)) + noise(i, k + 1) * TAU);
      node[i * 2] = (noise(i, 10) + 0.05 * sway(20, 38)) * W;
      node[i * 2 + 1] = (noise(i, 11) + 0.07 * sway(30, 46)) * H;
    }
    let n = 0;
    for (let i = 0; i < NODES && n < MANY; i++) {
      const x = node[i * 2], y = node[i * 2 + 1];
      set(n++, x, y, 1.5 + 2.1 * noise(i, 12), 0.9, 1);
      for (let j = i + 1; j < NODES; j++) {
        const dx = node[j * 2] - x, dy = node[j * 2 + 1] - y, far = hypot(dx, dy);
        if (far >= reach) continue;
        const beads = max(far / 6, 1) | 0, a = 0.8 * (1 - far / reach);
        for (let k = 1; k < beads && n < MANY; k++) set(n++, x + (dx * k) / beads, y + (dy * k) / beads, 0.65, a, 0.25);
      }
    }
    rest(n);
  };

  // Natural Earth's 1:110m land (public domain), one bit per degree: 360 by 180,
  // from 89.5 degrees north and 179.5 degrees west.
  const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADf//8AAf///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////D//////n/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/gf/x////////wAAAAAbgAAB4AAAAAAPwAAAAAAAAAAAAAAAAAAAAAAAAAAAf//8A///////+AAAAB/ngAAAAAAAAAAH8AAAAAAAAAAAAAAAAAAAAAAAAcH3Hv/5////////8AAAAA/gAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAcIAAQP/AH///////+AAAAAPCAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAADwDAc+f+AP///////4AAAAAAAAAAAAAB4AAAAB/8AAAAAAAAAAAAAAAAAAAAAH9wc374AAAf/////8AAAAAAAAAAAAH4AAAA////AAAB/gAAAAAAAAAAAAAAAAwAAA/QAAAH/////8AAAAAAAAAAAAOAAAAP///wAAAAAAAAAAAAAAAAAAAAP8AYe+c3AAAD/////4AAAAAAAAAAAA4AAAH////++HgAOAAAAAAAAAAAAAAAfv+4+w/4gAAB/////wAAAAAAAAAAADwAHgH///////4AfgAAAAAgAAAAAAAAPf/4O4//9AAB/////wAAAAAAAAAAADwAPb////////4m//gAAAAAAAf+AAAAAA/+A8f//4AB////8gAAAAAAA/gAAAAAfv/////////////8AAAAAB///+H//H/+PeDwf+AA3////AAAAAAA//4AAAA8fv///////////////P8gAf////////A4CPz4H8AAP///wAAAAAAD///wADH/n3/////////////////8AD////////////34Z/wA///4AAAAAAAP///+M////n/////////////////+4E/////////////gD/8Af//gAAAAAAAf//5+P////f/////////////////fw/////////////6AD8YAf/wAAf8AAAA/8f+D///////////////////////AgEf///////////zw7/AAP/gAAP4AAAB/4/+f//////////////////////8AMAf//////////+DIA/gAH/gAAAAAAAH/z/////////////////////////+AAH///////////8AwgOAAD+AAAAAAAA//H/////////////////////////6AAP///////////wAA/AAAB+AAAAAAAB/+H//////////////////////nP+AAAH//z////////wAA/wAAAOAAAAAAAB//D/////////////////////+A/4AAAA/zAD///////gAA/4wAAAAAAAAAAB//Ab///////////////////+eDgAAAAABwAA///////4AA/94AAAAAAAAAYA5+A///////////////////4AAHAAAAAADcAAD//////4AAf/8AAAAAAAAA8AC+C///////////////////wAAfgAAAAAMAAAA///////wAf/8AAAAAAAAA4AO8H///////////////////AAA/gAAAABgAAAA///////8A///AAAAAAAAA8ANwH//////////////////8AAB/AAAAAEAAAAAf///////z///4AAAAAAAHOAEDv//////////////////+AAA+AAAAAAAAAABH///////x///8AAAAAAAHHAf/////////////////////6AA8AAAAAAAAAAAD///////x///8AAAAAAAGPz//////////////////////6AAwAAAAAAAAAAAD///////9///6AAAAAAAAPj//////////////////////6AAQAAAAAAAAAAAC///////////MAAAAAAAAYf//////////////////////7AAAAAAAAAAAAAABv////////+MNAAAAAAAAD///////////////////////zAAAAAAAAAAAAAAAH////////7gfgAAAAAAAf///////////////////////yAAAAAAAAAAAAAAAL/////////gCgAAAAAAAH///////////////////////iAAAAAAAAAAAAAAAP/////////pAAAAAAAAAD/////uP/x//////////////DAAAAAAAAAAAAAAAP/////////+AAAAAAAAAB//v//Gf/B/////////////+AAAAAAAAAAAAAAAAP////////8wAAAAAAAAAB//H/+AP+P/////////////8CAAAAAAAAAAAAAAAP////////wAAAAAAAAADj/jz/8AD/H/////////////4HgAAAAAAAAAAAAAAP////////gAAAAAAAAAH/4Bw/8AA/B////////////+APAAAAAAAAAAAAAAAP////////gAAAAAAAAAH/wA8f8Ph/g////////////8AAAAAAAAAAAAAAAAAP///////8AAAAAAAAAAH/gMHfJ///x///////////v4AMAAAAAAAAAAAAAAAP///////8AAAAAAAAAAH/AMCOP///h//////////+JwAMAAAAAAAAAAAAAAAH///////4AAAAAAAAAAH/AAAHH///g//////////8BwAIAAAAAAAAAAAAAAAH///////wAAAAAAAAAAH+AAYGH///w//////////+w4A4AAAAAAAAAAAAAAAD///////wAAAAAAAAAAAgf+ACBs//////////////g4D4AAAAAAAAAAAAAAAB///////wAAAAAAAAAAAj/+AAAA//////////////AYf4AAAAAAAAAAAAAAAA///////gAAAAAAAAAAB//8AAAA//////////////Ah2AAAAAAAAAAAAAAAAAP/////+AAAAAAAAAAAD//+AAAB//////////////gDwAAAAAAAAAAAAAAAAAH/////8AAAAAAAAAAAH///4GAB//////////////gDAAAAAAAAAAAAAAAAAAG/////4AAAAAAAAAAAP///8P4h//////////////wCAAAAAAAAAAAAAAAAAACf////4AAAAAAAAAAAP////v////////////////gAAAAAAAAAAAAAAAAAAABP//hgYAAAAAAAAAAAP//////3//P///////////wAAAAAAAAAAAAAAAAAAAAv//AAYAAAAAAAAAAAf//////9//H///////////wAAAAAAAAAAAAAAAAAAAB3/+AAcAAAAAAAAAAB///////4//h///////////gAAAAAAAAAAAAAAAAAAAAR/+AANAAAAAAAAAAD///////8//wH//////////AAAAAAAAAAAAAAAAAAAAAJ/+AAEAAAAAAAAAAH///////+f/0B/////////+AAAAAAAAAAAAAAAAAAAAAI/8AAAAAAAAAAAAAH///////+f/44Af///////+QAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAAAP////////H//+AP///////4gAAAAAAAAAAAAAAAAAAAAAP8AAuAAAAAAAAAAP////////H///AD///v///ggAAAAAAAAAAAAAAAAAAAAAH+AABgAAAAAAAAAf////////n//+AD//4P//YAAAAAAAAAAAAAAAAAAAAAAAP+A4AYAAAAAAAAAP////////j//+AAf/4H/+AAAAAAAAAAAAAAAAgAAAAAAAH/B4ABwAAAAAAAAP////////h//8AAf/gD/8YAAAAAAAAAAAAAAAAAAAAAAAD/nwAD9AAAAAAAAP////////x//4AAf/AD/8QAAAAAAAAAAAAAAAAAAAAAAAAf/wAAAAAAAAAAAP////////4//gAAf+AD/+AAwAAAAAAAAAAAAAAAAAAAAAAH/wAAAAAAAAAAAf////////4f+AAAf8AD//AAwAAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAf////////8f8AAAPwAAP/gAwAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAf////////+fgAAAPwAAP/gAwAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAf/////////eAAAAHwAAP/gAMAAAAAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAf/////////gAAAAHwAAM/gACAAAAAAAAAAAAAAAAAAAAAAAADABAAAAAAAAAP/////////gYAAADwAAEfgAJAAAAAAAAAAAAAAAAAAAAAAAADgPfKAAAAAAAH/////////34AAADwAAIOABAAAAAAAAAAAAAAAAAAAAAAAAAAyPf+AAAAAAAD//////////4AAADoAAIEACBAAAAAAAAAAAAAAAAAAAAAAAAA8///AAAAAAAB//////////wAAABIAAMAAAFAAAAAAAAAAAAAAAAAAAAAAAAAE///gAAAAAAB//////////wAAAAMAAEAAALgAAAAAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAf/////////gAAAAMAADAAMCAAAAAAAAAAAAAAAAAAAAAAAAAA////gAAAAAAP/B///////gAAAAAAADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAf///wAAAAAACAA///////AAAAAAAAxgA+AAAAAAAAAAAAAAAAAAAAAAAAAAAf///4AAAAAAAAAD/////+AAAAAAAAZgB4AAAAAAAAAAAAAAAAAAAAAAAAAAB////4AAAAAAAAAD/////8AAAAAAAAMwH8AAAAAAAAAAAAAAAAAAAAAAAAAAB////8AAAAAAAAAH/////4AAAAAAAAHQf8AIAAAAAAAAAAAAAAAAAAAAAAAAD////8AAAAAAAAAH/////gAAAAAAAAHgf88IAAAAAAAAAAAAAAAAAAAAAAAAD////+AAAAAAAAAH/////AAAAAAAAADwf8AAgAAAAAAAAAAAAAAAAAAAAAAAH/////4AAAAAAAAH/////AAAAAAAAABwP5wBwAAAAAAAAAAAAAAAAAAAAAAAH/////6AAAAAAAAD////+AAAAAAAAAB8P5wATwAAAAAAAAAAAAAAAAAAAAAAD//////4AAAAAAAB////8AAAAAAAAAA8AxQif+AAAAAAAAAAAAAAAAAAAAAAH//////8AAAAAAAB////4AAAAAAAAAAcAAIAD/gAAAAAAAAAAAAAAAAAAAAAH///////gAAAAAAA////4AAAAAAAAAAMAAIAI/ywAAAAAAAAAAAAAAAAAAAAH///////gAAAAAAA////4AAAAAAAAAADgAAAI/8BAAAAAAAAAAAAAAAAAAAAD///////gAAAAAAAf///4AAAAAAAAAAB+AAAA/4AIAAAAAAAAAAAAAAAAAAAB///////gAAAAAAAf///4AAAAAAAAAAAAmogAOMAAAAAAAAAAAAAAAAAAAAAB///////AAAAAAAAf///8AAAAAAAAAAAABCAAAGADAAAAAAAAAAAAAAAAAAAA///////AAAAAAAAf///8AAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAf/////+AAAAAAAAP///8AAAAAAAAAAAAAAAgCAAAAAAAAAAAAAAAAAAAAAAAf/////8AAAAAAAAf///+AQAAAAAAAAAAAAB+CAAAAAAAAAAAAAAAAAAAAAAAP/////4AAAAAAAAf///+AQAAAAAAAAAAAAD8DAAAAAAAAAAAAAAAAAAAAAAAP/////4AAAAAAAA////+AwAAAAAAAAAAAA38DgAAAAAAAAAAAAAAAAAAAAAAH/////4AAAAAAAA////8BwAAAAAAAAAAAD/8DgAAAAAAAAAAAAAAAAAAAAAAB/////4AAAAAAAA////8PwAAAAAAAAAAAD//HwAABABAAAAAAAAAAAAAAAAAAf////4AAAAAAAA////wPgAAAAAAAAAAAP//3wAAAACAAAAAAAAAAAAAAAAAAP////wAAAAAAAA////APgAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAf//+APgAAAAAAAAAAAf///4AAAAAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAf//+APgAAAAAAAAAAD////+AAIAAAAAAAAAAAAAAAAAAAAP////gAAAAAAAAP//+AfAAAAAAAAAAAf////+AAEAAAAAAAAAAAAAAAAAAAAP////AAAAAAAAAP///AfAAAAAAAAAAA//////AAAAAAAAAAAAAAAAAAAAAAAP///4AAAAAAAAAP//+APAAAAAAAAAAA//////gAAAAAAAAAAAAAAAAAAAAAAf///gAAAAAAAAAH//+AOAAAAAAAAAAB//////wAAAAAAAAAAAAAAAAAAAAAAf///AAAAAAAAAAH//4AEAAAAAAAAAAA//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAH//4AAAAAAAAAAAAB//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAH//4AAAAAAAAAAAAA//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAD//wAAAAAAAAAAAAAf/////8AAAAAAAAAAAAAAAAAAAAAAf//8AAAAAAAAAAB//gAAAAAAAAAAAAAf/////4AAAAAAAAAAAAAAAAAAAAAA///8AAAAAAAAAAB//gAAAAAAAAAAAAAf/////4AAAAAAAAAAAAAAAAAAAAAA///4AAAAAAAAAAA//AAAAAAAAAAAAAAP/////4AAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAAAAA/+AAAAAAAAAAAAAAP/AP//wAAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAA/4AAAAAAAAAAAAAAf8AG//gAAAAAAAAAAAAAAAAAAAAAA//3AAAAAAAAAAAAYAAAAAAAAAAAAAAAOAAF//gAAAAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//AAABAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAgAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAQAAAAAAAAAAAAAAAAAB//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABYAAAAcAAAAAAAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAD/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAADQAAAAAAAAAAAAAAAAAD/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAHAAAAAAAAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAOAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAH4AAAAAAB4HgAD8AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAA//AAAD//////////wAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAf///4Af///////////AAAAAAAAAAAAAAAAAAAAAAAz4AAAAAAAAAAAAAAAPz////8B/////////////wAAAAAAAAAAAAAAAAAAAAA78AAAAAAAAAAA8/8///////wf/////////////+AAAAAAAAAAAAAAAAAAAAH9+AAAAAAAAZ////////////w////////////////4AAAAAAAAAAAAAAAAAAAB+AAAAAAAB//////////////////////////////4AAAAAAAAABmAAB8f+HB/+AAAAAAAP//////////////////////////////gAAAAAAAAP/c/oAf/////4AAAAAAAP/////////////////////////////8AAAAAAAD/////////////gAAAAAAB//////////////////////////////wAAAAAAAD////////////wAAAAAAP///////////////////////////////wAAAAAD/////////////4AAAAAAD////////////////////////////////wAAAADh/////////////AAAAB8A/////////////////////////////////+AAAAA4Af///////////gAAAH+AA///////////////////////////////+AAAAAAAAH///////////+A/A/wAA///////////////////////////////8AAAAAAAf//////////////gAAAf////////////////////////////////+AAAAAAAH///////////////h////////////////////////////////////wAAAAAAP/////////////////////////////////////////////////////gA+/gAAH/////////////////////////////////////////////////////8/////v//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";
  const vector = (lat, lon) => {
    const a = lat * rad, o = lon * rad;
    return [cos(a) * sin(o), sin(a), cos(a) * cos(o)];
  };
  const earth = once(() => {
    const map = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
    const bit = (row, col) => {
      const i = clamp(row, 0, 179) * 360 + ((col % 360) + 360) % 360;
      return map[i >> 3] & (0x80 >> (i & 7)) ? 1 : 0;
    };
    const land = (lat, lon) => {
      const y = 89.5 - lat, x = lon + 179.5, row = floor(y), col = floor(x), fy = y - row, fx = x - col;
      return (bit(row, col) * (1 - fx) + bit(row, col + 1) * fx) * (1 - fy)
        + (bit(row + 1, col) * (1 - fx) + bit(row + 1, col + 1) * fx) * fy > 0.5;
    };
    // Points spread evenly over the ball; those on land are drawn.
    const SAMPLES = round(MANY * 3.25), golden = PI * (3 - sqrt(5)), at = new Float32Array(MANY * 3);
    let n = 0;
    for (let i = 0; i < SAMPLES && n < MANY; i++) {
      const y = 1 - (2 * (i + 0.5)) / SAMPLES, r = sqrt(max(1 - y * y, 0)), a = (i * golden) % TAU, x = r * sin(a), z = r * cos(a);
      if (land(Math.asin(y) / rad, Math.atan2(x, z) / rad)) at.set([x, y, z], 3 * n++);
    }
    return { at, n, SAMPLES };
  });
  // Large cities: latitude, longitude, brightness.
  const CITIES = [[35.7,139.7,1],[34.7,135.5,.8],[37.6,127,.9],[39.9,116.4,.9],[31.2,121.5,1],[22.3,114.2,.9],[30.6,104.1,.6],[14.6,121,.8],[10.8,106.7,.6],[13.8,100.5,.8],[1.35,103.8,.8],[-6.2,106.8,.9],[28.6,77.2,1],[19.1,72.9,.9],[13,80.3,.6],[22.6,88.4,.7],[24.9,67,.7],[35.7,51.4,.7],[33.3,44.4,.6],[24.7,46.7,.9],[21.5,39.2,.7],[25.2,55.3,.9],[29.4,48,.6],[15.4,44.2,.4],[33.5,36.3,.4],[31.9,35.9,.4],[30,31.2,1],[41,29,.9],[55.8,37.6,.9],[59.9,30.3,.6],[50.5,30.5,.5],[52.2,21,.5],[52.5,13.4,.7],[48.9,2.35,.9],[51.5,-.13,1],[45.5,9.2,.7],[41.9,12.5,.6],[40.4,-3.7,.8],[38.7,-9.1,.5],[59.3,18.1,.5],[33.6,-7.6,.6],[36.8,3.1,.5],[32.9,13.2,.4],[15.5,32.6,.5],[6.5,3.4,.8],[-1.3,36.8,.5],[-26.2,28,.8],[-33.9,18.4,.5],[-33.9,151.2,.8],[-37.8,145,.7],[-36.8,174.8,.4],[40.7,-74,1],[43.7,-79.4,.7],[41.9,-87.6,.9],[29.8,-95.4,.7],[25.8,-80.2,.7],[34.05,-118.2,1],[37.8,-122.4,.7],[47.6,-122.3,.6],[19.4,-99.1,1],[4.7,-74.1,.7],[-12,-77,.6],[-23.5,-46.6,1],[-34.6,-58.4,.9]];
  // Signals run between these (places in CITIES).
  const LINES = [[0, 19], [34, 51], [62, 44], [48, 10], [56, 0], [26, 28], [33, 21], [13, 45], [51, 62], [22, 5]];
  const SUN = [-0.845, 0.38, 0.376];
  const globe = (t, { x: cx, y: cy, r: R }, weight) => {
    const { at, n, SAMPLES } = earth();
    const a = turn(t, 80) - 0.6 + spin, sp = sin(a), cp = cos(a), s1 = sin(0.32), c1 = cos(0.32);
    const sun = [rtl ? -SUN[0] : SUN[0], SUN[1], SUN[2]];
    const size = R * sqrt((4 * PI) / SAMPLES) * 0.3;
    for (let i = 0, k = 0; i < n; i++, k += 3) {
      // Turn about the axis, then lean the pole forward.
      const x = at[k] * cp + at[k + 2] * sp, z1 = at[k + 2] * cp - at[k] * sp, y = at[k + 1] * c1 - z1 * s1, z = at[k + 1] * s1 + z1 * c1;
      let alpha = 0, day = 0;
      if (z > 0.02) {
        const lit = x * sun[0] + y * sun[1] + z * sun[2];
        day = soft(-0.1, 0.3, lit);
        alpha = 0.9 * pow(z, 0.45) * (0.17 + 0.83 * day * (0.5 + 0.5 * max(lit, 0)));
      }
      set(i, cx + x * R, cy - y * R, size * (0.6 + 0.4 * max(z, 0)), alpha, day * 0.12);
    }
    rest(n);
    if (weight <= 0) return;
    const seen = ([x, y, z]) => {
      const x1 = x * cp + z * sp, z1 = z * cp - x * sp;
      return [x1, y * c1 - z1 * s1, y * s1 + z1 * c1];
    };
    // Where something at this height above the ball is seen, when it is not hidden.
    const see = (p, high) => {
      const q = seen(p), x = q[0] * high, y = q[1] * high;
      return q[2] > 0 || x * x + y * y > 1 ? [cx + x * R, cy - y * R] : null;
    };
    CITIES.forEach(([lat, lon, bright], i) => {
      const p = seen(vector(lat, lon));
      const night = 1 - soft(-0.22, 0.12, p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2]);
      if (night <= 0 || p[2] < -0.05) return;
      for (let k = 0; k < 7; k++) {
        const own = i * 7 + k, far = k ? 0.8 + 2.4 * noise(own, 1) : 0, way = noise(own, 2) * TAU;
        const q = k ? seen(vector(lat + far * sin(way), lon + (far * cos(way)) / cos(lat * rad))) : p;
        if (q[2] <= 0.05) continue;
        const flicker = 0.82 + 0.18 * sin(t * (0.7 + noise(own, 3)) + noise(own, 4) * TAU);
        const alpha = weight * night * sqrt(q[2]) * bright * flicker * (k ? 0.35 + 0.3 * noise(own, 5) : 1);
        const r = max(((k ? 0.85 : 1.15 + 0.75 * bright) * R) / 340, 0.7);
        dot(cx + q[0] * R, cy - q[1] * R, r, min(1.6 * alpha, 1), 2, k ? 1.0001 : 1 + (r * 2.6) / 100);
      }
    });
    LINES.forEach(([start, end], i) => {
      const ends = [CITIES[start], CITIES[end]].map(([lat, lon]) => vector(lat, lon)), LANDS = 0.4;
      const every = 7 + 0.9 * i, at_ = (t / every + noise(i, 9)) % 1;
      // The way between two places through the air, and a light that runs along it.
      const angle = Math.acos(clamp(ends[0][0] * ends[1][0] + ends[0][1] * ends[1][1] + ends[0][2] * ends[1][2], -1, 1));
      for (let k = 0; k <= 90; k++) {
        const s = k / 90, late = at_ / LANDS - s, glow = late < 0 ? 0 : exp(-late * 2.6);
        if (glow < 0.03) continue;
        const k0 = sin((1 - s) * angle) / sin(angle), k1 = sin(s * angle) / sin(angle);
        const p = see([0, 1, 2].map((m) => ends[0][m] * k0 + ends[1][m] * k1), 1 + 0.16 * min(angle, 1.6) * sin(s * PI));
        const head = max(1 - late * 14, 0);
        if (p) dot(p[0], p[1], 0.65 + 0.95 * head, weight * (0.75 * glow + 0.9 * head), 1, 1.0001);
      }
      // Where it lands: two waves over the curve of the ball, and a flash.
      const since = (at_ - LANDS) * every, IMPACT = 1.5;
      if (since < 0 || since > IMPACT) return;
      const g = ends[1], long = max(hypot(g[0], g[2]), 0.001), east = [g[2] / long, 0, -g[0] / long];
      const north = [g[1] * east[2] - g[2] * east[1], g[2] * east[0] - g[0] * east[2], g[0] * east[1] - g[1] * east[0]];
      for (const [late, reach, strong] of [[0, 0.2, 1], [0.22, 0.13, 0.6]]) {
        const part = (since - late) / (IMPACT - 0.22);
        if (part < 0 || part >= 1) continue;
        const far = reach * (1 - (1 - part) ** 3), beads = 26 + round(far * 260);
        for (let k = 0; k < beads; k++) {
          const w = (k / beads) * TAU;
          const p = see([0, 1, 2].map((m) => g[m] * cos(far) + (east[m] * cos(w) + north[m] * sin(w)) * sin(far)), 1);
          if (p) dot(p[0], p[1], 0.9, weight * strong * (1 - part) ** 1.5, 1, 1.0001);
        }
      }
      const f = max(1 - since / 0.55, 0) ** 2, p = see(g, 1);
      if (f > 0 && p) dot(p[0], p[1], 1.6 + f, weight * f, 2, 1.12);
    });
  };

  // Where each scene stands, for a page that is read from the left. Scenes with a
  // picture in front of them give its element.
  const wide = () => W > 860;
  const PLACES = {
    orbit: [saturn, () => {
      const box = stage && stage.getBoundingClientRect();
      if (!box) return PLACES.saturn[1]();
      return { x: box.left + box.width / 2, y: box.top + box.height * 0.53, r: min(box.height * 0.76, box.width * 0.44), given: true };
    }],
    saturn: [saturn, () => (wide() ? { x: 0.2 * W, y: 0.8 * H, r: min(0.2 * H, 0.13 * W) } : { x: 0.62 * W, y: 0.82 * H, r: 0.24 * W })],
    earth: [globe, () => (wide() ? { x: 0.17 * W, y: 1.02 * H, r: min(0.5 * H, 0.3 * W) } : { x: 0.5 * W, y: 1.02 * H, r: 0.6 * W })],
    planet: [globe, () => (wide() ? { x: 0.8 * W, y: 0.86 * H, r: min(0.55 * H, 0.33 * W) } : { x: 0.5 * W, y: 1.02 * H, r: 0.6 * W })],
    galaxy: [galaxy, () => ({ x: 0.52 * W, y: (wide() ? 0.56 : 0.6) * H, r: max(0.62 * W, 0.5 * H) })],
    waves: [waves, () => ({ y: H, high: min(0.46 * H, 420) })],
    web: [web, () => ({})],
    stars: [() => rest(0), () => ({})],
  };
  /** Without the page there is room for the whole of it. */
  const BARE = {
    orbit: () => ({ x: 0.5 * W, y: 0.5 * H, r: min(0.27 * H, 0.2 * W), given: true }),
    earth: () => ({ x: 0.5 * W, y: 0.52 * H, r: min(0.38 * H, 0.42 * W), given: true }),
    galaxy: () => ({ x: 0.5 * W, y: 0.5 * H, r: max(0.55 * W, 0.5 * H), given: true }),
  };
  Object.assign(BARE, { saturn: BARE.orbit, planet: BARE.earth });

  const stage = document.querySelector("[data-orbit]");
  const over = stage && stage.querySelector("canvas");
  const near = over && over.getContext("2d");

  /** The next scene grows out of the dots as they are now. */
  const leave = () => { from.set(since >= 0 && since < LONG ? now : to); since = 0; };
  let shown = "stars", chosen = null, bare = false, since = -9, clock = 0, hero = 0;
  const show = (name) => {
    if (name === shown && since >= 0) return;
    if (since < 0) rest(0);
    leave();
    shown = name;
    document.dispatchEvent(new CustomEvent("scene", { detail: name }));
    wake();
  };

  // --------------------------------------------------------------- the page

  let parts = [], texts = [], tall = 1;
  const clear = new Float32Array(32);
  const measure = () => {
    const page = scrollY;
    tall = root.scrollHeight;
    parts = [...document.querySelectorAll("[data-scene]")].filter((el) => el.getClientRects().length)
      .map((el) => [el.getBoundingClientRect().top + page, el.dataset.scene]);
    texts = [...document.querySelectorAll("[data-clear]")].map((el) => {
      const b = el.getBoundingClientRect();
      return [b.left, b.top + page, b.right, b.bottom + page];
    }).filter((b) => b[2] > b[0]);
  };
  const fit = () => {
    W = root.clientWidth; H = innerHeight;
    sharp = min(devicePixelRatio || 1, 2);
    const own = gl ? canvas : pen.canvas;
    own.width = round(W * sharp); own.height = round(H * sharp);
    nameless.length = 0;
    for (let i = 0; i < min((W * H * 1.95) / 5600, 900); i++) nameless.push({ i, x: noise(i, 40), y: noise(i, 41), size: noise(i, 42) });
    measure();
    follow();
    wake();
  };
  // The part of the page around the middle of the screen decides.
  const asked = () => {
    let name = "stars";
    parts.forEach(([top, scene], i) => {
      if (top - down < H * (i === parts.length - 1 && i ? 0.86 : 0.56)) name = scene;
    });
    return name;
  };
  const follow = () => {
    down = scrollY;
    along = clamp(down / max(tall - H, 1));
    const name = asked();
    if (chosen && chosen.over !== name) chosen = null;
    show(chosen ? chosen.name : name);
  };

  const mouse = { x: -999, y: -999, push: 0, to: 0 };
  const beat = { x: 0, y: 0, at: 9, strong: 0 };

  // ------------------------------------------------------------------- frame

  const stand = (name) => {
    const [, usual] = PLACES[name], place = bare && BARE[name] ? BARE[name]() : usual();
    if (rtl && place.x !== undefined && !place.given) place.x = W - place.x;
    return place;
  };
  const draw = (t, passed) => {
    used = 0;
    const place = stand(shown), scene = PLACES[shown][0];
    let part = 1;
    if (since >= 0) {
      since = still.matches ? LONG : since + passed;
      part = clamp(since / LONG);
    }
    const weight = soft(0.55, 1, part);
    hidden.r = 0;
    if (place.r && scene !== galaxy && part > 0.5) Object.assign(hidden, { x: place.x, y: place.y, r: place.r });
    stars(t);
    if (!still.matches) falling(t);
    scene(t, place, weight);
    let dotsNow = to;
    if (part < 1) {
      for (let i = 0, k = 0; i < MANY; i++, k += FIVE) {
        // It sweeps over the page, each dot a little early or late and on a bent way.
        const late = 0.26 * noise(i, 90) + 0.2 * clamp((rtl ? W - from[k] : from[k]) / W);
        const e = clamp((part - late) / 0.54), f = e * e * e * (e * (6 * e - 15) + 10);
        const bend = sin(f * PI) * (20 + 90 * noise(i, 91)), way = noise(i, 92) * TAU;
        now[k] = from[k] + (to[k] - from[k]) * f + cos(way) * bend;
        now[k + 1] = from[k + 1] + (to[k + 1] - from[k + 1]) * f + sin(way) * bend;
        now[k + 2] = from[k + 2] + (to[k + 2] - from[k + 2]) * f;
        now[k + 3] = from[k + 3] + (to[k + 3] - from[k + 3]) * f;
        now[k + 4] = from[k + 4] + (to[k + 4] - from[k + 4]) * f;
      }
      dotsNow = now;
    }
    for (let k = 0; k < dotsNow.length; k += FIVE) dot(dotsNow[k], dotsNow[k + 1], dotsNow[k + 2], dotsNow[k + 3], dotsNow[k + 4]);

    // Text that is on the screen now.
    clear.fill(1e5);
    let n = 0;
    if (!bare) for (const b of texts) {
      if (b[3] < down - 60 || b[1] > down + H + 60) continue;
      clear.set([b[0], b[1] - down, b[2], b[3] - down], 4 * n);
      if (++n === 8) break;
    }
    (gl ? paint : sketch)(place, scene, weight);
    ringOver(place, scene, part);
  };

  const paint = (place, scene, weight) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (place.r && scene !== galaxy && weight > 0) {
      gl.useProgram(ball.made);
      gl.bindBuffer(gl.ARRAY_BUFFER, ball.data);
      gl.enableVertexAttribArray(0);
      gl.disableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(ball.at.uView, W, H);
      gl.uniform1f(ball.at.uSharp, sharp);
      gl.uniform4f(ball.at.uBall, place.x, place.y, place.r, weight * (scene === globe ? 1 : 0.55));
      gl.uniform3fv(ball.at.uSoft, ink.soft);
      gl.uniform3f(ball.at.uSun, rtl ? -SUN[0] : SUN[0], SUN[1], SUN[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(dots.made);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots.data);
    gl.bufferData(gl.ARRAY_BUFFER, all.subarray(0, used), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(dots.dot);
    gl.enableVertexAttribArray(dots.look);
    gl.vertexAttribPointer(dots.dot, 4, gl.FLOAT, false, EACH * 4, 0);
    gl.vertexAttribPointer(dots.look, 2, gl.FLOAT, false, EACH * 4, 16);
    const { at } = dots;
    gl.uniform2f(at.uView, W, H);
    gl.uniform1f(at.uSharp, sharp);
    gl.uniform3fv(at.uSoft, ink.soft);
    gl.uniform3fv(at.uOwn, ink.own);
    gl.uniform3fv(at.uText, ink.text);
    gl.uniform4f(at.uMouse, mouse.x, mouse.y, mouse.push, 84);
    gl.uniform4f(at.uKnock, beat.x, beat.y, beat.at, beat.strong * exp(-beat.at * 1.5));
    gl.uniform4fv(at.uClear, clear);
    gl.drawArrays(gl.POINTS, 0, used / EACH);
  };

  const css = (c) => `rgb(${c.map((v) => round(v * 255)).join(" ")})`;
  const sketch = () => {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.clearRect(0, 0, W, H);
    const inks = [ink.soft, ink.own, ink.text, ink.text].map(css);
    let last = -1;
    for (let k = 0; k < used; k += EACH) {
      const x = all[k], y = all[k + 1], r = all[k + 2], tint = min(round(all[k + 4]), 3);
      let a = all[k + 3];
      for (let c = 0; c < 32; c += 4) if (x > clear[c] - 20 && y > clear[c + 1] - 20 && x < clear[c + 2] + 20 && y < clear[c + 3] + 20) a *= 0.15;
      if (tint !== last) pen.fillStyle = inks[(last = tint)];
      pen.globalAlpha = a;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    pen.globalAlpha = 1;
  };

  // The ring goes around the window: its near half is drawn once more over it.
  const ringOver = (place, scene, part) => {
    if (!near) return;
    const want = shown === "orbit" && !bare ? soft(0.6, 1, part) : 0;
    hero = still.matches ? want : hero + (want - hero) * 0.2;
    if (hero < 0.01 && !want) {
      if (over.width) over.width = 0;
      return;
    }
    const box = over.getBoundingClientRect();
    const [w, h] = [round(box.width * sharp), round(box.height * sharp)];
    if (over.width !== w || over.height !== h) { over.width = w; over.height = h; }
    near.setTransform(sharp, 0, 0, sharp, 0, 0);
    near.clearRect(0, 0, box.width, box.height);
    if (box.bottom < 0 || shown !== "orbit") return;
    near.fillStyle = css(ink.own);
    for (let i = planet().BALLS, k = i * FIVE; i < MANY; i++, k += FIVE) {
      if (!front[i]) continue;
      const x = to[k] - box.left, y = to[k + 1] - box.top, r = to[k + 2];
      if (x < -2 || y < -2 || x > box.width + 2 || y > box.height + 2) continue;
      near.globalAlpha = to[k + 3] * hero;
      near.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    near.globalAlpha = 1;
  };

  // --------------------------------------------------------------------- time

  let last = 0, busy = 0, waiting = false;
  const step = (ms) => {
    waiting = false;
    // Slow drifting needs fewer pictures than something that changes.
    const quick = busy > ms || (since >= 0 && since < LONG) || beat.at < 2 || mouse.push > 0.2;
    if (ms - last < (quick ? 0 : 30)) return ask();
    const passed = min((ms - last) / 1000, 0.1);
    last = ms;
    clock += passed;
    if (since >= LONG) since = LONG;
    beat.at += passed;
    mouse.push += (mouse.to - mouse.push) * (1 - exp(-passed * 7));
    mouse.to *= exp(-passed * 1.6);
    draw(still.matches ? 3 : 40 + clock, passed);
    if (!still.matches) ask();
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(step); } };
  const wake = () => { busy = performance.now() + 400; ask(); };

  addEventListener("resize", fit);
  addEventListener("scroll", () => { name.classList.remove("on"); follow(); wake(); }, { passive: true });
  new ResizeObserver(() => { if (abs(root.scrollHeight - tall) > 1 || W !== root.clientWidth) { W === root.clientWidth ? (measure(), follow(), wake()) : fit(); } }).observe(document.body);
  document.fonts?.ready.then(() => { measure(); follow(); wake(); });
  still.addEventListener("change", wake);

  // ------------------------------------------------------------------ pointer

  const TOUCHABLE = "a, button, input, summary, details, label, table, figure, .win, [tabindex]";
  const READ = `${TOUCHABLE}, h1, h2, h3, p, li, dl, code`;
  const name = document.createElement("div");
  name.className = "star";
  name.setAttribute("aria-hidden", "true");
  document.body.append(name);
  const which = { en: 0, ar: 1, ru: 2 }[root.lang] ?? 0;
  let drag = null;
  addEventListener("pointermove", (e) => {
    const finger = e.pointerType === "touch";
    if (finger && drag === null) return;
    if (!finger && !still.matches) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.to = 15; }
    if (drag !== null) { spin += (e.clientX - drag) * 0.006 * (rtl && !/earth|planet/.test(shown) ? -1 : 1); drag = e.clientX; }
    wake();
    const free = !finger && !(e.target instanceof Element && e.target.closest(READ));
    let best = null, far = 15;
    if (free) for (const s of charted) {
      const d = hypot(s.at[0] - e.clientX, s.at[1] - e.clientY);
      if (d < far) { far = d; best = s; }
    }
    name.classList.toggle("on", Boolean(best));
    if (!best) return;
    name.textContent = which === 1 ? best.names[1] : `${best.names[which]} · ${best.names[1]}`;
    name.style.transform = `translate(${round(best.at[0])}px, ${round(best.at[1])}px)`;
    name.classList.toggle("flip", best.at[0] > W - 240);
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (!(e.target instanceof Element) || e.target.closest(TOUCHABLE)) return;
    api.knock(e.clientX, e.clientY);
    if (bare) drag = e.clientX;
  });
  addEventListener("pointerup", () => { drag = null; });
  addEventListener("pointercancel", () => { drag = null; });

  const api = {
    /** Names of the scenes a visitor can choose, in turn. */
    scenes: ["saturn", "waves", "web", "earth", "galaxy", "stars"],
    get scene() { return shown; },
    /** Shows a scene until the next part of the page asks for its own. */
    show(name) {
      if (!PLACES[name]) return false;
      chosen = { name, over: asked() };
      show(name);
      return true;
    },
    /** A knock runs through the dots from this place. */
    knock(x = W / 2, y = H / 2, strong = 1) {
      if (still.matches) return;
      Object.assign(beat, { x, y, at: 0, strong });
      wake();
    },
    /** Only the sky, without the page. */
    bare(on) {
      if (on === bare) return;
      leave();
      name.classList.remove("on");
      bare = on;
      wake();
    },
    recolor() { recolor(); wake(); },
    measure() { measure(); follow(); wake(); },
  };
  window.sky = api;

  recolor();
  fit();
})();
