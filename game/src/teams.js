// teams.js — team AI: pressing, support runs, passing, shooting, goalkeeping.
// Blue is the player's team; red is fully AI. The same brain drives blue
// teammates and the red team, and in demo mode it drives everyone.
import { PITCH, PASS, SHOOT } from './config.js';
import { clamp, dist, angleTo, pickRng } from './random.js';
import { kickBall, nearestPlayer, movePlayer } from './physics.js';

function attackDir(team) { return team === 'blue' ? 1 : -1; }
function ownGoalX(team) { return team === 'blue' ? PITCH.x : PITCH.x + PITCH.w; }
function foeGoalX(team) { return team === 'blue' ? PITCH.x + PITCH.w : PITCH.x; }
function foeGoalY() { return PITCH.y + PITCH.h / 2; }

// Best passing target: furthest forward teammate who is not tightly marked.
export function choosePassTarget(players, from, rng) {
  const dir = attackDir(from.team);
  let best = null; let bestScore = -Infinity;
  for (const t of players) {
    if (t.team !== from.team || t === from) continue;
    const forward = (t.x - from.x) * dir;
    const openness = 260 - Math.min(260, nearestFoe(players, t).dist);
    const score = forward * 1.2 + openness + rng() * 40;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

function nearestFoe(players, p) {
  return nearestPlayer(players, p.x, p.y, p.team === 'blue' ? 'red' : 'blue');
}

function moveToward(p, tx, ty, sprint, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 6) { movePlayer(p, 0, 0, false, dt); return; }
  movePlayer(p, (tx - p.x) / d, (ty - p.y) / d, sprint, dt);
}

// One AI brain tick for a single player. `stats` counts passes/shots/tackles.
export function updateAiPlayer(p, players, ball, diff, rng, dt, stats) {
  p.aiTimer -= dt;
  const dir = attackDir(p.team);
  const foeGoal = { x: foeGoalX(p.team), y: foeGoalY() };
  const myGoal = { x: ownGoalX(p.team), y: foeGoalY() };
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  const myTeamHasBall = ball.lastTouch === p.team && dBall < 220;
  const carrier = players.find((q) => q.hasBall);

  if (p.role === 'GK') {
    // A shot flying at the goal: the keeper dives when it is close enough to
    // reach, with a save chance from the difficulty (close shots are harder).
    const incoming = p.team === 'blue'
      ? ball.vx < -100 && ball.x < PITCH.x + 300
      : ball.vx > 100 && ball.x > PITCH.x + PITCH.w - 300;
    if (incoming && dBall < 190 && ball.z < 30 && Math.abs(ball.y - p.y) < 95) {
      if (p.aiTimer <= 0) {
        p.aiTimer = 0.22;
        if (rng() < diff.keeperSkill * 0.5) {
          kickBall(ball, ball.x + dir * 160, ball.y + (rng() < 0.5 ? -220 : 220), 400, 50, p.team);
          stats.clears++;
          return;
        }
      }
      moveToward(p, ball.x, ball.y, false, dt);
      return;
    }
    // Track the ball along the goal line; rush out only for a close LOOSE ball
    // (a full-power shot at 880 px/s is not stoppable — the keeper guesses).
    const gx = myGoal.x + (p.team === 'blue' ? 26 : -26);
    const ty = clamp(ball.y, PITCH.y + PITCH.h / 2 - 90, PITCH.y + PITCH.h / 2 + 90);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (ball.lastTouch !== p.team && dBall < 130 && ball.z < 30 && ballSpeed < 420) {
      moveToward(p, ball.x, ball.y, false, dt);
      if (dBall < 26) {
        // Clear upfield to the furthest-forward teammate, never at the goal:
        // a full-pitch clearance must not become a cheap goal.
        const mates = players.filter((q) => q.team === p.team && q.role !== 'GK');
        const outlet = mates.reduce((a, b) => ((b.x - p.x) * dir > (a.x - p.x) * dir ? b : a));
        kickBall(ball, outlet.x, outlet.y, 540, 50, p.team);
        stats.clears++;
      }
    } else {
      moveToward(p, gx, ty, false, dt);
    }
    return;
  }

  if (p.hasBall) {
    // Ball carrier: shoot in range, pass when pressed, otherwise drive forward.
    const dGoal = dist(ball.x, ball.y, foeGoal.x, foeGoal.y);
    const foe = nearestFoe(players, p);
    if (p.aiTimer <= 0) {
      p.aiTimer = diff.aiReact;
      if (dGoal < 330 && rng() > 0.25) {
        const err = (rng() - 0.5) * diff.aiError * 2;
        kickBall(ball, foeGoal.x, foeGoal.y + err, SHOOT.maxPower, SHOOT.rise, p.team);
        p.hasBall = false; stats[p.team === 'blue' ? 'shotsBlue' : 'shotsRed']++;
      } else if (foe.dist < 60 && rng() > 0.5) {
        const target = choosePassTarget(players, p, rng);
        if (target) {
          const lead = { x: target.x + target.vx * PASS.lead, y: target.y + target.vy * PASS.lead };
          kickBall(ball, lead.x, lead.y, PASS.power, 0, p.team);
          p.hasBall = false; stats.passes++;
        }
      }
    }
    if (p.hasBall) {
      // Dribble upfield, steering away from the nearest opponent.
      const away = foe.player ? Math.atan2(p.y - foe.player.y, p.x - foe.player.x) : 0;
      const tx = ball.x + dir * 160 + Math.cos(away) * 50;
      const ty = clamp(ball.y + Math.sin(away) * 60, PITCH.y + 40, PITCH.y + PITCH.h - 40);
      moveToward(p, tx, ty, rng() < diff.aiSprint, dt);
    }
    return;
  }

  if (carrier && carrier.team === p.team) {
    // Support run: get open ahead of the carrier, on the far side of the ball.
    const lane = p.role === 'FW' ? 0.55 : 0.25;
    const tx = clamp(carrier.x + dir * 260 * lane, PITCH.x + 50, PITCH.x + PITCH.w - 50);
    const ty = p.num % 2 === 0 ? PITCH.y + PITCH.h * 0.22 : PITCH.y + PITCH.h * 0.78;
    moveToward(p, tx, ty, false, dt);
    return;
  }

  // Defending: the closest outfielder presses the carrier; the other holds a
  // goal-side position between ball and own goal.
  const mates = players.filter((q) => q.team === p.team && q.role !== 'GK');
  const closest = mates.reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
  if (closest === p) {
    moveToward(p, ball.x, ball.y, p.stamina > 25, dt);
    if (dBall < 24 && p.tackleCd <= 0 && carrier && carrier.team !== p.team) {
      p.tackleCd = 0.9;
      if (rng() > 0.35) {
        carrier.hasBall = false;
        kickBall(ball, ball.x + dir * 60, ball.y + (rng() - 0.5) * 120, 240, 0, p.team);
        stats.tackles++;
      }
    }
  } else {
    const tx = ball.x - dir * 130;
    const ty = clamp(ball.y * 0.6 + myGoal.y * 0.4, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    moveToward(p, tx, ty, false, dt);
  }
  void myTeamHasBall; void angleTo;
}
