// Contacts between agents, and between prey and food. Section "Interactions" of the doc,
// with the decided rules:
//   - each pair of agents is handled once per step
//   - predation transfers energy at rate beta; the predator keeps a fraction eta
//   - a prey drained to zero by predation is removed at once
//   - same-kind contact costs both agents stamina at rate gamma
//   - optional repulsion: overlapping bodies are pushed apart after the move

import { torusDelta, torusDistance, wrap } from './geometry.js';

// Satiation: add a gain G to an agent's stamina, with diminishing returns near its capacity C.
// Exact rule E -> C - (C - E) * exp(-G / C): a hungry agent gets almost all of G, a full one
// almost nothing, E never exceeds C, and two gains in a row equal one gain of their sum.
function gainStamina(agent, G, params) {
  const C = params.staminaCapacity[agent.kind];
  agent.stamina = C - (C - agent.stamina) * Math.exp(-G / C);
}

export function applyContacts(world) {
  const p = world.params;
  const dt = p.dt;
  const agents = world.agents;

  // Agent-agent contacts: every pair i < j once
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const a = agents[i];
      const b = agents[j];
      if (!a.alive || !b.alive) continue;

      const d = torusDistance(a.x, a.y, b.x, b.y, p);
      if (d >= p.contactFactor * (a.genome.radius + b.genome.radius)) continue;

      if (a.kind === b.kind) {
        // Same kind: both get hurt
        const gamma = p.sameKindHarm[a.kind];
        a.stamina *= Math.exp(-gamma * dt);
        b.stamina *= Math.exp(-gamma * dt);
      } else {
        // Predator meets prey
        const predator = a.kind === 1 ? a : b;
        const prey = a.kind === 1 ? b : a;
        const amount = Math.min(p.predationRate * dt, prey.stamina);
        prey.stamina -= amount;
        gainStamina(predator, p.predationEfficiency * amount, p);
        if (prey.stamina <= 0) {
          prey.alive = false;
          prey.causeOfDeath = 'eaten';
        }
      }
    }
  }

  // Prey eat food droplets that lie under their body
  for (const agent of agents) {
    if (agent.kind !== 2 || !agent.alive) continue;
    for (const drop of world.food) {
      if (drop.eaten) continue;
      if (torusDistance(agent.x, agent.y, drop.x, drop.y, p) < agent.genome.radius) {
        drop.eaten = true;
        gainStamina(agent, p.foodValue, p);
      }
    }
  }
  world.food = world.food.filter(drop => !drop.eaten);
}

// Push overlapping bodies apart, each by half the overlap, along the line between centres.
// Used only when params.repulsion is true.
export function separateBodies(world) {
  const p = world.params;
  const agents = world.agents;
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const a = agents[i];
      const b = agents[j];
      const dx = torusDelta(a.x, b.x, p.width);
      const dy = torusDelta(a.y, b.y, p.height);
      const d = Math.sqrt(dx * dx + dy * dy);
      const overlap = a.genome.radius + b.genome.radius - d;
      if (overlap <= 0 || d === 0) continue;
      const ux = dx / d;
      const uy = dy / d;
      a.x = wrap(a.x - 0.5 * overlap * ux, p.width);
      a.y = wrap(a.y - 0.5 * overlap * uy, p.height);
      b.x = wrap(b.x + 0.5 * overlap * ux, p.width);
      b.y = wrap(b.y + 0.5 * overlap * uy, p.height);
    }
  }
}
