import mongoose from "mongoose";
import ApiError from "./ApiError.js";

const VALID_STATUSES = [
  "APPLIED",
  "INTERVIEW",
  "OFFER",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const readString = (query, name) => {
  const value = query[name];

  if (value === undefined) return undefined;

  if (typeof value !== "string") {
    throw new ApiError(400, `Invalid query parameter: ${name}`);
  }

  const trimmed = value.trim();

  return trimmed === "" ? undefined : trimmed;
};

const parseDate = (value, name) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `Invalid ${name}`);
  }

  return date;
};

export const buildApplicationFilter = (userId, query = {}) => {
  const status = readString(query, "status");
  const company = readString(query, "company");
  const search = readString(query, "search");
  const startDate = readString(query, "startDate");
  const endDate = readString(query, "endDate");

  const filter = {
    user: new mongoose.Types.ObjectId(userId),
    isDeleted: false,
  };

  if (status) {
    if (!VALID_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid status: ${status}`);
    }

    filter.status = status;
  }

  if (company) {
    filter.companyName = {
      $regex: escapeRegExp(company),
      $options: "i",
    };
  }

  if (search) {
    const term = escapeRegExp(search);

    filter.$or = [
      { companyName: { $regex: term, $options: "i" } },
      { jobTitle: { $regex: term, $options: "i" } },
    ];
  }

  if (startDate || endDate) {
    const from = startDate ? parseDate(startDate, "startDate") : undefined;
    const to = endDate ? parseDate(endDate, "endDate") : undefined;

    if (from && to && from > to) {
      throw new ApiError(400, "startDate must be before or equal to endDate");
    }

    filter.appliedAt = {};

    if (from) filter.appliedAt.$gte = from;
    if (to) filter.appliedAt.$lte = to;
  }

  return filter;
};

const toInteger = (value, fallback) => {
  if (value === undefined || value === "") return fallback;

  const parsed = Math.trunc(Number(value));

  return Number.isFinite(parsed) ? parsed : fallback;
};

export const buildPagination = (query = {}) => {
  const page = Math.max(toInteger(query.page, 1), 1);
  const limit = Math.min(Math.max(toInteger(query.limit, 10), 1), 100);

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

export const buildSort = (query = {}) => {
  const allowedSortFields = ["createdAt", "appliedAt", "companyName", "status"];

  const sortBy = allowedSortFields.includes(query.sortBy)
    ? query.sortBy
    : "createdAt";

  const order = query.order === "asc" ? 1 : -1;

  return { [sortBy]: order };
};
