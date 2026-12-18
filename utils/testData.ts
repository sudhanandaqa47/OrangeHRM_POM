import fs from 'fs';
import { env } from '../config/envConfig';
import { AUTH, requireAuthFile } from '../config/authPaths';


/** Admin login of the current environment (config/env.json, chosen with ENV=qa|dev). */
export const ADMIN = { username: env.username, password: env.password };

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  username?: string;
  password?: string;
}

/** Unique number, e.g. "48213057". Used for Employee Id, usernames, etc. */
export function uniqueId(): string {
  return String(Date.now()).slice(-6) + Math.floor(Math.random() * 100);
}

/** Prefix + 6 random letters, e.g. "Autokxqbme". */
export function randomName(prefix: string): string {
  return prefix + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 6);
}

/** The ESS user of this run (created by tests/auth.setup.ts, or its mid-run replacement). Call it inside a test, not at file top. */
export function readEssUser(): Employee {
  requireAuthFile(AUTH.essUser);
  return JSON.parse(fs.readFileSync(AUTH.essUser, 'utf-8'));
}
