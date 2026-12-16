const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;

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

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
  });
};

export default errorHandler;
