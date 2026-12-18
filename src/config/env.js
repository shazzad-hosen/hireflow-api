import dotenv from "dotenv";
import parseExpiryToMs from "../utils/parseExpiry.js";

dotenv.config({ quiet: true });

const requiredKeys = [
  "PORT",
  "MONGO_DB_URL",
  "ACCESS_TOKEN_SECRET",
  "ACCESS_TOKEN_EXPIRY",
  "REFRESH_TOKEN_SECRET",
  "REFRESH_TOKEN_EXPIRY",
];

const missingKeys = requiredKeys.filter((key) => !process.env[key]);

if (missingKeys.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingKeys.join(", ")}`,
  );
}

if (
  !Number.isInteger(Number(process.env.PORT)) ||
  Number(process.env.PORT) <= 0
) {
  throw new Error(
    "Invalid environment variable: PORT must be a positive integer",
  );
}

["ACCESS_TOKEN_EXPIRY", "REFRESH_TOKEN_EXPIRY"].forEach((key) => {
  let valid = false;

  try {
    valid = parseExpiryToMs(process.env[key]) > 0;
  } catch {
    valid = false;
  }

  if (!valid) {
    throw new Error(
      `Invalid environment variable: ${key} must be a positive duration like 15m, 1h, or 7d`,
    );
  }
});

const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.CLIENT_URL) {
  throw new Error(
    "Missing required environment variables: CLIENT_URL (required in production)",
  );
}

const clientUrl = (process.env.CLIENT_URL || "").trim();

export const ENV = {
  PORT: process.env.PORT,
  MONGO_DB_URL: process.env.MONGO_DB_URL,
  NODE_ENV: process.env.NODE_ENV || "development",
  ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET,
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET,
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY,
  CLIENT_URL: clientUrl,
};

export const IS_PRODUCTION = isProduction;

export const ALLOWED_ORIGINS = clientUrl
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);
