const fs = require("fs");
const path = require("path");
const YAML = require("yaml");

const environment = process.env.NODE_ENV || "development";

// Built-in defaults keep the app usable when the YAML files are not present in
// a deployment bundle. The YAML files remain the source of truth for normal
// development and Docker deployments.
const DEFAULT_CONFIG = {
  server: {
    port: 3000,
  },
  logging: {
    format: "dev",
    file: "logs/app.log",
    fileFormat: "combined",
  },
  cache: {
    enabled: true,
    ttlSeconds: 60,
  },
  jwt: {
    expiresIn: "7d",
  },
  rateLimit: {
    windowMs: 900000,
    max: 100,
  },
};

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const merge = (base, override) => {
  const result = { ...base };

  for (const [key, value] of Object.entries(override)) {
    result[key] =
      isPlainObject(value) && isPlainObject(result[key])
        ? merge(result[key], value)
        : value;
  }

  return result;
};

const loadYaml = (file) => {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) return {};

  return YAML.parse(fs.readFileSync(filePath, "utf8")) || {};
};

const config = merge(
  DEFAULT_CONFIG,
  merge(loadYaml("default.yaml"), loadYaml(`${environment}.yaml`)),
);

module.exports = config;
