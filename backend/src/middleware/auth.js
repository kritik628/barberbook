const jwt = require("jsonwebtoken");
const config = require("../config");
const prisma = require("../db");
const { AppError } = require("../lib/errors");

// The token only says WHO you are. Your role is read fresh from the database.
function createToken(user) {
  return jwt.sign({ userId: user.id }, config.jwtSecret, { expiresIn: "7d" });
}

// "Who are you?" (authentication)
async function requireLogin(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");
  if (type !== "Bearer" || !token) throw new AppError(401, "Please log in first");

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw new AppError(401, "Your login has expired. Please log in again");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { shop: true, barber: true },
  });
  if (!user) throw new AppError(401, "Account not found");
  if (user.role === "BARBER" && !user.barber?.active) {
    throw new AppError(403, "Your barber account has been turned off by the shop");
  }
  req.user = user;
  next();
}

// "Are you allowed to do this?" (authorization / RBAC)
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "You are not allowed to do this");
    }
    next();
  };
}

module.exports = { createToken, requireLogin, requireRole };
