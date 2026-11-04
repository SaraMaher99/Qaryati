
const { ZodError } = require("zod");

const validate = (schema) => (req, res, next) => {
  try {
    const validated = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });

    // Use validated body data
    if (validated.body !== undefined) {
      req.body = validated.body;
    }

    // Save validated data for controllers
    res.locals.validated = validated;

    next();

  } catch (e) {
    if (!(e instanceof ZodError)) {
      return next(e);
    }

    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: e.issues.map(issue => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
  }
};

module.exports = validate;
