import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDatasetVisualizations,
  DateRangeValidationError,
  parseDateRange,
  toRecordDateWhere
} from "../apps/web/src/lib/dashboard-data.ts";

test("parseDateRange handles full-day to boundaries", () => {
  const range = parseDateRange("http://localhost?from=2026-08-01&to=2026-08-09");

  assert.equal(range.from?.toISOString(), "2026-08-01T00:00:00.000Z");
  assert.equal(range.to?.toISOString(), "2026-08-09T23:59:59.999Z");
  assert.deepEqual(toRecordDateWhere(range), {
    timestamp: {
      gte: range.from,
      lte: range.to
    }
  });
});

test("parseDateRange rejects invalid or inverted date filters", () => {
  assert.throws(
    () => parseDateRange("http://localhost?from=not-a-date"),
    DateRangeValidationError
  );
  assert.throws(
    () => parseDateRange("http://localhost?from=2026-08-10&to=2026-08-09"),
    /From date must be before To date/
  );
});

test("buildDatasetVisualizations aggregates metrics and dimensions", () => {
  const visualizations = buildDatasetVisualizations([
    {
      timestamp: new Date("2026-08-09T01:00:00.000Z"),
      payload: {},
      metrics: { revenue: 100, orders: 2 },
      dimensions: { channel: "Organic" }
    },
    {
      timestamp: new Date("2026-08-09T02:00:00.000Z"),
      payload: {},
      metrics: { revenue: 50, orders: 1 },
      dimensions: { channel: "Paid" }
    }
  ]);

  assert.deepEqual(visualizations.line, [
    { date: "2026-08-09", records: 2, value: 153 }
  ]);
  assert.deepEqual(visualizations.bars, [
    { name: "revenue", value: 150 },
    { name: "orders", value: 3 }
  ]);
  assert.deepEqual(visualizations.pie, [
    { name: "Organic", value: 1 },
    { name: "Paid", value: 1 }
  ]);
  assert.equal(visualizations.totalRecords, 2);
});
