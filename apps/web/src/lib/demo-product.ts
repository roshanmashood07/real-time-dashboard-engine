type DemoAlert = {
  id: string;
  condition: string;
  createdAt: string;
  currentValue: number | null;
  datasetId: string;
  datasetName: string;
  enabled: boolean;
  evaluationWindow: string;
  lastTriggeredAt: string | null;
  metric: string;
  name: string;
  severity: string;
  status: string;
  threshold: number;
  updatedAt: string;
};

type DemoAlertEvent = {
  id: string;
  alertId: string;
  createdAt: string;
  message: string;
  status: string;
  value: number | null;
};

type DemoSource = {
  id: string;
  config: Record<string, unknown> | null;
  createdAt: string;
  datasetId: string | null;
  enabled: boolean;
  lastTestedAt: string | null;
  name: string;
  status: string;
  type: string;
  updatedAt: string;
};

type DemoPreferences = {
  alertNotifications: boolean;
  compactTables: boolean;
  defaultDashboard: string;
  defaultDateRange: string;
  emailNotifications: boolean;
  refreshIntervalSec: number;
  theme: string;
};

const now = new Date().toISOString();

let demoPreferences: DemoPreferences = {
  alertNotifications: true,
  compactTables: false,
  defaultDashboard: "overview",
  defaultDateRange: "30d",
  emailNotifications: false,
  refreshIntervalSec: 30,
  theme: "dark"
};

let demoAlerts: DemoAlert[] = [
  {
    id: "demo-alert-revenue",
    condition: "GREATER_THAN",
    createdAt: now,
    currentValue: 4430,
    datasetId: "demo-revenue",
    datasetName: "Revenue Events",
    enabled: true,
    evaluationWindow: "30d",
    lastTriggeredAt: now,
    metric: "revenue",
    name: "Revenue spike",
    severity: "HIGH",
    status: "TRIGGERED",
    threshold: 4000,
    updatedAt: now
  }
];

let demoAlertEvents: DemoAlertEvent[] = [
  {
    id: "demo-alert-event-1",
    alertId: "demo-alert-revenue",
    createdAt: now,
    message: "Revenue spike triggered on Revenue Events: revenue is 4430.",
    status: "TRIGGERED",
    value: 4430
  }
];

let demoSources: DemoSource[] = [
  {
    id: "demo-source-csv",
    config: { mode: "demo" },
    createdAt: now,
    datasetId: "demo-revenue",
    enabled: true,
    lastTestedAt: now,
    name: "Revenue CSV Import",
    status: "CONNECTED",
    type: "FILE",
    updatedAt: now
  },
  {
    id: "demo-source-manual",
    config: null,
    createdAt: now,
    datasetId: "demo-ops",
    enabled: true,
    lastTestedAt: null,
    name: "Manual Operations Entry",
    status: "CONNECTED",
    type: "MANUAL",
    updatedAt: now
  }
];

export function demoSettings() {
  return demoPreferences;
}

export function updateDemoSettings(values: Partial<DemoPreferences>) {
  demoPreferences = {
    ...demoPreferences,
    ...values
  };

  return demoPreferences;
}

export function demoAlertList() {
  return {
    alerts: demoAlerts,
    events: demoAlertEvents
  };
}

export function demoAlertDetail(alertId: string) {
  const alert = demoAlerts.find((candidate) => candidate.id === alertId);

  if (!alert) {
    return null;
  }

  return {
    alert,
    events: demoAlertEvents.filter((event) => event.alertId === alertId)
  };
}

export function createDemoAlert(input: Omit<DemoAlert, "createdAt" | "currentValue" | "id" | "lastTriggeredAt" | "status" | "updatedAt">) {
  const alert: DemoAlert = {
    ...input,
    id: `demo-alert-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    currentValue: null,
    lastTriggeredAt: null,
    status: input.enabled ? "ACTIVE" : "DISABLED",
    updatedAt: new Date().toISOString()
  };

  demoAlerts.unshift(alert);

  return alert;
}

export function updateDemoAlert(alertId: string, input: Partial<DemoAlert>) {
  const index = demoAlerts.findIndex((candidate) => candidate.id === alertId);

  if (index === -1) {
    return null;
  }

  demoAlerts[index] = {
    ...demoAlerts[index],
    ...input,
    updatedAt: new Date().toISOString()
  };

  return demoAlerts[index];
}

export function deleteDemoAlert(alertId: string) {
  const count = demoAlerts.length;
  demoAlerts = demoAlerts.filter((alert) => alert.id !== alertId);
  demoAlertEvents = demoAlertEvents.filter((event) => event.alertId !== alertId);

  return demoAlerts.length !== count;
}

export function addDemoAlertEvent(alertId: string, status: string, message: string) {
  const event = {
    id: `demo-event-${Date.now().toString(36)}`,
    alertId,
    createdAt: new Date().toISOString(),
    message,
    status,
    value: null
  };

  demoAlertEvents.unshift(event);

  return event;
}

export function demoSourceList() {
  return demoSources;
}

export function createDemoSource(input: Omit<DemoSource, "createdAt" | "id" | "lastTestedAt" | "status" | "updatedAt">) {
  const source = {
    ...input,
    id: `demo-source-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    lastTestedAt: null,
    status: input.type === "API" ? "NOT_CONFIGURED" : "CONNECTED",
    updatedAt: new Date().toISOString()
  };

  demoSources.unshift(source);

  return source;
}

export function updateDemoSource(sourceId: string, input: Partial<DemoSource>) {
  const index = demoSources.findIndex((source) => source.id === sourceId);

  if (index === -1) {
    return null;
  }

  demoSources[index] = {
    ...demoSources[index],
    ...input,
    updatedAt: new Date().toISOString()
  };

  return demoSources[index];
}

export function deleteDemoSource(sourceId: string) {
  const count = demoSources.length;
  demoSources = demoSources.filter((source) => source.id !== sourceId);

  return demoSources.length !== count;
}
