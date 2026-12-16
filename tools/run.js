// Headless test run: node tools/run.js [steps] [seeds] [overrides as JSON]
import { defaultParams } from '../sim/params.js';
import { createWorld, step } from '../sim/world.js';

const steps = Number(process.argv[2] || 5000);
const seeds = Number(process.argv[3] || 5);
const overrides = JSON.parse(process.argv[4] || '{}');

for (let seed = 1; seed <= seeds; seed++) {
  const world = createWorld({ ...defaultParams, ...overrides, seed });
  const t0 = Date.now();
  const marks = [];
  for (let n = 1; n <= steps; n++) {
    step(world);
    if (n % (steps / 5) === 0) {
      const h = world.history[world.history.length - 1];
      marks.push(`${h.predators}/${h.prey}/${h.food}`);
    }
  }
  const maxGen = Math.max(0, ...world.agents.map(a => a.generation));
  console.log(`seed ${seed}: pred/prey/food at 5 marks: ${marks.join('  ')}  maxGen ${maxGen}  ${((Date.now() - t0) / steps).toFixed(2)} ms/step`);
}
