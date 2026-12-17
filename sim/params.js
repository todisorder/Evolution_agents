// All model parameters in one place.
// Units: lengths in pixels, time in simulation time units, rates per unit time.
// docs/model.org gives the formula where each parameter enters; search it for the parameter name.

export const defaultParams = {
  seed: 1,

  // World
  width: 1000,
  height: 600,
  dt: 0.1,               // time step
  initialPredators: 0,    // prey first; add predators later with the button
  initialPrey: 30,
  initialFood: 1500,

  // Body and antennae (genome starting values)
  bodyRadius: 5,
  antennaLength: 15,
  antennaHalfAngle: 2 * Math.PI / 13,

  // Sensing (section "Sensing")
  foodSignal: 100,       // strength of a food droplet's signal at distance 0
  bodySignal: 400,       // strength of another agent's signal at distance 0
  signalDecay: 0.1,      // signals fall off as exp(-signalDecay * distance)
  senseCutoff: 60,       // ignore anything farther than this (signal below 0.3%)

  // Brain (section "Brain")
  hiddenNodes: 20,
  initialWeightScale: 0.3,   // initial weights and biases are 0.3 * N(0,1)

  // Motion (section "Motion", proposed model)
  naturalSpeed: 20,      // natural (cruising) speed of random agents; heritable
  speedCap: 200,         // safety limit only, so a mutant cannot cross the world in one step
  speedTau: 0.5,         // tau_s, speed inertia
  initialOmegaMax: 3,    // maximum turning rate, heritable
  repulsion: false,      // push overlapping bodies apart after each move

  // Energy (section "Energy"): dE/dt = -(basalCost[kind] + speedCost*s^2 + turnCost*turnRate^2)
  initialStamina: { 1: 0.5, 2: 1.0 },
  staminaCapacity: { 1: 5, 2: 5 },   // satiation: gains saturate as stamina approaches this
  basalCost: { 1: 0.3, 2: 0.3 },   // per kind
  speedCost: 0.0015,     // at cruising speed ~12 this adds ~0.22, so basal + speed ~ the old 0.5
  turnCost: 0.002,       // small: even a full-rate turn costs ~10x less than moving

  // Interactions (section "Interactions")
  contactFactor: 0.5,           // contact when distance < contactFactor * (r_i + r_j)
  predationRate: 30,            // beta: stamina drained from prey per unit time of contact
  predationEfficiency: 0.8,     // eta: fraction of it the predator keeps
  sameKindHarm: { 1: 12.0, 2: 2.2 },   // gamma: E -> E * exp(-gamma * dt) while in contact
  foodValue: 2,                 // stamina gained per droplet

  // Death and reproduction (section "Death, reproduction and mutation")
  starvationLevel: 0.01,        // below this stamina an agent may die...
  starvationDeathRate: 2.2,     // ...at this rate
  birthRate: 0.025,             // maximum birth rate, reached at high stamina
  birthCost: 0.01,              // fraction of stamina the parent loses per birth
  birthSpread: 50,              // newborn placed within +-25 px of the parent
  maxAgents: 600,               // births stop above this population

  // Mutation
  mutationChance: 1 / 3,        // each value mutates with this probability
  traitMutationSize: 0.2,       // radius, antenna angle, omegaMax, naturalSpeed: q -> q * (1 + 0.2 N)
  weightMutationSize: 0.06,     // weights and biases: q -> q + 0.06 N

  // Food (section "Food")
  foodRate: 6.5,         // droplets per unit time
  foodRadius: 3,
  foodLifetime: 0,       // droplets disappear after this much simulation time; 0 = never (as in the old program)
  maxFood: 3000,         // no new droplets above this number

  // Starting genomes for agents created from nothing, per kind (null = random).
  // Set from the inspector ("Use as starting genome") or by pasting a saved genome.
  startGenome: { 1: null, 2: null },
  mutateNewAgents: false,   // agents made from nothing are mutants of that genome (same mutation as at birth)

  // Population history for the plot
  historyEvery: 10,      // record every this many steps
  historyLength: 2000,   // keep this many records
};
