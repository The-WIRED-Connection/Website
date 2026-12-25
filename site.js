// What the page does when it is touched: its windows, its themes, the terminal, the
// install steps for the visitor's system. Nothing is stored and nothing is sent.
(() => {
  "use strict";
  const root = document.documentElement;
  const $ = (what, within = document) => within.querySelector(what);
  const $$ = (what, within = document) => [...within.querySelectorAll(what)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const sky = window.sky;
  const lang = ["en", "ar", "ru"].includes(root.lang) ? root.lang : "en";
  const make = (tag, props = {}, ...inside) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in el && k !== "list" ? (el[k] = v) : el.setAttribute(k, v);
    el.append(...inside);
    return el;
  };

  const WORDS = {
    en: {
      roll: "Roll up", unroll: "Roll down", view: "Enlarge", close: "Close", reopen: (n) => `Open ${n}`,
      naps: ["zZ…", "Five more episodes…", "Skip the intro…", "Is it Friday yet?", "I was watching that."], nap: "The WIRED’s mascot, asleep",
      hide: "Hide the page", back: "Show the page", scene: "Another sky", type: "Terminal",
      hint: "Drag to turn it. Point at a bright star for its name.",
      scenes: { orbit: "Saturn", saturn: "Saturn", waves: "Waves", web: "Web", earth: "Earth", planet: "Earth", galaxy: "Galaxy", stars: "Stars" },
      for: (os) => `Download for ${os}`, none: "There is no version for Mac or iPhone. These are the systems it runs on.",
      copy: "Copy", copied: "Copied",
      line: "Command", hello: "THE WIRED 0.93.56a. Type help and press Enter.",
      help: [["about", "what the app is"], ["theme <name>", "dress the page"], ["scene <name>", "change the sky"], ["go <part>", "features, player, themes, download, faq"], ["download <system>", "windows, linux or android"], ["lang <code>", "en, ar or ru"], ["open, close <window>", "the windows on this page"], ["hide", "only the sky"], ["source, discord, privacy", "links"], ["clear, exit", "tidy up"]],
      more: "A few commands are not listed.",
      about: "An anime player and manga reader for Windows, Linux and Android. Free, open source, no server, no ads.",
      choose: (all) => `One of: ${all}`, wears: (n) => `The page wears ${n}.`, sees: (n) => `The sky shows: ${n}.`,
      going: "On the way.", opened: (n) => `${n} is open.`, shut: (n) => `${n} is closed.`,
      unknown: (c) => `${c}: no such command. Type help.`,
      who: "A visitor. This page knows no more: it has no cookies and no analytics.",
      wired: "Connecting to the Wired… you were already in it.", coffee: "Error 418: this is a teapot.", tea: "One tea. Careful, it is hot.",
      sudo: "She is asleep. Nobody else can grant that.", wake: "zZ… five more episodes.", rm: "Nothing was deleted. This is a web page.",
      suhail: "Canopus, the bright one low in the south. It is at the foot of the page.", knock: "Knock, knock. The Crab Pulsar does it all day.", hi: "Hello.",
      made: "Made by khalil_56. More at",
    },
    ar: {
      roll: "طيّ النافذة", unroll: "فتح الطيّة", view: "تكبير", close: "إغلاق", reopen: (n) => `افتح ${n}`,
      naps: ["zZ…", "خمس حلقات بس…", "تخطَّ المقدمة…", "هل وصلنا الجمعة؟", "كنت أشاهدها."], nap: "شخصية The WIRED نائمة",
      hide: "إخفاء الصفحة", back: "العودة للصفحة", scene: "سماء أخرى", type: "نافذة الأوامر",
      hint: "اسحب لتديرها. ومرّر على نجم ساطع لتعرف اسمه.",
      scenes: { orbit: "زحل", saturn: "زحل", waves: "الأمواج", web: "الشبكة", earth: "الأرض", planet: "الأرض", galaxy: "المجرة", stars: "النجوم" },
      for: (os) => `تحميل لنظام ${{ Windows: "ويندوز", Linux: "لينكس", Android: "أندرويد" }[os]}`, none: "لا توجد نسخة لأجهزة ماك أو آيفون. وهذه هي الأنظمة التي يعمل عليها.",
      copy: "نسخ", copied: "تم النسخ",
      line: "الأمر", hello: "THE WIRED 0.93.56a. اكتب help واضغط Enter.",
      help: [["about", "ما هذا التطبيق"], ["theme <name>", "لبّس الصفحة ثيمًا"], ["scene <name>", "غيّر السماء"], ["go <part>", "features أو player أو themes أو download أو faq"], ["download <system>", "windows أو linux أو android"], ["lang <code>", "en أو ar أو ru"], ["open, close <window>", "نوافذ هذه الصفحة"], ["hide", "السماء وحدها"], ["source, discord, privacy", "روابط"], ["clear, exit", "ترتيب المكان"]],
      more: "وبعض الأوامر ليست في القائمة.",
      about: "مشغّل أنمي وقارئ مانجا لويندوز ولينكس وأندرويد. مجاني ومفتوح المصدر، بلا خادم ولا إعلانات.",
      choose: (all) => `واحد من: ${all}`, wears: (n) => `لبست الصفحة ثيم ${n}.`, sees: (n) => `في السماء الآن: ${n}.`,
      going: "في الطريق.", opened: (n) => `فُتحت ${n}.`, shut: (n) => `أُغلقت ${n}.`,
      unknown: (c) => `${c}: لا يوجد أمر بهذا الاسم. اكتب help.`,
      who: "زائر. ولا تعرف الصفحة أكثر من ذلك: ليس فيها ملفات تعريف ارتباط ولا إحصاءات.",
      wired: "جارٍ الاتصال بـ The WIRED… أنت فيه أصلًا.", coffee: "خطأ 418: هذا إبريق شاي.", tea: "تفضّل الشاي. انتبه، ساخن.",
      sudo: "هي نائمة، ولا يملك أحد غيرها هذه الصلاحية.", wake: "zZ… خمس حلقات بس.", rm: "لم يُحذف شيء. هذه صفحة ويب.",
      suhail: "سهيل، النجم الساطع المنخفض في الجنوب. ستجده في آخر الصفحة.", knock: "طَرْق. نبّاض السرطان يفعلها طوال اليوم.", hi: "أهلًا.",
      made: "من تطوير khalil_56. والمزيد في",
    },
    ru: {
      roll: "Свернуть", unroll: "Развернуть", view: "Увеличить", close: "Закрыть", reopen: (n) => `Открыть ${n}`,
      naps: ["zZ…", "Ещё пять серий…", "Пропусти опенинг…", "Уже пятница?", "Я это смотрела."], nap: "Маскот The WIRED спит",
      hide: "Скрыть страницу", back: "Показать страницу", scene: "Другое небо", type: "Терминал",
      hint: "Потяните, чтобы повернуть. Наведите на яркую звезду, чтобы узнать её имя.",
      scenes: { orbit: "Сатурн", saturn: "Сатурн", waves: "Волны", web: "Сеть", earth: "Земля", planet: "Земля", galaxy: "Галактика", stars: "Звёзды" },
      for: (os) => `Скачать для ${os}`, none: "Для Mac и iPhone версии нет. Приложение работает на этих системах.",
      copy: "Копировать", copied: "Скопировано",
      line: "Команда", hello: "THE WIRED 0.93.56a. Введите help и нажмите Enter.",
      help: [["about", "что это за приложение"], ["theme <name>", "переодеть страницу"], ["scene <name>", "сменить небо"], ["go <part>", "features, player, themes, download, faq"], ["download <system>", "windows, linux или android"], ["lang <code>", "en, ar или ru"], ["open, close <window>", "окна этой страницы"], ["hide", "только небо"], ["source, discord, privacy", "ссылки"], ["clear, exit", "прибраться"]],
      more: "Некоторых команд в списке нет.",
      about: "Плеер для аниме и читалка манги для Windows, Linux и Android. Бесплатно, с открытым кодом, без сервера и рекламы.",
      choose: (all) => `Что-то из: ${all}`, wears: (n) => `На странице тема ${n}.`, sees: (n) => `На небе: ${n}.`,
      going: "Уже едем.", opened: (n) => `${n} открыто.`, shut: (n) => `${n} закрыто.`,
      unknown: (c) => `${c}: такой команды нет. Введите help.`,
      who: "Посетитель. Больше страница не знает: здесь нет cookie и аналитики.",
      wired: "Подключаемся к the Wired… вы уже в сети.", coffee: "Ошибка 418: это чайник.", tea: "Ваш чай. Осторожно, горячий.",
      sudo: "Она спит, а больше никто этого не разрешит.", wake: "zZ… ещё пять серий.", rm: "Ничего не удалено. Это веб-страница.",
      suhail: "Канопус, яркая звезда низко на юге. Он в самом низу страницы.", knock: "Тук-тук. Пульсар в Крабовидной туманности стучит так весь день.", hi: "Привет.",
      made: "Автор — khalil_56. Больше на",
    },
  };
  const T = WORDS[lang];

  // ------------------------------------------------------------------- themes

  const THEMES = ["rose", "blackout", "whiteout", "catppuccin", "dracula", "gruvbox", "lavender"];
  let theme = "rose";
  const cards = new Map();
  /** The theme goes along to the site's other pages in their address. */
  const carry = () => {
    for (const a of $$("a[href]")) {
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || to.pathname === location.pathname) continue;
      const part = to.hash.replace(/^#(theme=\w+\/?)?/, "");
      to.hash = theme === "rose" ? part : `theme=${theme}${part && `/${part}`}`;
      a.href = to.hash ? to.href : to.href.replace(/#$/, "");
    }
  };
  const wear = (name, from) => {
    const put = () => {
      theme = name;
      root.dataset.theme = name;
      $('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
      cards.forEach((card, id) => card.setAttribute("aria-pressed", id === name));
      carry();
      sky?.recolor();
    };
    if (!from || still.matches || !document.startViewTransition) return put();
    // It spreads over the page from the place that was pressed.
    const { x, y } = from, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(put).ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 700, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    )).catch(() => {});
  };
  const middle = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  for (const li of $$(".skins li")) {
    const id = li.dataset.theme;
    const card = make("button", { type: "button" }, ...li.childNodes);
    card.setAttribute("aria-pressed", id === theme);
    card.addEventListener("click", (e) => wear(id, e.detail ? { x: e.clientX, y: e.clientY } : middle(card)));
    li.append(card);
    cards.set(id, card);
  }
  /** Puts on the theme in the address, and gives back the part of the page that was asked for. */
  const bring = () => {
    const [, brought, part] = /^#theme=(\w+)(?:\/([\w-]+))?$/.exec(location.hash) ?? [];
    if (!THEMES.includes(brought)) return null;
    history.replaceState(null, "", location.pathname + location.search + (part ? `#${part}` : ""));
    if (brought !== theme) wear(brought);
    return part && document.getElementById(part);
  };
  const wanted = bring();
  addEventListener("hashchange", () => bring()?.scrollIntoView());

  // ------------------------------------------------------------------ windows

  const title = (win) => `${win.dataset.win.toUpperCase()}.EXE`;
  const EDGE = "-12rem -3rem";
  const roll = (win, up = !win.classList.contains("rolled")) => {
    const button = $('[data-do="roll"]', win), full = `inset(${EDGE} -3rem -3rem)`;
    const bar = `inset(${EDGE} ${win.offsetHeight - $(".bar", win).offsetHeight - 2}px -3rem)`;
    win.classList.toggle("rolled", up);
    button.setAttribute("aria-label", up ? T.unroll : T.roll);
    button.setAttribute("aria-expanded", !up);
    win.style.clipPath = up ? bar : "";
    if (!still.matches) win.animate({ clipPath: up ? [full, bar] : [bar, full] }, { duration: 260, easing: "steps(9)" });
  };
  const closing = new Set();
  const shut = (win, closed = true) => {
    if ((win.classList.contains("shut") || closing.has(win)) === closed) return;
    const off = [{ transform: "none", filter: "none" }, { transform: "scale(1, 0.012)", filter: "brightness(4)", offset: 0.6 }, { transform: "scale(0, 0.012)", filter: "brightness(8)" }];
    if (win.classList.contains("rolled")) roll(win, false);
    if (!closed) {
      closing.delete(win);
      win.classList.remove("shut");
      if (!still.matches) win.animate(off.reverse().map((k) => ({ ...k, offset: undefined })), { duration: 300 });
      $('[data-do="close"]', win)?.focus({ preventScroll: true });
      return;
    }
    closing.add(win);
    const end = () => {
      if (!closing.delete(win)) return;
      win.classList.add("shut");
      if (win.contains(document.activeElement)) $(".reopen", win).focus({ preventScroll: true });
    };
    if (still.matches) end();
    else win.animate(off, { duration: 340, easing: "ease-in" }).finished.then(end, end);
  };

  const viewer = make("dialog", { className: "viewer" });
  const enlarge = (win) => {
    const image = $(".screen img", win);
    if (!image) return;
    const out = make("button", { type: "button", title: T.close });
    out.dataset.do = "close";
    out.setAttribute("aria-label", T.close);
    out.addEventListener("click", () => viewer.close());
    const bar = make("div", { className: "bar", dir: "ltr" }, make("span", { textContent: `C:\\WIRED\\${title(win)}` }), out);
    const big = make("div", { className: "win on" }, bar, make("div", { className: "screen" }, make("img", { src: image.currentSrc || image.src, alt: image.alt, width: 1518, height: 870 })));
    viewer.replaceChildren(big);
    viewer.showModal();
  };
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  document.body.append(viewer);

  const windows = $$(".win[data-win]");
  /** Which window is in front: its title bar has the theme's colour. */
  const lift = (win, pressed = false) => {
    const group = win.closest(".cascade");
    if (group) $$(".win", group).forEach((w) => w.classList.toggle("on", w === win));
    windows.forEach((w) => { w.style.zIndex = pressed && w === win ? 1 : ""; });
  };
  /** The player answers its window's buttons in its own way. */
  const own = { player: window.player };
  for (const win of windows) {
    const bar = $(".bar", win), name = win.dataset.win;
    const act = { roll: () => roll(win), view: () => (own[name]?.view ?? enlarge)(win), close: () => { own[name]?.close(); shut(win); } };
    for (const what of ["roll", "view", "close"]) {
      if (what === "view" && !own[name] && !$(".screen img", win)) continue;
      const button = make("button", { type: "button", title: T[what] });
      button.dataset.do = what;
      button.setAttribute("aria-label", T[what]);
      button.addEventListener("click", act[what]);
      bar.append(button);
    }
    const again = make("button", { type: "button", className: "press reopen", textContent: T.reopen(title(win)) });
    again.addEventListener("click", () => { shut(win, false); own[name]?.open(); });
    win.append(again);
    win.addEventListener("pointerdown", () => lift(win, true));

    // Pulled by its title bar, as a window should be. The planet comes along with the first.
    const moved = win.closest("[data-orbit]") || win;
    let at = [0, 0], held = null;
    const put = () => { moved.style.translate = at[0] || at[1] ? `${at[0]}px ${at[1]}px` : ""; };
    bar.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || e.button || e.target.closest("button")) return;
      held = [e.clientX - at[0], e.clientY - at[1]];
      bar.setPointerCapture(e.pointerId);
      win.classList.add("held");
      e.preventDefault();
    });
    bar.addEventListener("pointermove", (e) => {
      if (!held) return;
      at = [e.clientX - held[0], e.clientY - held[1]];
      put();
    });
    const drop = () => { held = null; win.classList.remove("held"); };
    bar.addEventListener("pointerup", drop);
    bar.addEventListener("pointercancel", drop);
    bar.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) { at = [0, 0]; put(); } });
  }
  // In the pile the window that arrived last is in front.
  const pile = $$(".cascade .win");
  if (pile.length) {
    const watch = new IntersectionObserver((seen) => {
      for (const s of seen) if (s.isIntersecting) lift(pile[+s.target.dataset.n]);
    }, { rootMargin: "-55% 0px -44% 0px" });
    $$(".cascade .say").forEach((say, n) => { say.dataset.n = n; watch.observe(say); });
    lift(pile[0]);
  }

  // The first window leans towards the pointer, and somebody sleeps on it.
  const stage = $("[data-orbit]");
  if (stage) {
    const win = $(".win", stage);
    addEventListener("pointermove", (e) => {
      if (!mouse.matches || still.matches || scrollY > innerHeight || win.classList.contains("held")) return;
      const b = stage.getBoundingClientRect();
      const x = (e.clientX - b.left - b.width / 2) / 110, y = (e.clientY - b.top - b.height / 2) / 90;
      const most = (v) => Math.max(-7, Math.min(7, v));
      win.style.transform = `rotateY(${most(x)}deg) rotateX(${most(-y)}deg)`;
    }, { passive: true });
    const words = make("span", { className: "bubble", ariaHidden: "true" });
    const nap = make("button", { type: "button", className: "nap" }, words);
    nap.setAttribute("aria-label", T.nap);
    let turn = 0, quiet = 0;
    nap.addEventListener("click", () => {
      words.textContent = T.naps[turn++ % T.naps.length];
      nap.classList.add("talks");
      clearTimeout(quiet);
      quiet = setTimeout(() => nap.classList.remove("talks"), 2600);
    });
    win.append(nap);
  }

  // ----------------------------------------------------------------- only sky

  let bare = false;
  const corner = make("div", { className: "corner" });
  const hide = make("button", { type: "button", textContent: T.hide });
  const another = make("button", { type: "button", title: T.scene });
  const hint = make("p", { className: "hint", textContent: T.hint });
  const naked = (on) => {
    bare = on;
    root.classList.toggle("bare", on);
    hide.textContent = on ? T.back : T.hide;
    for (const part of $$("body > header, main, footer")) part.inert = on;
    if (on) hide.focus({ preventScroll: true });
    sky.bare(on);
  };
  if (sky) {
    const named = () => { another.textContent = T.scenes[sky.scene]; };
    named();
    document.addEventListener("scene", () => setTimeout(named));
    another.addEventListener("click", () => {
      const all = sky.scenes, now = { orbit: "saturn", planet: "earth" }[sky.scene] ?? sky.scene;
      sky.show(all[(all.indexOf(now) + 1) % all.length]);
    });
    hide.addEventListener("click", () => naked(!bare));
    corner.append(another, hide);
    document.body.append(corner, hint);
  }

  // ----------------------------------------------------------- install, copy

  const system = (() => {
    const is = `${navigator.userAgentData?.platform ?? ""} ${navigator.userAgent}`;
    if (/android/i.test(is)) return "Android";
    if (/iphone|ipad|ipod|mac/i.test(is)) return "none";
    if (/win/i.test(is)) return "Windows";
    return /linux|x11|cros/i.test(is) ? "Linux" : "";
  })();
  const sheets = $$(".sheets > section");
  const tabs = make("div", { className: "tabs" });
  tabs.setAttribute("role", "tablist");
  const choose = (id, focus) => {
    sheets.forEach((sheet, i) => {
      const on = sheet.id === id, tab = tabs.children[i];
      sheet.hidden = !on;
      tab.setAttribute("aria-selected", on);
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
  };
  if (sheets.length) {
    for (const sheet of sheets) {
      const tab = make("button", { type: "button", id: `tab-${sheet.id}`, textContent: $("h3", sheet).textContent });
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", sheet.id);
      sheet.setAttribute("role", "tabpanel");
      sheet.setAttribute("aria-labelledby", tab.id);
      $("h3", sheet).hidden = true;
      tab.addEventListener("click", () => choose(sheet.id));
      tab.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!way) return;
        const all = sheets.map((s) => s.id), next = way * (root.dir === "rtl" ? -1 : 1);
        choose(all[(all.indexOf(sheet.id) + next + all.length) % all.length], true);
        e.preventDefault();
      });
      tabs.append(tab);
    }
    $(".sheets").prepend(tabs);
    choose(["Windows", "Linux", "Android"].includes(system) ? system.toLowerCase() : "windows");
    // A link to one of them opens it.
    addEventListener("hashchange", () => { const id = location.hash.slice(1); if (sheets.some((s) => s.id === id)) choose(id); });
    if (system === "none") $("#download .intro").append(make("p", { className: "none", textContent: T.none }));
    else if (system) $("#get").textContent = T.for(system);
  }
  for (const pre of $$("pre")) {
    const text = [...$("code", pre).childNodes].filter((n) => n.nodeName !== "I").map((n) => n.textContent).join("").trim();
    const button = make("button", { type: "button", className: "copy", textContent: T.copy });
    button.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); } catch { return getSelection().selectAllChildren($("code", pre)); }
      button.textContent = T.copied;
      setTimeout(() => { button.textContent = T.copy; }, 1600);
    });
    const box = make("div", { className: "code" });
    pre.replaceWith(box);
    box.append(pre, button);
  }

  // ----------------------------------------------------------------- terminal

  const part = $("#terminal");
  if (part) {
    part.hidden = false;
    const out = make("div", { className: "out", tabIndex: 0 });
    out.setAttribute("role", "log");
    const input = make("input", { type: "text", autocomplete: "off", spellcheck: false, enterKeyHint: "go" });
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("aria-label", T.line);
    const bar = make("div", { className: "bar", dir: "ltr" }, make("span", { textContent: "C:\\WIRED\\WIRED.EXE" }));
    const term = make("div", { className: "win on term" }, bar, out, make("label", { className: "ask", dir: "ltr" }, make("b", { textContent: "wired:~$" }), input));
    term.dataset.win = "wired";
    const dock = make("div", { className: "dock" }, term);
    part.append(dock);
    const say = (text, kind = "") => {
      const line = make("p", { className: kind, dir: kind === "row" ? root.dir : "auto" });
      line.append(...(Array.isArray(text) ? text : [text]));
      out.append(line);
      while (out.children.length > 300) out.firstChild.remove();
      out.scrollTop = out.scrollHeight;
    };
    let before = null;
    const float = (on) => {
      if (on === term.classList.contains("float")) return;
      if (on) {
        before = document.activeElement;
        dock.style.minHeight = `${dock.offsetHeight}px`;
      }
      term.classList.toggle("float", on);
      if (on) return input.focus({ preventScroll: true });
      dock.style.minHeight = "";
      // Its place is far down the page: the focus goes back to where it came from.
      if (term.contains(document.activeElement)) (before?.matches("a, button, summary, [tabindex]") && !term.contains(before) ? before : open).focus({ preventScroll: true });
    };
    const away = make("button", { type: "button", title: T.close });
    away.dataset.do = "close";
    away.setAttribute("aria-label", T.close);
    away.addEventListener("click", () => float(false));
    bar.append(away);
    const open = make("button", { type: "button", textContent: ">_", title: `${T.type} (~)`, dir: "ltr" });
    open.setAttribute("aria-label", T.type);
    open.className = "typing";
    open.addEventListener("click", () => float(!term.classList.contains("float")));
    corner.prepend(open);

    const link = (text, href) => [make("a", { href, textContent: text })];
    const site = "https://github.com/The-WIRED-Connection/TheWIRED";
    const go = (id) => { $(id).scrollIntoView(); return T.going; };
    const PLACES = { features: "#features", player: "#player", keys: "#player", themes: "#themes", download: "#download", google: "#google", faq: "#faq", top: "#main" };
    const names = () => windows.map((w) => w.dataset.win);
    const find = (name) => windows.find((w) => w.dataset.win === name.replace(/\.exe$/, ""));
    const COMMANDS = {
      help: () => { for (const [name, does] of T.help) say([make("b", { textContent: name, dir: "ltr" }), make("span", { textContent: does })], "row"); return T.more; },
      about: () => T.about,
      theme: (name) => {
        if (!THEMES.includes(name)) return T.choose(THEMES.join(", "));
        wear(name, middle(term));
        return T.wears(cards.get(name)?.querySelector("strong")?.textContent ?? name);
      },
      scene: (name) => (sky?.scenes.includes(name) && sky.show(name) ? T.sees(T.scenes[name]) : T.choose(sky?.scenes.join(", ") ?? "")),
      go: (name) => (PLACES[name] ? go(PLACES[name]) : T.choose(Object.keys(PLACES).join(", "))),
      download: (name) => {
        const id = sheets.find((s) => s.id === name)?.id;
        if (id) choose(id);
        go("#download");
        return link(`${site}/releases`, `${site}/releases`);
      },
      lang: (name) => {
        const a = $(`.langs a[lang="${CSS.escape(name)}"]`);
        if (!a) return T.choose("en, ar, ru");
        location.href = a.href;
        return T.going;
      },
      open: (name) => { const w = find(name); if (!w) return T.choose(names().join(", ")); shut(w, false); w.scrollIntoView({ block: "center" }); return T.opened(title(w)); },
      close: (name) => { const w = find(name); if (!w) return T.choose(names().join(", ")); shut(w); return T.shut(title(w)); },
      hide: () => { if (sky) naked(true); return ""; },
      source: () => link(site, site), discord: () => link("discord.gg/mFxBQkGDeC", "https://discord.gg/mFxBQkGDeC"),
      privacy: () => { location.href = $('.top a[href*="privacy"]').href; return T.going; },
      clear: () => { out.replaceChildren(); return ""; },
      exit: () => { float(false); input.blur(); return ""; },
      // Not on the list.
      whoami: () => T.who, wired: () => T.wired, coffee: () => T.coffee, tea: () => T.tea, sudo: () => T.sudo, wake: () => T.wake, rm: () => T.rm,
      hello: () => T.hi, khalil: () => [T.made, " ", ...link("khalil56.net", "https://khalil56.net")],
      date: () => new Date().toLocaleString(lang), echo: (...all) => all.join(" "), ls: () => names().map((n) => `${n}.exe`).join("  "),
      knock: () => { sky?.knock(); return T.knock; },
      suhail: () => { $("footer").scrollIntoView(); return T.suhail; },
      nap: () => { say([make("i", { className: "sleeper" })]); return ""; },
    };
    const ALSO = { "?": "help", "؟": "help", مساعدة: "help", ثيم: "theme", سماء: "scene", تحميل: "download", canopus: "suhail", سهيل: "suhail", الثريا: "suhail", hi: "hello", مرحبا: "hello", khalil_56: "khalil", dir: "ls", cls: "clear", quit: "exit", mascot: "nap", keys: "go", помощь: "help", тема: "theme" };
    const past = [];
    let at = 0;
    const run = (typed) => {
      const line = typed.trim();
      say([make("b", { textContent: "wired:~$ ", dir: "ltr" }), line], "typed");
      if (!line) return;
      past.push(line);
      at = past.length;
      const [first, ...rest] = line.split(/\s+/), name = first.toLowerCase();
      const which = Object.hasOwn(COMMANDS, name) ? name : Object.hasOwn(ALSO, name) ? ALSO[name] : null;
      const answer = which ? COMMANDS[which](...(name === "keys" ? ["keys"] : rest.length ? (which === "echo" ? rest : rest.map((r) => r.toLowerCase())) : [""])) : T.unknown(first);
      if (answer) say(answer);
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { run(input.value); input.value = ""; }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        at = Math.max(0, Math.min(past.length, at + (e.key === "ArrowUp" ? -1 : 1)));
        input.value = past[at] ?? "";
      } else if (e.key === "Tab" && input.value && !e.shiftKey) {
        const [name, ...rest] = input.value.split(" ");
        const from = rest.length ? { theme: THEMES, scene: sky?.scenes ?? [], go: Object.keys(PLACES), open: names(), close: names(), download: ["windows", "linux", "android"], lang: ["en", "ar", "ru"] }[name] ?? [] : Object.keys(COMMANDS).slice(0, 15);
        const hit = from.find((n) => n.startsWith(rest.length ? rest.at(-1) : name));
        if (!hit) return;
        const whole = rest.length ? `${name} ${hit}` : `${hit} `;
        if (whole === input.value) return; // Nothing left to complete: Tab moves on.
        input.value = whole;
      } else if (e.key === "Escape") { term.classList.contains("float") ? float(false) : input.blur(); }
      else return;
      e.preventDefault();
    });
    term.addEventListener("click", (e) => { if (!getSelection().toString() && !e.target.closest("a, button")) input.focus({ preventScroll: true }); });
    addEventListener("keydown", (e) => {
      if (bare || (e.code ? e.code !== "Backquote" : !/^[`~]$/.test(e.key)) || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("input, .player")) return;
      e.preventDefault();
      float(!term.classList.contains("float"));
    });

    // It starts by itself, once, when somebody comes by.
    say(T.hello, "dim");
    new IntersectionObserver((seen, watch) => {
      if (!seen[0].isIntersecting) return;
      watch.disconnect();
      if (past.length || input.value || document.activeElement === input) return;
      if (still.matches) return run("help");
      const word = "help";
      let n = 0;
      const beat = setInterval(() => {
        if (document.activeElement === input || past.length) return clearInterval(beat);
        input.value = word.slice(0, ++n);
        if (n < word.length) return;
        clearInterval(beat);
        setTimeout(() => { if (input.value === word && !past.length) { input.value = ""; run(word); } }, 350);
      }, 130);
    }, { threshold: 0.6 }).observe(term);
  }

  // ------------------------------------------------------- the other two pages

  // The policy's list of parts shows where the reader is.
  const list = $(".contents");
  if (list) {
    const links = $$("a", list), parts = links.map((a) => $(a.hash));
    const mark = () => {
      const end = scrollY + innerHeight > root.scrollHeight - 8;
      const n = end ? parts.length - 1 : Math.max(0, parts.findLastIndex((p) => p.getBoundingClientRect().top < innerHeight / 2));
      links.forEach((a, i) => (i === n ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    };
    mark();
    addEventListener("scroll", mark, { passive: true });
  }
  const asked = $(".asked");
  if (asked) asked.textContent = location.pathname.slice(0, 80);

  addEventListener("keydown", (e) => { if (e.key === "Escape" && bare) { naked(false); hide.focus(); } });
  wanted?.scrollIntoView({ behavior: "instant" });
  sky?.measure();
})();
