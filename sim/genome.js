// Converting genomes to plain text (JSON) and back, so they can be saved and reused.

// Genome -> plain object (arrays instead of Float64Array), safe for JSON
export function genomeToPlain(genome, kind) {
  const b = genome.brain;
  return {
    kind: kind,
    radius: genome.radius,
    alpha: genome.alpha,
    omegaMax: genome.omegaMax,
    naturalSpeed: genome.naturalSpeed,
    brain: {
      nIn: b.nIn,
      nHidden: b.nHidden,
      nOut: b.nOut,
      w1: Array.from(b.w1),
      b1: Array.from(b.b1),
      w2: Array.from(b.w2),
      b2: Array.from(b.b2),
    },
  };
}

// Plain object -> genome (a fresh copy, so agents never share arrays)
export function genomeFromPlain(plain) {
  const b = plain.brain;
  return {
    radius: plain.radius,
    alpha: plain.alpha,
    omegaMax: plain.omegaMax,
    naturalSpeed: plain.naturalSpeed,
    brain: {
      nIn: b.nIn,
      nHidden: b.nHidden,
      nOut: b.nOut,
      w1: Float64Array.from(b.w1),
      b1: Float64Array.from(b.b1),
      w2: Float64Array.from(b.w2),
      b2: Float64Array.from(b.b2),
    },
  };
}
