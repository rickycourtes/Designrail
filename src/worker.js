// Worker: analyse its share of files and post the results back.
import fs from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { analyze } from './sources.js';

const { root, files } = workerData;
parentPort.postMessage(files.map(({ rel, key }) => {
  try { return { rel, key, d: analyze(rel, fs.readFileSync(path.join(root, rel), 'utf8')) }; }
  catch { return { rel, key, d: { rules: [], uses: [], runtime: [], trees: [] } }; }
}));
