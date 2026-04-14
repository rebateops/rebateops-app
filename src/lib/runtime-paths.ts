import fs from "node:fs";
import path from "node:path";

function hasProjectMarkers(candidate: string) {
  return (
    fs.existsSync(path.join(candidate, "package.json")) &&
    (fs.existsSync(path.join(candidate, "src")) || fs.existsSync(path.join(candidate, "runtime")))
  );
}

function resolveProjectRoot() {
  const override = process.env.REBATEOPS_PROJECT_ROOT?.trim();
  const cwd = process.cwd();
  const candidates = [
    override,
    cwd,
    path.resolve(cwd, ".."),
    path.resolve(cwd, "..", ".."),
    path.resolve(cwd, "..", "..", ".."),
  ].filter((value, index, values): value is string => Boolean(value) && values.indexOf(value!) === index);

  for (const candidate of candidates) {
    if (hasProjectMarkers(candidate)) {
      return candidate;
    }
  }

  return cwd;
}

export const projectRoot = resolveProjectRoot();
export const runtimeRoot = process.env.REBATEOPS_RUNTIME_ROOT?.trim()
  ? path.resolve(process.env.REBATEOPS_RUNTIME_ROOT.trim())
  : path.join(projectRoot, "runtime");
export const rebateStoreRuntimeDir = path.join(runtimeRoot, "rebate-store");
