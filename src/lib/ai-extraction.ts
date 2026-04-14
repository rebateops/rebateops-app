import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import type { DocumentAsset, JobRecord } from "./rebate-records";

const extractionSchema = z.object({
  summary: z.string().min(1),
  suggestions: z
    .array(
      z.object({
        field: z.enum([
          "accountHolder",
          "installAddress",
          "utilityTerritory",
          "installDate",
          "contractorName",
          "contractorPhone",
          "equipmentType",
          "manufacturer",
          "modelNumber",
          "serialNumber",
          "installedCost",
          "itemizedInvoice",
          "installNotes",
          "utilityBill",
          "proofOfPayment",
          "customerSignature",
          "accountMatchConfirmed",
          "tenantOccupied",
          "landlordAuthorization",
          "correctionNotice",
        ]),
        value: z.string().min(1),
        confidence: z.number().min(0).max(1),
        rationale: z.string().min(1),
      }),
    )
    .max(6),
});

type ExtractionResult = z.infer<typeof extractionSchema>;

function getClient() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return new OpenAI({ apiKey });
}

const disallowedAiFields = new Set<keyof JobRecord["draft"]>(["accountMatchConfirmed"]);

function buildPrompt(record: JobRecord, asset: DocumentAsset) {
  return [
    "You are reviewing one uploaded rebate packet document.",
    "Extract only fields that are directly supported by the text.",
    "Do not infer or guess missing values.",
    "Prefer fewer high-confidence fields over many weak ones.",
    "Boolean values must be returned as the strings true or false.",
    "Never suggest accountMatchConfirmed. That remains a manual review decision.",
    "If a value is already present on the job draft, only suggest it when the document gives clearer or missing support.",
    "",
    `Document filename: ${asset.filename}`,
    `Document classification: ${asset.classification}`,
    `Current job customer: ${record.customer}`,
    `Current contractor: ${record.contractor}`,
    `Current packet target: ${record.packetTarget}`,
    "",
    "Current draft values:",
    JSON.stringify(record.draft, null, 2),
    "",
    "Document text:",
    asset.extractedText ?? "",
  ].join("\n");
}

export async function runAiExtractionForAsset(record: JobRecord, asset: DocumentAsset) {
  if (!asset.extractedText?.trim()) {
    throw new Error("No extracted text is available for AI review.");
  }

  const client = getClient();
  const response = await client.responses.parse({
    model: process.env.OPENAI_EXTRACTION_MODEL || "gpt-5-mini",
    input: [
      {
        role: "system",
        content:
          "Return structured extraction suggestions for a rebate operations workflow. Only use evidence from the supplied text.",
      },
      {
        role: "user",
        content: buildPrompt(record, asset),
      },
    ],
    text: {
      format: zodTextFormat(extractionSchema, "rebate_document_extraction"),
    },
  });

  if (!response.output_parsed) {
    throw new Error("AI extraction returned no parsed output.");
  }

  const parsed = response.output_parsed as ExtractionResult;

  return {
    summary: parsed.summary,
    suggestions: parsed.suggestions
      .filter((suggestion) => !disallowedAiFields.has(suggestion.field))
      .map((suggestion) => ({
        field: suggestion.field,
        value: suggestion.value,
        source: "ai" as const,
        confidence: suggestion.confidence,
        rationale: suggestion.rationale,
      })),
  };
}
