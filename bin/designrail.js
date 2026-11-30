#!/usr/bin/env node
import { main } from '../src/cli.js';

// Piped into head or less and closed early: stop quietly.
process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });

main(process.argv.slice(2)).catch((e) => {
  process.stderr.write(`\x1b[31merror\x1b[0m ${e.message}\n`);
  if (process.env.DESIGNRAIL_DEBUG) process.stderr.write(e.stack + '\n');
  process.exit(1);
});
