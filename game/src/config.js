// config.js — every tunable number for Nara Cup Floodlight Derby, in one place.
// Canvas is a fixed 1280x800 stage; the pitch sits between two crowd stands.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// Pitch rectangle (playable area) and goal mouths.
export const PITCH = { x: 70, y: 150, w: 1140, h: 500 };
export const GOAL = { half: 62, depth: 26, post: 7, bar: 42 };
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Match: two 60-second halves, 120 seconds total.
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = 60;

// Teams. Blues are the player's team (defend the left goal, attack right);
// Comets are the AI team. Colours are chosen to stay readable on green at
// contact-sheet size: royal blue vs bright red, white ball, yellow keeper kits.
export const TEAMS = {
  blue: { name: 'Nara Blues', short: 'BLU', kit: '#2563eb', trim: '#dbeafe', keeper: '#facc15' },
  red: { name: 'Crimson Comets', short: 'COM', kit: '#dc2626', trim: '#fee2e2', keeper: '#a3e635' },
};

// Player physics: sprint is faster but drains stamina; stamina refills at rest.
export const PLAYER = { radius: 14, walk: 175, sprint: 265, accel: 1400, staminaMax: 100, drain: 34, refill: 16 };
export const BALL = { radius: 9, friction: 0.975, maxSpeed: 900, gravity: 1500 };
export const SHOOT = { minPower: 420, maxPower: 880, rise: 260 };
export const PASS = { power: 460, lead: 0.45 };

// Difficulty tunes the AI team only: reaction time, shot error, sprint use.
export const DIFFICULTY = {
  easy: { label: 'Easy', aiReact: 0.55, aiError: 90, aiSprint: 0.25, keeperSkill: 0.55 },
  normal: { label: 'Normal', aiReact: 0.34, aiError: 55, aiSprint: 0.5, keeperSkill: 0.75 },
  hard: { label: 'Hard', aiReact: 0.2, aiError: 30, aiSprint: 0.8, keeperSkill: 0.92 },
};
export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];
