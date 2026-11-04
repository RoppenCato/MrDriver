// Loads the list of towns and a town's data file. The files are made by `npm run town <id>` (tools/fetch-town.mjs)
// into public/towns; their form is in docs/state/towns.md.

const base = new URL('towns/', document.baseURI);

export async function loadIndex() {
  const res = await fetch(new URL('index.json', base), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`towns/index.json: ${res.status}`);
  const index = await res.json();
  if (index.v !== 1 || !Array.isArray(index.towns)) throw new Error('towns/index.json has an unknown form');
  return index;
}

export async function loadTown(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`bad town id ${id}`);
  const res = await fetch(new URL(`${id}.json`, base));
  if (!res.ok) throw new Error(`towns/${id}.json: ${res.status}`);
  const town = await res.json();
  if (town.v !== 1) throw new Error(`towns/${id}.json is version ${town.v}; this game reads version 1`);
  return town;
}
