// The parameter panel: one number box per parameter, grouped.
//
// "when" says when a change takes effect:
//   live  - immediately, in the running world
//   new   - for agents created from now on (genesis values)
//   reset - only after pressing Reset
//
// A key like 'basalCost.1' means params.basalCost[1].

export const panelLayout = [
  { group: 'Start', items: [
    { key: 'initialPredators', label: 'predators', step: 1, when: 'reset' },
    { key: 'initialPrey', label: 'prey', step: 1, when: 'reset' },
    { key: 'initialFood', label: 'food droplets', step: 100, when: 'reset' },
    { key: 'width', label: 'world width', step: 50, when: 'reset' },
    { key: 'height', label: 'world height', step: 50, when: 'reset' },
    { key: 'initialStamina.1', label: 'starting stamina, predator', step: 0.1, when: 'new' },
    { key: 'initialStamina.2', label: 'starting stamina, prey', step: 0.1, when: 'new' },
    { key: 'mutateNewAgents', label: 'agents made from nothing are mutants', type: 'checkbox', when: 'new' },
  ]},
  { group: 'Food', items: [
    { key: 'foodRate', label: 'spawn rate', step: 0.5, when: 'live' },
    { key: 'foodValue', label: 'stamina per droplet', step: 0.1, when: 'live' },
    { key: 'foodLifetime', label: 'lifetime (0 = never)', step: 10, when: 'live' },
    { key: 'maxFood', label: 'maximum droplets', step: 100, when: 'live' },
  ]},
  { group: 'Motion', items: [
    { key: 'speedTau', label: 'speed inertia τ_s', step: 0.1, when: 'live' },
    { key: 'speedCap', label: 'safety speed limit', step: 10, when: 'live' },
    { key: 'dt', label: 'time step Δt', step: 0.01, when: 'live' },
    { key: 'repulsion', label: 'repulsion', type: 'checkbox', when: 'live' },
  ]},
  { group: 'Energy', items: [
    { key: 'basalCost.1', label: 'basal cost, predator', step: 0.05, when: 'live' },
    { key: 'basalCost.2', label: 'basal cost, prey', step: 0.05, when: 'live' },
    { key: 'speedCost', label: 'speed cost c₁', step: 0.0001, when: 'live' },
    { key: 'turnCost', label: 'turning cost c₂', step: 0.001, when: 'live' },
    { key: 'staminaCapacity.1', label: 'capacity C, predator', step: 0.5, when: 'live' },
    { key: 'staminaCapacity.2', label: 'capacity C, prey', step: 0.5, when: 'live' },
  ]},
  { group: 'Contacts', items: [
    { key: 'contactFactor', label: 'contact factor κ_c', step: 0.1, when: 'live' },
    { key: 'predationRate', label: 'predation rate β', step: 5, when: 'live' },
    { key: 'predationEfficiency', label: 'efficiency η', step: 0.05, when: 'live' },
    { key: 'sameKindHarm.1', label: 'harm γ, predators', step: 0.5, when: 'live' },
    { key: 'sameKindHarm.2', label: 'harm γ, prey', step: 0.5, when: 'live' },
  ]},
  { group: 'Life cycle', items: [
    { key: 'birthRate', label: 'max birth rate', step: 0.005, when: 'live' },
    { key: 'birthCost', label: 'birth cost (fraction)', step: 0.01, when: 'live' },
    { key: 'birthSpread', label: 'birth spread (px)', step: 5, when: 'live' },
    { key: 'starvationLevel', label: 'starvation level', step: 0.01, when: 'live' },
    { key: 'starvationDeathRate', label: 'starvation death rate', step: 0.1, when: 'live' },
    { key: 'maxAgents', label: 'maximum agents', step: 50, when: 'live' },
  ]},
  { group: 'Mutation', items: [
    { key: 'mutationChance', label: 'chance per value', step: 0.05, when: 'live' },
    { key: 'traitMutationSize', label: 'trait size (×)', step: 0.05, when: 'live' },
    { key: 'weightMutationSize', label: 'weight size (+)', step: 0.01, when: 'live' },
  ]},
  { group: 'Sensing', items: [
    { key: 'senseCutoff', label: 'cutoff distance', step: 5, when: 'live' },
    { key: 'signalDecay', label: 'signal decay', step: 0.01, when: 'live' },
  ]},
  { group: 'Random agents', note: 'How an agent with a random brain is built. Used for agents made from nothing (initial population, +5 buttons, F/G keys) only when that kind has no starting genome.', items: [
    { key: 'bodyRadius', label: 'body radius', step: 0.5, when: 'new' },
    { key: 'antennaHalfAngle', label: 'antenna angle α', step: 0.05, when: 'new' },
    { key: 'initialOmegaMax', label: 'max turning rate ω', step: 0.5, when: 'new' },
    { key: 'naturalSpeed', label: 'natural speed', step: 1, when: 'new' },
    { key: 'initialWeightScale', label: 'initial weight scale', step: 0.05, when: 'new' },
    { key: 'hiddenNodes', label: 'hidden nodes', step: 1, when: 'reset' },
  ]},
];

// Read and write a value by key ('basalCost.1' -> params.basalCost[1])
export function getValue(params, key) {
  const parts = key.split('.');
  return parts.length === 1 ? params[key] : params[parts[0]][parts[1]];
}

export function setValue(params, key, value) {
  const parts = key.split('.');
  if (parts.length === 1) params[key] = value;
  else params[parts[0]][parts[1]] = value;
}

// Build the panel's HTML once. Values are filled in by refreshPanel.
export function buildPanel(container) {
  let html = '';
  for (const section of panelLayout) {
    html += `<fieldset><legend>${section.group}</legend>`;
    if (section.note) html += `<p class="note">${section.note}</p>`;
    for (const item of section.items) {
      const id = 'p-' + item.key.replace('.', '-');
      const tag = item.when === 'live' ? '' : `<span class="when">${item.when === 'new' ? 'new agents' : 'on reset'}</span>`;
      const input = item.type === 'checkbox'
        ? `<input id="${id}" type="checkbox" data-key="${item.key}">`
        : `<input id="${id}" type="number" step="${item.step}" data-key="${item.key}">`;
      html += `<label class="param" for="${id}"><span>${item.label}${tag}</span>${input}</label>`;
    }
    html += '</fieldset>';
  }
  container.innerHTML = html;
}

// Show the values of params in the panel, marking the ones that differ from the defaults
export function refreshPanel(container, params, defaults) {
  for (const input of container.querySelectorAll('input[data-key]')) {
    const key = input.dataset.key;
    const value = getValue(params, key);
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
    input.closest('.param').classList.toggle('changed', value !== getValue(defaults, key));
  }
}
