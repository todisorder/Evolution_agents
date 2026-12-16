// Sensing: what each antenna tip feels. Section "Sensing" of the doc, with the decided fixes:
//   - distances are measured on the torus (shortest way, across edges if needed)
//   - signals beyond a cutoff distance are ignored
//   - hitpoints are gone, and every input is rescaled to order 1

import { antennaTips, torusDistance } from './geometry.js';

// Signal felt at distance d from a source of strength amount
function signal(amount, d, params) {
  if (d > params.senseCutoff) return 0;
  return amount * Math.exp(-params.signalDecay * d);
}

// The names of the brain inputs, in order (used by the inspector panel)
export const inputNames = [
  'food L', 'food R',
  'predators L', 'prey L',
  'predators R', 'prey R',
  'radius', 'stamina', 'antenna angle',
];

// Compute the input vector of one agent from the current world (nothing is changed here)
export function sense(agent, world) {
  const p = world.params;
  const tips = antennaTips(agent, p);
  const L = tips.left;
  const R = tips.right;

  let foodL = 0, foodR = 0;
  for (const drop of world.food) {
    foodL += signal(p.foodSignal, torusDistance(L.x, L.y, drop.x, drop.y, p), p);
    foodR += signal(p.foodSignal, torusDistance(R.x, R.y, drop.x, drop.y, p), p);
  }

  // bodies[kind] = [felt at left tip, felt at right tip]
  const bodies = { 1: [0, 0], 2: [0, 0] };
  for (const other of world.agents) {
    if (other === agent) continue;
    bodies[other.kind][0] += signal(p.bodySignal, torusDistance(L.x, L.y, other.x, other.y, p), p);
    bodies[other.kind][1] += signal(p.bodySignal, torusDistance(R.x, R.y, other.x, other.y, p), p);
  }

  return [
    foodL / p.foodSignal,
    foodR / p.foodSignal,
    bodies[1][0] / p.bodySignal,
    bodies[2][0] / p.bodySignal,
    bodies[1][1] / p.bodySignal,
    bodies[2][1] / p.bodySignal,
    agent.genome.radius / p.bodyRadius,
    agent.stamina,
    agent.genome.alpha,
  ];
}
