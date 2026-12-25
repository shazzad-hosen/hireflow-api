import { User } from "../models/user.model.js";
import ApiError from "../utils/ApiError.js";
import { RefreshToken } from "../models/refreshToken.model.js";
import crypto from "crypto";
import parseExpiryToMs from "../utils/parseExpiry.js";
import { ENV } from "../config/env.js";

import {
  generateAccessToken,
  generateRefreshToken,
} from "../utils/generateTokens.js";

export const registerUser = async (data, meta = {}) => {
  const { name, email, password } = data;
  const { userAgent, ip } = meta;

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new ApiError(409, "Email already in use");
  }

  const user = await User.create({
    name,
    email,
    password,
  });

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  const hashedToken = crypto
    .createHash("sha256")
    .update(refreshToken)
    .digest("hex");

  const refreshExpiry = new Date(
    Date.now() + parseExpiryToMs(ENV.REFRESH_TOKEN_EXPIRY),
  );

  await RefreshToken.create({
    user: user._id,
    token: hashedToken,
    expiresAt: refreshExpiry,
    userAgent,
    ip,
  });

  const userObject = user.toObject();
  delete userObject.password;

  return {
    user: userObject,
    accessToken,
    refreshToken,
  };
};

export const loginUser = async (data, meta) => {
  const { email, password } = data;
  const { userAgent, ip } = meta;

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw new ApiError(401, "Invalid credentials");
  }

  const isMatch = await user.isPasswordCorrect(password);

  if (!isMatch) {
    throw new ApiError(401, "Invalid credentials");
  }

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  const hashedToken = crypto
    .createHash("sha256")
    .update(refreshToken)
    .digest("hex");

  const refreshExpiry = new Date(
    Date.now() + parseExpiryToMs(ENV.REFRESH_TOKEN_EXPIRY),
  );

  await RefreshToken.create({
    user: user._id,
    token: hashedToken,
    expiresAt: refreshExpiry,
    userAgent,
    ip,
  });

  const userObject = user.toObject();
  delete userObject.password;

  return {
    user: userObject,
    accessToken,
    refreshToken,
  };
};

export const refreshUserToken = async (userId, existingRefreshToken, meta) => {
  const consumed = await RefreshToken.findOneAndDelete({
    _id: existingRefreshToken._id,
    user: userId,
    expiresAt: { $gt: new Date() },
  });

  if (!consumed) {
    throw new ApiError(
      403,
      "This session is no longer valid. Please login again.",
    );
  }

  const newAccessToken = generateAccessToken(userId);
  const newRefreshToken = generateRefreshToken(userId);

  const hashedToken = crypto
    .createHash("sha256")
    .update(newRefreshToken)
    .digest("hex");

  const refreshExpiry = new Date(
    Date.now() + parseExpiryToMs(ENV.REFRESH_TOKEN_EXPIRY),
  );

  await RefreshToken.create({
    user: userId,
    token: hashedToken,
    expiresAt: refreshExpiry,
    userAgent: meta.userAgent,
    ip: meta.ip,
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

export const logoutUser = async (userId, incomingRefreshToken) => {
  if (!incomingRefreshToken) {
    throw new ApiError(400, "Refresh token missing");
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(incomingRefreshToken)
    .digest("hex");

  const deleted = await RefreshToken.findOneAndDelete({
    token: hashedToken,
    user: userId,
  });

  if (!deleted) {
    throw new ApiError(400, "Refresh token already invalid or expired");
  }

  return { message: "Logged out successfully" };
};

export const getUserSessions = async (userId) => {
  const sessions = await RefreshToken.find({
    user: userId,
    expiresAt: { $gt: new Date() },
  })
    .select("-token")
    .sort({ createdAt: -1 });

  return sessions;
};

export const revokeUserSession = async (userId, sessionId) => {
  const session = await RefreshToken.findOneAndDelete({
    _id: sessionId,
    user: userId,
  });

  if (!session) {
    throw new ApiError(404, "Session not found");
  }

  return {
    message: "Session revoked successfully",
  };
};
