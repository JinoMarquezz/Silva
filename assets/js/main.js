/*
  Valentine page (offline-friendly)
  - Background hearts canvas
  - Confetti hearts burst
  - WebAudio ambient music (no external file)
  - Modal letter with mini gift + copy
  - Optional local photo polaroids (stored only in browser memory)
*/

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ---------- Typewriter ----------
  const typeLine = $("#typeLine");
  const lines = [
    "Una pequeña sorpresa hecha solo para ti.",
    "Gracias por estar… incluso cuando la vida cambia de rumbo.",
    "Hoy celebro tu amistad, tu luz y lo bonito que inspiras." 
  ];

  function typeWriter(el, text, speed = 28) {
    return new Promise((resolve) => {
      let i = 0;
      const timer = setInterval(() => {
        i += 1;
        el.textContent = text.slice(0, i);
        if (i >= text.length) {
          clearInterval(timer);
          resolve();
        }
      }, speed);
    });
  }

  async function runTypeLoop() {
    if (!typeLine) return;
    for (let idx = 0; idx < lines.length; idx++) {
      typeLine.textContent = "";
      await typeWriter(typeLine, lines[idx]);
      await wait(1200);
    }
    // keep a final line
    typeLine.textContent = "Con cariño, Jino.";
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // ---------- Modal letter ----------
  const modal = $("#letter");
  const btnOpen = $("#btnOpen");
  const btnOpen2 = $("#btnOpen2");
  const btnMemories = $("#btnMemories");
  const sectionMemories = $("#memories");

  function openModal() {
    if (!modal) return;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    // gentle burst when opening
    burstHearts(18);
  }

  function closeModal() {
    if (!modal) return;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  btnOpen?.addEventListener("click", openModal);
  btnOpen2?.addEventListener("click", openModal);

  btnMemories?.addEventListener("click", () => {
    sectionMemories?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  modal?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.close === "true") closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal?.getAttribute("aria-hidden") === "false") {
      closeModal();
    }
  });

  // ---------- Gift reveal + copy ----------
  const btnGift = $("#btnGift");
  const gift = $("#gift");
  const btnCopy = $("#btnCopy");
  const copyHint = $("#copyHint");

  btnGift?.addEventListener("click", () => {
    if (!gift) return;
    const isHidden = gift.hasAttribute("hidden");
    if (isHidden) {
      gift.removeAttribute("hidden");
      burstHearts(14);
    } else {
      gift.setAttribute("hidden", "");
    }
  });

  btnCopy?.addEventListener("click", async () => {
    const msg = "Si hoy te sientes cansada, recuerda esto: hay personas que te piensan con cariño, sin pedir nada a cambio. Yo soy una de ellas. 💗";
    try {
      await navigator.clipboard.writeText(msg);
      if (copyHint) copyHint.textContent = "Listo: copiado ✨";
    } catch {
      if (copyHint) copyHint.textContent = "No pude copiar automáticamente. (Tu navegador lo bloqueó.)";
    }
    setTimeout(() => {
      if (copyHint) copyHint.textContent = "";
    }, 2200);
  });

  // ---------- Photo polaroids ----------
  const photoInput = $("#photoInput");
  const polaroids = $("#polaroids");

  photoInput?.addEventListener("change", async () => {
    if (!polaroids || !photoInput.files) return;

    polaroids.innerHTML = "";
    const files = Array.from(photoInput.files).slice(0, 3);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const url = URL.createObjectURL(file);
      const tilt = (Math.random() * 8 - 4).toFixed(1);

      const wrap = document.createElement("div");
      wrap.className = "polaroid";
      wrap.style.setProperty("--r", `${tilt}deg`);

      const img = document.createElement("img");
      img.src = url;
      img.alt = `Foto ${i + 1}`;

      const cap = document.createElement("div");
      cap.className = "cap";
      cap.textContent = i === 0 ? "Un recuerdo bonito" : i === 1 ? "Una sonrisa" : "Un momento";

      wrap.appendChild(img);
      wrap.appendChild(cap);
      polaroids.appendChild(wrap);
    }

    polaroids.insertAdjacentHTML(
      "beforeend",
      `<div class="tiny" style="margin-top:6px;opacity:.85">Nota: las fotos no se suben a ningún lado. Solo se muestran aquí.</div>`
    );
  });

  // ---------- Confetti & spark hearts ----------
  const confettiCanvas = $("#confetti");
  const btnConfetti = $("#btnConfetti");
  const btnSpark = $("#btnSpark");

  const conf = createConfetti(confettiCanvas);

  btnConfetti?.addEventListener("click", () => {
    conf.burst({ count: 120, spread: 1.0 });
    burstHearts(22);
  });

  btnSpark?.addEventListener("click", () => {
    conf.burst({ count: 80, spread: 0.8 });
    burstHearts(16);
  });

  function burstHearts(count = 16) {
    // small CSS-free burst using confetti hearts
    conf.burst({ count: Math.max(40, count * 4), spread: 0.95, heartsOnly: true });
  }

  // ---------- Background hearts canvas ----------
  const heartsCanvas = $("#hearts");
  const heartField = createHeartField(heartsCanvas);

  // ---------- Music (WebAudio) ----------
  const btnMusic = $("#btnMusic");
  const music = createAmbientMusic();

  btnMusic?.addEventListener("click", async () => {
    const on = await music.toggle();
    btnMusic.setAttribute("aria-pressed", on ? "true" : "false");
    const t = btnMusic.querySelector(".btn__text");
    if (t) t.textContent = on ? "Música: ON" : "Música";

    // extra visual feedback
    if (on) {
      heartField.setBoost(true);
      setTimeout(() => heartField.setBoost(false), 2000);
    }
  });

  // Auto-run typewriter, but keep audio opt-in.
  runTypeLoop();

  // ---------- Utilities: Confetti engine ----------
  function createConfetti(canvas) {
    const ctx = canvas?.getContext("2d", { alpha: true });
    let w = 0, h = 0;

    /** @type {{x:number,y:number,vx:number,vy:number,rot:number,vr:number,size:number,life:number,ttl:number,type:'rect'|'heart'}[]} */
    const parts = [];

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth = window.innerWidth;
      h = canvas.clientHeight = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function heartPath(x, y, s) {
      // simple heart curve
      ctx.beginPath();
      const topCurveHeight = s * 0.3;
      ctx.moveTo(x, y + topCurveHeight);
      ctx.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + topCurveHeight);
      ctx.bezierCurveTo(x - s / 2, y + (s + topCurveHeight) / 2, x, y + (s + topCurveHeight) / 2, x, y + s);
      ctx.bezierCurveTo(x, y + (s + topCurveHeight) / 2, x + s / 2, y + (s + topCurveHeight) / 2, x + s / 2, y + topCurveHeight);
      ctx.bezierCurveTo(x + s / 2, y, x, y, x, y + topCurveHeight);
      ctx.closePath();
    }

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const gravity = 140;

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += 1 / 60;
        const t = p.life / p.ttl;

        p.vy += gravity * (1 / 60);
        p.x += p.vx * (1 / 60);
        p.y += p.vy * (1 / 60);
        p.rot += p.vr * (1 / 60);

        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        if (p.type === "heart") {
          ctx.fillStyle = `rgba(255,77,109,${0.75 * alpha})`;
          heartPath(0, 0, p.size);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255,255,255,${0.65 * alpha})`;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        }

        ctx.restore();

        if (t >= 1 || p.y > h + 80) parts.splice(i, 1);
      }

      requestAnimationFrame(draw);
    }

    function burst({ count = 80, spread = 1, heartsOnly = false } = {}) {
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.45;

      for (let i = 0; i < count; i++) {
        const a = (Math.random() * Math.PI * 2);
        const v = (220 + Math.random() * 240) * spread;
        const type = heartsOnly ? "heart" : (Math.random() < 0.65 ? "heart" : "rect");

        parts.push({
          x: cx + (Math.random() * 20 - 10),
          y: cy + (Math.random() * 20 - 10),
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 240,
          rot: Math.random() * Math.PI,
          vr: (Math.random() * 5 - 2.5),
          size: type === "heart" ? (10 + Math.random() * 10) : (6 + Math.random() * 8),
          life: 0,
          ttl: 1.4 + Math.random() * 0.6,
          type,
        });
      }
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(draw);

    return { burst };
  }

  // ---------- Utilities: Hearts background ----------
  function createHeartField(canvas) {
    const ctx = canvas?.getContext("2d", { alpha: true });
    let w = 0, h = 0;

    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const HEARTS = 56;
    const hearts = [];
    let boostUntil = 0;

    function resize() {
      if (!canvas || !ctx) return;
      w = canvas.clientWidth = window.innerWidth;
      h = canvas.clientHeight = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn() {
      hearts.length = 0;
      for (let i = 0; i < HEARTS; i++) {
        hearts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 8 + Math.random() * 18,
          a: 0.14 + Math.random() * 0.28,
          vx: (Math.random() * 18 - 9),
          vy: -(12 + Math.random() * 26),
          wob: Math.random() * Math.PI * 2,
        });
      }
    }

    function heartPath(x, y, s) {
      ctx.beginPath();
      const top = s * 0.3;
      ctx.moveTo(x, y + top);
      ctx.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + top);
      ctx.bezierCurveTo(x - s / 2, y + (s + top) / 2, x, y + (s + top) / 2, x, y + s);
      ctx.bezierCurveTo(x, y + (s + top) / 2, x + s / 2, y + (s + top) / 2, x + s / 2, y + top);
      ctx.bezierCurveTo(x + s / 2, y, x, y, x, y + top);
      ctx.closePath();
    }

    let last = performance.now();
    function tick(now) {
      if (!ctx) return;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, w, h);

      const boosted = now < boostUntil;
      for (const p of hearts) {
        p.wob += dt * (0.9 + Math.random() * 0.4);
        const wobble = Math.sin(p.wob) * (10 + p.r);

        const speed = boosted ? 1.75 : 1;
        p.x += (p.vx + wobble * 0.08) * dt * speed;
        p.y += p.vy * dt * speed;

        if (p.y < -60) {
          p.y = h + 60;
          p.x = Math.random() * w;
        }
        if (p.x < -80) p.x = w + 80;
        if (p.x > w + 80) p.x = -80;

        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(p.wob) * 0.18);
        const grad = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r);
        grad.addColorStop(0, "rgba(255,77,109,.95)");
        grad.addColorStop(1, "rgba(255,143,171,.80)");
        ctx.fillStyle = grad;
        heartPath(0, 0, p.r);
        ctx.fill();
        ctx.restore();
      }

      requestAnimationFrame(tick);
    }

    function setBoost(on) {
      boostUntil = on ? performance.now() + 2000 : 0;
    }

    resize();
    spawn();
    window.addEventListener("resize", () => {
      resize();
      spawn();
    });

    requestAnimationFrame(tick);
    return { setBoost };
  }

  // ---------- Utilities: WebAudio ambient music ----------
  function createAmbientMusic() {
    /** @type {AudioContext | null} */
    let ctx = null;
    /** @type {GainNode | null} */
    let master = null;
    /** @type {OscillatorNode[] } */
    let oscs = [];
    /** @type {BiquadFilterNode | null} */
    let filter = null;
    let playing = false;

    function ensure() {
      if (ctx) return;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.0001;

      filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.Q.value = 0.7;

      // a soft pad: 3 oscillators
      const freqs = [220, 277.18, 329.63]; // A3, C#4, E4 (A major-ish)
      oscs = freqs.map((f, i) => {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.12 : 0.08;
        o.connect(g);
        g.connect(filter);
        o.start();
        return o;
      });

      filter.connect(master);
      master.connect(ctx.destination);

      // subtle tremolo
      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.12;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.05;
      lfo.connect(lfoGain);
      lfoGain.connect(master.gain);
      lfo.start();
    }

    async function toggle() {
      ensure();
      if (!ctx || !master) return false;

      if (ctx.state === "suspended") {
        try { await ctx.resume(); } catch {}
      }

      const now = ctx.currentTime;
      if (!playing) {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.18, now + 0.6);
        playing = true;
      } else {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
        playing = false;
      }
      return playing;
    }

    return { toggle };
  }

})();
