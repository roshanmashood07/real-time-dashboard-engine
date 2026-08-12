const { PrismaClient } = require("@prisma/client");
const { hash } = require("bcryptjs");

const prisma = new PrismaClient();

const demoEmail = "demo@novalink.local";
const demoPassword = "Password123!";

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

async function main() {
  const passwordHash = await hash(demoPassword, 12);

  const tenant = await prisma.tenant.upsert({
    where: { slug: "novalink-demo" },
    update: {},
    create: {
      name: "NovaLink Demo",
      slug: "novalink-demo"
    }
  });

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      name: "Demo User",
      passwordHash,
      role: "ADMIN",
      tenantId: tenant.id
    },
    create: {
      email: demoEmail,
      name: "Demo User",
      passwordHash,
      role: "ADMIN",
      tenantId: tenant.id
    }
  });

  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      theme: "dark",
      defaultDateRange: "30d",
      refreshIntervalSec: 30
    }
  });

  const dataset = await prisma.dataset.upsert({
    where: { id: "seed-revenue-events" },
    update: {
      ownerId: user.id,
      name: "Seed Revenue Events",
      description: "Development seed data for validating analytics flows."
    },
    create: {
      id: "seed-revenue-events",
      ownerId: user.id,
      name: "Seed Revenue Events",
      description: "Development seed data for validating analytics flows.",
      sourceType: "FILE"
    }
  });

  const existingRecords = await prisma.dataRecord.count({
    where: { datasetId: dataset.id }
  });

  if (existingRecords === 0) {
    await prisma.dataRecord.createMany({
      data: Array.from({ length: 14 }, (_, index) => {
        const revenue = 1200 + index * 175;
        const timestamp = daysAgo(13 - index);

        return {
          datasetId: dataset.id,
          timestamp,
          payload: {
            timestamp: timestamp.toISOString(),
            channel: index % 2 === 0 ? "Direct" : "Partner",
            region: index % 3 === 0 ? "EMEA" : "NA",
            revenue
          },
          metrics: { revenue },
          dimensions: {
            channel: index % 2 === 0 ? "Direct" : "Partner",
            region: index % 3 === 0 ? "EMEA" : "NA"
          }
        };
      })
    });
  }

  await prisma.dataSource.upsert({
    where: { id: "seed-csv-source" },
    update: {
      ownerId: user.id,
      datasetId: dataset.id,
      status: "CONNECTED"
    },
    create: {
      id: "seed-csv-source",
      ownerId: user.id,
      datasetId: dataset.id,
      name: "Seed CSV Source",
      type: "FILE",
      status: "CONNECTED",
      config: { mode: "seed" }
    }
  });

  await prisma.alert.upsert({
    where: { id: "seed-high-revenue-alert" },
    update: {
      ownerId: user.id,
      datasetId: dataset.id
    },
    create: {
      id: "seed-high-revenue-alert",
      ownerId: user.id,
      datasetId: dataset.id,
      name: "High revenue spike",
      metric: "revenue",
      condition: "GREATER_THAN",
      threshold: 2500,
      severity: "HIGH",
      evaluationWindow: "30d"
    }
  });

  await prisma.activityLog.create({
    data: {
      ownerId: user.id,
      datasetId: dataset.id,
      type: "DATASET_CREATED",
      message: "Seed workspace verified."
    }
  });

  console.log(`Seeded demo user ${demoEmail} with password ${demoPassword}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
