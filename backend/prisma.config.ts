import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  orm: {
    adapter: { provider: "postgresql" },
    target: { provider: "postgresql", url: "env(DATABASE_URL)" },
    family: "prisma-client-js",
  },
  skills: {
    agents: ["claude", "cursor", "agents", "devin"],
  },
});