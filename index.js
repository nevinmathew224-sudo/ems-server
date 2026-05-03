const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']); // Keep the DNS fix for Atlas

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const server = express();

// Middleware
server.use(cors());
server.use(express.json());

if (!process.env.DB) {
  console.error("DB environment variable is missing");
  process.exit(1);
}

// Database Connection
mongoose
  .connect(process.env.DB)
  .then(() => console.log("DB connection success"))
  .catch((err) => {
    console.error("DB connection failed", err.message);
    process.exit(1);
  });

// Schema Definition
const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    salary: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

const normalizeUserInput = (body) => {
  const userData = {};

  if (Object.prototype.hasOwnProperty.call(body, "username")) {
    userData.username = typeof body.username === "string" ? body.username.trim() : body.username;
  }

  if (Object.prototype.hasOwnProperty.call(body, "email")) {
    userData.email = typeof body.email === "string" ? body.email.trim().toLowerCase() : body.email;
  }

  if (Object.prototype.hasOwnProperty.call(body, "salary")) {
    userData.salary = body.salary === "" ? undefined : Number(body.salary);
  }

  return userData;
};

const validateUserInput = ({ username, email, salary }, requireAllFields = true) => {
  const errors = [];

  if (requireAllFields || username !== undefined) {
    if (typeof username !== "string" || !username.trim()) {
      errors.push("Username is required");
    }
  }

  if (requireAllFields || email !== undefined) {
    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) {
      errors.push("A valid email is required");
    }
  }

  if (requireAllFields || salary !== undefined) {
    if (!Number.isFinite(salary) || salary < 0) {
      errors.push("Salary must be a valid non-negative number");
    }
  }

  return errors;
};

const handleUserError = (err, res) => {
  if (err.name === "ValidationError") {
    return res.status(400).json({ error: Object.values(err.errors).map((error) => error.message).join(", ") });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: "User already exists with this email" });
  }

  console.error(err);
  return res.status(500).json({ error: "Internal Server Error" });
};

// --- ROUTES ---

// Root
server.get("/", (req, res) => {
  res.status(200).send("<h1>SERVER STARTED</h1>");
});

// Add User (Updated path to match your request)
server.post("/user/add", async (req, res) => {
  const userData = normalizeUserInput(req.body);
  const errors = validateUserInput(userData);

  if (errors.length) {
    return res.status(400).json({ error: errors.join(", ") });
  }

  try {
    const existingUser = await User.findOne({ email: userData.email });
    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    const newUser = await User.create(userData);
    res.status(201).json(newUser);
  } catch (err) {
    handleUserError(err, res);
  }
});

// User List
server.get("/users", async (req, res) => {
  try {
    const allUsers = await User.find().sort({ createdAt: -1 });
    res.status(200).json(allUsers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// User Edit
server.put("/users/:id", async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  const userData = normalizeUserInput(req.body);
  const errors = validateUserInput(userData, false);

  if (!Object.keys(userData).length) {
    return res.status(400).json({ error: "At least one field is required" });
  }

  if (errors.length) {
    return res.status(400).json({ error: errors.join(", ") });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      id,
      userData,
      { new: true, runValidators: true }
    );
    if (!updatedUser) return res.status(404).json({ error: "User not found" });

    res.status(200).json(updatedUser);
  } catch (err) {
    handleUserError(err, res);
  }
});

// User Delete
server.delete("/users/:id", async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  try {
    const removedUser = await User.findByIdAndDelete(id);
    if (!removedUser) return res.status(404).json({ error: "User not found" });

    res.status(200).json(removedUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Start Server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
