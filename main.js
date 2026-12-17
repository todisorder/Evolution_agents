// The app: canvas, buttons, keyboard, inspector, parameter panel and the animation loop.

import { defaultParams } from './sim/params.js';
import { createWorld, step, addAgent, addFood } from './sim/world.js';
import { inputNames } from './sim/sensing.js';
import { outputNames } from './sim/brain.js';
import { torusDistance } from './sim/geometry.js';
import { genomeToPlain } from './sim/genome.js';
import { draw, drawHistory } from './render.js';
import { buildPanel, refreshPanel, setValue, panelLayout } from './panel.js';
import { makeLibraryEntry, libraryFileName, incompatibility, loadLibrary, downloadText } from './library.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const plot = document.getElementById('plot');
const plotCtx = plot.getContext('2d');
const stage = document.getElementById('stage');

const playButton = document.getElementById('play');
const seedInput = document.getElementById('seed');
const speedInput = document.getElementById('speed');
const speedLabel = document.getElementById('speed-label');
const stats = document.getElementById('stats');
const inspector = document.getElementById('inspector');
const useGenomeButton = document.getElementById('use-genome');
const copyGenomeButton = document.getElementById('copy-genome');
const startGenomesBox = document.getElementById('start-genomes');
const genomeBox = document.getElementById('genome-json');
const saveGenomeButton = document.getElementById('save-genome');

const kindNames = { 1: 'predator', 2: 'prey' };

// ---------------------------------------------------------------
// Parameters. The world keeps its own copy, made at Reset;
// saveSettings passes later changes on to it, except reset-only ones.
// ---------------------------------------------------------------

let world = null;
const storageKey = 'evolution-creatures-params-v1';
const settings = JSON.parse(JSON.stringify(defaultParams));
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  Object.assign(settings, saved);
} catch (error) {
  // no saved parameters (or storage not available): use the defaults
}

// Parameters that only take effect on Reset (world size, initial counts, ...)
const resetOnlyKeys = new Set(['seed']);
for (const section of panelLayout) {
  for (const item of section.items) {
    if (item.when === 'reset') resetOnlyKeys.add(item.key);
  }
}

// Store the settings, and pass every change that is not reset-only to the running world
function saveSettings() {
  if (world) {
    for (const key of Object.keys(settings)) {
      if (!resetOnlyKeys.has(key)) world.params[key] = settings[key];
    }
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch (error) {
    // storage not available: changes last until the page is reloaded
  }
  refreshPanel(panel, settings, defaultParams);
  showStartGenomes();
}

// ---------------------------------------------------------------
// World, layout and drawing
// ---------------------------------------------------------------

let running = false;
let selectedAgent = null;   // the agent shown in the inspector; kept after it dies, so its genome can still be saved
let mouse = { x: 0, y: 0, inside: false };   // mouse position in world coordinates
let plotSize = { w: 600, h: 110 };

function reset() {
  // A fresh seed each time, unless the box is unticked (then the seed in the box is reused)
  if (document.getElementById('new-seed').checked) {
    seedInput.value = 1 + Math.floor(Math.random() * 999999);
  }
  settings.seed = Number(seedInput.value) || 1;
  world = createWorld({ ...settings });   // the world gets its own copy of the settings
  selectedAgent = null;
  layout();
}

// Size the canvases to fit the screen, drawing at the screen's real pixel density
// so lines and circles stay sharp.
function layout() {
  const p = world.params;
  const dpr = window.devicePixelRatio || 1;
  const plotHeight = 110;
  const availableWidth = stage.clientWidth;
  const wide = window.innerWidth >= 900;
  const availableHeight = wide ? window.innerHeight - 24 - plotHeight - 40 : Infinity;
  const scale = Math.min(availableWidth / p.width, availableHeight / p.height);
  const cssWidth = Math.floor(p.width * scale);
  const cssHeight = Math.floor(p.height * scale);

  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  // From now on the arena is drawn in world coordinates
  ctx.setTransform(canvas.width / p.width, 0, 0, canvas.height / p.height, 0, 0);

  plot.style.width = cssWidth + 'px';
  plot.style.height = plotHeight + 'px';
  plot.width = Math.round(cssWidth * dpr);
  plot.height = Math.round(plotHeight * dpr);
  plotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  plotSize = { w: cssWidth, h: plotHeight };

  redraw();
}

function findSelected() {
  return selectedAgent;
}

function redraw() {
  const selected = findSelected();
  draw(ctx, world, selected && selected.alive ? selected : null);   // no ring for a dead agent
  drawHistory(plotCtx, world, plotSize.w, plotSize.h);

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
  useGenomeButton.disabled = !selected;
  copyGenomeButton.disabled = !selected;
}

// ---------------------------------------------------------------
// Inspector
// ---------------------------------------------------------------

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
  let html = `<div><b>Agent ${agent.id} · ${kindNames[agent.kind]}</b></div>`;
  if (agent.alive) {
    html += `<div class="hint">generation ${agent.generation} · ${agent.children} children · ` +
            `age ${(world.time - agent.born).toFixed(1)}</div>`;
  } else {
    html += `<div class="hint">generation ${agent.generation} · ${agent.children} children · ` +
            `<b>died (${agent.causeOfDeath})</b>: last values shown; its genome can still be saved</div>`;
  }
  html += '<h3>Inputs</h3>';
  for (let i = 0; i < inputNames.length; i++) {
    html += row(inputNames[i], agent.inputs[i], 2);
  }
  html += '<h3>Outputs</h3>';
  html += row(outputNames[0], agent.fL, 1);
  html += row(outputNames[1], agent.fR, 1);
  html += row(outputNames[2], agent.speedDrive, 3);
  html += '<h3>State</h3>';
  html += row('stamina', agent.stamina, 3);
  html += row('speed', agent.speed, 2 * agent.genome.naturalSpeed);
  html += row('turn rate', agent.turnRate, agent.genome.omegaMax || 1);
  html += '<h3>Genome</h3>';
  html += row('radius', agent.genome.radius, 15);
  html += row('antenna angle', agent.genome.alpha, Math.PI / 2);
  html += row('ω_max', agent.genome.omegaMax, 6);
  html += row('natural speed', agent.genome.naturalSpeed, 40);
  inspector.innerHTML = html;
}

// ---------------------------------------------------------------
// Starting genomes
// ---------------------------------------------------------------

function selectedGenomePlain() {
  const agent = findSelected();
  if (!agent) return null;
  const plain = genomeToPlain(agent.genome, agent.kind);
  plain.source = `agent ${agent.id}, generation ${agent.generation}`;
  return plain;
}

function showStartGenomes() {
  let html = '';
  for (const kind of [1, 2]) {
    const genome = settings.startGenome[kind];
    const text = genome ? `from ${genome.source || 'a pasted genome'}` : 'random';
    html += `<div class="controls"><span><b>${kindNames[kind]}:</b> ${text}</span>`;
    if (genome) html += `<button class="small" data-clear="${kind}">Clear</button>`;
    html += '</div>';
  }
  startGenomesBox.innerHTML = html;
}

startGenomesBox.addEventListener('click', (event) => {
  const kind = event.target.dataset.clear;
  if (!kind) return;
  settings.startGenome[kind] = null;
  saveSettings();
});

useGenomeButton.addEventListener('click', () => {
  const plain = selectedGenomePlain();
  if (!plain) return;
  settings.startGenome[plain.kind] = plain;
  saveSettings();
});

copyGenomeButton.addEventListener('click', async () => {
  const plain = selectedGenomePlain();
  if (!plain) return;
  const text = JSON.stringify(plain);
  genomeBox.value = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    genomeBox.select();   // copying refused: the text is in the box to copy by hand
  }
});

// Make a plain genome the starting genome of its kind, after checking it fits the current brain.
// Returns null on success, or the reason it could not be used.
function setStartGenome(plain, source) {
  if (!plain || (plain.kind !== 1 && plain.kind !== 2)) return 'it does not say whether it is a predator or prey';
  const problem = incompatibility(plain, inputNames.length, outputNames.length);
  if (problem) return problem;
  settings.startGenome[plain.kind] = { ...plain, source: source };
  saveSettings();
  return null;
}

document.getElementById('paste-genome').addEventListener('click', () => {
  try {
    const pasted = JSON.parse(genomeBox.value);
    // Either a copied genome, or a whole library file
    const problem = pasted.genome
      ? setStartGenome(pasted.genome, 'library: ' + (pasted.name || 'pasted file'))
      : setStartGenome(pasted, pasted.source || 'a pasted genome');
    if (problem) genomeBox.value = 'Could not use that: ' + problem;
  } catch (error) {
    genomeBox.value = 'Could not use that: ' + error.message;
  }
});

// ---------------------------------------------------------------
// Genome library (files in the genomes/ folder)
// ---------------------------------------------------------------

const libraryList = document.getElementById('library-list');
const libraryInfo = document.getElementById('library-info');
const libraryLoad = document.getElementById('library-load');
const libraryMessage = document.getElementById('library-message');
let libraryEntries = [];

function entryLabel(item) {
  const e = item.entry;
  const kind = kindNames[e.genome.kind] || '?';
  const fits = incompatibility(e.genome, inputNames.length, outputNames.length) ? ' (does not fit current brain)' : '';
  return `${e.name || item.file} · ${kind} · gen ${e.generation}${fits}`;
}

async function refreshLibrary() {
  libraryEntries = await loadLibrary();
  if (libraryEntries.length === 0) {
    libraryList.innerHTML = '<option>(no saved genomes yet)</option>';
  } else {
    libraryList.innerHTML = '';
    libraryEntries.forEach((item, i) => {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = entryLabel(item);
      libraryList.appendChild(option);
    });
  }
  showLibraryInfo();
}

function showLibraryInfo() {
  const item = libraryEntries[Number(libraryList.value)];
  libraryLoad.disabled = !item;
  if (!item) {
    libraryInfo.textContent = '';
    return;
  }
  const e = item.entry;
  const date = e.savedAt ? e.savedAt.slice(0, 10) : 'unknown date';
  libraryInfo.textContent = `${item.file}, saved ${date}` + (e.note ? ` — ${e.note}` : '');
}

libraryList.addEventListener('change', showLibraryInfo);
document.getElementById('library-refresh').addEventListener('click', refreshLibrary);

libraryLoad.addEventListener('click', () => {
  const item = libraryEntries[Number(libraryList.value)];
  if (!item) return;
  const problem = setStartGenome(item.entry.genome, 'library: ' + (item.entry.name || item.file));
  libraryMessage.textContent = problem
    ? 'Could not use it: ' + problem
    : `Starting genome for ${kindNames[item.entry.genome.kind]} set. Press Reset to start a population from it.`;
});

// Save to library: the selected agent (alive or dead), or, with none selected, the genome in the paste box
saveGenomeButton.addEventListener('click', () => {
  const name = document.getElementById('save-name').value.trim();
  const note = document.getElementById('save-note').value.trim();
  let entry;
  const agent = findSelected();
  if (agent) {
    entry = makeLibraryEntry(agent, genomeToPlain(agent.genome, agent.kind), settings, name, note);
  } else {
    let pasted;
    try {
      pasted = JSON.parse(genomeBox.value);
    } catch (error) {
      libraryMessage.textContent = 'Nothing to save: select an agent, or paste a copied genome into the box below.';
      return;
    }
    const plain = pasted.genome || pasted;   // a whole library file, or a copied genome
    const problem = incompatibility(plain, inputNames.length, outputNames.length);
    if (problem) {
      libraryMessage.textContent = 'Could not save it: ' + problem;
      return;
    }
    // A copied genome remembers its origin as "agent 3410, generation 57"
    const origin = (plain.source || '').match(/agent (\d+), generation (\d+)/);
    const pseudoAgent = {
      id: origin ? Number(origin[1]) : (pasted.agentId || 0),
      generation: origin ? Number(origin[2]) : (pasted.generation || 0),
    };
    // keep the parameters it was saved under, if the pasted text is a library file
    entry = makeLibraryEntry(pseudoAgent, plain, pasted.params || settings, name || pasted.name || '', note || pasted.note || '');
  }
  const fileName = libraryFileName(entry);
  const text = JSON.stringify(entry, null, 2);
  genomeBox.value = text;
  try {
    downloadText(fileName, text);
  } catch (error) {
    // downloads blocked: the text is in the paste box
  }
  libraryMessage.textContent =
    `Saving ${fileName}: move the downloaded file into the genomes folder and commit it. ` +
    'If no download appeared (the claude.ai page blocks them), the same text is in the paste box below: save it under that name.';
});

// ---------------------------------------------------------------
// Running
// ---------------------------------------------------------------

function setRunning(value) {
  running = value;
  playButton.textContent = running ? 'Pause' : 'Play';
}

function setSpeed(value) {
  const v = Math.max(1, Math.min(Number(speedInput.max), value));
  speedInput.value = v;
  speedLabel.textContent = v;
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

// ---------------------------------------------------------------
// Mouse, buttons and keys
// ---------------------------------------------------------------

// Convert a mouse event to world coordinates
function worldPosition(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * world.params.width / box.width,
    y: (event.clientY - box.top) * world.params.height / box.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = worldPosition(event);
  mouse = { x: pos.x, y: pos.y, inside: true };
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

// Click on the canvas: select the nearest agent within 20 world pixels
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
  selectedAgent = best;
  redraw();
});

playButton.addEventListener('click', () => setRunning(!running));
document.getElementById('step').addEventListener('click', () => { step(world); redraw(); });
document.getElementById('reset').addEventListener('click', () => { setRunning(false); reset(); });
document.getElementById('slower').addEventListener('click', () => setSpeed(Number(speedInput.value) - 1));
document.getElementById('faster').addEventListener('click', () => setSpeed(Number(speedInput.value) + 1));
speedInput.addEventListener('input', () => setSpeed(Number(speedInput.value)));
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

document.addEventListener('keydown', (event) => {
  if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;
  if (event.code === 'Space') {
    event.preventDefault();
    setRunning(!running);
    return;
  }
  if (event.key === '>' || event.key === '.') setSpeed(Number(speedInput.value) + 1);
  if (event.key === '<' || event.key === ',') setSpeed(Number(speedInput.value) - 1);
  if (!mouse.inside) return;
  if (event.code === 'KeyF') addAgent(world, 1, mouse.x, mouse.y);
  if (event.code === 'KeyG') addAgent(world, 2, mouse.x, mouse.y);
  if (event.code === 'KeyD') addFood(world, mouse.x, mouse.y);
  redraw();
});

window.addEventListener('resize', layout);

// ---------------------------------------------------------------
// Parameter panel
// ---------------------------------------------------------------

const panel = document.getElementById('params');
const jsonBox = document.getElementById('params-json');

buildPanel(panel);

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
  const keepGenomes = settings.startGenome;   // starting genomes have their own Clear buttons
  Object.assign(settings, JSON.parse(JSON.stringify(defaultParams)));
  settings.startGenome = keepGenomes;
  saveSettings();
});

document.getElementById('params-copy').addEventListener('click', async () => {
  const text = JSON.stringify(settings, null, 2);
  jsonBox.value = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    jsonBox.select();
  }
});

document.getElementById('params-apply').addEventListener('click', () => {
  try {
    Object.assign(settings, JSON.parse(jsonBox.value));
    saveSettings();
  } catch (error) {
    jsonBox.value = 'Could not read that as JSON: ' + error.message;
  }
});

// ---------------------------------------------------------------
// Start
// ---------------------------------------------------------------

saveSettings();
reset();
refreshLibrary();
requestAnimationFrame(frame);
