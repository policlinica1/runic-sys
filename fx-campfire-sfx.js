(() => {
  'use strict';

  const CANVAS_ID = 'ny2027DioramaCanvas';
  const NY_STORAGE_KEY = 'runic_ny_2027';

  let audioCtx = null;
  let masterGain = null;
  let noiseNode = null;
  let crackleTimer = null;
  let isUnlocked = false;
  let isHovering = false;
  let boundCanvas = null;

  function isNyActive() {
    const html = document.documentElement;
    if (html && (html.dataset.ny2027 === '1' || html.classList.contains('ny-2027') || html.classList.contains('frost-protocol'))) {
      return true;
    }
    const body = document.body;
    if (body && (body.dataset.ny2027 === '1' || body.classList.contains('ny-2027') || body.classList.contains('frost-protocol'))) {
      return true;
    }
    try {
      const saved = localStorage.getItem(NY_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    } catch (_) {}
    const toggle = document.querySelector('#ny2027Toggle, [data-ny-toggle]');
    if (toggle) {
      return Boolean(toggle.checked || toggle.getAttribute('aria-pressed') === 'true' || toggle.classList.contains('active'));
    }
    return true;
  }

  function ensureAudio() {
    if (audioCtx) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;

    try {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);

      const bufferSize = audioCtx.sampleRate * 3;
      const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.035;
        b6 = white * 0.115926;
      }

      noiseNode = audioCtx.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      noiseNode.loop = true;

      const lowpass = audioCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(340, audioCtx.currentTime);
      lowpass.Q.setValueAtTime(0.7, audioCtx.currentTime);

      const rumbleGain = audioCtx.createGain();
      rumbleGain.gain.setValueAtTime(0.28, audioCtx.currentTime);

      noiseNode.connect(lowpass);
      lowpass.connect(rumbleGain);
      rumbleGain.connect(masterGain);
      noiseNode.start();

      return true;
    } catch (_) {
      audioCtx = null;
      return false;
    }
  }

  function triggerSpark() {
    if (!audioCtx || !masterGain || !isHovering || !isNyActive()) return;
    if (audioCtx.state !== 'running') return;

    const now = audioCtx.currentTime;
    const duration = 0.012 + Math.random() * 0.025;
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);

    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = buf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + Math.random() * 2600, now);
    filter.Q.setValueAtTime(1.8 + Math.random() * 2.5, now);

    const sparkGain = audioCtx.createGain();
    const peak = 0.14 + Math.random() * 0.22;
    sparkGain.gain.setValueAtTime(peak, now);
    sparkGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(sparkGain);
    sparkGain.connect(masterGain);
    src.start(now);
  }

  function scheduleCrackles() {
    if (crackleTimer) {
      clearTimeout(crackleTimer);
      crackleTimer = null;
    }
    if (!isHovering || !isNyActive()) return;

    const delay = 140 + Math.random() * 520;
    crackleTimer = setTimeout(() => {
      triggerSpark();
      if (Math.random() < 0.28) {
        setTimeout(triggerSpark, 35 + Math.random() * 65);
      }
      scheduleCrackles();
    }, delay);
  }

  function fadeIn() {
    if (!isUnlocked || !isNyActive()) return;
    if (!ensureAudio()) return;

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.16, now + 0.45);
    scheduleCrackles();
  }

  function fadeOut() {
    if (crackleTimer) {
      clearTimeout(crackleTimer);
      crackleTimer = null;
    }
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  }

  function bindCanvas(canvas) {
    if (!canvas || boundCanvas === canvas) return;
    boundCanvas = canvas;

    canvas.addEventListener('pointerenter', () => {
      isHovering = true;
      fadeIn();
    });

    canvas.addEventListener('pointerleave', () => {
      isHovering = false;
      fadeOut();
    });
  }

  function unlockAudio() {
    if (isUnlocked) return;
    isUnlocked = true;
    if (isHovering && isNyActive()) {
      fadeIn();
    }
  }

  function init() {
    ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, unlockAudio, { once: true, passive: true });
    });

    const existing = document.getElementById(CANVAS_ID);
    if (existing) {
      bindCanvas(existing);
    }

    const observer = new MutationObserver(() => {
      const target = document.getElementById(CANVAS_ID);
      if (target && target !== boundCanvas) {
        bindCanvas(target);
      }
      if (isHovering && !isNyActive()) {
        fadeOut();
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-ny2027']
    });

    window.addEventListener('storage', (e) => {
      if (e.key === NY_STORAGE_KEY && !isNyActive()) {
        fadeOut();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
