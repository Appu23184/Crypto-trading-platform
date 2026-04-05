const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Portfolio = require("../models/Portfolio");
const Activity = require("../models/Activity");
router.post("/sell", async (req, res) => {
  try {
    let { userId, coinId, amount, price } = req.body;

    amount = Number(amount);
    price = Number(price);

    if (!amount || amount <= 0) {
      return res.status(400).send("Invalid amount");
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).send("User not found");

    const holding = await Portfolio.findOne({ userId, coinId });

    if (!holding) {
      return res.status(400).send("No holdings found");
    }

    if (holding.amount < amount) {
      return res.status(400).send("Not enough coins");
    }

    // 💰 Add balance
    const value = amount * price;
    user.balance += value;
    await user.save();

    // 📉 Update portfolio
    holding.amount -= amount;

    if (holding.amount <= 0) {
      await Portfolio.deleteOne({ userId, coinId });
    } else {
      await holding.save();
    }

    // 📜 Activity
    await Activity.create({
      userId,
      type: "sell",
      coinId,
      amount,
      price,
      date: new Date()
    });

    res.json({ message: "Sell success", balance: user.balance });

  } catch (err) {
    console.log("SELL ERROR:", err);
    res.status(500).send("Sell failed");
  }
});
module.exports = router;