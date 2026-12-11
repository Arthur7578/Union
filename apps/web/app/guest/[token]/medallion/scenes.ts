/**
 * The medallion page's scroll scenes, ported from Margot's prototype with
 * their numbers untouched: the date that forms, splits and turns into the
 * medallion, then the invitation card, then the venue's oval window where the
 * car drives off along the weekend's road; the embossed rings around the
 * oval; the soft reveals as each part reaches the screen; the countdown that
 * counts up to its value; the dock and the section chips.
 *
 * React renders the markup (the prototype built some of it in script: the
 * road's stations, the day heads, the second car); these functions only read
 * it and move it, through inline styles and classes React does not manage.
 * Each returns its cleanup.
 */

type Cleanup = () => void;

const cl = (v: number) => Math.max(0, Math.min(1, v));
const ez = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const ez2 = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** Collects listeners and observers, to undo them all at once. */
function bag() {
  const undo: Cleanup[] = [];
  return {
    on<K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: EventListener, opts?: AddEventListenerOptions) {
      el.addEventListener(type, fn, opts);
      undo.push(() => el.removeEventListener(type, fn, opts));
    },
    observe(ro: { disconnect(): void }) {
      undo.push(() => ro.disconnect());
    },
    add(fn: Cleanup) {
      undo.push(fn);
    },
    done: () => undo.splice(0).reverse().forEach((fn) => fn()),
  };
}

const resizeObserver = (cb: () => void, ...els: Element[]) => {
  if (typeof ResizeObserver !== "function") return null;
  const ro = new ResizeObserver(cb);
  els.forEach((el) => ro.observe(el));
  return ro;
};

/** Adds a class once an element is on screen (the date, the venue). */
function revealOnce(scr: HTMLElement, el: Element | null, cls: string, threshold: number, b: ReturnType<typeof bag>) {
  if (!el) return;
  if (typeof IntersectionObserver !== "function") {
    el.classList.add(cls);
    return;
  }
  const io = new IntersectionObserver(
    (es) => {
      if (es.some((e) => e.isIntersecting)) {
        el.classList.add(cls);
        io.disconnect();
      }
    },
    { root: scr, threshold },
  );
  io.observe(el);
  b.observe(io);
}

/** "Save the date": an embossed band and one fine rule around the oval. */
function stdRing(root: HTMLElement, b: ReturnType<typeof bag>) {
  const ov = root.querySelector<HTMLElement>(".std-oval");
  if (!ov) return;
  let svg = ov.querySelector<SVGSVGElement>(".std-ring");
  if (!svg) {
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "std-ring");
    svg.setAttribute("aria-hidden", "true");
    ov.insertBefore(svg, ov.firstChild);
  }
  const ring = svg;
  b.add(() => ring.remove());
  function draw() {
    const w = ov!.clientWidth, h = ov!.clientHeight;
    if (!w || !h) return;
    const pad = w * 0.3, W = w + pad * 2, H = h + pad * 2, cx = W / 2, cy = H / 2, rx = w / 2, ry = h / 2;
    const E = (d: number, ox: number, oy: number, stroke: string, sw: number) =>
      `<ellipse cx="${cx + ox}" cy="${cy + oy}" rx="${rx + d}" ry="${ry + d}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`;
    const b0 = w * 0.012, b1 = w * 0.068, ln = w * 0.108;
    ring.setAttribute("viewBox", `0 0 ${W} ${H}`);
    ring.style.cssText = `left:${-pad}px;top:${-pad}px;width:${W}px;height:${H}px`;
    ring.innerHTML =
      E((b0 + b1) / 2, 0, 0, "rgba(255,255,255,.30)", b1 - b0) +
      E(b1, 1.4, 1.8, "rgba(88,74,54,.30)", 2.6) +
      E(b1, 1, 1.3, "rgba(88,74,54,.38)", 1.1) +
      E(b1, -0.9, -1.1, "rgba(255,255,255,.95)", 1.5) +
      E(ln, 1, 1.3, "rgba(88,74,54,.36)", 1.1) +
      E(ln, -0.8, -1, "rgba(255,255,255,.9)", 1.3);
  }
  draw();
  b.on(window, "resize", draw);
  const ro = resizeObserver(draw, ov);
  if (ro) b.observe(ro);
}

/** The screens' rhythm: reveals tracked to the scroll, and the countdown. */
function rhythm(root: HTMLElement, scr: HTMLElement, reduce: boolean, b: ReturnType<typeof bag>, countdown: Countdown) {
  const SEL = [
    "#s-domaine .dm-facts li",
    "#s-weekend>.sec-title", "#s-weekend>.sec-sub",
    "#s-lieu>.sec-title", "#s-lieu>.sec-sub", "#s-lieu .venue-art", "#s-lieu .dday", "#s-lieu .h-small", "#s-lieu .way-intro", "#s-lieu .ways>li", "#s-lieu .carpool",
    "#s-tenue>.sec-title", "#s-tenue>.sec-sub", "#s-tenue .dc-t", "#s-tenue .dc-lead", "#s-tenue .dc-dabs", "#s-tenue .dc-note", "#s-tenue .dc-cols article", "#s-tenue .dc-more", "#s-tenue .faq details",
    "#s-reponse .sec-title", "#s-reponse .pc-wrap", "#s-count .count", ".foot>*",
  ].join(",");
  if (!reduce) {
    const els = [...root.querySelectorAll<HTMLElement & { __q?: number }>(SEL)];
    els.forEach((e) => e.setAttribute("data-rv", ""));
    b.add(() => els.forEach((e) => { e.removeAttribute("data-rv"); e.style.removeProperty("--rv"); delete e.__q; }));
    let raf = 0;
    const upd = () => {
      raf = 0;
      const sr = scr.getBoundingClientRect(), vh = sr.height;
      const rs = els.map((e) => e.getBoundingClientRect());
      for (let k = 0; k < els.length; k++) {
        const e = els[k], r = rs[k];
        if (!r.height && !r.width) continue;
        const p = cl((sr.bottom - r.top - vh * 0.04) / (vh * 0.28));
        const q = Math.round(p * 200) / 200;
        if (e.__q !== q) { e.__q = q; e.style.setProperty("--rv", String(q)); }
      }
    };
    b.on(scr, "scroll", () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    b.on(window, "resize", upd);
    upd();
    const t = window.setTimeout(upd, 500);
    b.add(() => { window.clearTimeout(t); cancelAnimationFrame(raf); });
  }
  // The countdown's figures climb to their value when it comes into view.
  const sec = root.querySelector("#s-count");
  countdown.k = reduce ? 1 : 0;
  countdown.tick();
  if (!sec || typeof IntersectionObserver !== "function") { countdown.k = 1; countdown.tick(); return; }
  let raf = 0;
  const io = new IntersectionObserver(
    (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      if (reduce) return;
      const t0 = performance.now();
      const f = () => {
        const x = Math.min(1, (performance.now() - t0) / 2000);
        countdown.k = 1 - Math.pow(1 - x, 3);
        countdown.tick();
        if (x < 1) raf = requestAnimationFrame(f);
      };
      f();
    },
    { root: scr, threshold: 0.6 },
  );
  io.observe(sec);
  b.observe(io);
  b.add(() => cancelAnimationFrame(raf));
}

type Countdown = { k: number; tick: () => void };

/** Days, hours, minutes and seconds to the first day, every second. */
function countdownClock(root: HTMLElement, firstDay: string | null, b: ReturnType<typeof bag>): Countdown {
  const c: Countdown = { k: 1, tick: () => {} };
  const $ = (id: string) => root.querySelector<HTMLElement>(`#${id}`);
  if (!firstDay || !$("cdS")) return c;
  const target = new Date(`${firstDay}T00:00:00`).getTime();
  const pad = (n: number) => String(n).padStart(2, "0");
  c.tick = () => {
    const ms = Math.max(0, target - Date.now()), s = Math.floor(ms / 1000);
    const f = (n: number) => Math.floor(n * c.k);
    $("days")!.textContent = String(f(Math.floor(s / 86400)));
    $("cdH")!.textContent = pad(f(Math.floor((s % 86400) / 3600)));
    $("cdM")!.textContent = pad(f(Math.floor((s % 3600) / 60)));
    $("cdS")!.textContent = pad(f(s % 60));
  };
  c.tick();
  const id = window.setInterval(c.tick, 1000);
  b.add(() => window.clearInterval(id));
  return c;
}

/**
 * The opening: the date forms and splits, the medallion appears, turns and
 * grows into the invitation card, then the venue's oval window opens and the
 * car drives off along the weekend's road, its stations lighting up as it
 * passes. Requires the weekend world rendered (`.hw-on` on the section).
 */
function introScene(root: HTMLElement, scr: HTMLElement, reduce: boolean, b: ReturnType<typeof bag>) {
  const sec = root.querySelector<HTMLElement>(".intro");
  if (!sec) return;
  const q = <E extends Element = HTMLElement>(s: string) => sec.querySelector<E>(s);
  const stage = q(".in-stage"), cam = q(".rt-cam"), w1 = q(".rt-w1"), w2 = q(".rt-w2");
  const cars = [...sec.querySelectorAll<HTMLElement>(".rt-carx")];
  const dpic = q(".dom-pic"), face = q(".dom-face"), hw = q(".hw");
  const medal = q(".in-medal"), domt = q(".in-domt"), doml = q(".in-doml");
  const wk = root.querySelector<HTMLElement>("#s-weekend");
  if (!stage || !cam || !w1 || !w2 || !dpic || !face || !hw || !medal || !domt || !doml) return;
  const D0v = 6.364, D1v = 0.55, HOLDv = 0.45;
  const on = sec.classList.contains("hw-on") && !reduce && Boolean(wk);

  // The world the prototype built in script, read from React's markup.
  const lineEl = hw.querySelector<HTMLElement>(".hw-line");
  type Item = { el: HTMLElement; off: number; kind: "st" | "cta"; on?: boolean; ps?: boolean };
  const ITEMS: Item[] = [];
  const DAYS: { el: HTMLElement; start: number }[] = [];
  let LEND = 1900;
  if (on) {
    stage.querySelectorAll<HTMLElement>(".uw-dh").forEach((el) => DAYS.push({ el, start: Number(el.dataset.start) }));
    hw.querySelectorAll<HTMLElement>(".hw-st").forEach((el) => ITEMS.push({ el, off: Number(el.dataset.off), kind: "st" }));
    LEND = Number(hw.dataset.lend) || LEND;
    const cta = hw.querySelector<HTMLElement>(".hw-cta");
    if (cta) ITEMS.push({ el: cta, off: LEND + 70, kind: "cta" });
  }

  let O0: { x: number; y: number; w: number; h: number } | null = null;
  type Pt = { x: number; y: number; seg: number; t: number; s: number; k: number; ang: number };
  let G: {
    P: Pt[]; Lin: number; E0: Pt; xo: number; X1: number; yl: number; kC: number; kOut: number; angE: number; Ax: number;
  } | null = null;
  let lastVh = 0, lastCam = -1, actDay = -2, lastT = "";

  const size = () => {
    const sw = scr.clientWidth, vh = scr.clientHeight;
    sec.style.setProperty("--vh", `${vh}px`);
    const W = Math.min(sw * 0.86, (vh - 150) * 0.68);
    sec.style.setProperty("--W", `${W.toFixed(1)}px`);
    sec.style.setProperty("--k0", ((vh * 0.29) / W).toFixed(4));
    const kh = Math.min(1, (sw * 0.9) / (W / 0.68));
    sec.style.setProperty("--kh", kh.toFixed(4));
    sec.style.setProperty("--Hh", `${(W * kh).toFixed(1)}px`);
    sec.style.setProperty("--ks", (57 / (W / 0.68)).toFixed(4));
    if (on) {
      const H = vh * (1 + D0v + D1v + HOLDv) + (LEND - 22);
      sec.style.setProperty("height", `${H.toFixed(0)}px`, "important");
      wk!.style.top = `${(vh * (D0v + D1v)).toFixed(0)}px`;
      lastVh = vh;
    }
  };
  const set = (a: number, bb: number, c: number, d: number) => {
    sec.style.setProperty("--a", a.toFixed(4));
    sec.style.setProperty("--b", bb.toFixed(4));
    sec.style.setProperty("--c", c.toFixed(4));
    sec.style.setProperty("--d", d.toFixed(4));
  };

  // The road's geometry, from the painting's own coordinates (1100 × 712).
  const geom = () => {
    if (!O0) return;
    const sr = stage.getBoundingClientRect(), fr = face.getBoundingClientRect();
    const PW = 1100, PH = 712, s0 = Math.max(O0.w / PW, O0.h / PH), ox = O0.x + (O0.w - PW * s0) / 2, oy = O0.y + (O0.h - PH * s0) / 2;
    const C0 = { x: O0.x + O0.w / 2, y: O0.y + O0.h / 2 };
    const Wf = (a: number, bb: number) => ({ x: ox + a * s0, y: oy + bb * s0 });
    const ctrl = [[616, 495], [652, 159], [663, 120], [696, 98], [778, 83], [924, 74], [1100, 71]].map((a) => Wf(a[0], a[1]));
    const ex = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
    const P: Pt[] = [];
    const nseg = ctrl.length - 1;
    for (let i = 0; i < nseg; i++) {
      const p0 = ex[i], p1 = ex[i + 1], p2 = ex[i + 2], p3 = ex[i + 3];
      for (let t = 0; t < 0.9999; t += 0.05) {
        const t2 = t * t, t3 = t2 * t;
        const x = 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y = 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        P.push({ x, y, seg: i, t, s: 0, k: 0, ang: 0 });
      }
    }
    P.push({ x: ctrl[nseg].x, y: ctrl[nseg].y, seg: nseg - 1, t: 1, s: 0, k: 0, ang: 0 });
    const kA = s0 * 1.3, kB = s0 * 0.18, kC = s0 * 0.38;
    let s = 0;
    P.forEach((p, i) => {
      if (i) s += Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y);
      p.s = s;
      p.k = p.seg === 0 ? lerp(kA, kB, ez2(p.t)) : lerp(kB, kC, (p.seg - 1 + p.t) / Math.max(1, nseg - 1));
    });
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], bb = P[Math.min(P.length - 1, i + 1)];
      p.ang = Math.max(0, Math.min(34, Math.atan2(bb.x - a.x, -(bb.y - a.y)) * 57.2958 * 0.42));
    });
    const E0 = P[P.length - 1];
    const cs = Math.max(0, lastCam);
    const Cf = { x: fr.left + fr.width / 2 - sr.left + cs, y: fr.top + fr.height / 2 - sr.top }, ao = fr.width / 2, bo = fr.height / 2;
    const dy = (E0.y - Cf.y) / bo, xo = Cf.x + ao * Math.sqrt(Math.max(0, 1 - dy * dy));
    const X1 = Math.max(E0.x, xo) + 22;
    G = { P, Lin: s, E0, xo, X1, yl: E0.y, kC, kOut: Math.max(kC * 1.06, 0.13), angE: E0.ang, Ax: P[0].x };
    hw.style.setProperty("--hwy", `${G.yl.toFixed(1)}px`);
    ITEMS.forEach((it) => { it.el.style.left = `${(xo + it.off).toFixed(1)}px`; });
    if (lineEl) { lineEl.style.left = `${(xo - 6).toFixed(1)}px`; lineEl.style.width = `${LEND + 6}px`; }
    w1.style.clipPath = `ellipse(${(O0.w / 2).toFixed(1)}px ${(O0.h / 2).toFixed(1)}px at ${C0.x.toFixed(1)}px ${C0.y.toFixed(1)}px)`;
    w2.style.clipPath = `inset(0 0 0 ${xo.toFixed(1)}px)`;
  };
  const measure = () => {
    const sr = stage.getBoundingClientRect(), r = dpic.getBoundingClientRect();
    if (r.width > 20) {
      const n = { x: r.left - sr.left + Math.max(0, lastCam), y: r.top - sr.top, w: r.width, h: r.height };
      if (!O0 || Math.abs(n.x - O0.x) > 1 || Math.abs(n.y - O0.y) > 1 || Math.abs(n.w - O0.w) > 1) { O0 = n; geom(); }
    }
  };
  const setCar = (x: number, y: number, k: number, ang: number) => {
    const t = `translate(${(x - 162.5).toFixed(1)}px,${(y - 160).toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${k.toFixed(4)})`;
    if (t !== lastT) { lastT = t; cars.forEach((c) => { c.style.transform = t; }); }
  };
  const setCam = (c: number) => {
    const v = Math.round(c * 10) / 10;
    if (v === lastCam) return;
    lastCam = v;
    cam.style.transform = `translate(${-v}px,0)`;
    hw.style.translate = `${-v}px 0`;
    const px = `${-v}px`;
    medal.style.setProperty("--px", px); domt.style.setProperty("--px", px); doml.style.setProperty("--px", px);
  };
  const scene = (qq: number, rr: number, ee: number) => {
    if (!on) return;
    const sw = scr.clientWidth, vh = scr.clientHeight;
    if (rr >= 0.999 && ee >= 0.999) measure();
    if (!G || ee < 0.999) {
      sec.classList.remove("rt-car-on");
      hw.style.visibility = "hidden";
      setCam(0);
      if (actDay !== -1) { actDay = -1; DAYS.forEach((d) => d.el.classList.remove("on")); }
      return;
    }
    hw.style.visibility = "visible";
    const D1 = D1v * vh;
    let X: number, Y: number, k: number, ang: number;
    if (qq <= D1) {
      const j = ez2(cl(qq / D1)) * (G.Lin + (G.X1 - G.E0.x));
      if (j <= G.Lin) {
        let i = 0;
        const P = G.P;
        while (i < P.length - 2 && P[i + 1].s < j) i++;
        const a = P[i], bb = P[i + 1], u = cl((j - a.s) / Math.max(0.001, bb.s - a.s));
        X = lerp(a.x, bb.x, u); Y = lerp(a.y, bb.y, u); k = lerp(a.k, bb.k, u); ang = lerp(a.ang, bb.ang, u);
      } else {
        X = G.E0.x + (j - G.Lin); Y = G.yl; k = lerp(G.kC, G.kOut, cl((j - G.Lin) / Math.max(1, G.X1 - G.E0.x))); ang = G.angE;
      }
    } else {
      X = G.X1 + Math.min(qq - D1, LEND - (G.X1 - G.xo)); Y = G.yl; k = G.kOut; ang = lerp(G.angE, 16, cl((qq - D1) / 220));
    }
    const Xc = qq <= D1 ? G.Ax : lerp(G.Ax, sw * 0.3, ez(cl((qq - D1) / 330)));
    const camX = Math.max(0, X - Xc);
    setCam(camX);
    setCar(X, Y, k, ang);
    const co = cl((ee - 0.9) / 0.1);
    cam.style.opacity = co.toFixed(2);
    sec.classList.toggle("rt-car-on", co > 0.01);
    // The line draws ahead of the car; the stations light up as it nears them.
    if (lineEl) {
      const r = X >= G.xo - 2 ? (X - (G.xo - 6) + 210) * ez(cl((X - G.xo + 2) / 18)) : 0;
      lineEl.style.transform = `scaleX(${cl(r / (LEND + 6)).toFixed(4)})`;
    }
    let act = -1;
    DAYS.forEach((d, i) => { if (X >= G!.xo + d.start - 70) act = i; });
    if (act !== actDay) { actDay = act; DAYS.forEach((d, i) => d.el.classList.toggle("on", i === act)); }
    ITEMS.forEach((it) => {
      const wx = G!.xo + it.off, sx = wx - camX;
      const lit = sx < sw - 14;
      if (lit !== it.on) { it.on = lit; it.el.classList.toggle("on", lit); }
      if (it.kind === "st") {
        const ps = X >= wx;
        if (ps !== it.ps) { it.ps = ps; it.el.classList.toggle("pass", ps); }
      }
    });
  };
  let raf = 0;
  const upd = () => {
    raf = 0;
    if (reduce) { set(1, 1, 1, 1); sec.classList.add("past", "settled"); return; }
    const vh = scr.clientHeight;
    if (vh !== lastVh) size();
    const sr = scr.getBoundingClientRect(), r = sec.getBoundingClientRect();
    const p = Math.max(0, sr.top - r.top);
    const tO = p / (7.4 * vh), t0 = Math.min(1, tO * 1.79);
    const d = ez2(cl((t0 - 0.54) / 0.34));
    set(ez(cl((t0 - 0.03) / 0.19)), ez(cl((t0 - 0.18) / 0.22)), ez(cl((t0 - 0.36) / 0.14)), d);
    const rr = ez(cl((tO - 0.536) / 0.099)), ee = ez2(cl((tO - 0.654) / 0.1)), gg = ez2(cl((tO - 0.754) / 0.05));
    sec.style.setProperty("--r", rr.toFixed(4));
    sec.style.setProperty("--e", ee.toFixed(4));
    sec.style.setProperty("--g", gg.toFixed(3));
    sec.style.setProperty("--m", "0");
    sec.classList.toggle("moved", t0 > 0.03);
    sec.classList.toggle("settled", t0 > 0.4);
    sec.classList.toggle("past", d > 0.5);
    sec.classList.toggle("flipped", t0 > 0.7);
    sec.classList.toggle("pastB", ee > 0.5);
    scene(p - D0v * vh, rr, ee);
  };
  const reset = () => { O0 = null; G = null; lastCam = -1; lastT = ""; };
  size();
  upd();
  let tmr = 0;
  b.on(scr, "scroll", () => {
    if (!raf) raf = requestAnimationFrame(upd);
    window.clearTimeout(tmr);
    tmr = window.setTimeout(upd, 750);
  }, { passive: true });
  const onResize = () => { reset(); size(); upd(); };
  b.on(window, "resize", onResize);
  const ro = resizeObserver(() => { size(); upd(); }, scr);
  if (ro) b.observe(ro);
  b.add(() => { cancelAnimationFrame(raf); window.clearTimeout(tmr); });
}

/** The dock: on the opening it sits lower, and it steps aside at the reply. */
function dock(root: HTMLElement, scr: HTMLElement, b: ReturnType<typeof bag>) {
  const el = root.querySelector<HTMLElement>("#dock");
  if (!el) return;
  const date = root.querySelector<HTMLElement>("#s-date");
  const dk = () => el.classList.toggle("oncover", scr.scrollTop < (date?.clientHeight ?? 0));
  b.on(scr, "scroll", dk, { passive: true });
  dk();
  const reply = root.querySelector("#s-reponse");
  if (reply && typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(([e]) => el.classList.toggle("away", e.isIntersecting && !el.dataset.closed), { root: scr, threshold: 0.25 });
    io.observe(reply);
    b.observe(io);
  }
}

/** The chip of the part on screen. */
function chips(root: HTMLElement, scr: HTMLElement, b: ReturnType<typeof bag>) {
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".chips a")];
  const ids = links.map((a) => a.getAttribute("href")!.slice(1));
  if (!ids.length || typeof IntersectionObserver !== "function") return;
  const seen = new Map<string, boolean>();
  const io = new IntersectionObserver(
    (es) => {
      es.forEach((e) => seen.set(e.target.id, e.isIntersecting));
      const cur = ids.find((id) => seen.get(id));
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${cur}`));
    },
    { root: scr, rootMargin: "-45% 0px -50% 0px" },
  );
  ids.forEach((id) => { const el = root.querySelector(`#${id}`); if (el) io.observe(el); });
  b.observe(io);
}

/** Starts every scene on a rendered medallion page; returns the cleanup. */
export function startMedallionScenes(root: HTMLElement, opts: { firstDay: string | null; reduce: boolean }): Cleanup {
  const scr = root.querySelector<HTMLElement>("#screen");
  if (!scr) return () => {};
  const b = bag();
  const countdown = countdownClock(root, opts.firstDay, b);
  stdRing(root, b);
  const date = root.querySelector<HTMLElement>("#s-date");
  if (opts.reduce) date?.classList.add("play");
  else revealOnce(scr, date, "play", 0.02, b);
  revealOnce(scr, root.querySelector("#s-domaine"), "in", 0.25, b);
  rhythm(root, scr, opts.reduce, b, countdown);
  introScene(root, scr, opts.reduce, b);
  dock(root, scr, b);
  chips(root, scr, b);
  if (document.fonts?.ready) {
    let live = true;
    document.fonts.ready.then(() => { if (live) window.dispatchEvent(new Event("resize")); });
    b.add(() => { live = false; });
  }
  return b.done;
}
