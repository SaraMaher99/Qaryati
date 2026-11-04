const authService = require('./auth.service');

// Register a new user
async function register(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const user = await authService.register(data);

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user
    });

  } catch (error) {
    next(error);
  }
}

// Login user
async function login(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const result = await authService.login(data);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });

  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login
};