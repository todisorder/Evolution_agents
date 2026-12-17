// Death, reproduction and mutation. Section "Death, reproduction and mutation" of the doc,
// written with rates per unit time instead of per-step probabilities.

import { wrap } from './geometry.js';

// Starving agents die at a constant rate
export function applyDeaths(world) {
  const p = world.params;
  for (const agent of world.agents) {
    if (!agent.alive) continue;
    if (agent.stamina < p.starvationLevel && world.rng.eventAtRate(p.starvationDeathRate, p.dt)) {
      agent.alive = false;
      agent.causeOfDeath = 'starved';
    }
  }
}

// Each living agent reproduces at a rate that grows with its stamina.
// Returns the list of newborns (added to the world by the caller).
export function applyBirths(world, createAgent) {
  const p = world.params;
  const newborns = [];
  for (const parent of world.agents) {
    if (!parent.alive) continue;
    if (world.agents.length + newborns.length >= p.maxAgents) break;

    const rate = p.birthRate * (1 - Math.exp(-3 * parent.stamina));
    if (!world.rng.eventAtRate(rate, p.dt)) continue;

    const x = wrap(parent.x + p.birthSpread * (world.rng.uniform() - 0.5), p.width);
    const y = wrap(parent.y + p.birthSpread * (world.rng.uniform() - 0.5), p.height);
    const child = createAgent(world, parent.kind, x, y);
    child.genome = mutate(parent.genome, world);
    child.generation = parent.generation + 1;

    parent.stamina *= 1 - p.birthCost;
    parent.children += 1;
    newborns.push(child);
  }
  return newborns;
}

// A mutated copy of a genome. Each value changes with probability mutationChance.
export function mutate(genome, world) {
  const p = world.params;
  const rng = world.rng;

  // Multiplicative change for positive traits: q -> q * (1 + size * N)
  function scaled(q, low, high) {
    if (!rng.chance(p.mutationChance)) return q;
    const changed = q * (1 + p.traitMutationSize * rng.normal());
    return Math.min(high, Math.max(low, changed));
  }

  // Additive change for weights and biases: q -> q + size * N
  function mutateArray(array) {
    const copy = new Float64Array(array);
    for (let n = 0; n < copy.length; n++) {
      if (rng.chance(p.mutationChance)) copy[n] += p.weightMutationSize * rng.normal();
    }
    return copy;
  }

  const brain = genome.brain;
  return {
    radius: scaled(genome.radius, 1, 30),
    alpha: scaled(genome.alpha, 0.05, Math.PI / 2),
    omegaMax: scaled(genome.omegaMax, 0, 30),
    naturalSpeed: scaled(genome.naturalSpeed, 0.5, 200),
    brain: {
      nIn: brain.nIn,
      nHidden: brain.nHidden,
      nOut: brain.nOut,
      w1: mutateArray(brain.w1),
      b1: mutateArray(brain.b1),
      w2: mutateArray(brain.w2),
      b2: mutateArray(brain.b2),
    },
  };
}
