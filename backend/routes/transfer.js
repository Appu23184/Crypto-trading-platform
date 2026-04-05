const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Portfolio = require("../models/Portfolio");
const Activity = require("../models/Activity");

router.post("/", async (req, res) => {
  try {
    const { fromUserId, toAddress, coinId, amount } = req.body;

    const sender = await User.findById(fromUserId);

    // 🔍 FIND RECEIVER BY ADDRESS
    const receiver = await User.findOne({
      [`wallet.${coinId}`]: toAddress
    });

    if (!receiver) return res.send("Receiver not found");

    // 🔥 CHECK SENDER COINS
    const senderCoin = await Portfolio.findOne({
      userId: fromUserId,
      coinId
    });

    if (!senderCoin || senderCoin.amount < amount) {
      return res.send("Not enough coins");
    }

    // 🔥 DEDUCT FROM SENDER
    senderCoin.amount -= amount;
    await senderCoin.save();

    // 🔥 ADD TO RECEIVER
    let receiverCoin = await Portfolio.findOne({
      userId: receiver._id,
      coinId
    });

    if (receiverCoin) {
      receiverCoin.amount += amount;
      await receiverCoin.save();
    } else {
      await Portfolio.create({
        userId: receiver._id,
        coinId,
        amount
      });
    }

    // 🔥 SAVE ACTIVITY (SENDER)
    await Activity.create({
      userId: fromUserId,
      type: "transfer",
      coinId,
      amount,
      to: receiver._id,
      date: new Date()
    });

    // 🔥 SAVE ACTIVITY (RECEIVER)
    await Activity.create({
      userId: receiver._id,
      type: "received",
      coinId,
      amount,
      from: fromUserId,
      date: new Date()
    });

    res.send("Transfer successful");

  } catch (err) {
    console.log(err);
    res.status(500).send("Error");
  }
});

module.exports = router;