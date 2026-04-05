const mongoose = require("mongoose");

const portfolioSchema = new mongoose.Schema({
    userId: String,
    coinId: String, // ✅ correct
    amount: Number
});

module.exports = mongoose.model("Portfolio", portfolioSchema);