import mongoose from "mongoose";
import { Application } from "../models/application.model.js";
import ApiError from "../utils/ApiError.js";
import applicationEmitter from "../events/application.events.js";
import { ApplicationHistory } from "../models/applicationHistory.model.js";

import {
  buildApplicationFilter,
  buildPagination,
  buildSort,
} from "../utils/applicationQueryBuilder.js";

// Status transition rules
const allowedTransitions = {
  APPLIED: ["INTERVIEW", "REJECTED", "WITHDRAWN"],
  INTERVIEW: ["OFFER", "REJECTED", "WITHDRAWN"],
  OFFER: ["ACCEPTED", "WITHDRAWN"],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

const OFFER_STAGES = ["OFFER", "ACCEPTED"];

const toPlain = (value) => (value?.toObject ? value.toObject() : value);

const toPercent = (part, whole) =>
  whole ? Number(((part / whole) * 100).toFixed(2)) : 0;

export const createApplication = async (userId, data) => {
  return await Application.create({
    ...data,
    user: userId,
  });
};

export const getApplications = async (userId, query) => {
  const filter = buildApplicationFilter(userId, query);
  const { page, limit, skip } = buildPagination(query);
  const sort = buildSort(query);

  const applications = await Application.find(filter)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await Application.countDocuments(filter);

  return {
    total,
    page,
    pages: Math.ceil(total / limit),
    data: applications,
  };
};

export const getSingleApplication = async (userId, id) => {
  const application = await Application.findOne({
    _id: id,
    user: userId,
  }).lean();

  if (!application) {
    throw new ApiError(404, "Application not found");
  }

  return application;
};

const mergeNestedFields = (existing, data) => {
  const updates = { ...data };

  ["salaryRange", "offerDetails"].forEach((field) => {
    if (!updates[field]) return;

    updates[field] = {
      ...toPlain(existing[field]),
      ...updates[field],
    };
  });

  return updates;
};

export const updateApplication = async (userId, id, data) => {
  const existing = await Application.findOne({
    _id: id,
    user: userId,
    isDeleted: false,
  });

  if (!existing) {
    throw new ApiError(404, "Application not found");
  }

  const updates = mergeNestedFields(existing, data);
  const previousStatus = existing.status;
  const nextStatus = updates.status ?? previousStatus;
  const statusChanged =
    updates.status !== undefined && updates.status !== previousStatus;

  if (statusChanged) {
    const allowed = allowedTransitions[previousStatus] || [];

    if (!allowed.includes(updates.status)) {
      throw new ApiError(
        400,
        `Invalid transition: ${previousStatus} to ${updates.status}`,
      );
    }
  }

  const nextOfferDetails =
    updates.offerDetails ?? toPlain(existing.offerDetails);

  if (updates.offerDetails && !OFFER_STAGES.includes(nextStatus)) {
    throw new ApiError(
      400,
      "Offer details can only be set when status is OFFER or ACCEPTED",
    );
  }

  if (
    nextStatus === "REJECTED" &&
    !updates.rejectionReason &&
    !toPlain(existing.rejectionReason)
  ) {
    throw new ApiError(
      400,
      "A rejection reason is required when rejecting an application",
    );
  }

  if (OFFER_STAGES.includes(nextStatus) && nextOfferDetails?.salary == null) {
    throw new ApiError(
      400,
      "Offer details with a salary are required for OFFER or ACCEPTED status",
    );
  }

  const nextSalaryRange = updates.salaryRange ?? toPlain(existing.salaryRange);

  if (
    nextSalaryRange?.min != null &&
    nextSalaryRange?.max != null &&
    nextSalaryRange.max < nextSalaryRange.min
  ) {
    throw new ApiError(
      400,
      "Max salary must be greater than or equal to min salary",
    );
  }

  Object.entries(updates).forEach(([key, value]) => {
    existing[key] = value;
  });

  const updated = await existing.save();

  if (statusChanged) {
    applicationEmitter.emit("application.statusChanged", {
      applicationId: updated._id,
      userId,
      previousStatus,
      newStatus: updated.status,
    });
  }

  return updated;
};

export const deleteApplication = async (userId, id) => {
  const result = await Application.updateOne(
    { _id: id, user: userId, isDeleted: { $ne: true } },
    { isDeleted: true, isActive: false },
  );

  if (result.matchedCount === 0) {
    throw new ApiError(404, "Application not found or already deleted");
  }

  return { message: "Application moved to trash" };
};

export const getApplicationAnalytics = async (userId) => {
  const objectUserId = new mongoose.Types.ObjectId(userId);

  const result = await Application.aggregate([
    {
      $match: {
        user: objectUserId,
        isDeleted: false,
      },
    },
    {
      $facet: {
        statusStats: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
        ],
        monthlyApplications: [
          {
            $group: {
              _id: {
                year: { $year: "$appliedAt" },
                month: { $month: "$appliedAt" },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": -1, "_id.month": -1 } },
        ],
      },
    },
  ]);

  const statusStats = result[0].statusStats;
  const monthlyApplications = result[0].monthlyApplications;

  const byStatus = {};
  let total = 0;

  statusStats.forEach((item) => {
    byStatus[item._id] = item.count;
    total += item.count;
  });

  const interviews = byStatus.INTERVIEW || 0;
  const accepted = byStatus.ACCEPTED || 0;
  const offersMade = (byStatus.OFFER || 0) + accepted;
  const rejected = byStatus.REJECTED || 0;
  const withdrawn = byStatus.WITHDRAWN || 0;

  return {
    total,
    active: total - rejected - withdrawn,
    rejected,
    byStatus,
    monthlyApplications,
    metrics: {
      interviewRate: toPercent(interviews, total),
      offerRate: toPercent(offersMade, total),
      acceptanceRate: toPercent(accepted, offersMade),
      rejectionRate: toPercent(rejected, total),
    },
  };
};

export const getApplicationHistory = async (userId, applicationId) => {
  const application = await Application.findOne({
    _id: applicationId,
    user: userId,
    isDeleted: false,
  });

  if (!application) {
    throw new ApiError(404, "Application not found");
  }

  const history = await ApplicationHistory.find({
    application: applicationId,
    user: userId,
  })
    .sort({ createdAt: 1 })
    .lean();

  return history;
};
