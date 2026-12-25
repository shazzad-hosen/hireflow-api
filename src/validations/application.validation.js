import Joi from "joi";

const statuses = [
  "APPLIED",
  "INTERVIEW",
  "OFFER",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
];

const salaryRangeSchema = Joi.object({
  min: Joi.number().min(0),
  max: Joi.number().min(Joi.ref("min")),
  currency: Joi.string().length(3).uppercase().optional(),
});

const interviewSchema = Joi.object({
  round: Joi.string().trim().optional(),
  scheduledAt: Joi.date().optional(),
  type: Joi.string()
    .valid("HR", "TECHNICAL", "MANAGERIAL", "OTHER")
    .optional(),
  notes: Joi.string().trim().max(2000).optional(),
});

export const createApplicationSchema = Joi.object({
  companyName: Joi.string().trim().min(2).max(100).required(),

  jobTitle: Joi.string().trim().min(2).max(100).required(),

  location: Joi.string().trim().max(100).optional(),

  jobLink: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .optional(),

  salaryRange: salaryRangeSchema.optional(),

  status: Joi.string().valid("APPLIED").default("APPLIED"),

  appliedAt: Joi.date().optional(),

  interviews: Joi.array().items(interviewSchema).optional(),

  rejectionReason: Joi.forbidden().messages({
    "any.unknown":
      "Rejection reason cannot be set when creating an application",
  }),

  offerDetails: Joi.forbidden().messages({
    "any.unknown":
      "Offer details cannot be set when creating an application",
  }),

  notes: Joi.string().trim().max(3000).optional(),
});

export const updateApplicationSchema = createApplicationSchema
  .fork(Object.keys(createApplicationSchema.describe().keys), (schema) =>
    schema.optional(),
  )
  .keys({
    status: Joi.string().valid(...statuses).optional(),

    salaryRange: Joi.object({
      min: Joi.number().min(0).optional(),
      max: Joi.number().min(0).optional(),
      currency: Joi.string().length(3).uppercase().optional(),
    }).optional(),

    offerDetails: Joi.object({
      salary: Joi.number().min(0).optional(),
      currency: Joi.string().length(3).uppercase().optional(),
      joiningDate: Joi.date().optional(),
      notes: Joi.string().trim().max(2000).optional(),
    }).optional(),

    rejectionReason: Joi.string().trim().max(1000).when("status", {
      is: "REJECTED",
      then: Joi.required(),
      otherwise: Joi.optional(),
    }),
  })
  .min(1);
