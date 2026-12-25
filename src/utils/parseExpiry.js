const parseExpiryToMs = (expiry) => {
  if (typeof expiry !== "string") {
    throw new Error("Invalid expiry format");
  }

  const match = /^(\d+)([dhms])$/.exec(expiry.trim());

  if (!match) {
    throw new Error("Invalid expiry format");
  }

  const value = Number(match[1]);
  const unit = match[2];

  switch (unit) {
    case "d":
      return value * 24 * 60 * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    case "m":
      return value * 60 * 1000;
    case "s":
      return value * 1000;
    default:
      throw new Error("Invalid expiry format");
  }
};

export default parseExpiryToMs;
