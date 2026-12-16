// The app: canvas, buttons, keyboard, inspector panel and the animation loop.

import { defaultParams } from './sim/params.js';
import { createWorld, step, addAgent, addFood } from './sim/world.js';
import { inputNames } from './sim/sensing.js';
import { torusDistance } from './sim/geometry.js';
import { draw, drawHistory } from './render.js';
import { buildPanel, refreshPanel, setValue } from './panel.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const plotCtx = document.getElementById('plot').getContext('2d');

const playButton = document.getElementById('play');
const seedInput = document.getElementById('seed');
const speedInput = document.getElementById('speed');
const speedLabel = document.getElementById('speed-label');
const stats = document.getElementById('stats');
const inspector = document.getElementById('inspector');

// The parameters in use. The running world reads this same object,
// so a change in the panel takes effect at once.
const storageKey = 'evolution-creatures-params-v1';
const settings = JSON.parse(JSON.stringify(defaultParams));
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  Object.assign(settings, saved);
} catch (error) {
  // no saved parameters (or storage not available): use the defaults
}

let world;
let running = false;
let selectedId = null;                 // id of the agent shown in the inspector
let mouse = { x: 0, y: 0, inside: false };   // mouse position in world coordinates

function reset() {
  settings.seed = Number(seedInput.value) || 1;
  world = createWorld(settings);
  canvas.width = settings.width;
  canvas.height = settings.height;
  selectedId = null;
  redraw();
}

function findSelected() {
  return world.agents.find(agent => agent.id === selectedId) || null;
}

function redraw() {
  const selected = findSelected();
  draw(ctx, world, selected);
  drawHistory(plotCtx, world);

  let predators = 0;
  let prey = 0;
  let maxGeneration = 0;
  for (const agent of world.agents) {
    if (agent.kind === 1) predators++;
    else prey++;
    maxGeneration = Math.max(maxGeneration, agent.generation);
  }
  stats.textContent =
    `predators ${predators} · prey ${prey} · food ${world.food.length} · ` +
    `highest generation ${maxGeneration} · time ${world.time.toFixed(1)} · step ${world.stepCount}`;

  showInspector(selected);
}

// One row of the inspector: name, number, and a small bar
function row(name, value, barMax) {
  const width = Math.min(100, 100 * Math.abs(value) / barMax);
  return `<div class="row"><span>${name}</span><span class="num">${value.toFixed(3)}</span>` +
         `<span class="bar"><span style="width:${width}%"></span></span></div>`;
}

function showInspector(agent) {
  if (!agent) {
    inspector.innerHTML = '<p class="hint">Click an agent to see what it senses and decides.</p>';
    return;
  }
  const kindName = agent.kind === 1 ? 'predator' : 'prey';
  let html = `<h2>Agent ${agent.id} · ${kindName}</h2>`;
  html += `<div class="hint">generation ${agent.generation} · ${agent.children} children · ` +
          `age ${(world.time - agent.born).toFixed(1)}</div>`;
  html += '<h3>Inputs</h3>';
  for (let i = 0; i < inputNames.length; i++) {
    html += row(inputNames[i], agent.inputs[i], 2);
  }
  html += '<h3>Outputs</h3>';
  html += row('fL (left)', agent.fL, 1);
  html += row('fR (right)', agent.fR, 1);
  html += '<h3>State</h3>';
  html += row('stamina', agent.stamina, 3);
  html += row('speed', agent.speed, world.params.topSpeed);
  html += row('turn rate', agent.turnRate, agent.genome.omegaMax || 1);
  html += '<h3>Genome</h3>';
  html += row('radius', agent.genome.radius, 15);
  html += row('antenna angle', agent.genome.alpha, Math.PI / 2);
  html += row('ω_max', agent.genome.omegaMax, 6);
  inspector.innerHTML = html;
}

function setRunning(value) {
  running = value;
  playButton.textContent = running ? 'Pause' : 'Play';
}

// Animation loop: run k simulation steps, then draw once
function frame() {
  if (running) {
    const k = Number(speedInput.value);
    for (let n = 0; n < k; n++) step(world);
    redraw();
  }
  requestAnimationFrame(frame);
}

// Convert a mouse event to world coordinates
function worldPosition(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * canvas.width / box.width,
    y: (event.clientY - box.top) * canvas.height / box.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = worldPosition(event);
  mouse = { x: pos.x, y: pos.y, inside: true };
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

// Click on the canvas: select the nearest agent within 20 pixels
canvas.addEventListener('click', (event) => {
  const pos = worldPosition(event);
  let best = null;
  let bestDistance = 20;
  for (const agent of world.agents) {
    const d = torusDistance(pos.x, pos.y, agent.x, agent.y, world.params);
    if (d < bestDistance) {
      best = agent;
      bestDistance = d;
    }
  }
  selectedId = best ? best.id : null;
  redraw();
});

// Buttons
playButton.addEventListener('click', () => setRunning(!running));
document.getElementById('step').addEventListener('click', () => { step(world); redraw(); });
document.getElementById('reset').addEventListener('click', () => { setRunning(false); reset(); });
document.getElementById('add-predators').addEventListener('click', () => {
  for (let n = 0; n < 5; n++) addAgent(world, 1);
  redraw();
});
document.getElementById('add-prey').addEventListener('click', () => {
  for (let n = 0; n < 5; n++) addAgent(world, 2);
  redraw();
});
document.getElementById('add-food').addEventListener('click', () => {
  for (let n = 0; n < 200; n++) addFood(world);
  redraw();
});
speedInput.addEventListener('input', () => {
  speedLabel.textContent = speedInput.value;
});

// Keyboard
document.addEventListener('keydown', (event) => {
  if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;
  if (event.code === 'Space') {
    event.preventDefault();
    setRunning(!running);
    return;
  }
  if (!mouse.inside) return;
  if (event.code === 'KeyF') addAgent(world, 1, mouse.x, mouse.y);
  if (event.code === 'KeyG') addAgent(world, 2, mouse.x, mouse.y);
  if (event.code === 'KeyD') addFood(world, mouse.x, mouse.y);
  redraw();
});

// Parameter panel
const panel = document.getElementById('params');
const jsonBox = document.getElementById('params-json');

function saveSettings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch (error) {
    // storage not available: changes last until the page is reloaded
  }
  refreshPanel(panel, settings, defaultParams);
}

buildPanel(panel);
refreshPanel(panel, settings, defaultParams);

panel.addEventListener('change', (event) => {
  const input = event.target;
  if (!input.dataset.key) return;
  if (input.type === 'checkbox') {
    setValue(settings, input.dataset.key, input.checked);
  } else {
    const value = Number(input.value);
    if (input.value === '' || !Number.isFinite(value)) return;
    setValue(settings, input.dataset.key, value);
  }
  saveSettings();
});

document.getElementById('params-defaults').addEventListener('click', () => {
  Object.assign(settings, JSON.parse(JSON.stringify(defaultParams)));
  saveSettings();
});

document.getElementById('params-copy').addEventListener('click', async () => {
  const text = JSON.stringify(settings, null, 2);
  jsonBox.value = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    jsonBox.select();   // copying refused: the text is in the box to copy by hand
  }
});

document.getElementById('params-apply').addEventListener('click', () => {
  try {
    const values = JSON.parse(jsonBox.value);
    Object.assign(settings, values);
    saveSettings();
  } catch (error) {
    jsonBox.value = 'Could not read that as JSON: ' + error.message;
  }
});

reset();
requestAnimationFrame(frame);
