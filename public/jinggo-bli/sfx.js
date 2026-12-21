// Efek suara sintetis ringan untuk "Jinggo, Bli!" menggunakan Web Audio API bawaan browser.
// Tanpa file MP3 eksternal dan tanpa library tambahan.

const STORAGE_KEY = "jinggo-bli-sfx";

let ctx = null;
let aktif = true;
try { aktif = localStorage.getItem(STORAGE_KEY) !== "off"; } catch {}

function getCtx() {
  if (!aktif) return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// Buka kunci AudioContext pada interaksi pengguna pertama
const unlock = () => {
  if (aktif && !ctx) getCtx();
  else if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
};
window.addEventListener("pointerdown", unlock, { passive: true });
window.addEventListener("keydown", unlock, { passive: true });

function createNoiseBuffer(audioCtx, durationSec) {
  const length = Math.floor(audioCtx.sampleRate * durationSec);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function playClick() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

export function playPour(durationMs = 520) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const dur = Math.max(0.28, durationMs / 1000);

  const src = c.createBufferSource();
  src.buffer = createNoiseBuffer(c, dur + 0.05);

  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 3.2;
  filter.frequency.setValueAtTime(480, now);
  filter.frequency.exponentialRampToValueAtTime(1150, now + dur * 0.85);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
  gain.gain.setValueAtTime(0.1, now + dur * 0.72);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  src.connect(filter).connect(gain).connect(c.destination);
  src.start(now);
  src.stop(now + dur + 0.02);
}

export function playIceClink(count = 3) {
  const c = getCtx();
  if (!c) return;
  const base = c.currentTime;
  const n = Math.min(4, Math.max(1, count));
  for (let i = 0; i < n; i++) {
    const t = base + i * 0.085 + Math.random() * 0.03;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    const freq = 2200 + Math.random() * 1400;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.12);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);

    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }
}

export function playBobaPlop() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  for (let i = 0; i < 2; i++) {
    const t = now + i * 0.07;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240 + i * 60, t);
    osc.frequency.exponentialRampToValueAtTime(620 + i * 90, t + 0.065);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }
}

export function playShake() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const pulses = 5;
  for (let i = 0; i < pulses; i++) {
    const t = now + i * 0.14;
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(c, 0.12);

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.8;
    filter.frequency.setValueAtTime(i % 2 === 0 ? 750 : 1200, t);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t);
    src.stop(t + 0.12);

    // Sedikit dentingan es saat dikocok
    if (i % 2 === 0) {
      const osc = c.createOscillator();
      const g2 = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(2600 + i * 220, t + 0.02);
      g2.gain.setValueAtTime(0.035, t + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g2).connect(c.destination);
      osc.start(t + 0.02);
      osc.stop(t + 0.1);
    }
  }
}

export function playEmpty() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playCheckoutBell() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  // Lonceng kasir kafe: harmonik hangat C6 + G6
  const freqs = [1046.5, 1567.98, 2093.0];
  freqs.forEach((f, idx) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, now);
    const amp = idx === 0 ? 0.12 : idx === 1 ? 0.06 : 0.03;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.85 - idx * 0.12);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.9);
  });
}

// ---------- Sinkronisasi tombol SFX di topbar & event global ----------

function syncTombolSfx() {
  const btn = document.querySelector("#tombol-sfx");
  if (!btn) return;
  btn.setAttribute("aria-pressed", String(aktif));
  btn.classList.toggle("pill-sfx-off", !aktif);
  btn.querySelector(".sfx-ikon").textContent = aktif ? "🔊" : "🔇";
  btn.querySelector(".sfx-teks").textContent = aktif ? "SFX On" : "SFX Off";
}

const tombolSfx = document.querySelector("#tombol-sfx");
if (tombolSfx) {
  syncTombolSfx();
  tombolSfx.addEventListener("click", () => {
    aktif = !aktif;
    try { localStorage.setItem(STORAGE_KEY, aktif ? "on" : "off"); } catch {}
    syncTombolSfx();
    if (aktif) playClick();
  });
}

window.addEventListener("jinggo:racik", (e) => {
  const { perubahan = {} } = e.detail || {};
  if (perubahan.tambahan || perubahan.tanpa) {
    playBobaPlop(); // lauk jatuh "plop" ke daun
  } else if (perubahan.level_pedas != null || perubahan.sambal) {
    playPour(320); // sambal dituang
  } else if (perubahan.paket) {
    playBobaPlop(); // nasi dicetak, lauk berjatuhan
    [220, 440, 660].forEach((t) => setTimeout(playBobaPlop, t));
    setTimeout(() => playIceClink(2), 820); // serundeng ditabur
  } else {
    playClick();
  }
});

window.addEventListener("jinggo:kosongkan", () => playEmpty());
window.addEventListener("jinggo:checkout", (e) => {
  if (e.detail?.resep?.penyajian !== "makan_di_sini") playShake(); // gemerisik daun dibungkus
  setTimeout(playCheckoutBell, 900);
});
