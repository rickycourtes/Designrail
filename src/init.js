// init: config, the design rules, and (with --agents) a pointer for AI
// coding agents, so a Claude session in the project uses its parts and tokens.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles, DEFAULT_CONFIG, findFoundation } from './project.js';
import { isTokenFile } from './model.js';
import { analyze } from './sources.js';

const RULES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'rules', 'DESIGN.md');

const AGENT_BLOCK = `
## Design system (Designrail)

Before touching UI, read \`DESIGN.md\`. Build from the parts in \`{parts}/\` and
the tokens in {tokens}, on top of the Designrail foundation (\`@rickycourtes/designrail/foundation.css\`). Restyle a foundation part with its knobs on a variant, never by editing it; never type a colour, spacing, radius or font size by
hand. Run \`npx designrail check\` before committing; \`npx designrail trace <selector>\`
shows where a value comes from. A part the foundation lacks: write it in \`{parts}/\` from tokens; \`npx designrail eject <part>\` only to own a copy.
`;

export function init(root, { agents = false, force = false } = {}) {
  const done = [];
  const cfgPath = path.join(root, 'designrail.config.json');
  const cfg = { ...DEFAULT_CONFIG };
  // Point `tokens` at files that already hold the project's tokens, if any.
  const found = listFiles(root, cfg).filter((f) => /\.(css|scss|less)$/.test(f))
    .filter((f) => { try { return isTokenFile({ path: f, ...analyze(f, fs.readFileSync(path.join(root, f), 'utf8')) }, { ...cfg, tokens: [] }); } catch { return false; } });
  const tokens = found.length ? found : cfg.tokens;
  if (!fs.existsSync(cfgPath) || force) {
    const foundation = findFoundation(root, cfg);
    const out = { ...(foundation ? { foundation: foundation.version } : {}), $schema: 'https://raw.githubusercontent.com/rickycourtes/Designrail/main/schema.json', include: cfg.include, exclude: cfg.exclude.filter((e) => !['.git', '.designrail', 'node_modules'].includes(e)), tokens, parts: fs.existsSync(path.join(root, 'src')) ? 'src/ui' : 'ui', grid: cfg.grid, semanticOnly: cfg.semanticOnly, allowPrimitives: cfg.allowPrimitives, runtimeTokens: [], rules: cfg.rules };
    fs.writeFileSync(cfgPath, JSON.stringify(out, null, 2) + '\n');
    done.push(`designrail.config.json${found.length ? ` (tokens found in ${found.join(', ')})` : ''}`);
  }
  const rulesPath = path.join(root, 'DESIGN.md');
  if (!fs.existsSync(rulesPath) || force) { fs.copyFileSync(RULES, rulesPath); done.push('DESIGN.md'); }
  if (agents) {
    const target = ['CLAUDE.md', 'AGENTS.md'].map((f) => path.join(root, f)).find((f) => fs.existsSync(f)) ?? path.join(root, 'CLAUDE.md');
    const now = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (!now.includes('Design system (Designrail)')) {
      const parts = JSON.parse(fs.readFileSync(cfgPath, 'utf8')).parts;
      fs.appendFileSync(target, AGENT_BLOCK.replaceAll('{parts}', parts).replace('{tokens}', tokens.map((t) => `\`${t}\``).join(' and ')));
      done.push(path.basename(target));
    }
  }
  return done;
}
