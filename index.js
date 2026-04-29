const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']); // Fixes ECONNREFUSED/querySrv errors

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection
mongoose
  .connect(process.env.DB)
  .then(() => console.log("DB connection success"))
  .catch((err) => {
    console.error("DB connection failed");
    console.error(err);
  });

// Routes
app.get("/", (req, res) => {
  res.status(200).send("<h1>SERVER STARTED</h1>");
});

// Start Server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
