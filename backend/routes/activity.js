const express = require("express");
const router = express.Router();
const Activity = require("../models/Activity");

// GET USER ACTIVITY
router.get("/:userId", async (req, res) => {
  try {
    const data = await Activity.find({ userId: req.params.userId }).sort({ date: -1 });
    res.json(data);
  } catch (err) {
    console.log(err);
    res.status(500).send("Error");
  }
});

module.exports = router;