// The simulation itself. Nothing in this file knows about drawing or buttons.

import { makeRng } from './rng.js';
import { wrap } from './geometry.js';
import { sense, inputNames } from './sensing.js';
import { createBrain, think, outputNames } from './brain.js';
import { applyContacts, separateBodies } from './contacts.js';
import { applyDeaths, applyBirths, mutate } from './evolution.js';
import { genomeFromPlain } from './genome.js';

// ---------------------------------------------------------------
// Creating the world and its agents
// ---------------------------------------------------------------

export function createWorld(params) {
  const world = {
    params: params,
    rng: makeRng(params.seed),
    time: 0,
    stepCount: 0,
    agents: [],
    food: [],
    nextId: 1,
    history: [],          // population counts over time, for the plot
  };

  for (let n = 0; n < params.initialPredators; n++) addAgent(world, 1);
  for (let n = 0; n < params.initialPrey; n++) addAgent(world, 2);
  for (let n = 0; n < params.initialFood; n++) addFood(world);
  recordHistory(world);
  return world;
}

export function createAgent(world, kind, x, y) {
  const p = world.params;
  return {
    id: world.nextId++,
    kind: kind,                       // 1 = predator, 2 = prey
    alive: true,
    causeOfDeath: null,
    generation: 0,
    children: 0,
    born: world.time,

    // State (not inherited)
    x: x,
    y: y,
    theta: world.rng.uniform() * 2 * Math.PI,   // heading
    speed: 0,
    turnRate: 0,
    stamina: p.initialStamina[kind],

    // Last brain activity, kept so the inspector can show it
    inputs: new Array(inputNames.length).fill(0),
    hidden: new Float64Array(p.hiddenNodes),
    fL: 0.5,
    fR: 0.5,
    speedDrive: 0,

    // Genome (inherited, with mutation)
    genome: newGenome(world, kind),
  };
}

// The genome of an agent created from nothing (not born from a parent):
// a copy of the starting genome for its kind if one is set, otherwise a random brain.
function newGenome(world, kind) {
  const p = world.params;
  const start = p.startGenome && p.startGenome[kind];
  if (start && start.brain && start.brain.nIn === inputNames.length
      && start.brain.nOut === outputNames.length) {   // ignore a genome from an older brain
    const genome = genomeFromPlain(start);
    if (!genome.naturalSpeed) genome.naturalSpeed = p.naturalSpeed;   // genomes saved before natural speed existed
    return genome;
  }
  return {
    radius: p.bodyRadius,
    alpha: p.antennaHalfAngle,
    omegaMax: p.initialOmegaMax,
    naturalSpeed: p.naturalSpeed,
    brain: createBrain(world.rng, inputNames.length, p.hiddenNodes, outputNames.length, p.initialWeightScale),
  };
}

// Add an agent made from nothing (not born from a parent); random position unless x, y are given
export function addAgent(world, kind, x, y) {
  const p = world.params;
  if (x === undefined) x = world.rng.uniform() * p.width;
  if (y === undefined) y = world.rng.uniform() * p.height;
  const agent = createAgent(world, kind, x, y);
  // Optionally a mutant of the reference genome (starting genome or random-agent values)
  if (p.mutateNewAgents) agent.genome = mutate(agent.genome, world);
  world.agents.push(agent);
  return agent;
}

// Add a food droplet; random position unless x, y are given
export function addFood(world, x, y) {
  const p = world.params;
  if (x === undefined) x = world.rng.uniform() * p.width;
  if (y === undefined) y = world.rng.uniform() * p.height;
  world.food.push({ x: x, y: y, born: world.time, eaten: false });
}

function recordHistory(world) {
  let predators = 0;
  let prey = 0;
  for (const agent of world.agents) {
    if (agent.kind === 1) predators++;
    else prey++;
  }
  world.history.push({ time: world.time, predators: predators, prey: prey, food: world.food.length });
  if (world.history.length > world.params.historyLength) world.history.shift();
}

// ---------------------------------------------------------------
// One time step
// ---------------------------------------------------------------

export function step(world) {
  const p = world.params;
  const dt = p.dt;

  // 1. Sense: every agent reads the same snapshot of the world,
  //    so all inputs are computed before anybody moves.
  for (const agent of world.agents) {
    agent.inputs = sense(agent, world);
  }

  // 2. Think: brain outputs fL, fR in (0, 1) and the speed drive a (any number) for each agent.
  for (const agent of world.agents) {
    const result = think(agent.genome.brain, agent.inputs);
    agent.hidden = result.hidden;
    agent.fL = result.outputs[0];
    agent.fR = result.outputs[1];
    agent.speedDrive = result.raw[2];
  }

  // 3. Move (section "Motion", proposed model)
  const decay = Math.exp(-dt / p.speedTau);
  for (const agent of world.agents) {
    agent.turnRate = agent.genome.omegaMax * (agent.fR - agent.fL) / (agent.fR + agent.fL);
    const g = 1 - Math.exp(-10 * agent.stamina);           // tired agents slow down
    // The brain chooses how fast, around the natural speed; energy (speedCost) is the real limit
    const wanted = Math.min(p.speedCap, agent.genome.naturalSpeed * Math.exp(agent.speedDrive));
    const targetSpeed = wanted * g;

    agent.theta = agent.theta + dt * agent.turnRate;
    agent.speed = targetSpeed + (agent.speed - targetSpeed) * decay;
    agent.x = wrap(agent.x + dt * agent.speed * Math.cos(agent.theta), p.width);
    agent.y = wrap(agent.y + dt * agent.speed * Math.sin(agent.theta), p.height);
  }
  if (p.repulsion) separateBodies(world);

  // 4. Contacts: predation, same-kind harm, eating food (section "Interactions")
  applyContacts(world);

  // 5. Energy: basal cost plus costs of speed and turning (section "Energy")
  for (const agent of world.agents) {
    // Moving and turning cost in proportion to the body's mass m = (r / r0)^2 (area; m = 1 at the default size)
    const mass = (agent.genome.radius / p.bodyRadius) ** 2;
    const cost = p.basalCost[agent.kind] + mass * (p.speedCost * agent.speed ** 2 + p.turnCost * agent.turnRate ** 2);
    agent.stamina = Math.max(0, agent.stamina - dt * cost);
  }

  // 6. Death and reproduction, then remove the dead all at once
  applyDeaths(world);
  const newborns = applyBirths(world, createAgent);
  world.agents = world.agents.filter(agent => agent.alive);
  for (const child of newborns) world.agents.push(child);

  // 7. Food: spawn new droplets, remove old ones (section "Food")
  if (world.food.length < p.maxFood && world.rng.eventAtRate(p.foodRate, dt)) addFood(world);
  if (p.foodLifetime > 0) {
    world.food = world.food.filter(drop => world.time - drop.born < p.foodLifetime);
  }

  world.time += dt;
  world.stepCount += 1;
  if (world.stepCount % p.historyEvery === 0) recordHistory(world);
}
