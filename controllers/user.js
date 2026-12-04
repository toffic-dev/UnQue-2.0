import { HttpError } from "../models/error.js";
import { User } from "../models/user.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// User Registration Controller
const register = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword, role } = req.body;

    if (!name || !email || !password || !confirmPassword || !role) {
      return next(new HttpError("Fill in all the fields", 422));
    }

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      return next(new HttpError("Invalid registration details", 422));
    }

    if (!["student", "professor"].includes(role)) {
      return next(new HttpError("Invalid user role", 422));
    }

    const newName = name.trim();
    const newEmail = email.trim().toLowerCase();

    if (!newName || !newEmail) {
      return next(new HttpError("Name and email cannot be empty", 422));
    }

    if (password.trim().length < 8) {
      return next(
        new HttpError("Password must be at least 8 characters long", 422)
      );
    }

    if (password !== confirmPassword) {
      return next(new HttpError("Passwords do not match", 422));
    }

    const emailExists = await User.findOne({ email: newEmail });

    if (emailExists) {
      return next(new HttpError("Email already exists", 409));
    }

    const hashedPassword = await bcrypt.hash(password, 11);

    const newUser = await User.create({
      name: newName,
      email: newEmail,
      password: hashedPassword,
      role,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === 11000) {
      return next(new HttpError("Email already exists", 409));
    }

    return next(new HttpError("User registration failed", 500));
  }
};

// User Login Controller
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return next(new HttpError("Fill in all fields", 422));
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const newEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: newEmail });

    if (!user) {
      return next(new HttpError("Invalid credentials", 401));
    }

    const comparePassword = await bcrypt.compare(password, user.password);

    if (!comparePassword) {
      return next(new HttpError("Invalid credentials", 401));
    }

    const { _id: id, name, role } = user;

    const token = jwt.sign(
      { id: id.toString(), name, role },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );

    res.status(200).json({
      token,
      id,
      name,
      role,
    });
  } catch (error) {
    console.error("Login error:", error);
    return next(new HttpError("Login failed", 500));
  }
};

// Get User Profile Controller
const getUserProfile = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
      return next(new HttpError("Invalid user ID", 400));
    }

    // Users can only access their own profile.
    if (String(req.user.id) !== id.toLowerCase()) {
      return next(
        new HttpError("You can only access your own profile", 403)
      );
    }

    const user = await User.findById(id).select("-password");

    if (!user) {
      return next(new HttpError("User not found", 404));
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Profile retrieval error:", error);
    return next(new HttpError("Failed to retrieve user profile", 500));
  }
};

export { register, login, getUserProfile };