# Genome library

Saved genomes, one JSON file each. The page's **Genome library** section lists them.

To add one: click an agent, give it a name, press **Save to library**. When the page runs
locally this downloads a file; move it into this folder and commit it.

Running locally with `python3 -m http.server`, every `.json` file here is found automatically.
Other servers (such as the claude.ai page) only see the files listed in `index.json`.
