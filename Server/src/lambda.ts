import { handle } from '@hono/aws-lambda';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { JsonFileStore } from './store/JsonFileStore';

// shortcut: Lambda uses the JSON-file store until the deploy pass adds DynamoStore; replace before deploying.
const dataFile = process.env.SQUADTRIP_DATA_FILE ?? fileURLToPath(new URL('../.data/db.json', import.meta.url));
export const app = createApp({ store: new JsonFileStore(dataFile) });
export const handler = handle(app);
