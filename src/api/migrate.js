import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import {withClient} from './db.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));await withClient(async c=>c.query(await fs.readFile(path.join(root,'..','migrations','001_initial.sql'),'utf8')));console.log('NEXO migrations applied');
