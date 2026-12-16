// Drawing a world onto a canvas. Reads the world, never changes it.

import { antennaTips } from './sim/geometry.js';

const colors = {
  background: '#141414',
  food: '#f2f2f2',
  antenna: '#e8d44d',
  kind: { 1: [200, 55, 55], 2: [70, 90, 250] },   // predator red, prey blue
};

// Population plot: one line per series, each scaled to the plot height
export function drawHistory(ctx, world) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const history = world.history;
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, w, h);
  if (history.length < 2) return;

  // Common vertical scale for agents and food/50
  let top = 10;
  for (const record of history) {
    top = Math.max(top, record.predators, record.prey, record.food / 50);
  }
  const n = world.params.historyLength;
  const series = [
    { key: 'food', scale: 1 / 50, color: 'rgba(242, 242, 242, 0.5)' },
    { key: 'prey', scale: 1, color: 'rgb(70, 90, 250)' },
    { key: 'predators', scale: 1, color: 'rgb(200, 55, 55)' },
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
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`max ${Math.round(top)}`, 6, 14);
}

export function draw(ctx, world, selected) {
  const p = world.params;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, p.width, p.height);

  // Food
  ctx.fillStyle = colors.food;
  for (const drop of world.food) {
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, p.foodRadius, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Agents
  for (const agent of world.agents) {
    const tips = antennaTips(agent, p);

    // Antennae: a line from the body to each tip, and a dot at the tip
    ctx.strokeStyle = colors.antenna;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tips.left.x, tips.left.y);
    ctx.lineTo(agent.x, agent.y);
    ctx.lineTo(tips.right.x, tips.right.y);
    ctx.stroke();
    ctx.fillStyle = colors.antenna;
    for (const tip of [tips.left, tips.right]) {
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 1.5, 0, 2 * Math.PI);
      ctx.fill();
    }

    // Body: the colour of its kind, fading as stamina runs low
    const [r, g, b] = colors.kind[agent.kind];
    const opacity = 1 - Math.exp(-(agent.stamina + 0.4));
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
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
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(selected.x, selected.y, p.antennaLength + p.senseCutoff, 0, 2 * Math.PI);
    ctx.stroke();
  }
}
