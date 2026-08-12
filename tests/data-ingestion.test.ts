import assert from "node:assert/strict";
import { test } from "node:test";
import {
  IngestionValidationError,
  parseCsvRecords,
  parseManualRecord
} from "../apps/web/src/lib/data-ingestion.ts";

test("parseCsvRecords normalizes metrics, dimensions, and timestamps", () => {
  const records = parseCsvRecords(
    "timestamp,channel,revenue,active\n2026-08-09T12:00:00.000Z,Organic,125.5,true"
  );

  assert.equal(records.length, 1);
  assert.equal(records[0]?.timestamp.toISOString(), "2026-08-09T12:00:00.000Z");
  assert.deepEqual(records[0]?.metrics, { revenue: 125.5 });
  assert.deepEqual(records[0]?.dimensions, {
    active: "true",
    channel: "Organic",
    timestamp: "2026-08-09T12:00:00.000Z"
  });
});

test("parseCsvRecords rejects empty and malformed CSV input", () => {
  assert.throws(() => parseCsvRecords(""), IngestionValidationError);
  assert.throws(() => parseCsvRecords('"unterminated'), IngestionValidationError);
});

test("parseCsvRecords rejects overly large row counts", () => {
  const rows = ["timestamp,value"];

  for (let index = 0; index < 1001; index += 1) {
    rows.push(`2026-08-09T12:00:00.000Z,${index}`);
  }

  assert.throws(() => parseCsvRecords(rows.join("\n")), /limited to 1000 rows/);
});

test("parseManualRecord validates JSON object shape and field sizes", () => {
  assert.deepEqual(parseManualRecord('{"source":"manual","value":42}').metrics, {
    value: 42
  });
  assert.throws(() => parseManualRecord("[]"), /JSON object/);
  assert.throws(
    () => parseManualRecord(JSON.stringify({ value: "x".repeat(10_001) })),
    /10000 characters/
  );
});
