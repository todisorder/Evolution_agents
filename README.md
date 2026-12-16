# Evolution creatures

Predators and prey, each steered by a small neural network, evolving in a periodic 2D world.
A JavaScript rewrite of an earlier C++/SFML program (Evol.cpp, 2022).

## Running it

Browsers block JavaScript modules opened straight from disk, so serve the folder:

```
python3 -m http.server
```

then open http://localhost:8000.

## Files

```
index.html        page layout
main.js           buttons, keyboard, inspector, animation loop
panel.js          the parameter panel
library.js        the genome library (saving and loading genomes/ files)
render.js         drawing the world and the population plot
sim/              the simulation itself, with no drawing code
  params.js       all parameters and their defaults
  rng.js          seeded random numbers
  geometry.js     distances on the torus, antenna positions
  sensing.js      what the antennae feel (brain inputs)
  brain.js        the neural network
  contacts.js     predation, same-kind harm, eating food, repulsion
  evolution.js    death, reproduction, mutation
  world.js        creating the world and one time step
genomes/          saved genomes, one JSON file each (see genomes/README.md)
tools/run.js      headless test runs: node tools/run.js [steps] [seeds] [overrides JSON]
```

The model is described exactly, formula by formula, in [docs/model.org](docs/model.org).
