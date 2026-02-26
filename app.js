/**
 * Nike Air Max Pulse — app.js
 * TigerExperience: dual-canvas scrollytelling animation
 * Dependencies: GSAP + ScrollTrigger, Lenis
 */

'use strict';

/* ============================================================
   LOADER INJECTION (dynamic, not in HTML so it can fade out)
============================================================ */
(function injectLoader() {
  const el = document.createElement('div');
  el.className = 'tiger-loader';
  el.id = 'tiger-loader';
  el.innerHTML = `
    <div class="tiger-loader__logo">
      <svg viewBox="0 0 88 32" width="70" height="26" fill="white">
        <path d="M0 32L88 0 48.9 32H0z"/>
      </svg>
    </div>
    <div class="tiger-loader__bar-wrap">
      <div class="tiger-loader__bar" id="loader-bar"></div>
    </div>
    <p class="tiger-loader__text">Loading experience...</p>
  `;
  document.body.prepend(el);
})();


/* ============================================================
   TIGER EXPERIENCE CLASS
============================================================ */
class TigerExperience {
  constructor() {
    this.FRAME_COUNT = 242;
    this.FRAME_PATH = (n) => `assets/Nike tiger image/ezgif-frame-${String(n).padStart(3, '0')}.jpg`;
    this.frames = [];
    this.currentFrame = 0;
    this.rafId = null;
    this.needsRedraw = false;

    // Canvas elements
    this.fgCanvas = document.getElementById('tiger-canvas');
    this.bgCanvas = document.getElementById('ambient-canvas');
    this.fgCtx = this.fgCanvas.getContext('2d');
    this.bgCtx = this.bgCanvas.getContext('2d');

    this._resizeDebounce = null;
    this._init();
  }

  /* ---- Bootstrap ---- */
  async _init() {
    this.setupCanvas();
    window.addEventListener('resize', () => this._onResize());
    await this.preloadImages();
    this._hideLoader();
    // Draw frame 0 immediately — no blank canvas on load
    this.renderFrame(0);
    this._startRenderLoop();
    this.setupScroll();
    this._setupLenis();
    this._setupScrollEffect();
    this._setupCarousel();
    this._setupReveal();
    this._setupNav();
  }

  /* ---- setupCanvas: size both canvases with DPR scaling ---- */
  setupCanvas() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Foreground — contain mode
    this.fgCanvas.width = W * dpr;
    this.fgCanvas.height = H * dpr;
    this.fgCanvas.style.width = W + 'px';
    this.fgCanvas.style.height = H + 'px';
    this.fgCtx.scale(dpr, dpr);

    // Ambient — oversized 110% to prevent blur-edge bleed
    const BW = W * 1.1, BH = H * 1.1;
    this.bgCanvas.width = BW * dpr;
    this.bgCanvas.height = BH * dpr;
    this.bgCanvas.style.width = BW + 'px';
    this.bgCanvas.style.height = BH + 'px';
    this.bgCtx.scale(dpr, dpr);

    this.viewW = W;
    this.viewH = H;
    this.needsRedraw = true;
  }

  _onResize() {
    clearTimeout(this._resizeDebounce);
    this._resizeDebounce = setTimeout(() => {
      this.setupCanvas();
      this.needsRedraw = true;
    }, 120);
  }

  /* ---- preloadImages: load all 242 frames into memory once ---- */
  preloadImages() {
    const loaderBar = document.getElementById('loader-bar');
    let loaded = 0;

    return new Promise((resolve) => {
      for (let i = 1; i <= this.FRAME_COUNT; i++) {
        const img = new Image();
        img.src = this.FRAME_PATH(i);
        img.onload = img.onerror = () => {
          loaded++;
          const pct = Math.round((loaded / this.FRAME_COUNT) * 100);
          if (loaderBar) loaderBar.style.width = pct + '%';
          if (loaded === this.FRAME_COUNT) resolve();
        };
        this.frames.push(img);
      }
    });
  }

  /* ---- Hide loader ---- */
  _hideLoader() {
    const loader = document.getElementById('tiger-loader');
    if (!loader) return;
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 700);
  }

  /* ---- renderFrame: draw a specific frame index to both canvases ---- */
  renderFrame(index) {
    const img = this.frames[Math.max(0, Math.min(index, this.FRAME_COUNT - 1))];
    if (!img || !img.complete) return;

    const W = this.viewW;
    const H = this.viewH;
    const iW = img.naturalWidth || img.width || 1;
    const iH = img.naturalHeight || img.height || 1;

    /* --- Foreground: contain — preserves headline text visibility --- */
    this.fgCtx.clearRect(0, 0, W, H);
    const scaleContain = Math.min(W / iW, H / iH);
    const dW = iW * scaleContain;
    const dH = iH * scaleContain;
    const dx = (W - dW) / 2;
    const dy = (H - dH) / 2;
    this.fgCtx.drawImage(img, dx, dy, dW, dH);

    /* --- Ambient: cover on oversized canvas — fills black bars on mobile --- */
    const BW = W * 1.1, BH = H * 1.1;
    const scaleCover = Math.max(BW / iW, BH / iH);
    const bdW = iW * scaleCover;
    const bdH = iH * scaleCover;
    const bdx = (BW - bdW) / 2;
    const bdy = (BH - bdH) / 2;
    this.bgCtx.clearRect(0, 0, BW, BH);
    this.bgCtx.drawImage(img, bdx, bdy, bdW, bdH);
  }

  /* ---- RAF loop: only repaints when scroll updates a new frame index ---- */
  _startRenderLoop() {
    const loop = () => {
      if (this.needsRedraw) {
        this.renderFrame(this.currentFrame);
        this.needsRedraw = false;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  /* ---- setupScroll: GSAP ScrollTrigger → frame index, scrub: true for RAF sync ---- */
  setupScroll() {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.create({
      trigger: '#tiger-section',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,          // tight 1:1 scroll-to-progress, no lag buffer
      onUpdate: (self) => {
        // Map scroll progress 0→1 to frame index 0→241
        const raw = self.progress * (this.FRAME_COUNT - 1);
        const frame = Math.round(raw);
        if (frame !== this.currentFrame) {
          this.currentFrame = frame;
          this.needsRedraw = true;   // RAF loop picks this up next tick
        }

        // Dissolve overlay text during first 25% of scroll
        const overlay = document.getElementById('tiger-overlay');
        if (overlay) {
          overlay.style.opacity = Math.max(0, 1 - self.progress * 4).toFixed(3);
        }
      }
    });
  }

  /* ---- Lenis smooth scroll ---- */
  _setupLenis() {
    if (typeof Lenis === 'undefined') return;
    this.lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
    });
    this.lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => {
      this.lenis.raf(time);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    gsap.ticker.lagSmoothing(0);
  }

  /* ---- Subtle parallax on hero bg ---- */
  _setupScrollEffect() {
    gsap.to('#ambient-canvas', {
      scrollTrigger: {
        trigger: '#tiger-section',
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
      yPercent: 8,
      ease: 'none',
    });
  }

  /* ---- Carousel ---- */
  _setupCarousel() {
    const track = document.getElementById('carousel-track');
    const prev = document.getElementById('carousel-prev');
    const next = document.getElementById('carousel-next');
    if (!track || !prev || !next) return;

    const CARD_W = 316; // card width + gap

    next.addEventListener('click', () => {
      track.scrollBy({ left: CARD_W, behavior: 'smooth' });
    });
    prev.addEventListener('click', () => {
      track.scrollBy({ left: -CARD_W, behavior: 'smooth' });
    });
  }

  /* ---- Scroll-reveal for sections ---- */
  _setupReveal() {
    const targets = document.querySelectorAll(
      '.product-intro__inner, .carousel-header, .featured-banner__inner, .essentials-grid, .footer-grid'
    );
    targets.forEach(el => el.classList.add('reveal'));

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach(el => el.classList.add('visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    targets.forEach(el => observer.observe(el));
  }

  /* ---- Nav: dark on scroll ---- */
  _setupNav() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    window.addEventListener('scroll', () => {
      if (window.scrollY > 60) {
        nav.classList.add('scrolled');
      } else {
        nav.classList.remove('scrolled');
      }
    }, { passive: true });
  }
}

/* ============================================================
   BOOT
============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  new TigerExperience();
});
