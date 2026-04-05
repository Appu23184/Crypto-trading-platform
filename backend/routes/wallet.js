const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Activity = require("../models/Activity");

// 💰 ADD FUNDS
router.post("/add", async (req, res) => {
  try {
    const { userId, amount } = req.body;

    if (!amount || amount <= 0) {
      return res.send("Invalid amount");
    }

    const user = await User.findById(userId);

    user.balance += Number(amount);
    await user.save();

    await Activity.create({
      userId,
      type: "deposit",
      amount,
      date: new Date()
    });

    res.send("Funds added");

  } catch (err) {
    console.log(err);
    res.status(500).send("Error");
  }
});

// 💸 WITHDRAW
router.post("/withdraw", async (req, res) => {
  try {
    const { userId, amount } = req.body;

    const user = await User.findById(userId);

    if (user.balance < amount) {
      return res.send("Insufficient balance");
    }

    user.balance -= Number(amount);
    await user.save();

    await Activity.create({
      userId,
      type: "withdraw",
      amount,
      date: new Date()
    });

    res.send("Withdraw success");

  } catch (err) {
    console.log(err);
    res.status(500).send("Error");
  }
});

module.exports = router;