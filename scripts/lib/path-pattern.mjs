import { isAbsolute, posix } from 'node:path';

export function normalizeRepositoryPath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0')) {
    throw new Error('Repository path must be a non-empty string without null bytes.');
  }
  const normalized = value.replaceAll('\\', '/').replace(/^\.\//, '');
  if (isAbsolute(value) || /^[A-Za-z]:\//.test(normalized) || normalized.startsWith('/')) {
    throw new Error(`Absolute repository path is forbidden: ${value}`);
  }
  const result = posix.normalize(normalized);
  if (result === '..' || result.startsWith('../') || result.includes('/../')) {
    throw new Error(`Repository path escapes the root: ${value}`);
  }
  return result;
}

export function validatePathPattern(pattern) {
  const normalized = normalizeRepositoryPath(pattern);
  if (normalized === '*' || normalized === '**') {
    throw new Error(`Path pattern is too broad: ${pattern}`);
  }
  if (normalized === 'external/**'
    || normalized === 'external/sources'
    || normalized.startsWith('external/sources/')
    || normalized === 'external/docs'
    || normalized.startsWith('external/docs/')
    || normalized.startsWith('specs/changes/')) {
    throw new Error(`Path pattern targets a protected or untrusted area: ${pattern}`);
  }
  return normalized;
}

export function globToRegExp(pattern) {
  const normalized = validatePathPattern(pattern);
  let expression = '^';
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (character === '*' && normalized[index + 1] === '*') {
      if (normalized[index + 2] === '/') {
        expression += '(?:.*/)?';
        index += 2;
      } else {
        expression += '.*';
        index += 1;
      }
    } else if (character === '*') {
      expression += '[^/]*';
    } else if (character === '?') {
      expression += '[^/]';
    } else if ('\\^$+?.()|{}[]'.includes(character)) {
      expression += `\\${character}`;
    } else {
      expression += character;
    }
  }
  expression += '$';
  return new RegExp(expression);
}

export function pathMatches(pattern, repositoryPath) {
  return globToRegExp(pattern).test(normalizeRepositoryPath(repositoryPath));
}

function policyGlobToRegExp(pattern) {
  const normalized = normalizeRepositoryPath(pattern);
  let expression = '^';
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (character === '*' && normalized[index + 1] === '*') {
      if (normalized[index + 2] === '/') {
        expression += '(?:.*/)?';
        index += 2;
      } else {
        expression += '.*';
        index += 1;
      }
    } else if (character === '*') {
      expression += '[^/]*';
    } else if (character === '?') {
      expression += '[^/]';
    } else if ('\\^$+?.()|{}[]'.includes(character)) {
      expression += `\\${character}`;
    } else {
      expression += character;
    }
  }
  return new RegExp(`${expression}$`);
}

export function policyPathMatches(pattern, repositoryPath) {
  return policyGlobToRegExp(pattern).test(normalizeRepositoryPath(repositoryPath));
}

export function matchesAny(patterns, repositoryPath) {
  return patterns.some((pattern) => policyPathMatches(pattern, repositoryPath));
}