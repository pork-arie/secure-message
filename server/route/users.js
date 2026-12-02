const express = require("express");
const User = require("../models/user");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

// GET /api/users?search=ang  ->  find recipients by username prefix
router.get("/", requireAuth, async (req, res) => {
  try {
    // typeof check blocks object/array query values (NoSQL injection)
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().toLowerCase()
        : "";

    // Only letters, numbers, underscore, so it is safe inside a regex.
    if (!/^[a-z0-9_]{1,20}$/.test(search)) {
      return res.status(400).json({ message: "Invalid search" });
    }

    const users = await User.find({
      username: { $regex: `^${search}` },
      _id: { $ne: req.user.id },
    })
      .select("username")
      .sort("username")
      .limit(10);

    return res.status(200).json({
      users: users.map((u) => ({ id: u.id, username: u.username })),
    });
  } catch (error) {
    console.error("User search failed:", error.message);
    return res.status(500).json({ message: "Unable to search users" });
  }
});

module.exports = router;
