/* ============================================================
   Micro-Break Pod — App Engine
   Plain JS, no dependencies. Audio via Web Audio API.
   ============================================================ */
'use strict';

/* ── LOCAL STORAGE KEYS ─────────────────────────────────── */
const KEY_SESSIONS     = 'mbp_sessions_today';
const KEY_DATE         = 'mbp_date';
const KEY_TOTAL        = 'mbp_total_all_time';

/* ── STATE ──────────────────────────────────────────────── */
const state = {
  screen: 'home',
  mins: 5,
  vibe: 'forest',
  vibeAccent: '#4ade80',
  vibeBg: '',
  sound: 'silence',
  totalSecs: 300,
  remainSecs: 300,
  timerInterval: null,
  breathInterval: null,
  breathPhase: 0,       // 0=in,1=hold,2=out,3=hold2
  breathSec: 4,
  sessionsToday: 0,
  podNumber: Math.floor(Math.random() * 8) + 1,
  audioCtx: null,
  audioNodes: [],
};

/* ── DOM ─────────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const screens = {
  home:    $('screen-home'),
  config:  $('screen-config'),
  session: $('screen-session'),
  done:    $('screen-done'),
};

/* ── CIRCUMFERENCES ─────────────────────────────────────── */
const TIMER_C  = 2 * Math.PI * 105; // r=105 → ~659.7
const BREATH_C = 2 * Math.PI * 35;  // r=35  → ~219.9

/* ── INIT ───────────────────────────────────────────────── */
function init() {
  loadPersistence();
  $('pod-id').textContent = `Pod #${state.podNumber}`;
  updateHomeStats();

  // Wire up events
  $('btn-enter').addEventListener('click', () => goTo('config'));
  $('cfg-back').addEventListener('click',  () => goTo('home'));
  $('btn-start').addEventListener('click', startSession);
  $('btn-end').addEventListener('click',   () => endSession(false));
  $('btn-again').addEventListener('click', () => goTo('config'));
  $('btn-home-done').addEventListener('click', () => goTo('home'));

  // Duration cards
  document.querySelectorAll('.dur-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.dur-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      state.mins = parseInt(card.dataset.mins, 10);
    });
  });

  // Vibe cards
  document.querySelectorAll('.vibe-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.vibe-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      state.vibe      = card.dataset.vibe;
      state.vibeAccent = card.dataset.accent;
      state.vibeBg    = card.dataset.bg;
      applyAccent(state.vibeAccent);
    });
  });

  // Sound items
  document.querySelectorAll('.sound-item').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.sound-item').forEach(s => s.classList.remove('selected'));
      item.classList.add('selected');
      state.sound = item.dataset.sound;
    });
  });
}

/* ── SCREEN TRANSITIONS ─────────────────────────────────── */
function goTo(target) {
  const current = screens[state.screen];
  const next    = screens[target];
  current.classList.remove('active');
  current.classList.add('out');
  setTimeout(() => current.classList.remove('out'), 500);
  next.classList.add('active');
  state.screen = target;

  if (target === 'home') updateHomeStats();
}

/* ── PERSISTENCE ─────────────────────────────────────────── */
function loadPersistence() {
  const today = new Date().toDateString();
  const savedDate = localStorage.getItem(KEY_DATE);
  if (savedDate !== today) {
    localStorage.setItem(KEY_DATE, today);
    localStorage.setItem(KEY_SESSIONS, '0');
  }
  state.sessionsToday = parseInt(localStorage.getItem(KEY_SESSIONS) || '0', 10);
}

function saveSession() {
  state.sessionsToday++;
  localStorage.setItem(KEY_SESSIONS, state.sessionsToday);
  const total = parseInt(localStorage.getItem(KEY_TOTAL) || '0', 10) + 1;
  localStorage.setItem(KEY_TOTAL, total);
}

function updateHomeStats() {
  const count = state.sessionsToday;
  $('total-sessions-stat').textContent = count;
  const badge = $('home-use-count');
  if (count > 0) {
    badge.textContent = `You've taken ${count} break${count !== 1 ? 's' : ''} today`;
  } else {
    badge.textContent = 'Your first break of the day';
  }
}

/* ── SESSION START ──────────────────────────────────────── */
function startSession() {
  state.totalSecs  = state.mins * 60;
  state.remainSecs = state.totalSecs;

  // Apply vibe
  document.documentElement.style.setProperty('--session-accent', state.vibeAccent);
  document.documentElement.style.setProperty('--session-glow', hexToRgba(state.vibeAccent, 0.2));
  document.getElementById('ambient').style.background = state.vibeBg;

  // Update session UI labels
  $('session-vibe-name').textContent = document.querySelector('.vibe-card.selected .vibe-name').textContent;
  renderTimer(state.remainSecs);
  setTimerArc(1);
  setProgressFill(1);
  updateTimerPhase();

  // Sound
  startAudio();

  // Breathing guide
  const showBreath = state.sound === 'breath';
  const breathWrap = $('breath-ring-wrap');
  if (showBreath) {
    breathWrap.classList.remove('hidden');
    startBreathing();
  } else {
    breathWrap.classList.add('hidden');
  }

  // Sound indicator
  const si = $('sound-indicator');
  if (state.sound !== 'silence') {
    si.style.display = 'flex';
    const labels = { rain: 'Rain', brown: 'Brown noise', breath: 'Breathing guide' };
    $('sound-label-text').textContent = labels[state.sound] || '';
  } else {
    si.style.display = 'none';
  }

  goTo('session');

  // Start tick
  state.timerInterval = setInterval(tick, 1000);
}

/* ── TICK ────────────────────────────────────────────────── */
function tick() {
  state.remainSecs--;
  renderTimer(state.remainSecs);
  setTimerArc(state.remainSecs / state.totalSecs);
  setProgressFill(state.remainSecs / state.totalSecs);
  updateTimerPhase();
  if (state.remainSecs <= 0) endSession(true);
}

/* ── SESSION END ─────────────────────────────────────────── */
function endSession(completed) {
  clearInterval(state.timerInterval);
  state.timerInterval = null;
  clearInterval(state.breathInterval);
  state.breathInterval = null;
  stopAudio();

  document.getElementById('ambient').style.background = '';
  document.documentElement.style.setProperty('--session-accent', '#4ade80');

  if (completed) {
    saveSession();
    showDoneScreen();
  } else {
    goTo('home');
  }
}

/* ── DONE SCREEN ─────────────────────────────────────────── */
function showDoneScreen() {
  goTo('done');
  const count = state.sessionsToday;
  $('done-session-count').textContent = `${count} session${count !== 1 ? 's' : ''}`;

  // Animate check
  setTimeout(() => {
    $('done-circle').classList.add('drawn');
    $('done-checkmark').classList.add('drawn');
  }, 100);
}

/* ── TIMER RENDERING ─────────────────────────────────────── */
function renderTimer(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  $('timer-display').textContent = `${m}:${s}`;
}

function setTimerArc(fraction) {
  const offset = TIMER_C * (1 - fraction);
  $('timer-arc').style.strokeDasharray = TIMER_C;
  $('timer-arc').style.strokeDashoffset = offset;
}

function setProgressFill(fraction) {
  $('progress-fill').style.width = (fraction * 100).toFixed(1) + '%';
}

const PHASES = [
  { range: [1, 1],    text: 'settling in' },
  { range: [0.8, 1],  text: 'finding your rhythm' },
  { range: [0.6, 0.8],text: 'let your thoughts slow' },
  { range: [0.4, 0.6],text: 'deep in your rest' },
  { range: [0.2, 0.4],text: 'almost there' },
  { range: [0, 0.2],  text: 'gently return' },
];
function updateTimerPhase() {
  const ratio = state.remainSecs / state.totalSecs;
  for (const p of PHASES) {
    if (ratio <= p.range[1] && ratio >= p.range[0]) {
      $('timer-phase').textContent = p.text;
      break;
    }
  }
  // Hint messages
  const hints = [
    "You're doing great. Let your mind wander.",
    "Notice the weight of your body sinking in.",
    "Each breath slows the pace of the day.",
    "You'll return sharper than you left.",
    "This moment is yours. No tasks, no pressure.",
    "You deserve this break.",
  ];
  const hintIdx = Math.floor((1 - state.remainSecs / state.totalSecs) * hints.length);
  $('session-hint').textContent = hints[Math.min(hintIdx, hints.length - 1)];
}

/* ── BREATHING ENGINE ───────────────────────────────────── */
// 4-2-4-2 box breathing
const BREATH_SEQ = [
  { phase: 'in',   label: 'breathe\nin',   secs: 4, arcDir: 1 },
  { phase: 'hold', label: 'hold',          secs: 2, arcDir: 0 },
  { phase: 'out',  label: 'breathe\nout',  secs: 4, arcDir: -1 },
  { phase: 'hold', label: 'hold',          secs: 2, arcDir: 0 },
];

function startBreathing() {
  state.breathPhase = 0;
  state.breathSec   = BREATH_SEQ[0].secs;
  runBreathStep();
}

function runBreathStep() {
  if (!state.timerInterval) return; // session ended
  const step = BREATH_SEQ[state.breathPhase % BREATH_SEQ.length];
  $('breath-word').innerHTML  = step.label;
  $('breath-count').textContent = step.secs;

  // Animate arc
  const arc = $('breath-arc');
  if (step.arcDir === 1) {
    // fill in
    arc.style.transition = `stroke-dashoffset ${step.secs}s ease-in-out`;
    arc.style.strokeDashoffset = '0';
  } else if (step.arcDir === -1) {
    // empty out
    arc.style.transition = `stroke-dashoffset ${step.secs}s ease-in-out`;
    arc.style.strokeDashoffset = BREATH_C;
  }

  state.breathSec = step.secs;
  let elapsed = 0;

  clearInterval(state.breathInterval);
  state.breathInterval = setInterval(() => {
    elapsed++;
    $('breath-count').textContent = step.secs - elapsed;
    if (elapsed >= step.secs) {
      clearInterval(state.breathInterval);
      state.breathPhase++;
      if (state.timerInterval) runBreathStep();
    }
  }, 1000);
}

/* ── AUDIO ENGINE (Web Audio API — no files needed) ─────── */
function getAudioCtx() {
  if (!state.audioCtx) {
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return state.audioCtx;
}

function stopAudio() {
  state.audioNodes.forEach(n => { try { n.stop(); } catch(e){} });
  state.audioNodes = [];
}

function startAudio() {
  stopAudio();
  if (state.sound === 'silence' || state.sound === 'breath') return;

  const ctx = getAudioCtx();

  if (state.sound === 'brown') {
    playBrownNoise(ctx);
  } else if (state.sound === 'rain') {
    playRain(ctx);
  }
}

function playBrownNoise(ctx) {
  const bufSize = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufSize; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (last + 0.02 * white) / 1.02;
    last = data[i];
    data[i] *= 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop   = true;

  const gain = ctx.createGain();
  gain.gain.value = 0.18;

  // Low-pass to soften
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 400;

  src.connect(lp);
  lp.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  state.audioNodes.push(src);
}

function playRain(ctx) {
  // White noise + highpass for rain texture
  const bufSize = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop   = true;

  const gain = ctx.createGain();
  gain.gain.value = 0.12;

  // Bandpass to simulate rain frequency
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 2200;
  hp.Q.value = 0.3;

  // Second layer for depth
  const buf2 = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data2 = buf2.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data2[i] = Math.random() * 2 - 1;
  const src2 = ctx.createBufferSource();
  src2.buffer = buf2; src2.loop = true;
  const gain2 = ctx.createGain();
  gain2.gain.value = 0.06;
  const lp2 = ctx.createBiquadFilter();
  lp2.type = 'lowpass'; lp2.frequency.value = 600;

  src.connect(hp); hp.connect(gain); gain.connect(ctx.destination);
  src2.connect(lp2); lp2.connect(gain2); gain2.connect(ctx.destination);
  src.start(); src2.start();
  state.audioNodes.push(src, src2);
}

/* ── UTILS ──────────────────────────────────────────────── */
function applyAccent(hex) {
  document.documentElement.style.setProperty('--session-accent', hex);
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/* ── BOOT ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', init);
