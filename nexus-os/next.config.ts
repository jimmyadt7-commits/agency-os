import type { NextConfig } from "next";
const config: NextConfig = {
  output: process.env.NEXUS_STANDALONE === "1" ? "standalone" : undefined,
  // exceljs carga estos paquetes de forma indirecta y el rastreo de la copia autónoma no los detecta.
  outputFileTracingIncludes: { "/api/**": ["./node_modules/fast-csv/**/*", "./node_modules/@fast-csv/**/*"] },
  poweredByHeader: false, reactStrictMode: true, devIndicators: false, agentRules: false,
  serverExternalPackages: ["postgres", "exceljs", "jspdf", "jspdf-autotable", "unpdf", "mammoth"],
  experimental: { agentUpgrade: false, optimizePackageImports: ["@phosphor-icons/react", "recharts"], serverActions: { allowedOrigins: [] } },
  allowedDevOrigins: ["127.0.0.1"],
};
export default config;
