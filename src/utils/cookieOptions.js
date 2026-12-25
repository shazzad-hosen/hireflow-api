import { ENV, IS_PRODUCTION } from "../config/env.js";
import parseExpiryToMs from "./parseExpiry.js";

const baseOptions = {
  httpOnly: true,
  secure: IS_PRODUCTION,
  sameSite: IS_PRODUCTION ? "none" : "lax",
};

export const refreshCookieOptions = {
  ...baseOptions,
  maxAge: parseExpiryToMs(ENV.REFRESH_TOKEN_EXPIRY),
};

export const refreshCookieClearOptions = baseOptions;
