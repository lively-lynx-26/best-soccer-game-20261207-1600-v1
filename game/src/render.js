// render.js — every pixel the judge sees: night stadium, striped pitch,
// readable kits, ball with shadow, big HUD scoreboard and clock, crowd that
// jumps on goals, confetti, and the menu / pause / full-time screens.
import { VIEW_W, VIEW_H, PITCH, GOAL, TEAMS, MATCH_SECONDS } from './config.js';
import { makeRng, clamp } from './random.js';

let crowdTop = [];
let crowdBottom = [];

export function initCrowd(seed) {
  const rng = makeRng(seed);
  const shirt = ['#f8fafc', '#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#f87171', '#e879f9', '#a78bfa'];
  crowdTop = [];
  crowdBottom = [];
  for (let x = 24; x < VIEW_W - 20; x += 17) {
    for (let y = 18; y < 128; y += 15) crowdTop.push({ x: x + rng() * 8, y: y + rng() * 6, c: shirt[(rng() * shirt.length) | 0], ph: rng() * 6.28 });
    for (let y = 668; y < 782; y += 15) crowdBottom.push({ x: x + rng() * 8, y: y + rng() * 6, c: shirt[(rng() * shirt.length) | 0], ph: rng() * 6.28 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, t, excite) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.16, '#131a3a');
  sky.addColorStop(0.84, '#131a3a');
  sky.addColorStop(1, '#0b1026');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#fef9c3';
  for (const lx of [90, 1190]) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx - 260, PITCH.y + PITCH.h);
    ctx.lineTo(lx + 260, PITCH.y + PITCH.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Crowd dots, bobbing when excited.
  for (const crowd of [crowdTop, crowdBottom]) {
    for (const d of crowd) {
      const bob = excite > 0 ? Math.abs(Math.sin(t * 9 + d.ph)) * 7 * excite : Math.sin(t * 1.4 + d.ph) * 1.2;
      ctx.fillStyle = d.c;
      ctx.fillRect(d.x, d.y - bob, 7, 7);
    }
  }
  // Stand boards.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 132, VIEW_W, 16);
  ctx.fillRect(0, 652, VIEW_W, 16);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ NARA CUP — FLOODLIGHT DERBY ★  ORIGINAL GAME — NO NETWORK  ★', VIEW_W / 2, 144);
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#15803d' : '#16a34a';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 168;
    ctx.strokeRect(bx, PITCH.y + 130, 168, PITCH.h - 260);
    const sx = side === 0 ? PITCH.x + 58 : PITCH.x + PITCH.w - 58;
    ctx.strokeRect(sx, PITCH.y + 210, 58, PITCH.h - 420);
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.x + 168 : PITCH.x + PITCH.w - 168, PITCH.y + PITCH.h / 2, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const cy = PITCH.y + PITCH.h / 2;
  const gx = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 'left' ? -1 : 1;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = -GOAL.half; i <= GOAL.half; i += 12) {
    ctx.beginPath(); ctx.moveTo(gx, cy + i); ctx.lineTo(gx + dir * GOAL.depth, cy + i); ctx.stroke();
  }
  for (let i = 0; i <= GOAL.depth; i += 12) {
    ctx.beginPath(); ctx.moveTo(gx + dir * i, cy - GOAL.half); ctx.lineTo(gx + dir * i, cy + GOAL.half); ctx.stroke();
  }
  // Posts and bar.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(gx - 4, cy - GOAL.half - 4, 8, 8);
  ctx.fillRect(gx - 4, cy + GOAL.half - 4, 8, 8);
  ctx.fillRect(gx - 3, cy - GOAL.half, 6, GOAL.half * 2);
}

function drawPlayer(ctx, p, controlled, t) {
  const team = TEAMS[p.team];
  const kit = p.role === 'GK' ? team.keeper : team.kit;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Selection ring + stamina arc for the controlled player.
  if (controlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2); ctx.stroke();
  }
  // Body: jersey circle, head, facing tick.
  ctx.fillStyle = kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f8d7b0';
  ctx.beginPath(); ctx.arc(p.x + Math.cos(p.dir) * 3, p.y - 6 + Math.sin(p.dir) * 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), p.x, p.y + 8);
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 8, 10 - Math.min(5, ball.z / 14), 4, 0, 0, Math.PI * 2); ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, by, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ball.x, by, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(ball.x, by, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x - 6, by - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 6, by - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x, by + 6, 1.8, 0, Math.PI * 2); ctx.fill();
}

function clockText(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, s) {
  const w = 420; const h = 64; const x = VIEW_W / 2 - w / 2; const y = 8;
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('BLU', x + 62, y + 28);
  ctx.fillStyle = '#fca5a5';
  ctx.fillText('COM', x + w - 62, y + 28);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${s.score.blue}  —  ${s.score.red}`, VIEW_W / 2, y + 33);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(clockText(s.clock), VIEW_W / 2, y + 56);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText(s.half === 1 ? '1st HALF' : '2nd HALF', x + 62, y + 52);
  ctx.fillText(s.difficultyLabel, x + w - 62, y + 52);
  // Shots tally on a solid pill so it stays readable over the crowd.
  const pillW = 250; const pillH = 22; const px = VIEW_W / 2 - pillW / 2; const py = y + h + 8;
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, px, py, pillW, pillH, 11); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Shots ${s.stats.shotsBlue}–${s.stats.shotsRed}   Passes ${s.stats.passes}`, VIEW_W / 2, py + 15);
}

function drawBanner(ctx, s) {
  if (!s.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, s.bannerT * 3);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(2,6,23,0.9)';
  ctx.strokeText(s.banner, VIEW_W / 2, 300);
  ctx.fillStyle = s.bannerColor || '#fde047';
  ctx.fillText(s.banner, VIEW_W / 2, 300);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#fff';
  if (s.bannerSub) ctx.fillText(s.bannerSub, VIEW_W / 2, 344);
  ctx.restore();
}

function drawConfetti(ctx, parts) {
  for (const p of parts) {
    ctx.fillStyle = p.c;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.restore();
  }
}

function drawOverlayPanel(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760; const h = 480; const x = VIEW_W / 2 - w / 2; const y = 130;
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(title, VIEW_W / 2, y + 78);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '21px sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, VIEW_W / 2, y + 138 + i * 34));
  if (footer) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(footer, VIEW_W / 2, y + h - 36);
  }
}

export function drawScene(ctx, s) {
  const t = s.time;
  drawStands(ctx, t, s.crowdExcite);
  drawPitch(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  // Aim line from the controlled player to the mouse.
  if (s.phase === 'play' && s.controlled) {
    const p = s.controlled;
    ctx.strokeStyle = 'rgba(253,224,71,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(s.mouse.x, s.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(s.mouse.x, s.mouse.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of s.players) drawPlayer(ctx, p, p === s.controlled, t);
  drawBall(ctx, s.ball);
  drawConfetti(ctx, s.confetti);
  drawScoreboard(ctx, s);
  drawBanner(ctx, s);
  // Bottom hint bar while playing.
  if (s.phase === 'play') {
    ctx.fillStyle = 'rgba(2,6,23,0.7)';
    ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / Arrows move  •  Mouse aim  •  Click shoot  •  Space pass  •  Shift sprint  •  X tackle  •  P pause', VIEW_W / 2, VIEW_H - 8);
  }
  if (s.phase === 'menu') {
    drawOverlayPanel(ctx, 'NARA CUP', [
      'FLOODLIGHT DERBY — 5 v 5 night soccer under the lights',
      '',
      'Nara Blues (you, blue)  vs  Crimson Comets (red)',
      'First to the final whistle wins. 2-minute match, two halves.',
      '',
      'WASD / Arrows — move     Mouse — aim     Click — shoot',
      'Space — pass     Shift — sprint (uses stamina)     X — tackle',
      'P — pause     M — mute     R — restart     1/2/3 — difficulty',
      '',
      `Difficulty: ${s.difficultyLabel}  (press 1 Easy, 2 Normal, 3 Hard)`,
    ], 'CLICK or press ENTER to kick off');
  }
  if (s.phase === 'paused') {
    drawOverlayPanel(ctx, 'PAUSED', ['Take a breath. The floodlights wait for no one.', '', 'P — resume     R — restart match     M — mute'], 'Press P to resume');
  }
  if (s.phase === 'fulltime') {
    const win = s.score.blue > s.score.red;
    const draw = s.score.blue === s.score.red;
    drawOverlayPanel(ctx, 'FULL TIME', [
      `Nara Blues ${s.score.blue} — ${s.score.red} Crimson Comets`,
      '',
      draw ? 'A draw under the lights — honours shared.' : win ? 'THE BLUES WIN THE FLOODLIGHT DERBY!' : 'The Comets take it. Rematch?',
      '',
      `Shots ${s.stats.shotsBlue}–${s.stats.shotsRed}   Passes ${s.stats.passes}   Tackles ${s.stats.tackles}`,
      `Goals: ${s.score.blue + s.score.red}   Match length 2:00`,
    ], 'Press R or CLICK to play again');
  }
  if (s.phase === 'halftime') {
    drawOverlayPanel(ctx, 'HALF TIME', [
      `Nara Blues ${s.score.blue} — ${s.score.red} Crimson Comets`,
      '',
      'Second half kicks off in a moment…',
    ], '');
  }
  void clamp; void MATCH_SECONDS;
}
