// physics.js — pure ball and player movement, no DOM, so a headless Node
// simulation can import it and prove the match actually plays.
import { PITCH, GOAL, BALL, PLAYER } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: null };
}

export function makePlayer(team, role, num, x, y) {
  return {
    team, role, num, x, y, vx: 0, vy: 0, dir: team === 'blue' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax, hasBall: false, tackleCd: 0, aiTimer: 0, aiTarget: null,
  };
}

// Kickoff formation: 5v5 — goalkeeper, two defenders, two forwards.
export function formation(team) {
  const left = team === 'blue';
  const gx = left ? PITCH.x + 46 : PITCH.x + PITCH.w - 46;
  const fx = left ? PITCH.x + 300 : PITCH.x + PITCH.w - 300;
  const cx = PITCH.x + PITCH.w / 2 + (left ? -90 : 90);
  return [
    makePlayer(team, 'GK', 1, gx, PITCH.y + PITCH.h / 2),
    makePlayer(team, 'DF', 2, fx, PITCH.y + PITCH.h * 0.28),
    makePlayer(team, 'DF', 3, fx, PITCH.y + PITCH.h * 0.72),
    makePlayer(team, 'FW', 9, cx, PITCH.y + PITCH.h * 0.32),
    makePlayer(team, 'FW', 10, cx, PITCH.y + PITCH.h * 0.68),
  ];
}

export function movePlayer(p, mx, my, sprint, dt) {
  const len = Math.hypot(mx, my);
  const speed = sprint && p.stamina > 1 ? PLAYER.sprint : PLAYER.walk;
  if (len > 0.01) {
    p.dir = Math.atan2(my, mx);
    p.vx += (mx / len) * PLAYER.accel * dt;
    p.vy += (my / len) * PLAYER.accel * dt;
  }
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 30, PITCH.x + PITCH.w + 30);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 30, PITCH.y + PITCH.h + 30);
  p.vx *= 0.86; p.vy *= 0.86;
  if (sprint && len > 0.01 && p.stamina > 0) p.stamina = Math.max(0, p.stamina - PLAYER.drain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.refill * dt);
  if (p.tackleCd > 0) p.tackleCd -= dt;
}

// Ball step: friction, gravity for the rising shot, post bounces, goal check.
// Returns 'left' | 'right' when a goal is scored (which net), 'out-top' |
// 'out-bottom' | 'out-left' | 'out-right' when the ball leaves the pitch.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f; ball.vy *= f;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > BALL.maxSpeed) { ball.vx = (ball.vx / sp) * BALL.maxSpeed; ball.vy = (ball.vy / sp) * BALL.maxSpeed; }

  const cy = PITCH.y + PITCH.h / 2;
  // Goal mouths: ball crossing the line inside the mouth and under the bar.
  // Returns which net it entered; goalScorer() maps net -> scoring team.
  if (ball.x - BALL.radius <= PITCH.x && ball.z < GOAL.bar) {
    if (Math.abs(ball.y - cy) < GOAL.half) return 'left';
    if (Math.abs(ball.y - cy) < GOAL.half + GOAL.post && Math.abs(ball.vx) > 40) { ball.vx = Math.abs(ball.vx) * 0.55; ball.x = PITCH.x + BALL.radius; }
  }
  if (ball.x + BALL.radius >= PITCH.x + PITCH.w && ball.z < GOAL.bar) {
    if (Math.abs(ball.y - cy) < GOAL.half) return 'right';
    if (Math.abs(ball.y - cy) < GOAL.half + GOAL.post && Math.abs(ball.vx) > 40) { ball.vx = -Math.abs(ball.vx) * 0.55; ball.x = PITCH.x + PITCH.w - BALL.radius; }
  }
  if (ball.y - BALL.radius < PITCH.y) return 'out-top';
  if (ball.y + BALL.radius > PITCH.y + PITCH.h) return 'out-bottom';
  if (ball.x - BALL.radius < PITCH.x - GOAL.depth) return 'out-left';
  if (ball.x + BALL.radius > PITCH.x + PITCH.w + GOAL.depth) return 'out-right';
  return null;
}

// Which team defends which goal: blue defends left, red defends right.
// A goal in the left net is scored BY red; in the right net BY blue.
export function goalScorer(side) {
  return side === 'left' ? 'red' : 'blue';
}

export function nearestPlayer(players, x, y, team) {
  let best = null; let bd = Infinity;
  for (const p of players) {
    if (team && p.team !== team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return { player: best, dist: bd };
}

export function kickBall(ball, tx, ty, power, rise, team) {
  const a = Math.atan2(ty - ball.y, tx - ball.x);
  ball.vx = Math.cos(a) * power;
  ball.vy = Math.sin(a) * power;
  ball.vz = rise;
  ball.lastTouch = team;
}
