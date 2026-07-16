import { lstat, readFile, readdir } from 'node:fs/promises';
import { basename, extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PROJECT_ROOT, resolveProjectPath } from './lib/fs-safe.mjs';
import { loadSourceManifest } from './lib/manifest.mjs';

const EXCLUDED_DIRECTORIES = new Set(['.git', 'node_modules', 'coverage']);
const SECRET_FILE_PATTERN = /^(\.env(?:\..+)?|id_rsa|id_ed25519|credentials\.json|secrets?\.json)$|\.(pem|key|p12|pfx|crt|cer)$/i;
const ALLOWED_SECRET_EXAMPLES = /(?:\.example|\.sample|\.template)$/i;
const SECRET_CONTENT_PATTERNS = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];
const REMOTE_SHELL_PATTERN = /(curl|wget)\b[^\n|]*\|\s*(ba)?sh\b|\birm\b[^\n|]*\|\s*iex\b/i;
const TEXT_EXTENSIONS = new Set(['.cjs', '.js', '.json', '.md', '.mjs', '.ps1', '.sh', '.toml', '.txt', '.yaml', '.yml']);
const MAX_SCAN_BYTES = 2 * 1024 * 1024;
const MAX_FILES = 50_000;

async function walkFiles(root, options = {}) {
  const files = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') {
        continue;
      }
      throw error;
    }
    for (const entry of entries) {
      const fullPath = join(current, entry.name);
      if (entry.isSymbolicLink()) {
        continue;
      }
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name) && !options.exclude?.(fullPath, entry.name)) {
          stack.push(fullPath);
        }
      } else if (entry.isFile()) {
        files.push(fullPath);
        if (files.length > MAX_FILES) {
          throw new Error(`Security scan exceeded ${MAX_FILES} files.`);
        }
      }
    }
  }
  return files;
}

async function readSmallText(filePath) {
  const fileStats = await lstat(filePath);
  if (fileStats.size > MAX_SCAN_BYTES) {
    return null;
  }
  return readFile(filePath, 'utf8');
}

async function scanFirstPartySecrets() {
  const files = await walkFiles(PROJECT_ROOT, {
    exclude: (fullPath) => {
      const projectPath = relative(PROJECT_ROOT, fullPath).replaceAll('\\', '/');
      return projectPath === 'external' || projectPath.startsWith('external/');
    },
  });
  const findings = [];
  for (const filePath of files) {
    const name = basename(filePath);
    const projectPath = relative(PROJECT_ROOT, filePath).replaceAll('\\', '/');
    if (SECRET_FILE_PATTERN.test(name) && !ALLOWED_SECRET_EXAMPLES.test(name)) {
      findings.push(`${projectPath}: secret or certificate filename`);
      continue;
    }
    if (!TEXT_EXTENSIONS.has(extname(name).toLowerCase())) {
      continue;
    }
    const content = await readSmallText(filePath);
    if (content && SECRET_CONTENT_PATTERNS.some((pattern) => pattern.test(content))) {
      findings.push(`${projectPath}: secret-like content`);
    }
  }
  return findings;
}

async function scanDownloadedSources() {
  const manifest = await loadSourceManifest();
  const warnings = [];
  for (const source of manifest.sources.filter((entry) => entry.enabled)) {
    const target = await resolveProjectPath(source.target);
    let entries;
    try {
      entries = await readdir(target, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') {
        continue;
      }
      throw error;
    }
    for (const entry of entries.filter((item) => item.isFile())) {
      const extension = extname(entry.name).toLowerCase();
      if (!TEXT_EXTENSIONS.has(extension) && entry.name !== 'package.json') {
        continue;
      }
      const filePath = join(target, entry.name);
      const content = await readSmallText(filePath);
      if (!content) {
        continue;
      }
      if (REMOTE_SHELL_PATTERN.test(content)) {
        warnings.push(`${source.id}/${entry.name}: remote shell pipeline`);
      }
      if (entry.name === 'package.json') {
        try {
          const packageJson = JSON.parse(content);
          for (const [name, command] of Object.entries(packageJson.scripts ?? {})) {
            if (/^(pre|post)install$/i.test(name)) {
              warnings.push(`${source.id}/package.json: ${name} script (${String(command)})`);
            }
          }
        } catch (error) {
          warnings.push(`${source.id}/package.json: invalid JSON (${error.message})`);
        }
      }
    }
  }
  return warnings;
}

function collectStrings(value, output = []) {
  if (typeof value === 'string') {
    output.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {
      collectStrings(item, output);
    }
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      collectStrings(item, output);
    }
  }
  return output;
}

function isBroadPath(value) {
  return value === '/'
    || value === '~'
    || /^[A-Za-z]:[\\/]?$/.test(value)
    || /--allow-(read|write)(?:=|\s)(\/|~|[A-Za-z]:[\\/])/i.test(value)
    || /%USERPROFILE%|\$HOME/i.test(value);
}

async function scanMcpConfigs() {
  const roots = ['mcp-configs', '.vscode', '.claude', '.gemini'];
  const warnings = [];
  for (const projectPath of roots) {
    let root;
    try {
      root = await resolveProjectPath(projectPath, { mustExist: true });
    } catch {
      continue;
    }
    const files = await walkFiles(root, {
      exclude: (_fullPath, name) => projectPath === '.claude' && ['agents', 'system-prompts'].includes(name),
    });
    for (const filePath of files.filter((file) => extname(file).toLowerCase() === '.json')) {
      const content = await readSmallText(filePath);
      if (!content) {
        continue;
      }
      try {
        const config = JSON.parse(content);
        const broadValues = collectStrings(config).filter(isBroadPath);
        if (broadValues.length > 0) {
          warnings.push(`${relative(PROJECT_ROOT, filePath).replaceAll('\\', '/')}: broad filesystem value ${broadValues[0]}`);
        }
      } catch (error) {
        warnings.push(`${relative(PROJECT_ROOT, filePath).replaceAll('\\', '/')}: invalid JSON (${error.message})`);
      }
    }
  }
  return warnings;
}

export async function securityScan(args = process.argv.slice(2)) {
  const strict = args.includes('--strict');
  const unknown = args.filter((argument) => argument !== '--strict');
  if (unknown.length > 0) {
    throw new Error(`Unknown argument: ${unknown[0]}`);
  }

  const [secretFindings, sourceWarnings, mcpWarnings] = await Promise.all([
    scanFirstPartySecrets(),
    scanDownloadedSources(),
    scanMcpConfigs(),
  ]);
  console.log('project_starter security\n');
  console.log(`First-party secret findings: ${secretFindings.length}`);
  console.log(`Downloaded source warnings: ${sourceWarnings.length}`);
  console.log(`MCP access warnings: ${mcpWarnings.length}`);
  for (const finding of secretFindings) {
    console.error(`BLOCK: ${finding}`);
  }
  for (const warning of [...sourceWarnings, ...mcpWarnings]) {
    console.warn(`WARN: ${warning}`);
  }

  const passed = secretFindings.length === 0 && (!strict || sourceWarnings.length + mcpWarnings.length === 0);
  console.log(`Result: ${passed ? 'OK' : 'FAIL'}`);
  if (!passed) {
    throw new Error('Security checks failed.');
  }
  return { secretFindings, sourceWarnings, mcpWarnings };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  securityScan().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}