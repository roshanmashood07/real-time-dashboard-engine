import { prisma } from "@dashboard/db";
import type { AlertCondition, AlertStatus, ActivityType } from "@dashboard/db";

export type FlatRecord = {
  id?: string;
  createdAt?: Date | string;
  dimensions?: unknown;
  metrics?: unknown;
  payload: unknown;
  timestamp: Date | string;
};

export function objectFromJson(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

export function inferSchema(records: FlatRecord[]) {
  const fieldStats = new Map<
    string,
    {
      name: string;
      type: string;
      nulls: number;
      values: Set<string>;
      occurrences: number;
    }
  >();

  for (const record of records) {
    const payload = objectFromJson(record.payload);

    for (const [name, value] of Object.entries(payload)) {
      const existing =
        fieldStats.get(name) ??
        {
          name,
          type: "unknown",
          nulls: 0,
          values: new Set<string>(),
          occurrences: 0
        };

      existing.occurrences += 1;

      if (value === null || value === undefined || value === "") {
        existing.nulls += 1;
      } else {
        existing.type = detectType(value);
        existing.values.add(String(value));
      }

      fieldStats.set(name, existing);
    }
  }

  return Array.from(fieldStats.values()).map((field) => ({
    name: field.name,
    type: field.type,
    nulls: field.nulls,
    unique: field.values.size,
    fillRate:
      records.length === 0
        ? 0
        : Math.round((field.occurrences / records.length) * 100)
  }));
}

export function detectType(value: unknown) {
  if (typeof value === "number") {
    return "number";
  }

  if (typeof value === "boolean") {
    return "boolean";
  }

  if (typeof value === "string") {
    return Number.isFinite(Date.parse(value)) ? "date" : "string";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  if (typeof value === "object") {
    return "object";
  }

  return "unknown";
}

export function metricFields(records: FlatRecord[]) {
  const fields = new Set<string>();

  for (const record of records) {
    const metrics = objectFromJson(record.metrics);

    for (const [key, value] of Object.entries(metrics)) {
      if (typeof value === "number") {
        fields.add(key);
      }
    }

    const payload = objectFromJson(record.payload);

    for (const [key, value] of Object.entries(payload)) {
      if (typeof value === "number") {
        fields.add(key);
      }
    }
  }

  return Array.from(fields).sort();
}

export function dimensionFields(records: FlatRecord[]) {
  const fields = new Set<string>();

  for (const record of records) {
    const dimensions = objectFromJson(record.dimensions);

    for (const [key, value] of Object.entries(dimensions)) {
      if (typeof value === "string" || typeof value === "boolean") {
        fields.add(key);
      }
    }

    const payload = objectFromJson(record.payload);

    for (const [key, value] of Object.entries(payload)) {
      if (typeof value === "string" || typeof value === "boolean") {
        fields.add(key);
      }
    }
  }

  return Array.from(fields).sort();
}

export function recordMetricValue(record: FlatRecord, metric: string) {
  const metrics = objectFromJson(record.metrics);
  const payload = objectFromJson(record.payload);
  const value = metrics[metric] ?? payload[metric];

  return typeof value === "number" ? value : null;
}

export function evaluateCondition(
  value: number,
  condition: AlertCondition,
  threshold: number
) {
  switch (condition) {
    case "GREATER_THAN":
      return value > threshold;
    case "GREATER_THAN_OR_EQUAL":
      return value >= threshold;
    case "LESS_THAN":
      return value < threshold;
    case "LESS_THAN_OR_EQUAL":
      return value <= threshold;
    case "EQUAL":
      return value === threshold;
    case "NOT_EQUAL":
      return value !== threshold;
    default:
      return false;
  }
}

export function latestMetricValue(records: FlatRecord[], metric: string) {
  for (const record of [...records].sort((left, right) => {
    return new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime();
  })) {
    const value = recordMetricValue(record, metric);

    if (value !== null) {
      return value;
    }
  }

  return null;
}

export async function logActivity({
  datasetId,
  message,
  metadata,
  ownerId,
  type
}: {
  datasetId?: string;
  message: string;
  metadata?: Record<string, unknown>;
  ownerId: string;
  type: ActivityType;
}) {
  await prisma.activityLog
    .create({
      data: {
        datasetId,
        message,
        metadata: metadata as never,
        ownerId,
        type
      }
    })
    .catch((error) => {
      console.error("Activity log failed", error);
    });
}

export async function evaluateAlertsForUser(ownerId: string, datasetId?: string) {
  const alerts = await prisma.alert.findMany({
    where: {
      enabled: true,
      ownerId,
      ...(datasetId ? { datasetId } : {})
    },
    include: {
      dataset: {
        select: {
          id: true,
          name: true,
          records: {
            orderBy: { timestamp: "desc" },
            take: 1000,
            select: {
              metrics: true,
              payload: true,
              timestamp: true
            }
          }
        }
      }
    }
  });

  const now = new Date();

  for (const alert of alerts) {
    const currentValue = latestMetricValue(alert.dataset.records, alert.metric);
    const triggered =
      currentValue !== null &&
      evaluateCondition(currentValue, alert.condition, alert.threshold);
    const nextStatus: AlertStatus = triggered ? "TRIGGERED" : "ACTIVE";
    const wasTriggered = alert.status === "TRIGGERED";

    await prisma.alert.update({
      where: { id: alert.id },
      data: {
        currentValue,
        lastEvaluatedAt: now,
        lastTriggeredAt: triggered ? now : alert.lastTriggeredAt,
        status: alert.enabled ? nextStatus : "DISABLED"
      }
    });

    if (triggered && !wasTriggered) {
      const message = `${alert.name} triggered on ${alert.dataset.name}: ${alert.metric} is ${currentValue}.`;

      await prisma.alertEvent.create({
        data: {
          alertId: alert.id,
          message,
          ownerId,
          status: "TRIGGERED",
          value: currentValue
        }
      });

      await logActivity({
        datasetId: alert.datasetId,
        message,
        ownerId,
        type: "ALERT_TRIGGERED"
      });
    }
  }
}
