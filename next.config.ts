export default {
  experimental: {
    agentUpgrade: "security",
  },
  allowedDevOrigins: ["*.jpe1.devtunnels.ms"],
  serverExternalPackages: ["pdfjs-dist"],
  distDir: process.env.VERCEL
    ? ".next"
    : process.env.NODE_ENV === "production"
      ? ".next-production"
      : ".next",
};