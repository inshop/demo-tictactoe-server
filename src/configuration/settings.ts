import { SETTING_DEFAULTS } from './defaults';

export interface Settings {
  port: number;
  webOrigin: string;
  databasePath: string;
  leaveGraceMs: number;
}

type Env = Record<string, string | undefined>;

function readText(env: Env, name: keyof typeof SETTING_DEFAULTS): string {
  return env[name] ?? String(SETTING_DEFAULTS[name]);
}

function readInteger(env: Env, name: keyof typeof SETTING_DEFAULTS): number {
  const text = readText(env, name);
  if (!/^\d+$/.test(text)) {
    throw new Error(`${name} must be a non-negative integer, got "${text}"`);
  }
  return Number(text);
}

export function readSettings(env: Env): Settings {
  return {
    port: readInteger(env, 'PORT'),
    webOrigin: readText(env, 'WEB_ORIGIN'),
    databasePath: readText(env, 'DATABASE_PATH'),
    leaveGraceMs: readInteger(env, 'LEAVE_GRACE_MS'),
  };
}
