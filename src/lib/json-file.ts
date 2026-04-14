import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

function isRetryableJsonParseError(error: unknown) {
  return error instanceof SyntaxError;
}

export async function writeJsonFileAtomic(filePath: string, contents: string) {
  const directory = path.dirname(filePath);
  const tempPath = path.join(
    directory,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.${crypto.randomUUID()}.tmp`,
  );

  await fs.mkdir(directory, { recursive: true });

  try {
    await fs.writeFile(tempPath, contents, "utf8");
    await fs.rename(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true });
    throw error;
  }
}

export async function readJsonFileWithRetry<T>(filePath: string, attempts = 4): Promise<T> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return JSON.parse(raw) as T;
    } catch (error) {
      lastError = error;

      if (attempt === attempts || !isRetryableJsonParseError(error)) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 80 * attempt));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Failed to read JSON file.");
}
