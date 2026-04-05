const express = require("express");
const router = express.Router();

const speakeasy = require("speakeasy");
const qrcode = require("qrcode");
const User = require("../models/User");

// Generate 2FA Secret & QR Code
router.post("/setup", async (req, res) => {
  try {
    const { userId } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const secret = speakeasy.generateSecret({
      name: `CryptoApp:${user.email}`,
      length: 20
    });

    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    user.twoFactorSecret = secret.base32;
    await user.save();

    res.json({
      secret: secret.base32,
      qrCode: qrCodeUrl,
      otpauthUrl: secret.otpauth_url
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to setup 2FA" });
  }
});

// Verify and Enable 2FA
router.post("/verify", async (req, res) => {
  try {
    const { userId, token } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token,
      window: 1
    });

    if (verified) {
      user.twoFactorEnabled = true;
      await user.save();
      res.json({ success: true });
    } else {
      res.status(400).json({ error: "Invalid code" });
    }

  } catch (err) {
    res.status(500).json({ error: "Verification failed" });
  }
});

// Export properly
module.exports = router;