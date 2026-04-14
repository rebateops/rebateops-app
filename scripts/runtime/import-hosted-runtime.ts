import fs from "node:fs/promises";
import path from "node:path";

function parseNamedArg(name: string) {
  const direct = process.argv.find((value) => value.startsWith(`--${name}=`));
  return direct ? direct.slice(name.length + 3) : null;
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

function buildBasicAuthHeader() {
  const username = process.env.REBATEOPS_OPERATOR_USER?.trim();
  const password = process.env.REBATEOPS_OPERATOR_PASSWORD?.trim();

  if (!username || !password) {
    return null;
  }

  return `Basic ${Buffer.from(`${username}:${password}`, "utf8").toString("base64")}`;
}

const baseUrlArg = parseNamedArg("baseUrl");
const packageArg = parseNamedArg("package");
const importedByArg = parseNamedArg("importedBy");

const baseUrl = normalizeBaseUrl(
  baseUrlArg || process.env.REBATEOPS_BASE_URL || process.env.APP_URL || "",
);

if (!baseUrl) {
  throw new Error("Provide --baseUrl=<hosted-app-url> or set REBATEOPS_BASE_URL.");
}

if (!packageArg) {
  throw new Error("Provide --package=/absolute/path/to/rebateops-runtime-package.tar.gz.");
}

const packagePath = path.resolve(packageArg);

async function main() {
  const fileBuffer = await fs.readFile(packagePath);
  const headers = new Headers();
  const basicAuth = buildBasicAuthHeader();

  if (basicAuth) {
    headers.set("authorization", basicAuth);
  }

  const formData = new FormData();
  formData.set(
    "file",
    new File([fileBuffer], path.basename(packagePath), { type: "application/gzip" }),
  );
  formData.set("importedBy", importedByArg || process.env.USER || "operator");

  const response = await fetch(`${baseUrl}/api/admin/runtime/import`, {
    method: "POST",
    headers,
    body: formData,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      `/api/admin/runtime/import failed with ${response.status}: ${
        payload.error || JSON.stringify(payload)
      }`,
    );
  }

  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
