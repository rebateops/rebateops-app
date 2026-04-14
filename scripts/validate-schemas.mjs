import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "..");
const schemasDir = path.join(workspaceRoot, "schemas");
const fixturesDir = path.join(workspaceRoot, "tests", "fixtures");

const schemaFiles = [
  "job.json",
  "document.json",
  "missing_item.json",
  "packet.json",
  "checklist_entry.json",
  "review_queue_entry.json"
];

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function main() {
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false
  });
  addFormats(ajv);

  const loadedSchemas = await Promise.all(
    schemaFiles.map(async (schemaFile) => ({
      schemaFile,
      schema: await readJson(path.join(schemasDir, schemaFile))
    }))
  );

  for (const { schema } of loadedSchemas) {
    ajv.addSchema(schema, schema.$id);
  }

  let validatedCount = 0;

  for (const { schemaFile, schema } of loadedSchemas) {
    const validate = ajv.getSchema(schema.$id) ?? ajv.compile(schema);

    const fixturePath = path.join(
      fixturesDir,
      schemaFile.replace(".json", ".valid.json")
    );
    const fixture = await readJson(fixturePath);
    const valid = validate(fixture);

    if (!valid) {
      const details = ajv.errorsText(validate.errors, { separator: "\n" });
      throw new Error(`Fixture ${path.basename(fixturePath)} failed ${schemaFile}:\n${details}`);
    }

    validatedCount += 1;
    console.log(`validated ${path.basename(fixturePath)} against ${schemaFile}`);
  }

  console.log(`schema validation passed for ${validatedCount} fixture(s)`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
