const { AppError } = require("../lib/errors");

// Every error in the app ends up here and becomes a clean JSON answer.
// (Express knows this is the error handler because it has 4 parameters.)
function errorHandler(err, req, res, next) {
  if (err instanceof AppError || (err.status >= 400 && err.status < 500)) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.code === "P2002") {
    return res.status(409).json({ error: "This already exists" });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side" });
}

module.exports = errorHandler;
