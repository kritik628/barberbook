// Checks req.body / req.query / req.params against a Zod schema.
// The cleaned result is stored in req.input, and only that is used by the routes.
const { AppError } = require("../lib/errors");

function validate(schema, source = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join(".");
      throw new AppError(400, field ? `${field}: ${issue.message}` : issue.message);
    }
    req.input = { ...req.input, ...result.data };
    next();
  };
}

module.exports = validate;
