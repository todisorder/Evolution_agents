// The brain: a small neural network  inputs -> hidden layer -> 2 outputs.
// Section "Brain" of the doc, with the decided fixes:
//   - tanh on the hidden layer, logistic sigmoid on the outputs (so outputs are in (0, 1))
//   - one bias per node, all heritable
//   - symmetric random initial weights
//
// Weights are stored in flat arrays (Float64Array):
//   w1[i * nHidden + j] = weight from input i to hidden node j
//   w2[j * nOut + k]    = weight from hidden node j to output k

// The brain's outputs, in order:
//   fL, fR - left and right antenna weights: the agent turns toward the stronger side
//   fS     - speed choice: the fraction of its top speed the agent wants to go at
export const outputNames = ['fL (left)', 'fR (right)', 'fS (speed)'];

export function createBrain(rng, nIn, nHidden, nOut, scale) {
  const brain = {
    nIn: nIn,
    nHidden: nHidden,
    nOut: nOut,
    w1: new Float64Array(nIn * nHidden),
    b1: new Float64Array(nHidden),
    w2: new Float64Array(nHidden * nOut),
    b2: new Float64Array(nOut),
  };
  for (const array of [brain.w1, brain.b1, brain.w2, brain.b2]) {
    for (let n = 0; n < array.length; n++) {
      array[n] = scale * rng.normal();
    }
  }
  return brain;
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-z));
}

// Run the network on one input vector. Returns { hidden, outputs }.
export function think(brain, inputs) {
  const hidden = new Float64Array(brain.nHidden);
  for (let j = 0; j < brain.nHidden; j++) {
    let sum = brain.b1[j];
    for (let i = 0; i < brain.nIn; i++) {
      sum += inputs[i] * brain.w1[i * brain.nHidden + j];
    }
    hidden[j] = Math.tanh(sum);
  }

  const outputs = new Float64Array(brain.nOut);
  for (let k = 0; k < brain.nOut; k++) {
    let sum = brain.b2[k];
    for (let j = 0; j < brain.nHidden; j++) {
      sum += hidden[j] * brain.w2[j * brain.nOut + k];
    }
    outputs[k] = sigmoid(sum);
  }
  return { hidden, outputs };
}
