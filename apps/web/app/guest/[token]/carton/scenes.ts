import { dayHeadX, friezeLayout, openingAt, openingTimeline, type FriezeLayout } from "@/lib/cartonScene";

/**
 * Moves the carton page with the scroll: the opening (date, photo, card,
 * venue, the car along the weekend), the soft arrival of each part, the
 * countdown, the reply button and the chips. React renders all the markup;
 * this only writes inline styles and classes React doesn't manage. The
 * numbers come from lib/cartonScene.ts.
 */

type Cleanup = () => void;

const cl = (v: number) => Math.max(0, Math.min(1, v));
const px = (v: number) => `${v.toFixed(1)}px`;

/** The height of the chips' bar, over the page (carton.css). */
const BAR = 56;

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** One line of the venue settling: `from`–`from + over` of the venue's progress. */
function settle(el: HTMLElement | null | undefined, at: number, from: number, over = 0.14, rise = 14) {
  if (!el) return;
  const o = cl((at - from) / over);
  el.style.opacity = o.toFixed(3);
  el.style.transform = `translateY(${px((1 - o) * rise)})`;
}

function opening(sec: HTMLElement, scr: HTMLElement): { update: () => void; resize: () => void } {
  const q = (s: string) => sec.querySelector<HTMLElement>(s);
  const all = (s: string) => [...sec.querySelectorAll<HTMLElement>(s)];
  const num = q("[data-s=num]"), words = q("[data-s=words]"), oval = q("[data-s=oval]"), flip = q("[data-s=flip]");
  const world = q("[data-s=world]"), venue = q("[data-s=venue]"), head = q("[data-s=head]");
  const venueLines = all("[data-s=line]"), land = q("[data-s=land]"), landBox = q("[data-s=landbox]");
  const car = q("[data-s=car]"), track = q("[data-s=track]"), cue = q("[data-s=cue]"), anchor = q("#s-weekend");
  const dayEls = all("[data-s=day]"), sepEls = all("[data-s=sep]");
  const stations = all("[data-s=station]");
  // Stations by day, and which of them hold two drawings.
  const byDay = dayEls.map((_, i) => stations.filter((s) => Number(s.dataset.day) === i));
  const wide = byDay.map((list) => list.map((s) => s.dataset.wide === "1"));
  const tl = openingTimeline(stations.length);
  // Where the date parts to, and the photo's size and place between.
  let numTo = 0, wordsTo = 0, photoAt = 0, photoScale = 0.84;
  let w = 0, h = 0, L: FriezeLayout | null = null, headW: number[] = [], lit = -1;

  const resize = () => {
    w = scr.clientWidth;
    h = scr.clientHeight;
    if (w < 50 || h < 50) { L = null; return; }
    sec.style.height = px(h * (1 + tl.total));
    // The photo takes what the date leaves, so neither covers the other on a
    // short screen (a phone's browser bars, the preview's band).
    const numH = num?.offsetHeight ?? 0, wordsH = words?.offsetHeight ?? 0, ovalH = oval?.offsetHeight ?? 0;
    const numAt = Math.max(h * 0.14, BAR + 6 + numH / 2);
    const wordsAt = Math.min(h * 0.808, h - 18 - wordsH);
    const from = numAt + numH / 2 + 10, to = wordsAt - 12;
    numTo = numAt - (num?.offsetTop ?? 0);
    wordsTo = wordsAt - (words?.offsetTop ?? 0);
    photoScale = Math.max(0.3, Math.min(0.84, (to - from) / Math.max(1, ovalH)));
    photoAt = (from + to) / 2 - (oval?.offsetTop ?? 0);
    // The chip "the weekend" lands where the programme is in view.
    if (anchor) anchor.style.top = px(h * tl.panEnd);
    L = friezeLayout(wide, w, h);
    if (landBox) landBox.style.height = px(L.landH);
    if (car) { car.style.width = px(L.car.width); }
    if (track) track.style.width = px(L.trackWidth);
    L.days.forEach((d, i) => {
      byDay[i].forEach((el, k) => {
        el.style.left = px(d.stations[k].x);
        el.style.width = px(d.stations[k].width);
      });
      if (i && sepEls[i - 1]) sepEls[i - 1].style.left = px(d.start - L!.gap / 2);
    });
    headW = dayEls.map((el) => el.offsetWidth);
  };

  const update = () => {
    if (!L) return;
    const p = Math.max(0, scr.getBoundingClientRect().top - sec.getBoundingClientRect().top) / h;
    const s = openingAt(p, tl);

    // The date parts, and goes as the photo turns.
    const gone = cl(1 - s.flip * 2.2);
    if (num) { num.style.transform = `translate(-50%,-50%) translateY(${px(numTo * s.split)}) scale(${(1 - 0.12 * s.split).toFixed(3)})`; num.style.opacity = gone.toFixed(3); }
    if (words) { words.style.transform = `translate(-50%,0) translateY(${px(wordsTo * s.split)})`; words.style.opacity = gone.toFixed(3); }
    if (cue) cue.style.opacity = cl(1 - s.split * 3).toFixed(3);

    // The photo, its turn, and the card on its way out.
    if (oval) {
      const scale = (photoScale + (1 - photoScale) * s.flip) * (1 - 0.09 * s.leave) * (0.96 + 0.04 * s.photo);
      oval.style.transform = `translate(-50%,-50%) translateY(${px(photoAt * (1 - s.flip) - h * s.leave)}) scale(${scale.toFixed(4)})`;
      oval.style.opacity = (s.photo * (1 - 0.92 * s.leave)).toFixed(3);
      oval.style.visibility = s.photo > 0 && s.leave < 1 ? "visible" : "hidden";
    }
    if (flip) flip.style.transform = `rotateY(${(180 * s.flip).toFixed(2)}deg)`;

    // The venue rises with the scroll, then settles line by line.
    if (world) {
      world.style.transform = `translateY(${px(h * (1 - s.leave))})`;
      world.style.visibility = s.leave > 0 ? "visible" : "hidden";
    }
    venueLines.forEach((el, i) => settle(el, s.venue, Math.min(0.84, 0.28 + i * 0.1)));
    if (landBox) landBox.style.opacity = cl((s.venue - 0.05) / 0.4).toFixed(3);

    // The view slides, the car drives the weekend.
    const view = s.pan * w + s.travel * (L.travel - w);
    const landView = Math.min(L.landTravel, s.pan * w + s.travel * Math.max(0, L.landTravel - w));
    if (venue) venue.style.transform = `translateX(${px(-s.pan * w)})`;
    if (venue) venue.style.visibility = s.pan < 1 ? "" : "hidden";
    if (head) head.style.transform = `translateX(${px((1 - s.pan) * w)})`;
    if (track) track.style.transform = `translate3d(${px(-view)},0,0)`;
    if (land) land.style.transform = `translate3d(${px(-landView)},0,0)`;
    if (car) {
      const x = L.car.parked + (L.car.road - L.car.parked) * s.pan + (w - L.car.road + L.car.width * 0.6) * s.exit;
      car.style.transform = `translate3d(${px(x - L.car.width / 2)},${px(L.car.top)},0)`;
    }
    const centre = view + w / 2;
    const at = L.days.flatMap((d) => d.stations);
    let near = 0;
    at.forEach((st, i) => { if (Math.abs(st.x - centre) < Math.abs(at[near].x - centre)) near = i; });
    if (near !== lit) { lit = near; stations.forEach((el, i) => el.classList.toggle("on", i === near)); }
    L.days.forEach((d, i) => { dayEls[i].style.transform = `translate3d(${px(dayHeadX(d, headW[i], centre) - headW[i] / 2)},0,0)`; });
  };
  return { update, resize };
}

/** Days, hours, minutes and seconds left, climbing to their value once seen. */
function countdown(root: HTMLElement, scr: HTMLElement, firstDay: string | null, reduce: boolean, undo: Cleanup[]) {
  const box = root.querySelector<HTMLElement>("#s-count");
  if (!box || !firstDay) return;
  const out = [...box.querySelectorAll<HTMLElement>("[data-u]")];
  const end = new Date(`${firstDay}T00:00:00`).getTime();
  let k = reduce || typeof IntersectionObserver !== "function" ? 1 : 0;
  const tick = () => {
    const left = (Math.max(0, end - Date.now()) / 1000) * k;
    const v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, Math.floor(left) % 60];
    out.forEach((el, i) => { el.textContent = i ? String(v[i]).padStart(2, "0") : String(v[i]); });
  };
  tick();
  const timer = window.setInterval(tick, 1000);
  undo.push(() => window.clearInterval(timer));
  if (k === 1) return;
  let raf = 0;
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const t0 = performance.now();
    const climb = () => {
      const x = Math.min(1, (performance.now() - t0) / 1400);
      k = 1 - Math.pow(1 - x, 3);
      tick();
      if (x < 1) raf = requestAnimationFrame(climb);
    };
    climb();
  }, { root: scr, threshold: 0.3 });
  io.observe(box);
  undo.push(() => { io.disconnect(); cancelAnimationFrame(raf); });
}

/** Starts the page's motion; returns what stops it. */
export function startCartonScenes(root: HTMLElement, opts: { firstDay: string | null; reduce: boolean }): Cleanup {
  const scr = root.querySelector<HTMLElement>("#screen");
  if (!scr) return () => {};
  const undo: Cleanup[] = [];
  const sec = root.querySelector<HTMLElement>("#s-date[data-moving]");
  const scene = sec && !opts.reduce ? opening(sec, scr) : null;
  const reveals = opts.reduce ? [] : [...root.querySelectorAll<HTMLElement>("[data-rv]")];
  const dock = root.querySelector<HTMLElement>("#dock");
  const reply = root.querySelector<HTMLElement>("#s-reponse");
  const first = root.querySelector<HTMLElement>("#s-date");
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".chips a")];
  const targets = links.map((a) => root.querySelector<HTMLElement>(a.hash));

  let current = 0;
  const update = () => {
    scene?.update();
    const box = scr.getBoundingClientRect(), h = box.height;
    // Read everything first, then write.
    const tops = reveals.map((el) => el.getBoundingClientRect().top);
    const at = targets.map((el) => (el ? el.getBoundingClientRect().top - box.top : Infinity));
    const opened = first ? first.getBoundingClientRect().bottom - box.top < h * 1.02 : true;
    const r = reply?.getBoundingClientRect();
    // From the foot of the screen, over a quarter of its height. The page's
    // last lines can't climb that far: at the end, everything is in place.
    const end = scr.scrollHeight - scr.scrollTop - h < 4;
    reveals.forEach((el, i) => {
      const o = end ? 1 : cl((box.bottom - tops[i] - h * 0.04) / (h * 0.22));
      el.style.opacity = (0.12 + 0.88 * o).toFixed(3);
      el.style.transform = o < 1 ? `translateY(${px((1 - o) * 18)})` : "";
    });
    let cur = -1;
    at.forEach((top, i) => { if (top <= h * 0.45) cur = i; });
    if (cur !== current && cur >= 0) {
      // Keep the current chip in sight in a row wider than the phone.
      const a = links[cur], row = a.parentElement!;
      row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2, behavior: opts.reduce ? "auto" : "smooth" });
    }
    current = cur;
    links.forEach((a, i) => {
      if (i === cur) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    // The button waits for the end of the opening, and steps aside where the
    // reply itself is on screen.
    dock?.classList.toggle("off", !opened || Boolean(r && r.top < box.bottom - h * 0.3 && r.bottom > box.top + h * 0.3));
  };
  let raf = 0;
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); };
  const onResize = () => { scene?.resize(); update(); };
  scr.addEventListener("scroll", onScroll, { passive: true });
  undo.push(() => { scr.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); });
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(onResize);
    ro.observe(scr);
    undo.push(() => ro.disconnect());
  }
  let live = true;
  document.fonts?.ready.then(() => { if (live) onResize(); });
  undo.push(() => {
    live = false;
    reveals.forEach((el) => { el.style.opacity = ""; el.style.transform = ""; });
    if (sec) sec.style.height = "";
  });
  countdown(root, scr, opts.firstDay, opts.reduce, undo);
  onResize();
  return () => undo.splice(0).reverse().forEach((fn) => fn());
}
