import { defineRailway, github, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "client";

export default defineRailway((ctx) => {
  if (ctx.environment !== "staging" && ctx.environment !== "production") {
    throw new Error(`.railway/railway.ts does not describe the "${ctx.environment}" environment.`);
  }
  const production = ctx.environment === "production";

  const client = service("client", {
    // Staging follows main; production deploys from the production branch.
    source: github("fabianboesiger/swarm-mmo", {
      branch: production ? "production" : "main",
      checkSuites: false,
    }),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "/Dockerfile" },
    replicas: { "europe-west4-drams3a": 1 },
    // Answered by server.ts once the module is published and the web server listens.
    // Until then Railway keeps the previous deployment serving.
    healthcheck: "/health",
    ...(production ? { domains: ["www.swarm-mmo.com"], cdn: { enabled: true } } : {}),
    networking: { privateNetworkEndpoint: "swarm-mmo" },
  });

  return project("Swarm MMO", {
    variables: { managed: false },
    resources: [client],
  });
});
