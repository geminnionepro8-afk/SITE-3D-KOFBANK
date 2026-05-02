/* ═══════════════════════════════════════════════════════
   KOFBANK CARD — app.js v3
   Canvas portrait (720×1280) + landscape (1280×720)
   Cartão se move horizontalmente conforme scroll
   ═══════════════════════════════════════════════════════ */
"use strict";

gsap.registerPlugin(ScrollTrigger);

// ── Config ────────────────────────────────────────────
const FC1   = 192;   // frames vídeo 1 (portrait 720×1280)
const FC2   = 192;   // frames vídeo 2 (landscape 1280×720)
const SPEED = 1.9;

// Posições horizontais do cartão (% do viewport width, centro do cartão)
// Positivo = direita, negativo = esquerda
const POS = {
  center: 50,   // centro da tela
  right:  72,   // cartão na direita (texto na esquerda)
  left:   28,   // cartão na esquerda (texto na direita)
};

// ── DOM ───────────────────────────────────────────────
const loader    = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderPct = document.getElementById("loader-percent");
const canvasEl  = document.getElementById("main-canvas");
const overlay   = document.getElementById("dark-overlay");
const mq1       = document.getElementById("marquee1");
const mq2       = document.getElementById("marquee2");
const hero      = document.getElementById("hero");

// ── State ─────────────────────────────────────────────
const f1 = new Array(FC1).fill(null);
const f2 = new Array(FC2).fill(null);
let curF1 = 0, curF2 = 0;
let activeVideo = 1;
let rafPending  = false;

// ── Helpers ───────────────────────────────────────────
const pad = n => String(n).padStart(4, "0");

function loadImg(src) {
  return new Promise(res => {
    const i = new Image();
    i.onload  = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}

// ── Canvas: usa elemento <img> em vez de <canvas> para portrait ──
// Na verdade usamos canvas mas com lógica de "contain" para portrait
// e "cover leve" para landscape.

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvasEl.width  = window.innerWidth  * dpr;
  canvasEl.height = window.innerHeight * dpr;
  const ctx = canvasEl.getContext("2d");
  ctx.scale(dpr, dpr);
}
setupCanvas();
window.addEventListener("resize", () => { setupCanvas(); scheduleDraw(); });

function getCtx() { return canvasEl.getContext("2d"); }

function draw() {
  const frames = activeVideo === 1 ? f1 : f2;
  const idx    = activeVideo === 1 ? curF1 : curF2;
  const img    = frames[idx];
  const ctx    = getCtx();
  const dpr    = window.devicePixelRatio || 1;
  const cw     = canvasEl.width  / dpr;
  const ch     = canvasEl.height / dpr;

  // Fundo: branco para vídeo 1, escuro para vídeo 2
  ctx.fillStyle = activeVideo === 1 ? "#f5f4f2" : "#0d0d0d";
  ctx.fillRect(0, 0, cw, ch);

  if (!img) return;

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  // Vídeo 1: portrait (720×1280) → mostrar como cartão vertical
  // Altura = 75% da viewport, largura proporcional
  // Vídeo 2: landscape (1280×720) → mostrar como cartão horizontal
  // Altura = 55% da viewport, largura proporcional

  let targetH, targetW;
  if (activeVideo === 1) {
    // Portrait: cartão ocupa 72% da altura da tela
    targetH = ch * 0.72;
    targetW = targetH * (iw / ih);
  } else {
    // Landscape: cartão ocupa 55% da altura da tela
    targetH = ch * 0.55;
    targetW = targetH * (iw / ih);
    // Limita largura a 70% da tela
    if (targetW > cw * 0.70) {
      targetW = cw * 0.70;
      targetH = targetW * (ih / iw);
    }
  }

  // Posição X vem do CSS custom property --card-cx (centro do cartão em px)
  // Lemos do elemento canvas-wrap via JS
  const cardCX = parseFloat(canvasEl.dataset.cx || cw / 2);
  const cardCY = ch / 2;

  const dx = cardCX - targetW / 2;
  const dy = cardCY - targetH / 2;

  ctx.drawImage(img, dx, dy, targetW, targetH);
}

function scheduleDraw() {
  if (!rafPending) {
    rafPending = true;
    requestAnimationFrame(() => { draw(); rafPending = false; });
  }
}

// Mover cartão horizontalmente (cx = posição central em % do viewport)
function moveCard(pct, duration = 0.8, ease = "power2.inOut") {
  const dpr = window.devicePixelRatio || 1;
  const cw  = canvasEl.width / dpr;
  const targetCX = cw * (pct / 100);
  const current  = parseFloat(canvasEl.dataset.cx || cw / 2);

  gsap.to({ cx: current }, {
    cx: targetCX,
    duration,
    ease,
    onUpdate: function() {
      canvasEl.dataset.cx = this.targets()[0].cx;
      scheduleDraw();
    }
  });
}

// ── Preloader ─────────────────────────────────────────
async function preload() {
  const total = FC1 + FC2;
  let done = 0;
  const tick = () => {
    done++;
    const p = Math.round(done / total * 100);
    loaderBar.style.width = p + "%";
    loaderPct.textContent = p + "%";
  };

  // Fase 1: primeiros 15 frames
  const p1 = [];
  for (let i = 0; i < 15; i++) {
    p1.push(
      loadImg(`frames1/frame_${pad(i+1)}.webp`).then(img => { f1[i] = img; tick(); }),
      loadImg(`frames2/frame_${pad(i+1)}.webp`).then(img => { f2[i] = img; tick(); })
    );
  }
  await Promise.all(p1);

  // Posição inicial: centro
  const dpr = window.devicePixelRatio || 1;
  canvasEl.dataset.cx = (canvasEl.width / dpr) / 2;
  draw();

  // Fase 2: resto
  const p2 = [];
  for (let i = 15; i < FC1; i++) {
    const ii = i;
    p2.push(
      loadImg(`frames1/frame_${pad(ii+1)}.webp`).then(img => { f1[ii] = img; tick(); }),
      loadImg(`frames2/frame_${pad(ii+1)}.webp`).then(img => { f2[ii] = img; tick(); })
    );
  }
  await Promise.all(p2);

  loader.classList.add("out");
  init();
}

// ── Lenis ─────────────────────────────────────────────
function initLenis() {
  const lenis = new Lenis({
    duration: 1.2,
    easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ── Hero ──────────────────────────────────────────────
function initHero() {
  const lines = hero.querySelectorAll(".hero-heading .line span");
  const sub   = hero.querySelector(".hero-sub");
  const hint  = hero.querySelector(".scroll-hint");

  // Texto à direita no hero, cartão começa centralizado
  gsap.timeline({ delay: .25 })
    .to(lines, { y: 0, duration: 1, stagger: .1, ease: "power4.out" })
    .to(sub,   { opacity: 1, y: 0, duration: .8, ease: "power3.out" }, "-=.5")
    .to(hint,  { opacity: 1, duration: .6 }, "-=.3");

  // Hero some ao começar a rolar
  ScrollTrigger.create({
    trigger: "#sec1",
    start: "top 90%",
    end: "top 30%",
    scrub: true,
    onUpdate: self => {
      hero.style.opacity = Math.max(0, 1 - self.progress * 2.5);
    }
  });
}

// ── Frames vídeo 1 (sec1 → sec-stats) ────────────────
function initV1Scroll() {
  ScrollTrigger.create({
    trigger: "#sec1",
    start: "top bottom",
    endTrigger: "#sec-stats",
    end: "bottom top",
    scrub: true,
    onUpdate: self => {
      if (activeVideo !== 1) return;
      const idx = Math.min(
        Math.floor(Math.min(self.progress * SPEED, 1) * FC1),
        FC1 - 1
      );
      if (idx !== curF1) { curF1 = idx; scheduleDraw(); }
    }
  });
}

// ── Frames vídeo 2 (sec4 → sec-cta) ──────────────────
function initV2Scroll() {
  ScrollTrigger.create({
    trigger: "#sec4",
    start: "top bottom",
    endTrigger: "#sec-cta",
    end: "bottom top",
    scrub: true,
    onUpdate: self => {
      if (activeVideo !== 2) return;
      const idx = Math.min(
        Math.floor(Math.min(self.progress * SPEED, 1) * FC2),
        FC2 - 1
      );
      if (idx !== curF2) { curF2 = idx; scheduleDraw(); }
    }
  });
}

// ── Posição do cartão por seção ───────────────────────
/*
  Hero:    centro (cartão aparece no meio enquanto hero está visível)
  sec1:    direita (texto esquerda)
  sec2:    esquerda (texto direita)
  sec3:    direita (texto esquerda)
  sec-stats: centro
  sec4:    direita (texto direita — cartão se transforma no centro/direita)
  sec5:    direita (texto esquerda)
  sec6:    esquerda (texto direita)
  sec7:    direita (texto esquerda)
  sec-cta: esquerda (texto direita)
*/
const CARD_POSITIONS = [
  { trigger: "#sec1",     pos: POS.right,  dur: 0.9 },
  { trigger: "#sec2",     pos: POS.left,   dur: 0.9 },
  { trigger: "#sec3",     pos: POS.right,  dur: 0.9 },
  { trigger: "#sec-stats",pos: POS.center, dur: 1.0 },
  { trigger: "#sec4",     pos: POS.center, dur: 1.0 },
  { trigger: "#sec5",     pos: POS.right,  dur: 0.9 },
  { trigger: "#sec6",     pos: POS.left,   dur: 0.9 },
  { trigger: "#sec7",     pos: POS.right,  dur: 0.9 },
  { trigger: "#sec-cta",  pos: POS.left,   dur: 0.9 },
];

function initCardPositions() {
  CARD_POSITIONS.forEach(({ trigger, pos, dur }) => {
    ScrollTrigger.create({
      trigger,
      start: "top 60%",
      onEnter:     () => moveCard(pos, dur),
      onLeaveBack: () => {
        // volta para posição anterior
        const idx = CARD_POSITIONS.findIndex(c => c.trigger === trigger);
        const prev = idx > 0 ? CARD_POSITIONS[idx - 1].pos : POS.center;
        moveCard(prev, dur * 0.8);
      }
    });
  });
}

// ── Troca de vídeo ────────────────────────────────────
function initVideoSwap() {
  ScrollTrigger.create({
    trigger: "#sec4",
    start: "top 55%",
    onEnter: () => {
      activeVideo = 2;
      // Ativa modo escuro: fundo preto + textos claros
      document.body.classList.add("dark-mode");
      scheduleDraw();
    },
    onLeaveBack: () => {
      activeVideo = 1;
      // Volta ao modo claro
      document.body.classList.remove("dark-mode");
      scheduleDraw();
    }
  });
}

// ── Dark overlay — APENAS para stats ─────────────────
// Nas seções black o próprio vídeo já é escuro, sem overlay
function initOverlay() {
  // Overlay escuro só na seção de stats
  ScrollTrigger.create({
    trigger: "#sec-stats",
    start: "top 70%",
    end: "bottom 30%",
    scrub: true,
    onUpdate: self => {
      let op = 0;
      if (self.progress < .2)      op = self.progress / .2 * .88;
      else if (self.progress > .8) op = .88 * (1 - (self.progress - .8) / .2);
      else                         op = .88;
      overlay.style.opacity = op;
    }
  });

  // Garante que overlay some ao sair da stats (sec4 já é dark-mode via canvas)
  ScrollTrigger.create({
    trigger: "#sec4",
    start: "top 80%",
    onEnter:     () => gsap.to(overlay, { opacity: 0, duration: .5 }),
    onLeaveBack: () => { /* stats cuida */ }
  });
}

// ── Marquees ──────────────────────────────────────────
function initMarquees() {
  ScrollTrigger.create({
    trigger: "#sec1",
    start: "top 55%",
    endTrigger: "#sec3",
    end: "bottom 45%",
    onEnter:     () => gsap.to(mq1, { opacity: 1, duration: .8 }),
    onLeave:     () => gsap.to(mq1, { opacity: 0, duration: .5 }),
    onEnterBack: () => gsap.to(mq1, { opacity: 1, duration: .5 }),
    onLeaveBack: () => gsap.to(mq1, { opacity: 0, duration: .5 }),
  });

  ScrollTrigger.create({
    trigger: "#sec5",
    start: "top 55%",
    endTrigger: "#sec7",
    end: "bottom 45%",
    onEnter:     () => gsap.to(mq2, { opacity: 1, duration: .8 }),
    onLeave:     () => gsap.to(mq2, { opacity: 0, duration: .5 }),
    onEnterBack: () => gsap.to(mq2, { opacity: 1, duration: .5 }),
    onLeaveBack: () => gsap.to(mq2, { opacity: 0, duration: .5 }),
  });
}

// ── Animações de texto ────────────────────────────────
const ANIMS = {
  "slide-left":  els => gsap.from(els, { x: -60, opacity: 0, stagger: .1, duration: .85, ease: "power3.out" }),
  "slide-right": els => gsap.from(els, { x:  60, opacity: 0, stagger: .1, duration: .85, ease: "power3.out" }),
  "fade-up":     els => gsap.from(els, { y:  45, opacity: 0, stagger: .1, duration: .85, ease: "power3.out" }),
  "scale-up":    els => gsap.from(els, { scale: .88, opacity: 0, stagger: .1, duration: .95, ease: "power2.out" }),
  "rotate-in":   els => gsap.from(els, { y: 35, rotation: 2.5, opacity: 0, stagger: .1, duration: .85, ease: "power3.out" }),
  "clip-reveal": els => gsap.from(els, { clipPath: "inset(100% 0 0 0)", opacity: 0, stagger: .12, duration: 1.1, ease: "power4.inOut" }),
  "stagger-up":  els => gsap.from(els, { y: 55, opacity: 0, stagger: .13, duration: .8, ease: "power3.out" }),
};

const SECTION_CFG = [
  { id: "#sec1",      anim: "slide-left",  sel: ".label, h2, p" },
  { id: "#sec2",      anim: "slide-right", sel: ".label, h2, p" },
  { id: "#sec3",      anim: "fade-up",     sel: ".label, h2, p" },
  { id: "#sec-stats", anim: "stagger-up",  sel: ".stat" },
  { id: "#sec4",      anim: "scale-up",    sel: ".label, h2, p" },
  { id: "#sec5",      anim: "clip-reveal", sel: ".label, h2, p" },
  { id: "#sec6",      anim: "rotate-in",   sel: ".label, h2, p" },
  { id: "#sec7",      anim: "slide-left",  sel: ".label, h2, p" },
  { id: "#sec-cta",   anim: "fade-up",     sel: ".label, h2, p, .cta-btn, .fine-print", persist: true },
];

function initSections() {
  SECTION_CFG.forEach(({ id, anim, sel, persist }) => {
    const section = document.querySelector(id);
    if (!section) return;
    const els = section.querySelectorAll(sel);

    // Esconde inicialmente
    gsap.set(els, { opacity: 0 });

    ScrollTrigger.create({
      trigger: section,
      start: "top 62%",
      end: "bottom 38%",
      onEnter: () => {
        gsap.set(els, { clearProps: "all" });
        const fn = ANIMS[anim] || ANIMS["fade-up"];
        fn(els);
      },
      onLeaveBack: () => {
        if (!persist) gsap.set(els, { opacity: 0 });
      }
    });
  });
}

// ── Contadores ────────────────────────────────────────
function initCounters() {
  document.querySelectorAll(".stat-number").forEach(el => {
    const target = parseFloat(el.dataset.val);
    const dec    = parseInt(el.dataset.dec || "0");
    if (target === 0) return; // "R$0" fica estático

    ScrollTrigger.create({
      trigger: el,
      start: "top 70%",
      once: true,
      onEnter: () => {
        const obj = { val: 0 };
        gsap.to(obj, {
          val: target,
          duration: 2,
          ease: "power1.out",
          onUpdate: () => {
            el.textContent = dec > 0
              ? obj.val.toFixed(dec)
              : Math.round(obj.val);
          }
        });
      }
    });
  });
}

// ── INIT ──────────────────────────────────────────────
function init() {
  initLenis();
  initHero();
  initV1Scroll();
  initV2Scroll();
  initCardPositions();
  initVideoSwap();
  initOverlay();
  initMarquees();
  initSections();
  initCounters();
  ScrollTrigger.refresh();
}

// ── BOOT ──────────────────────────────────────────────
preload();
