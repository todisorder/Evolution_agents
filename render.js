// Drawing a world onto a canvas. Reads the world, never changes it.

import { antennaTips } from './sim/geometry.js';

// Colours as [r, g, b]. Each kind goes from pale (newborn) through its full colour (adult)
// to a deep shade (old). Stamina is shown separately, as opacity.
export const palette = {
  background: '#0d1117',
  food: [143, 179, 92],                   // muted green
  kind: {
    1: { young: [255, 214, 165], adult: [255, 140, 66], old: [196, 52, 32] },   // predators: apricot -> amber -> brick
    2: { young: [178, 242, 230], adult: [56, 201, 196], old: [21, 110, 140] },  // prey: mint -> teal -> deep sea
  },
};

// Age (in simulation time) at which the colour is about halfway from young to old
const ageScale = 40;

function mix(a, b, t) {
  return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
}

// Colour of an agent of this kind and age
export function ageColor(kind, age) {
  const c = palette.kind[kind];
  const t = 1 - Math.exp(-age / ageScale);      // 0 at birth, tends to 1 with age
  return t < 0.5 ? mix(c.young, c.adult, 2 * t) : mix(c.adult, c.old, 2 * t - 1);
}

const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

// Population plot: one line per series, each scaled to the plot height
// w, h: size of the plot in screen pixels
export function drawHistory(ctx, world, w, h) {
  const history = world.history;
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, w, h);
  if (history.length < 2) return;

  // Common vertical scale for agents and food/50
  let top = 10;
  for (const record of history) {
    top = Math.max(top, record.predators, record.prey, record.food / 50);
  }
  const n = world.params.historyLength;
  const series = [
    { key: 'food', scale: 1 / 50, color: rgba(palette.food, 0.6) },
    { key: 'prey', scale: 1, color: rgba(palette.kind[2].adult, 1) },
    { key: 'predators', scale: 1, color: rgba(palette.kind[1].adult, 1) },
  ];
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    history.forEach((record, i) => {
      const x = (i / (n - 1)) * w;
      const y = h - 4 - (record[s.key] * s.scale / top) * (h - 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`max ${Math.round(top)}`, 6, 14);
}

export function draw(ctx, world, selected) {
  const p = world.params;

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, p.width, p.height);

  // Food
  ctx.fillStyle = rgba(palette.food, 0.8);
  for (const drop of world.food) {
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, p.foodRadius * 0.8, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Agents
  for (const agent of world.agents) {
    const tips = antennaTips(agent, p);
    const color = ageColor(agent.kind, world.time - agent.born);

    // Antennae: thin lines in the agent's own colour, with a dot at each tip
    ctx.strokeStyle = rgba(color, 0.45);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(tips.left.x, tips.left.y);
    ctx.lineTo(agent.x, agent.y);
    ctx.lineTo(tips.right.x, tips.right.y);
    ctx.stroke();
    ctx.fillStyle = rgba(color, 0.8);
    for (const tip of [tips.left, tips.right]) {
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 1.2, 0, 2 * Math.PI);
      ctx.fill();
    }

    // Body: colour by kind and age, fading as stamina runs low
    const opacity = 1 - Math.exp(-(agent.stamina + 0.4));
    ctx.fillStyle = rgba(color, opacity);
    ctx.beginPath();
    ctx.arc(agent.x, agent.y, agent.genome.radius, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Selected agent: a white ring, and a faint circle showing how far it can sense
  if (selected) {
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(selected.x, selected.y, selected.genome.radius + 4, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(selected.x, selected.y, p.antennaLength + p.senseCutoff, 0, 2 * Math.PI);
    ctx.stroke();
  }
}
