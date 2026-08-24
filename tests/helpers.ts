import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsvText } from '../src/adapters/csv/parse-csv.js';
import { runPipeline } from '../src/core/pipeline.js';

const root = fileURLToPath(new URL('..', import.meta.url));

export function readSample(name: string): string {
  return readFileSync(`${root}samples/${name}`, 'utf8');
}

export function loadSampleReport(name = 'purchase-order.sample.csv') {
  return parseCsvText(name, readSample(name));
}

export function runSample(name?: string) {
  return runPipeline(loadSampleReport(name));
}
