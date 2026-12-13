'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Carga un archivo .env sencillo (KEY=VALUE) sin dependencias externas.
 * No sobreescribe variables ya presentes en process.env.
 * @returns {boolean} true si el archivo existía y se procesó.
 */
function loadEnvFile(filePath) {
  let content;
  try {
    content = fs.readFileSync(filePath, 'utf8');
  } catch {
    return false;
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eq = line.indexOf('=');
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }

  return true;
}

/** Carga app/backend/.env salvo en entorno de test. */
function loadDefaultEnv() {
  if (process.env.NODE_ENV === 'test') return false;
  return loadEnvFile(path.resolve(__dirname, '..', '.env'));
}

module.exports = { loadEnvFile, loadDefaultEnv };
