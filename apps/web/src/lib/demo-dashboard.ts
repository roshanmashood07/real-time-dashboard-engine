import { buildDatasetVisualizations } from "@/lib/dashboard-data";
import type { NormalizedRecord } from "@/lib/data-ingestion";

const now = new Date();

function daysAgo(days: number) {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  return date;
}

type DemoDataset = {
  id: string;
  name: string;
  description: string;
  sourceType: string;
  createdAt: string;
  _count: {
    records: number;
  };
};

type DemoRecord = {
  id: string;
  createdAt: Date;
  timestamp: Date;
  payload: Record<string, unknown>;
  metrics: Record<string, number>;
  dimensions: Record<string, string>;
};

type DemoActivityLog = {
  id: string;
  createdAt: string;
  message: string;
  type: string;
};

let demoDatasets: DemoDataset[] = [
  {
    id: "demo-revenue",
    name: "Revenue Events",
    description: "Demo sales and channel performance data.",
    sourceType: "MANUAL",
    createdAt: daysAgo(21).toISOString(),
    _count: { records: 18 }
  },
  {
    id: "demo-ops",
    name: "Operations Metrics",
    description: "Demo fulfillment and quality signals.",
    sourceType: "FILE",
    createdAt: daysAgo(14).toISOString(),
    _count: { records: 12 }
  },
  {
    id: "demo-growth",
    name: "Growth Funnel",
    description: "Demo acquisition and activation records.",
    sourceType: "API",
    createdAt: daysAgo(7).toISOString(),
    _count: { records: 15 }
  }
];

const demoRecordsByDataset: Record<string, DemoRecord[]> = {
  "demo-revenue": Array.from({ length: 18 }, (_, index) => ({
    id: `demo-revenue-record-${index}`,
    createdAt: daysAgo(17 - index),
    timestamp: daysAgo(17 - index),
    payload: {
      timestamp: daysAgo(17 - index).toISOString(),
      channel: ["Organic", "Paid", "Partner"][index % 3],
      revenue: 1200 + index * 190,
      orders: 20 + index * 2
    },
    metrics: {
      revenue: 1200 + index * 190,
      orders: 20 + index * 2
    },
    dimensions: {
      channel: ["Organic", "Paid", "Partner"][index % 3]
    }
  })),
  "demo-ops": Array.from({ length: 12 }, (_, index) => ({
    id: `demo-ops-record-${index}`,
    createdAt: daysAgo(11 - index),
    timestamp: daysAgo(11 - index),
    payload: {
      timestamp: daysAgo(11 - index).toISOString(),
      region: ["North", "South", "West"][index % 3],
      shipments: 80 + index * 8,
      defects: Math.max(2, 12 - index)
    },
    metrics: {
      shipments: 80 + index * 8,
      defects: Math.max(2, 12 - index)
    },
    dimensions: {
      region: ["North", "South", "West"][index % 3]
    }
  })),
  "demo-growth": Array.from({ length: 15 }, (_, index) => ({
    id: `demo-growth-record-${index}`,
    createdAt: daysAgo(14 - index),
    timestamp: daysAgo(14 - index),
    payload: {
      timestamp: daysAgo(14 - index).toISOString(),
      segment: ["SMB", "Mid-Market", "Enterprise"][index % 3],
      signups: 32 + index * 5,
      activations: 14 + index * 3
    },
    metrics: {
      signups: 32 + index * 5,
      activations: 14 + index * 3
    },
    dimensions: {
      segment: ["SMB", "Mid-Market", "Enterprise"][index % 3]
    }
  }))
};

const demoActivityByDataset: Record<string, DemoActivityLog[]> = {
  "demo-revenue": [
    {
      id: "demo-activity-revenue-1",
      createdAt: now.toISOString(),
      message: "Revenue CSV Import connected.",
      type: "SOURCE_CREATED"
    },
    {
      id: "demo-activity-revenue-2",
      createdAt: daysAgo(1).toISOString(),
      message: "Revenue spike alert evaluated.",
      type: "ALERT_UPDATED"
    }
  ],
  "demo-ops": [
    {
      id: "demo-activity-ops-1",
      createdAt: daysAgo(2).toISOString(),
      message: "Manual Operations Entry connected.",
      type: "SOURCE_CREATED"
    }
  ],
  "demo-growth": [
    {
      id: "demo-activity-growth-1",
      createdAt: daysAgo(3).toISOString(),
      message: "Growth Funnel dataset created.",
      type: "DATASET_CREATED"
    }
  ]
};

export function isDemoUser(userId: string | undefined) {
  return userId === "demo-user";
}

function isWithinRange(date: Date, from?: Date, to?: Date) {
  if (from && date < from) {
    return false;
  }

  if (to && date > to) {
    return false;
  }

  return true;
}

function matchesSearch(dataset: DemoDataset, search: string) {
  if (!search) {
    return true;
  }

  const haystack = `${dataset.name} ${dataset.description}`.toLowerCase();

  return haystack.includes(search.toLowerCase());
}

function scopedRecords(datasetId: string, from?: Date, to?: Date) {
  return (demoRecordsByDataset[datasetId] ?? []).filter((record) =>
    isWithinRange(record.timestamp, from, to)
  );
}

export function demoSummary({
  from,
  search,
  to
}: {
  from?: Date;
  search?: string;
  to?: Date;
} = {}) {
  const hasDateFilter = Boolean(from || to);
  const datasets = demoDatasets
    .filter((dataset) => matchesSearch(dataset, search ?? ""))
    .map((dataset) => ({
      ...dataset,
      _count: {
        records: scopedRecords(dataset.id, from, to).length
      }
    }))
    .filter((dataset) => !hasDateFilter || dataset._count.records > 0);

  return {
    kpis: {
      activeDatasets: datasets.length,
      totalRecords: datasets.reduce(
        (total, dataset) => total + dataset._count.records,
        0
      )
    },
    datasets
  };
}

export function demoDatasetList() {
  return demoSummary().datasets;
}

export function createDemoDataset({
  description,
  name
}: {
  description: string | null;
  name: string;
}) {
  const dataset = {
    id: `demo-custom-${Date.now().toString(36)}`,
    name,
    description: description ?? "Demo dataset.",
    sourceType: "MANUAL",
    createdAt: new Date().toISOString(),
    _count: { records: 0 }
  };

  demoDatasets.unshift(dataset);
  demoRecordsByDataset[dataset.id] = [];
  demoActivityByDataset[dataset.id] = [
    {
      id: `demo-activity-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      message: `Dataset ${name} created.`,
      type: "DATASET_CREATED"
    }
  ];

  return dataset;
}

export function updateDemoDataset(
  datasetId: string,
  {
    description,
    name
  }: {
    description?: string | null;
    name?: string;
  }
) {
  const dataset = demoDatasets.find((candidate) => candidate.id === datasetId);

  if (!dataset) {
    return null;
  }

  if (name) {
    dataset.name = name;
  }

  if (description !== undefined) {
    dataset.description = description ?? "Demo dataset.";
  }

  return dataset;
}

export function addDemoRecords(datasetId: string, records: NormalizedRecord[]) {
  const dataset = demoDatasets.find((candidate) => candidate.id === datasetId);

  if (!dataset) {
    return false;
  }

  const existingRecords = demoRecordsByDataset[datasetId] ?? [];
  demoRecordsByDataset[datasetId] = [
    ...existingRecords,
    ...records.map((record, index) => ({
      id: `demo-record-${Date.now().toString(36)}-${index}`,
      createdAt: new Date(),
      timestamp: record.timestamp,
      payload: record.payload,
      metrics: record.metrics ?? {},
      dimensions: record.dimensions ?? {}
    }))
  ];

  dataset._count.records = demoRecordsByDataset[datasetId].length;

  return true;
}

export function demoDatasetDetails(
  datasetId: string,
  { from, to }: { from?: Date; to?: Date } = {}
) {
  const dataset = demoDatasets.find((candidate) => candidate.id === datasetId);

  if (!dataset) {
    return null;
  }

  const records = scopedRecords(dataset.id, from, to);

  return {
    dataset: {
      id: dataset.id,
      name: dataset.name,
      description: dataset.description
    },
    visualizations: buildDatasetVisualizations(records)
  };
}

export function demoDatasetFull(datasetId: string) {
  const dataset = demoDatasets.find((candidate) => candidate.id === datasetId);

  if (!dataset) {
    return null;
  }

  const records = demoRecordsByDataset[datasetId] ?? [];

  return {
    dataset: {
      ...dataset,
      _count: { records: records.length }
    },
    activityLogs: demoActivityByDataset[datasetId] ?? [],
    records: records.map((record) => ({
      id: record.id,
      createdAt: record.createdAt.toISOString(),
      timestamp: record.timestamp.toISOString(),
      payload: record.payload,
      metrics: record.metrics,
      dimensions: record.dimensions
    }))
  };
}

export function deleteDemoDataset(datasetId: string) {
  const exists = demoDatasets.some((dataset) => dataset.id === datasetId);

  if (!exists) {
    return false;
  }

  demoDatasets = demoDatasets.filter((dataset) => dataset.id !== datasetId);
  delete demoRecordsByDataset[datasetId];
  delete demoActivityByDataset[datasetId];

  return true;
}

export function deleteDemoRecords(
  datasetId: string,
  { from, ids, to }: { from?: Date; ids?: string[]; to?: Date } = {}
) {
  if (!demoDatasets.some((dataset) => dataset.id === datasetId)) {
    return null;
  }

  const records = demoRecordsByDataset[datasetId] ?? [];
  const hasDateFilter = Boolean(from || to);
  const idSet = new Set(ids ?? []);
  const nextRecords = ids?.length
    ? records.filter((record) => !idSet.has(record.id))
    : hasDateFilter
      ? records.filter((record) => !isWithinRange(record.timestamp, from, to))
      : [];
  const deleted = records.length - nextRecords.length;

  demoRecordsByDataset[datasetId] = nextRecords;
  const dataset = demoDatasets.find((candidate) => candidate.id === datasetId);

  if (dataset) {
    dataset._count.records = nextRecords.length;
  }

  return deleted;
}
