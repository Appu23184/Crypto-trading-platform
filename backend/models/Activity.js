const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  userId: String,
  type: String,
  coinId: String,
  amount: Number,
  price: Number,
  from: String,
  to: String,
  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Activity", activitySchema);