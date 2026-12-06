// World configuration: data only. Rules live in rules.js and are shared by every world.
import { STAGES } from './rules.js';

export const WORLD_IDS = ['garden', 'sky', 'creature'];

// When the Button returns for a habit that is not once a day. Warm and plain, in every world.
const FREQ_CUE = {
  tomorrow: 'Back tomorrow.',
  week: 'A fresh week begins on Sunday.',
  days: (n) => `Back in ${n} ${n === 1 ? 'day' : 'days'}.`,
};

export const WORLDS = {
  garden: {
    id: 'garden',
    label: 'Garden',
    stageNames: STAGES.map((s) => s.name),
    facts: null,
    overlayMs: 2400,
    ariaPeek: 'Your garden',
    naming: {
      title: 'Plant a habit',
      prompt: 'What will you grow?',
      button: 'Plant it',
      error: 'Give your habit a name to plant it.',
    },
    milestoneText: (name) => `Your garden reached ${name}`,
    welcome(s) {
      if (s.pressedToday) {
        return s.nextStage
          ? 'Something is stirring in the garden. Come back to see what grows next.'
          : 'Your tree stands tall. It keeps growing, a little each day.';
      }
      if (s.regressed) return 'Welcome back. Your garden kept your place and is ready to bloom again.';
      if (s.dimmed) return 'Welcome back. Your garden has been resting, one press will brighten it.';
      if (!s.hasPressed) return 'Your seed is waiting. Plant the first day.';
      return s.nextStage ? 'Something is waiting to grow. Ready when you are.' : 'Your tree is waiting for you.';
    },
    returnNote: (regressed) => (regressed
      ? 'Welcome back. Your garden is glowing again and will grow from here.'
      : 'Welcome back. Your garden is bright again.'),
    restCue: { soon: 'Back very soon.', hours: 'Back in a few hours.', night: 'Back with the next sunrise.' },
    freqCue: FREQ_CUE,
  },
  sky: {
    id: 'sky',
    label: 'Night Sky',
    stageNames: ['Faint Stars', 'Constellations', 'Orbit', 'Moonlight', 'Comet', 'Meteor Shower', 'Galaxy'],
    // One real fact per Milestone, in order: days 7, 14, 30, 50, 75, 100.
    facts: [
      'Sunlight takes about 8 minutes and 20 seconds to reach Earth.',
      'A day on Venus is longer than its year: it turns once in about 243 Earth days and circles the Sun in about 225.',
      'The Moon drifts away from Earth by about 3.8 centimeters every year.',
      'A comet\'s tail always points away from the Sun, pushed by sunlight and the solar wind.',
      'Most shooting stars are dust grains no bigger than a grain of sand, burning up roughly 100 kilometers above you.',
      'The Milky Way holds at least 100 billion stars, and the Sun takes about 230 million years to circle its center.',
    ],
    overlayMs: 5600,
    ariaPeek: 'Your night sky',
    naming: {
      title: 'Light up the night sky',
      prompt: 'What will you watch over?',
      button: 'Light it up',
      error: 'Give your habit a name to light the sky.',
    },
    milestoneText: (name) => `Your sky reached ${name}`,
    welcome(s) {
      if (s.pressedToday) {
        return s.nextStage
          ? 'Something is drifting in the sky. Come back to see what appears next.'
          : 'Your galaxy glows. It keeps turning, a little each day.';
      }
      if (s.regressed) return 'Welcome back. The sky kept your place and the stars are ready to shine again.';
      if (s.dimmed) return 'Welcome back. The clouds are drifting, one press will clear them.';
      if (!s.hasPressed) return 'The first star is waiting. Light the first day.';
      return s.nextStage ? 'Something is waiting beyond the dark. Ready when you are.' : 'Your galaxy is waiting for you.';
    },
    returnNote: (regressed) => (regressed
      ? 'Welcome back. The clouds are parting and the stars are shining again.'
      : 'Welcome back. The sky is clear again.'),
    restCue: { soon: 'Back very soon.', hours: 'Back in a few hours.', night: 'Back with the next sunrise.' },
    freqCue: FREQ_CUE,
  },
  creature: {
    id: 'creature',
    label: 'Creature',
    stageNames: ['Egg', 'Hatchling', 'Juvenile', 'Adult', 'Winged', 'Elder Marks', 'Elder'],
    facts: null,
    overlayMs: 3200,
    ariaPeek: 'Your creature',
    naming: {
      title: 'Meet your creature',
      prompt: 'What will you care for together?',
      button: 'Warm the egg',
      error: 'Give your habit a name to warm the egg.',
    },
    milestoneText: (name) => `Your creature reached ${name}`,
    welcome(s) {
      if (s.pressedToday) {
        return s.nextStage
          ? 'Something is stirring in the nook. Come back to see what your creature does next.'
          : 'Your elder is content. It brings a small gift each morning.';
      }
      if (s.regressed) return 'Welcome back. Your creature kept your place and is ready to play again.';
      if (s.dimmed) return 'Welcome back. Your creature is having a cozy nap, one press will wake it.';
      if (!s.hasPressed) return 'The egg is waiting. Warm the first day.';
      return s.nextStage ? 'Something new is waiting in the nook. Ready when you are.' : 'Your elder is waiting for you.';
    },
    returnNote: (regressed) => (regressed
      ? 'Welcome back. Your creature is awake, happy and ready to grow again.'
      : 'Welcome back. Your creature woke up happy to see you.'),
    restCue: { soon: 'Back very soon.', hours: 'Back in a few hours.', night: 'Back with the next sunrise.' },
    freqCue: FREQ_CUE,
  },
};

/** The space fact for a Milestone day, or null (garden, or not a Milestone). */
export function factForMilestone(worldId, day) {
  const w = WORLDS[worldId];
  if (!w || !w.facts) return null;
  const i = STAGES.slice(1).findIndex((s) => s.at === day);
  return i >= 0 ? w.facts[i] : null;
}
