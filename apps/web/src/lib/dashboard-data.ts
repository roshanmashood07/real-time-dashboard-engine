type StoredRecord = {
  timestamp: Date;
  payload: unknown;
  metrics: unknown;
  dimensions: unknown;
};

export type DateRange = {
  from?: Date;
  to?: Date;
};

export class DateRangeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DateRangeValidationError";
  }
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseDateParam(value: string | null, label: string, endOfDay = false) {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new DateRangeValidationError(`${label} date is invalid.`);
  }

  if (endOfDay && value.length === 10) {
    date.setUTCHours(23, 59, 59, 999);
  }

  return date;
}

export function parseDateRange(url: string): DateRange {
  const { searchParams } = new URL(url);
  const from = parseDateParam(searchParams.get("from"), "From");
  const to = parseDateParam(searchParams.get("to"), "To", true);

  if (from && to && from > to) {
    throw new DateRangeValidationError("From date must be before To date.");
  }

  return { from, to };
}

export function toRecordDateWhere(range: DateRange) {
  if (!range.from && !range.to) {
    return {};
  }

  return {
    timestamp: {
      ...(range.from ? { gte: range.from } : {}),
      ...(range.to ? { lte: range.to } : {})
    }
  };
}

export function buildDatasetVisualizations(records: StoredRecord[]) {
  const dailyTotals = new Map<string, { date: string; value: number; records: number }>();
  const metricTotals = new Map<string, number>();
  const dimensionTotals = new Map<string, number>();
  let activeDimensionKey: string | null = null;

  for (const record of records) {
    const date = toDateKey(record.timestamp);
    const metrics = isObjectRecord(record.metrics) ? record.metrics : {};
    const dimensions = isObjectRecord(record.dimensions) ? record.dimensions : {};
    const numericValues = Object.values(metrics).filter(
      (value): value is number => typeof value === "number" && Number.isFinite(value)
    );
    const lineValue =
      numericValues.length > 0
        ? numericValues.reduce((total, value) => total + value, 0)
        : 1;
    const existingDaily = dailyTotals.get(date) ?? {
      date,
      value: 0,
      records: 0
    };

    existingDaily.value += lineValue;
    existingDaily.records += 1;
    dailyTotals.set(date, existingDaily);

    for (const [key, value] of Object.entries(metrics)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        metricTotals.set(key, (metricTotals.get(key) ?? 0) + value);
      }
    }

    if (!activeDimensionKey) {
      activeDimensionKey =
        Object.keys(dimensions).find((key) => key.toLowerCase() !== "timestamp") ??
        null;
    }

    if (activeDimensionKey) {
      const dimensionValue = dimensions[activeDimensionKey];

      if (typeof dimensionValue === "string") {
        dimensionTotals.set(
          dimensionValue,
          (dimensionTotals.get(dimensionValue) ?? 0) + 1
        );
      }
    }
  }

  const line = Array.from(dailyTotals.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const bars = Array.from(metricTotals.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
  const pie = Array.from(dimensionTotals.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return {
    line,
    bars:
      bars.length > 0
        ? bars
        : [{ name: "Records", value: records.length }],
    pie:
      pie.length > 0
        ? pie
        : [{ name: "Records", value: records.length }],
    dimensionKey: activeDimensionKey,
    totalRecords: records.length
  };
}
