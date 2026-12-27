export { checkCi } from './checks/ci.js';
export { checkDocs } from './checks/docs.js';
export { checkGit, type GitCheckResult } from './checks/git.js';
export { checkManifest, type ManifestCheckResult } from './checks/manifest.js';
export { checkSecurity } from './checks/security.js';
export { createDefaultConfig, loadConfig } from './config.js';
export { formatJson, formatMarkdown, formatPretty, formatReceipt, formatSarif } from './formatters.js';
export { isLikelyBinary, readJsonSafe, redactSecret, walkProjectFiles, type WalkFileEntry } from './fs-utils.js';
export { runShipProof, SHIPPROOF_VERSION } from './runner.js';
export type {
  CheckName,
  CommandResult,
  Finding,
  GitStatusInfo,
  OutputFormat,
  RunShipProofOptions,
  Severity,
  ShipProofConfig,
  ShipProofReceipt,
} from './types.js';

export { checkLockfile } from './checks/release.js';

export { checkEngines } from './checks/release.js';

export { checkScripts } from './checks/release.js';

export { checkRepositoryUrls } from './checks/release.js';

export { checkLicenseConsistency, detectLicenseSpdx } from './checks/release.js';

export { checkPublishConfig } from './checks/release.js';
