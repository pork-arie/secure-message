const User = require("../models/user");

async function requireAuth(req, res, next) {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const user = await User.findById(req.session.userId).select(
      "username role",
    );
    if (!user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    req.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };
    return next();
    } catch (error) {
    console.error("Authentication check failed:", error.message);
    return res.status(500).json({ message: "Unable to verify authentication" });
  }
}

module.exports = requireAuth;
