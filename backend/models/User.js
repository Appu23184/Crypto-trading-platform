const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: String,
  email: String,
  password: String,

  balance: { type: Number, default: 10000 },

  wallet: {
    bitcoin: String,
    ethereum: String,
    solana: String,
    litecoin: String,
    ripple: String,
    cardano: String
  },
  
  createdAt: { type: Date, default: Date.now } // ✅ Added createdAt
});

module.exports = mongoose.model("User", userSchema);