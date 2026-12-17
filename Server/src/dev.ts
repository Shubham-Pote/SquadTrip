import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { JsonFileStore } from './store/JsonFileStore';

const port = Number(process.env.PORT ?? 3001);
const dataFile = process.env.SQUADTRIP_DATA_FILE ?? fileURLToPath(new URL('../.data/db.json', import.meta.url));
const app = createApp({ store: new JsonFileStore(dataFile) });

export default {
  port,
  fetch: app.fetch,
};

console.log(`SquadTrip API listening on http://localhost:${port}`);
