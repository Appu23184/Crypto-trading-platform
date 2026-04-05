const express = require("express");
const router = express.Router();
const Portfolio = require("../models/Portfolio");

// GET USER PORTFOLIO
router.get("/:userId", async (req, res) => {
  try {
    const data = await Portfolio.find({ userId: req.params.userId });

    console.log("Portfolio data:", data); // DEBUG

    res.json(data);
  } catch (err) {
    console.log(err);
    res.status(500).send("Error");
  }
});

module.exports = router;