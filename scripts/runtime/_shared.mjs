import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export const projectRoot = path.resolve(currentDir, "..", "..");
export const rootRuntimeDir = path.join(projectRoot, "runtime");
export const runtimeDir = path.join(rootRuntimeDir, "rebate-store");
export const uploadsDir = path.join(runtimeDir, "uploads");
export const exportsDir = path.join(runtimeDir, "exports");
export const adminExportsDir = path.join(rootRuntimeDir, "admin-exports");
export const snapshotsDir = path.join(rootRuntimeDir, "admin-snapshots");
export const runtimeFiles = ["jobs.json", "targets.json", "outbound-settings.json", "gmail-oauth.json"];

export function timestampSlug() {
  return new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
}

export async function ensureRuntimeDir() {
  await fs.mkdir(runtimeDir, { recursive: true });
}

export async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function copyIfExists(source, destination) {
  if (!(await pathExists(source))) {
    return false;
  }

  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.cp(source, destination, { recursive: true, force: true });
  return true;
}

export async function readRuntimeJson(filename, fallback) {
  const filePath = path.join(runtimeDir, filename);

  if (!(await pathExists(filePath))) {
    return fallback;
  }

  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

export async function writeRuntimeJson(filename, value) {
  await ensureRuntimeDir();
  const filePath = path.join(runtimeDir, filename);
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomUUID()}.tmp`;

  try {
    await fs.writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    await fs.rename(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true });
    throw error;
  }
}

export function parseNamedArg(name) {
  const direct = process.argv.find((value) => value.startsWith(`--${name}=`));
  return direct ? direct.slice(name.length + 3) : null;
}
