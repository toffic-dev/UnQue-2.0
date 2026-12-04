
import jwt from "jsonwebtoken";
import { HttpError } from "../models/error.js";

const authMiddleware = (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return next(new HttpError("Unauthorized: No token provided", 401));
  }

  const token = authorization.split(" ")[1];

  jwt.verify(token, process.env.JWT_SECRET, (err, info) => {
    if (err) {
      return next(new HttpError("Unauthorized: Invalid or expired token", 401));
    }

    req.user = info;
    next();
  });
};

const profMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== "professor") {
    return next(
      new HttpError("Access denied: Only professors can perform this action", 403)
    );
  }

  next();
};

const studentMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== "student") {
    return next(
      new HttpError("Access denied: Only students can perform this action", 403)
    );
  }

  next();
};

export { authMiddleware, profMiddleware, studentMiddleware };
