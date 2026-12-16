// The genome library: saved genomes as small JSON files in the folder genomes/.
//
// The page finds them in two ways (and uses both):
//   - genomes/index.json, a list of file names (needed where the server cannot list folders)
//   - the folder listing that a simple local server (python3 -m http.server) shows for genomes/,
//     tried only when the page runs locally
//
// A library file looks like:
//   { format, name, note, savedAt, generation, agentId, params, genome }
// where genome is the plain genome from sim/genome.js (it includes kind and the brain's shape).

export const libraryFormat = 'evolution-creatures-genome-1';

// Build the contents of a library file for one agent
export function makeLibraryEntry(agent, plainGenome, settings, name, note) {
  const params = { ...settings };
  delete params.startGenome;          // the starting genomes are not part of this genome's story
  return {
    format: libraryFormat,
    name: name,
    note: note,
    savedAt: new Date().toISOString(),
    generation: agent.generation,
    agentId: agent.id,
    params: params,                   // the parameters it evolved under, for reference
    genome: plainGenome,
  };
}

// A file name made only of safe characters
export function libraryFileName(entry) {
  const kind = entry.genome.kind === 1 ? 'predator' : 'prey';
  const name = (entry.name || 'agent-' + entry.agentId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${kind}-${name}-gen${entry.generation}.json`;
}

// Is this genome usable with the current brain? Returns null if yes, or the reason if not.
export function incompatibility(plainGenome, nInputs, nOutputs) {
  const b = plainGenome && plainGenome.brain;
  if (!b || !b.w1) return 'it does not contain a genome';
  if (b.nIn !== nInputs || b.nOut !== nOutputs) {
    return `its brain has ${b.nIn} inputs and ${b.nOut} outputs, but the current model uses ${nInputs} and ${nOutputs}`;
  }
  if (b.w1.length !== b.nIn * b.nHidden || b.w2.length !== b.nHidden * b.nOut) {
    return 'its brain weights do not match its stated shape';
  }
  return null;
}

// Find the file names in genomes/, from index.json and from the folder listing
async function listFiles() {
  const names = new Set();
  try {
    const response = await fetch('genomes/index.json', { cache: 'no-store' });
    if (response.ok) {
      for (const name of await response.json()) names.add(name);
    }
  } catch (error) {
    // no index file
  }
  const local = ['localhost', '127.0.0.1', '0.0.0.0', ''].includes(location.hostname);
  if (local) try {
    const response = await fetch('genomes/', { cache: 'no-store' });
    if (response.ok) {
      const html = await response.text();
      for (const match of html.matchAll(/href="([^"?\/]+\.json)"/g)) {
        const name = decodeURIComponent(match[1]);
        if (name !== 'index.json') names.add(name);
      }
    }
  } catch (error) {
    // the server does not list folders
  }
  return [...names].sort();
}

// Load every library file. Returns [{ file, entry }] for the files that could be read.
export async function loadLibrary() {
  const result = [];
  for (const file of await listFiles()) {
    try {
      const response = await fetch('genomes/' + encodeURIComponent(file), { cache: 'no-store' });
      if (!response.ok) continue;
      const entry = await response.json();
      if (entry && entry.genome) result.push({ file: file, entry: entry });
    } catch (error) {
      // skip a file that is not valid JSON
    }
  }
  return result;
}

// Offer a file for download. Works when the page runs locally; some hosts block downloads.
export function downloadText(fileName, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
