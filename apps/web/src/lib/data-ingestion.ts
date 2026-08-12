import { parse } from "csv-parse/sync";

const MAX_CSV_BYTES = 1_000_000;
const MAX_CSV_ROWS = 1_000;
const MAX_FIELD_CHARS = 10_000;

export type NormalizedRecord = {
  timestamp: Date;
  payload: JsonObject;
  metrics: Record<string, number> | null;
  dimensions: Record<string, string> | null;
};

type JsonPrimitive = string | number | boolean | null;
type JsonObject = Record<string, JsonPrimitive>;

export class IngestionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IngestionValidationError";
  }
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeKey(key: string) {
  return key.trim();
}

function normalizeValue(value: unknown): JsonPrimitive {
  if (value === null) {
    return null;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new IngestionValidationError("Numeric values must be finite.");
    }

    return value;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value !== "string") {
    throw new IngestionValidationError(
      "Record values must be strings, numbers, booleans, or null."
    );
  }

  const trimmed = value.trim();

  if (trimmed === "") {
    return null;
  }

  if (trimmed.length > MAX_FIELD_CHARS) {
    throw new IngestionValidationError(
      `Record values must be ${MAX_FIELD_CHARS} characters or fewer.`
    );
  }

  const numericValue = Number(trimmed);

  if (!Number.isNaN(numericValue) && Number.isFinite(numericValue)) {
    return numericValue;
  }

  if (trimmed.toLowerCase() === "true") {
    return true;
  }

  if (trimmed.toLowerCase() === "false") {
    return false;
  }

  return trimmed;
}

function normalizePayload(input: Record<string, unknown>) {
  const payload: JsonObject = {};

  for (const [rawKey, rawValue] of Object.entries(input)) {
    const key = normalizeKey(rawKey);

    if (!key) {
      continue;
    }

    payload[key] = normalizeValue(rawValue);
  }

  if (Object.keys(payload).length === 0) {
    throw new IngestionValidationError("Record must include at least one field.");
  }

  return payload;
}

function extractTimestamp(payload: JsonObject) {
  const timestampValue =
    payload.timestamp ?? payload.Timestamp ?? payload.createdAt ?? payload.date;

  if (typeof timestampValue !== "string" && typeof timestampValue !== "number") {
    return new Date();
  }

  const parsed = new Date(timestampValue);

  if (Number.isNaN(parsed.getTime())) {
    throw new IngestionValidationError("Timestamp field is not a valid date.");
  }

  return parsed;
}

function splitMetricsAndDimensions(payload: JsonObject) {
  const metrics: Record<string, number> = {};
  const dimensions: Record<string, string> = {};

  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === "number") {
      metrics[key] = value;
      continue;
    }

    if (typeof value === "string" || typeof value === "boolean") {
      dimensions[key] = String(value);
    }
  }

  return {
    metrics: Object.keys(metrics).length > 0 ? metrics : null,
    dimensions: Object.keys(dimensions).length > 0 ? dimensions : null
  };
}

export function normalizeRecord(input: unknown): NormalizedRecord {
  if (!isObjectRecord(input)) {
    throw new IngestionValidationError("Record payload must be a JSON object.");
  }

  const payload = normalizePayload(input);
  const { metrics, dimensions } = splitMetricsAndDimensions(payload);

  return {
    timestamp: extractTimestamp(payload),
    payload,
    metrics,
    dimensions
  };
}

export function parseCsvRecords(csvText: string): NormalizedRecord[] {
  if (!csvText.trim()) {
    throw new IngestionValidationError("CSV file is empty.");
  }

  if (Buffer.byteLength(csvText, "utf8") > MAX_CSV_BYTES) {
    throw new IngestionValidationError("CSV file must be 1 MB or smaller.");
  }

  let rows: Array<Record<string, unknown>>;

  try {
    rows = parse(csvText, {
      bom: true,
      columns: true,
      skip_empty_lines: true,
      trim: true
    }) as Array<Record<string, unknown>>;
  } catch {
    throw new IngestionValidationError("CSV file could not be parsed.");
  }

  if (rows.length === 0) {
    throw new IngestionValidationError("CSV file must include at least one data row.");
  }

  if (rows.length > MAX_CSV_ROWS) {
    throw new IngestionValidationError(`CSV upload is limited to ${MAX_CSV_ROWS} rows.`);
  }

  return rows.map((row) => normalizeRecord(row));
}

export function parseManualRecord(jsonText: string) {
  if (!jsonText.trim()) {
    throw new IngestionValidationError("Manual record JSON is required.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new IngestionValidationError("Manual record must be valid JSON.");
  }

  return normalizeRecord(parsed);
}
