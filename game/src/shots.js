// shots.js — staged scenes for the entry screenshots. Each shot is a real
// render of the game's own code: the same state machine, just placed at a
// chosen moment (?shot=start|play|goal|end). Nothing here is drawn by hand;
// the render loop draws the staged state exactly as it draws live play.
import { PITCH } from './config.js';
import { makeRng } from './random.js';
import { formation, makeBall } from './physics.js';

function burstConfetti(state, n, rng) {
  const colors = ['#facc15', '#2563eb', '#dc2626', '#ffffff', '#34d399', '#f472b6'];
  for (let i = 0; i < n; i++) {
    state.confetti.push({
      x: 200 + rng() * 880, y: 120 + rng() * 160,
      vx: (rng() - 0.5) * 90, vy: 30 + rng() * 70,
      r: rng() * 6.28, c: colors[(rng() * colors.length) | 0],
    });
  }
}

export function applyShot(state, shot) {
  const rng = makeRng(7);
  state.players = [...formation('blue'), ...formation('red')];
  state.ball = makeBall();
  state.confetti = [];
  state.crowdExcite = 0;
  state.banner = null;
  state.bannerSub = null;
  state.stats = { shotsBlue: 0, shotsRed: 0, passes: 0, tackles: 0, clears: 0 };
  state.score = { blue: 0, red: 0 };

  if (shot === 'play') {
    // Mid-match attack: Blues 1-0 up, ball with the blue forward on the edge
    // of the red box, red defenders closing in, clock at 1:13.
    state.phase = 'play';
    state.clock = 73; state.half = 2;
    state.score = { blue: 1, red: 0 };
    state.stats = { shotsBlue: 5, shotsRed: 3, passes: 14, tackles: 6, clears: 2 };
    const blues = state.players.filter((p) => p.team === 'blue');
    const reds = state.players.filter((p) => p.team === 'red');
    blues[4].x = PITCH.x + PITCH.w - 260; blues[4].y = PITCH.y + PITCH.h / 2 - 30;
    blues[4].hasBall = true;
    state.ball.x = blues[4].x + 20; state.ball.y = blues[4].y;
    blues[3].x = PITCH.x + PITCH.w - 420; blues[3].y = PITCH.y + 120;
    blues[1].x = PITCH.x + 380; blues[1].y = PITCH.y + 120;
    blues[2].x = PITCH.x + 380; blues[2].y = PITCH.y + PITCH.h - 120;
    blues[0].x = PITCH.x + 60; blues[0].y = PITCH.y + PITCH.h / 2;
    reds[1].x = PITCH.x + PITCH.w - 200; reds[1].y = PITCH.y + PITCH.h / 2 - 70;
    reds[2].x = PITCH.x + PITCH.w - 180; reds[2].y = PITCH.y + PITCH.h / 2 + 80;
    reds[3].x = PITCH.x + PITCH.w - 330; reds[3].y = PITCH.y + 160;
    reds[4].x = PITCH.x + PITCH.w - 380; reds[4].y = PITCH.y + PITCH.h - 160;
    reds[0].x = PITCH.x + PITCH.w - 60; reds[0].y = PITCH.y + PITCH.h / 2 - 20;
    state.controlled = blues[4];
    state.mouse.x = PITCH.x + PITCH.w - 40; state.mouse.y = PITCH.y + PITCH.h / 2;
  } else if (shot === 'goal') {
    // Goal moment: ball in the red net, crowd up, confetti falling, GOAL! banner.
    state.phase = 'goal';
    state.phaseT = 2.2;
    state.clock = 84; state.half = 2;
    state.score = { blue: 1, red: 0 };
    state.stats = { shotsBlue: 6, shotsRed: 3, passes: 15, tackles: 6, clears: 2 };
    state.ball.x = PITCH.x + PITCH.w + 8; state.ball.y = PITCH.y + PITCH.h / 2 - 10; state.ball.z = 12;
    state.ball.lastTouch = 'blue';
    const blues = state.players.filter((p) => p.team === 'blue');
    blues[4].x = PITCH.x + PITCH.w - 240; blues[4].y = PITCH.y + PITCH.h / 2 - 60;
    blues[3].x = PITCH.x + PITCH.w - 320; blues[3].y = PITCH.y + PITCH.h / 2 + 40;
    state.controlled = blues[4];
    state.banner = 'GOAL!';
    state.bannerSub = 'Nara Blues score — the crowd is on its feet!';
    state.bannerColor = '#fde047';
    state.bannerT = 1;
    state.crowdExcite = 1;
    burstConfetti(state, 140, rng);
  } else if (shot === 'end') {
    // Full-time screen: Blues win 2-1, stats filled in.
    state.phase = 'fulltime';
    state.clock = 0; state.half = 2;
    state.score = { blue: 2, red: 1 };
    state.stats = { shotsBlue: 11, shotsRed: 8, passes: 34, tackles: 12, clears: 5 };
    state.controlled = state.players.find((p) => p.team === 'blue' && p.num === 10);
  } else {
    // 'start' (and default): kickoff formation, 0-0, clock 2:00, Blues' #10
    // on the ball at the centre spot.
    state.phase = 'play';
    state.clock = 120; state.half = 1;
    const kicker = state.players.find((p) => p.team === 'blue' && p.num === 10);
    kicker.x = PITCH.x + PITCH.w / 2 - 26;
    kicker.y = PITCH.y + PITCH.h / 2;
    kicker.hasBall = true;
    state.ball.x = kicker.x + 20;
    state.ball.y = kicker.y;
    state.ball.lastTouch = 'blue';
    state.controlled = kicker;
    state.mouse.x = PITCH.x + PITCH.w - 100; state.mouse.y = PITCH.y + PITCH.h / 2;
  }
}
