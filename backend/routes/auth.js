const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const User = require("../models/User");

const generateAddress = () => {
  return crypto.randomBytes(20).toString("hex");
};

// REGISTER
router.post("/register", async (req, res) => {
  const { username, email, password } = req.body;

  const hashed = await bcrypt.hash(password, 10);

  const user = new User({
    username,
    email,
    password: hashed,
    balance: 10000,
    createdAt: new Date(), // ✅ Added createdAt
    wallet: {
      bitcoin: generateAddress(),
      ethereum: generateAddress(),
      solana: generateAddress(),
      litecoin: generateAddress(),
      ripple: generateAddress(),
      cardano: generateAddress()
    }
  });

  await user.save();

  res.json({ user });
});

// LOGIN
// LOGIN
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });

  if (!user) return res.status(400).send("User not found");

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) return res.status(400).send("Wrong password");

  // Check if 2FA is enabled
  if (user.twoFactorEnabled) {
    return res.json({ 
      requires2FA: true, 
      userId: user._id 
    });
  }

  // CREATE WALLET IF NOT EXISTS
  if (!user.wallet) {
    const generate = () => crypto.randomBytes(20).toString("hex");
    user.wallet = {
      bitcoin: generate(),
      ethereum: generate(),
      solana: generate(),
      litecoin: generate(),
      ripple: generate(),
      cardano: generate()
    };
    await user.save();
  }

  if (!user.createdAt) {
    user.createdAt = new Date();
    await user.save();
  }

  res.json({ user });
});
module.exports = router;
