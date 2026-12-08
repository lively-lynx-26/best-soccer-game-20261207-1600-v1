// main.js — game state machine and loop for Nara Cup Floodlight Derby.
// Phases: menu, play, goal, throwin, halftime, paused, fulltime.
// Query params: ?shot=start|play|goal|end stages a screenshot scene,
// ?demo=1 lets the AI drive both teams, ?sim=N runs N headless matches and
// prints the counts into #simout (used for the playtest).
import { VIEW_W, VIEW_H, PITCH, MATCH_SECONDS, HALF_SECONDS, DIFFICULTY, DIFFICULTY_ORDER, SHOOT, PASS } from './config.js';
import { makeRng, clamp, dist } from './random.js';
import { makeBall, formation, movePlayer, stepBall, goalScorer, nearestPlayer, kickBall } from './physics.js';
import { updateAiPlayer, choosePassTarget } from './teams.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { initCrowd, drawScene } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const rng = makeRng(Number(params.get('seed') || 20261208));
const sound = createSoundBank();
const input = createInput(canvas);
initCrowd(42);

const state = {
  time: 0, phase: 'menu', phaseT: 0, clock: MATCH_SECONDS, half: 1,
  score: { blue: 0, red: 0 },
  players: [], ball: makeBall(), controlled: null,
  difficulty: 'normal', difficultyLabel: DIFFICULTY.normal.label,
  stats: { shotsBlue: 0, shotsRed: 0, passes: 0, tackles: 0, clears: 0 },
  banner: null, bannerSub: null, bannerColor: '#fde047', bannerT: 0,
  crowdExcite: 0, confetti: [], mouse: input.mouse,
  kickoffTeam: 'blue', pendingRestart: null, demo: params.has('demo'),
  halfWhistled: false,
};

function burstConfetti(n) {
  const colors = ['#facc15', '#2563eb', '#dc2626', '#ffffff', '#34d399', '#f472b6'];
  for (let i = 0; i < n; i++) {
    state.confetti.push({
      x: 200 + rng() * 880, y: 100 + rng() * 160,
      vx: (rng() - 0.5) * 90, vy: 30 + rng() * 70,
      r: rng() * 6.28, c: colors[(rng() * colors.length) | 0], life: 4,
    });
  }
}

function resetMatch() {
  state.score = { blue: 0, red: 0 };
  state.clock = MATCH_SECONDS;
  state.half = 1;
  state.halfWhistled = false;
  state.stats = { shotsBlue: 0, shotsRed: 0, passes: 0, tackles: 0, clears: 0 };
  state.banner = null;
  state.confetti = [];
  state.crowdExcite = 0;
  state.kickoffTeam = 'blue';
  kickoff();
}

function kickoff() {
  state.players = [...formation('blue'), ...formation('red')];
  state.ball = makeBall();
  const kicker = state.players.find((p) => p.team === state.kickoffTeam && p.num === 10);
  kicker.x = PITCH.x + PITCH.w / 2 + (state.kickoffTeam === 'blue' ? -26 : 26);
  kicker.y = PITCH.y + PITCH.h / 2;
  kicker.hasBall = true;
  state.ball.lastTouch = state.kickoffTeam;
  state.controlled = state.players.find((p) => p.team === 'blue' && p.num === 10);
  state.phase = 'play';
  state.phaseT = 0;
}

function setBanner(text, sub, color) {
  state.banner = text;
  state.bannerSub = sub || null;
  state.bannerColor = color || '#fde047';
  state.bannerT = 0;
}

function switchToNearestBlue() {
  const { player } = nearestPlayer(state.players, state.ball.x, state.ball.y, 'blue');
  if (player && player.role !== 'GK') state.controlled = player;
}

function doShoot() {
  const p = state.controlled;
  if (!p || !p.hasBall) return;
  const goalX = PITCH.x + PITCH.w;
  const goalY = PITCH.y + PITCH.h / 2;
  const dGoal = dist(state.ball.x, state.ball.y, goalX, goalY);
  const power = clamp(430 + dGoal * 0.55, 430, SHOOT.maxPower);
  const aimErr = (rng() - 0.5) * 36;
  kickBall(state.ball, state.mouse.x, state.mouse.y + aimErr, power, 40 + power * 0.22, 'blue');
  p.hasBall = false;
  state.stats.shotsBlue++;
  sound.kick(power / SHOOT.maxPower);
}

function doPass() {
  const p = state.controlled;
  if (!p || !p.hasBall) return;
  // Pick the teammate best aligned with the mouse aim, with a forward bonus.
  const ax = state.mouse.x - p.x; const ay = state.mouse.y - p.y;
  const al = Math.hypot(ax, ay) || 1;
  let best = null; let bestScore = -Infinity;
  for (const t of state.players) {
    if (t.team !== 'blue' || t === p) continue;
    const dx = t.x - p.x; const dy = t.y - p.y;
    const dl = Math.hypot(dx, dy) || 1;
    const align = (dx * ax + dy * ay) / (dl * al);
    const score = align * 2 + (t.x - p.x) / 400 + rng() * 0.2;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best) best = choosePassTarget(state.players, p, rng);
  if (!best) return;
  kickBall(state.ball, best.x + best.vx * PASS.lead, best.y + best.vy * PASS.lead, PASS.power, 0, 'blue');
  p.hasBall = false;
  state.stats.passes++;
  state.controlled = best;
  sound.pass();
}

function doTackle() {
  const p = state.controlled;
  if (!p || p.tackleCd > 0) return;
  p.tackleCd = 0.9;
  sound.tackle();
  const carrier = state.players.find((q) => q.hasBall && q.team === 'red');
  if (carrier && dist(p.x, p.y, carrier.x, carrier.y) < 36) {
    carrier.hasBall = false;
    kickBall(state.ball, state.ball.x - 80, state.ball.y + (rng() - 0.5) * 160, 260, 0, 'blue');
    state.stats.tackles++;
  }
}

function onGoal(net) {
  const scorer = goalScorer(net);
  state.score[scorer]++;
  const scorerName = scorer === 'blue' ? 'Nara Blues' : 'Crimson Comets';
  setBanner('GOAL!', `${scorerName} score — ${state.score.blue} : ${state.score.red}`, scorer === 'blue' ? '#fde047' : '#fca5a5');
  burstConfetti(110);
  state.crowdExcite = 1;
  sound.cheer(true);
  sound.goalHorn();
  state.kickoffTeam = scorer === 'blue' ? 'red' : 'blue';
  state.phase = 'goal';
  state.phaseT = 2.6;
}

function onOut(kind) {
  if (kind === 'out-top' || kind === 'out-bottom') {
    const team = state.ball.lastTouch === 'blue' ? 'red' : 'blue';
    const y = kind === 'out-top' ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
    state.pendingRestart = { type: 'throwin', team, x: clamp(state.ball.x, PITCH.x + 40, PITCH.x + PITCH.w - 40), y };
    setBanner('THROW-IN', team === 'blue' ? 'Blues ball' : 'Comets ball', '#e2e8f0');
  } else {
    // Over the goal line outside the mouth: goal kick for the defending team.
    const team = kind === 'out-left' ? 'blue' : 'red';
    state.pendingRestart = { type: 'goalkick', team, x: 0, y: 0 };
    setBanner('GOAL KICK', team === 'blue' ? 'Blues ball' : 'Comets ball', '#e2e8f0');
  }
  sound.whistle(false);
  state.phase = 'throwin';
  state.phaseT = 1.3;
}

function applyRestart() {
  const r = state.pendingRestart;
  state.pendingRestart = null;
  state.banner = null;
  if (!r) { state.phase = 'play'; return; }
  if (r.type === 'throwin') {
    const taker = nearestPlayer(state.players, r.x, r.y, r.team).player;
    taker.x = r.x; taker.y = r.y;
    taker.hasBall = true;
    state.ball.x = r.x; state.ball.y = r.y;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
    state.ball.lastTouch = r.team;
    if (r.team === 'blue') state.controlled = taker;
    else switchToNearestBlue();
  } else {
    const gk = state.players.find((p) => p.team === r.team && p.role === 'GK');
    gk.hasBall = true;
    state.ball.x = gk.x; state.ball.y = gk.y;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
    state.ball.lastTouch = r.team;
    if (r.team === 'blue') state.controlled = state.players.find((p) => p.team === 'blue' && p.num === 2);
    else switchToNearestBlue();
  }
  state.phase = 'play';
}

function updatePlay(dt) {
  state.clock -= dt;
  const diff = DIFFICULTY[state.difficulty];
  const carrier = state.players.find((p) => p.hasBall);

  // Controlled player (human), unless demo mode drives everyone.
  if (state.controlled && !state.demo) {
    const ax = input.axis();
    movePlayer(state.controlled, ax.x, ax.y, input.sprint, dt);
    if (input.consumeClick()) doShoot();
    if (input.wasPressed(' ')) doPass();
    if (input.wasPressed('x')) doTackle();
  }

  // AI for everyone else (and for the Blues too in demo mode).
  for (const p of state.players) {
    if (p === state.controlled && !state.demo) continue;
    updateAiPlayer(p, state.players, state.ball, diff, rng, dt, state.stats);
  }

  // Ball follows its carrier; otherwise it is loose and can be picked up.
  const nowCarrier = state.players.find((p) => p.hasBall);
  if (nowCarrier) {
    state.ball.x = nowCarrier.x + Math.cos(nowCarrier.dir) * 20;
    state.ball.y = nowCarrier.y + Math.sin(nowCarrier.dir) * 20;
    state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0;
  } else {
    const result = stepBall(state.ball, dt);
    if (result === 'left' || result === 'right') { onGoal(result); return; }
    if (result && result.startsWith('out')) { onOut(result); return; }
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    if (state.ball.z < 25 && speed < 320) {
      const { player, dist: d } = nearestPlayer(state.players, state.ball.x, state.ball.y);
      if (player && d < 24) {
        player.hasBall = true;
        state.ball.lastTouch = player.team;
        if (player.team === 'blue' && !state.demo) state.controlled = player;
        if (player.team === 'red' && !state.demo) switchToNearestBlue();
      }
    }
  }

  // Halftime, then full time.
  if (!state.halfWhistled && state.half === 1 && state.clock <= HALF_SECONDS) {
    state.halfWhistled = true;
    state.half = 2;
    setBanner('HALF TIME', `Blues ${state.score.blue} — ${state.score.red} Comets`, '#e2e8f0');
    sound.whistle(true);
    state.phase = 'halftime';
    state.phaseT = 3;
    return;
  }
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    sound.whistle(true);
    if (state.score.blue > state.score.red) sound.cheer(true);
    return;
  }
  void carrier;
}

function update(dt) {
  state.time += dt;
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.22);
  if (state.banner) state.bannerT += dt;
  for (const c of state.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += dt * 3; c.life -= dt; }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 720);

  // Global keys.
  if (input.wasPressed('m')) sound.toggleMute();
  if (input.wasPressed('r') && state.phase !== 'menu') { resetMatch(); input.endFrame(); return; }
  if (input.wasPressed('1') || input.wasPressed('2') || input.wasPressed('3')) {
    state.difficulty = DIFFICULTY_ORDER[Number(input.wasPressed('1') ? 0 : input.wasPressed('2') ? 1 : 2)];
    state.difficultyLabel = DIFFICULTY[state.difficulty].label;
  }

  switch (state.phase) {
    case 'menu':
      if (input.wasPressed('Enter') || input.consumeClick()) { sound.unlock(); sound.whistle(false); resetMatch(); }
      break;
    case 'play':
      if (input.wasPressed('p')) { state.phase = 'paused'; break; }
      updatePlay(dt);
      break;
    case 'goal':
      state.phaseT -= dt;
      if (state.phaseT <= 0) { state.banner = null; kickoff(); }
      break;
    case 'throwin':
      state.phaseT -= dt;
      if (state.phaseT <= 0) applyRestart();
      break;
    case 'halftime':
      state.phaseT -= dt;
      if (state.phaseT <= 0) { state.banner = null; kickoff(); }
      break;
    case 'paused':
      if (input.wasPressed('p')) state.phase = 'play';
      break;
    case 'fulltime':
      if (input.wasPressed('Enter') || input.consumeClick()) resetMatch();
      break;
  }
  input.endFrame();
  if (statusEl) {
    statusEl.textContent = `Nara Blues ${state.score.blue}, Crimson Comets ${state.score.red}, ${Math.ceil(state.clock)} seconds left, ${state.phase}`;
  }
}

// Headless playtest: run N full matches with both teams AI-driven.
function runSim(count) {
  const results = [];
  const savedDemo = state.demo;
  state.demo = true;
  for (let i = 0; i < count; i++) {
    resetMatch();
    let steps = 0;
    while (state.phase !== 'fulltime' && steps < 30000) {
      update(1 / 60);
      steps++;
    }
    results.push({
      match: i + 1, score: { ...state.score },
      shotsBlue: state.stats.shotsBlue, shotsRed: state.stats.shotsRed,
      passes: state.stats.passes, tackles: state.stats.tackles, clears: state.stats.clears,
      steps,
    });
  }
  state.demo = savedDemo;
  const totals = results.reduce((a, r) => ({
    goals: a.goals + r.score.blue + r.score.red,
    shots: a.shots + r.shotsBlue + r.shotsRed,
    passes: a.passes + r.passes, tackles: a.tackles + r.tackles,
  }), { goals: 0, shots: 0, passes: 0, tackles: 0 });
  const out = { matches: count, results, totals };
  const el = document.getElementById('simout');
  if (el) el.textContent = JSON.stringify(out);
  document.title = `SIM ${JSON.stringify(totals)}`;
  window.__sim = out;
  return out;
}

// Boot: staged screenshot, simulation, or the menu.
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  state.difficultyLabel = DIFFICULTY[state.difficulty].label;
} else {
  state.players = [...formation('blue'), ...formation('red')];
  state.controlled = state.players.find((p) => p.team === 'blue' && p.num === 10);
}
if (params.has('sim')) {
  const sim = runSim(Number(params.get('sim') || 3));
  state.phase = 'fulltime';
  drawScene(ctx, state);
  void sim;
} else {
  let last = performance.now();
  window.__game = state;
  (function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  })(last);
}
