// The library API, for build plugins and scripts that want the same answers as the CLI.
export { loadProject, loadConfig, VERSION } from './project.js';
export { buildModel } from './model.js';
export { audit } from './audit.js';
export { extract, toCss, toDtcg } from './extract.js';
export { planFix, applyFix } from './fix.js';
export { hits, baselines, added } from './check.js';
export { traceSelector, traceToken } from './trace.js';
export { specimens } from './specimens.js';
export { ejectParts, PARTS } from './kit.js';
export { planUpgrade, applyUpgrade } from './upgrade.js';
export { findFoundation } from './project.js';
export { CONTRACT } from './contract.js';
export { scopeOf, planScopeFix, applyScopeFix } from './scope.js';
export { analyze } from './sources.js';
export { parseCss } from './css.js';
export { parseColor, literals } from './values.js';
