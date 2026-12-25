const errorHandler = (err, req, res, next) => {
  if (err.code === 11000) {
    const key = err.keyPattern || {};

    if (key.email) {
      return res.status(409).json({
        success: false,
        message: "Email already in use",
      });
    }

    if (key.companyName || key.jobTitle) {
      return res.status(400).json({
        success: false,
        message: "You already have an active application for this job.",
      });
    }

    if (key.token) {
      return res.status(409).json({
        success: false,
        message: "Session conflict. Please try again.",
      });
    }

    return res.status(409).json({
      success: false,
      message: "Duplicate resource",
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large",
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: err.path === "_id" ? "Invalid id" : `Invalid ${err.path}`,
    });
  }

  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors || {}).map(
      (error) => error.message,
    );

    return res.status(400).json({
      success: false,
      message: messages.join(", ") || "Validation failed",
    });
  }

  const statusCode = err.statusCode || err.status || 500;

  if (statusCode >= 500) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }

  res.status(statusCode).json({
    success: false,
    message: err.message || "Request failed",
  });
};

export default errorHandler;
