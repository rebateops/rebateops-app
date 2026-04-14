import fs from "node:fs/promises";
import path from "node:path";

import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import { projectRoot } from "./runtime-paths";

export type ArtifactSchemaKind = "document" | "job" | "packet";

type ValidationResult = {
  valid: boolean;
  errors: string[];
};

const schemaPaths: Record<ArtifactSchemaKind, string> = {
  document: path.join(projectRoot, "schemas", "document.json"),
  job: path.join(projectRoot, "schemas", "job.json"),
  packet: path.join(projectRoot, "schemas", "packet.json"),
};

let ajvPromise: Promise<Ajv2020> | null = null;

async function buildAjv() {
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
  });
  addFormats(ajv);

  const packetSchema = JSON.parse(await fs.readFile(schemaPaths.packet, "utf8"));
  const documentSchema = JSON.parse(await fs.readFile(schemaPaths.document, "utf8"));
  const jobSchema = JSON.parse(await fs.readFile(schemaPaths.job, "utf8"));

  ajv.addSchema(packetSchema, packetSchema.$id);
  ajv.addSchema(documentSchema, documentSchema.$id);
  ajv.addSchema(jobSchema, jobSchema.$id);

  return ajv;
}

async function getAjv() {
  if (!ajvPromise) {
    ajvPromise = buildAjv();
  }

  return ajvPromise;
}

export async function validateArtifactPayload(
  kind: ArtifactSchemaKind,
  payload: unknown,
): Promise<ValidationResult> {
  const ajv = await getAjv();
  const schema = JSON.parse(await fs.readFile(schemaPaths[kind], "utf8"));
  const validate = ajv.getSchema(schema.$id) ?? ajv.compile(schema);
  const valid = validate(payload);

  return {
    valid: Boolean(valid),
    errors: valid ? [] : (validate.errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message}`),
  };
}
