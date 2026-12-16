// Geometry on the periodic world (a torus).

// Bring a coordinate back into [0, size)
export function wrap(value, size) {
  return ((value % size) + size) % size;
}

// Shortest difference b - a on a circle of length size
export function torusDelta(a, b, size) {
  let d = b - a;
  if (d > size / 2) d -= size;
  if (d < -size / 2) d += size;
  return d;
}

// Distance between two points, measured the shortest way (across edges if needed)
export function torusDistance(ax, ay, bx, by, params) {
  const dx = torusDelta(ax, bx, params.width);
  const dy = torusDelta(ay, by, params.height);
  return Math.sqrt(dx * dx + dy * dy);
}

// Positions of the left and right antenna tips
export function antennaTips(agent, params) {
  const l = params.antennaLength;
  const a = agent.genome.alpha;
  return {
    left:  { x: agent.x + l * Math.cos(agent.theta - a), y: agent.y + l * Math.sin(agent.theta - a) },
    right: { x: agent.x + l * Math.cos(agent.theta + a), y: agent.y + l * Math.sin(agent.theta + a) },
  };
}
