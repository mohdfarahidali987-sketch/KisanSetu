import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  console.log("🌾 Seeding KisanSetu database...");

  const rawDemoPassword =
    process.env.SEED_DEMO_PASSWORD || "demo-password";
  const hashedPassword = await bcrypt.hash(rawDemoPassword, 10);

  // Create users for mills
  const simbhaoliUser = await prisma.user.upsert({
    where: {
      phone: "9000000001",
    },
    update: {
      password: hashedPassword,
    },
    create: {
      name: "Simbhaoli Sugar Mill",
      phone: "9000000001",
      password: hashedPassword,
      role: "MILL",
    },
  });

  const nanglamalUser = await prisma.user.upsert({
    where: {
      phone: "9000000002",
    },
    update: {
      password: hashedPassword,
    },
    create: {
      name: "Nanglamal Sugar Mill",
      phone: "9000000002",
      password: hashedPassword,
      role: "MILL",
    },
  });

  const mawanaUser = await prisma.user.upsert({
    where: {
      phone: "9000000003",
    },
    update: {
      password: hashedPassword,
    },
    create: {
      name: "Mawana Sugar Mill",
      phone: "9000000003",
      password: hashedPassword,
      role: "MILL",
    },
  });

  // Create mills
  const simbhaoli = await prisma.mill.upsert({
    where: {
      userId: simbhaoliUser.id,
    },
    update: {},
    create: {
      userId: simbhaoliUser.id,
      name: "Simbhaoli Sugar Mill",
      village: "Simbhaoli",
      district: "Hapur",
      state: "Uttar Pradesh",
      latitude: 28.5327,
      longitude: 78.1281,
    },
  });

  const nanglamal = await prisma.mill.upsert({
    where: {
      userId: nanglamalUser.id,
    },
    update: {},
    create: {
      userId: nanglamalUser.id,
      name: "Nanglamal Sugar Mill",
      village: "Nanglamal",
      district: "Meerut",
      state: "Uttar Pradesh",
      latitude: 29.0522,
      longitude: 77.7352,
    },
  });

  const mawana = await prisma.mill.upsert({
    where: {
      userId: mawanaUser.id,
    },
    update: {},
    create: {
      userId: mawanaUser.id,
      name: "Mawana Sugar Mill",
      village: "Mawana",
      district: "Meerut",
      state: "Uttar Pradesh",
      latitude: 29.1039,
      longitude: 77.9216,
    },
  });

  // Create sugarcane rates
  await prisma.millRate.upsert({
    where: {
      id: "simbhaoli-sugarcane-rate",
    },
    update: {
      pricePerQuintal: 350,
    },
    create: {
      id: "simbhaoli-sugarcane-rate",
      millId: simbhaoli.id,
      crop: "SUGARCANE",
      pricePerQuintal: 350,
      transportRateKm: 50,
    },
  });

  await prisma.millRate.upsert({
    where: {
      id: "nanglamal-sugarcane-rate",
    },
    update: {
      pricePerQuintal: 360,
    },
    create: {
      id: "nanglamal-sugarcane-rate",
      millId: nanglamal.id,
      crop: "SUGARCANE",
      pricePerQuintal: 360,
      transportRateKm: 50,
    },
  });

  await prisma.millRate.upsert({
    where: {
      id: "mawana-sugarcane-rate",
    },
    update: {
      pricePerQuintal: 370,
    },
    create: {
      id: "mawana-sugarcane-rate",
      millId: mawana.id,
      crop: "SUGARCANE",
      pricePerQuintal: 370,
      transportRateKm: 50,
    },
  });

  const kolhuUser1 = await prisma.user.upsert({
    where: {
      phone: "9000000011",
    },
    update: {
      password: hashedPassword,
    },
    create: {
      name: "Sharma Kolhu",
      phone: "9000000011",
      password: hashedPassword,
      role: "KOLHU",
    },
  });

  const kolhuUser2 = await prisma.user.upsert({
    where: {
      phone: "9000000012",
    },
    update: {
      password: hashedPassword,
    },
    create: {
      name: "Kisan Kolhu",
      phone: "9000000012",
      password: hashedPassword,
      role: "KOLHU",
    },
  });

  const kolhu1 = await prisma.kolhu.upsert({
    where: {
      userId: kolhuUser1.id,
    },
    update: {},
    create: {
      userId: kolhuUser1.id,
      name: "Sharma Kolhu",
      village: "Hapur",
      district: "Hapur",
      state: "Uttar Pradesh",
      latitude: 28.75,
      longitude: 77.78,
    },
  });

  const kolhu2 = await prisma.kolhu.upsert({
    where: {
      userId: kolhuUser2.id,
    },
    update: {},
    create: {
      userId: kolhuUser2.id,
      name: "Kisan Kolhu",
      village: "Simbhaoli",
      district: "Hapur",
      state: "Uttar Pradesh",
      latitude: 28.56,
      longitude: 78.10,
    },
  });

  await prisma.kolhuRate.upsert({
    where: {
      id: "sharma-kolhu-sugarcane-rate",
    },
    update: {
      pricePerQuintal: 365,
    },
    create: {
      id: "sharma-kolhu-sugarcane-rate",
      kolhuId: kolhu1.id,
      crop: "SUGARCANE",
      pricePerQuintal: 365,
      transportRateKm: 50,
    },
  });

  await prisma.kolhuRate.upsert({
    where: {
      id: "kisan-kolhu-sugarcane-rate",
    },
    update: {
      pricePerQuintal: 380,
    },
    create: {
      id: "kisan-kolhu-sugarcane-rate",
      kolhuId: kolhu2.id,
      crop: "SUGARCANE",
      pricePerQuintal: 380,
      transportRateKm: 50,
    },
  });

  console.log("✅ Mills and sugarcane rates seeded successfully!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
