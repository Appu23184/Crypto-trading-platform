const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

// MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/crypto")
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

// Routes
app.use("/auth", require("./routes/auth"));
app.use("/coins", require("./routes/coins"));
app.use("/trade", require("./routes/trade"));
app.use("/transfer", require("./routes/transfer"));
app.use("/portfolio", require("./routes/portfolio"));
app.use("/activity", require("./routes/activity"));
app.use("/user", require("./routes/user"));
app.use("/wallet", require("./routes/wallet"));

// 2FA route (optional - if file exists)
const fs = require("fs");
if (fs.existsSync("./routes/2fa.js")) {
    app.use("/2fa", require("./routes/2fa"));
    console.log("2FA routes loaded");
}

// Test route
app.get("/", (req, res) => {
    res.send("API Running...");
});

// Start server
const PORT = 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

