import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

function readFlagValue(args, names) {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const matchedName = names.find((name) => arg === name || arg.startsWith(`${name}=`));

    if (!matchedName) {
      continue;
    }

    if (arg.includes("=")) {
      return arg.slice(arg.indexOf("=") + 1);
    }

    return args[index + 1];
  }

  return undefined;
}

const args = process.argv.slice(2);
const port = readFlagValue(args, ["--port", "-p"]) || process.env.PORT || "3000";
const hostname =
  readFlagValue(args, ["--hostname", "--host", "-H"]) || process.env.HOSTNAME || "0.0.0.0";
const cwd = process.cwd();
const standaloneRoot = path.join(cwd, ".next", "standalone");
const standaloneNextRoot = path.join(standaloneRoot, ".next");
const serverPath = path.join(standaloneRoot, "server.js");
const workspaceRuntimeRoot = path.join(cwd, "runtime");
const env = {
  ...process.env,
  PORT: port,
  HOSTNAME: hostname,
  REBATEOPS_PROJECT_ROOT: cwd,
};

async function ensurePathLinked(sourcePath, destinationPath) {
  try {
    const stat = await fs.lstat(destinationPath);

    if (stat.isSymbolicLink()) {
      const existingTarget = await fs.readlink(destinationPath);
      const resolvedTarget = path.resolve(path.dirname(destinationPath), existingTarget);

      if (resolvedTarget === sourcePath) {
        return;
      }
    }

    await fs.rm(destinationPath, { recursive: true, force: true });
  } catch {}

  try {
    await fs.mkdir(path.dirname(destinationPath), { recursive: true });
    const relativeSource = path.relative(path.dirname(destinationPath), sourcePath);
    await fs.symlink(relativeSource, destinationPath, "dir");
  } catch {}

  try {
    await fs.access(destinationPath);
    return;
  } catch {}

  await fs.mkdir(path.dirname(destinationPath), { recursive: true });
  await fs.cp(sourcePath, destinationPath, { recursive: true, force: true });
}

async function ensureStandaloneAssets() {
  try {
    await fs.access(serverPath);
  } catch {
    const buildChild = spawn("npm", ["run", "build"], {
      stdio: "inherit",
      env: process.env,
      cwd,
    });

    const exitCode = await new Promise((resolve, reject) => {
      buildChild.once("exit", (code) => resolve(code ?? 1));
      buildChild.once("error", reject);
    });

    if (exitCode !== 0) {
      throw new Error(`Unable to prepare standalone assets (build exited ${exitCode}).`);
    }

    await fs.access(serverPath);
  }

  await ensurePathLinked(path.join(cwd, ".next", "static"), path.join(standaloneNextRoot, "static"));
  await ensurePathLinked(workspaceRuntimeRoot, path.join(standaloneRoot, "runtime"));

  try {
    await fs.access(path.join(cwd, "public"));
    await ensurePathLinked(path.join(cwd, "public"), path.join(standaloneRoot, "public"));
  } catch {}
}

await ensureStandaloneAssets();

const child = spawn(process.execPath, [serverPath], {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
