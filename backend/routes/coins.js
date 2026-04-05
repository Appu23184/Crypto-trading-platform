const express = require("express");
const router = express.Router();
const axios = require("axios");

// 🔥 CACHE STORAGE
let cache = {};
let lastFetch = {};

// Currency mapping
const currencyMap = {
  usd: "usd",
  eur: "eur",
  gbp: "gbp",
  inr: "inr"
};

router.get("/", async (req, res) => {
  try {
    const page = Math.min(req.query.page || 1, 10);
    const perPage = Math.min(req.query.limit || 20, 250);
    const currency = req.query.currency || "usd";

    const key = `${page}-${perPage}-${currency}`;
    const now = Date.now();

    // ✅ CACHE PER PAGE AND CURRENCY
    if (cache[key] && now - lastFetch[key] < 5000) {
      console.log("CACHE USED:", key);
      return res.json(cache[key]);
    }

    console.log("API CALL:", key);

    const response = await axios.get(
      "https://api.coingecko.com/api/v3/coins/markets",
      {
        params: {
          vs_currency: currencyMap[currency] || "usd",
          order: "market_cap_desc",
          per_page: perPage,
          page: page,
          sparkline: false,
          price_change_percentage: "1h,24h,7d"
        }
      }
    );

    // ✅ SAVE CACHE
    cache[key] = response.data;
    lastFetch[key] = now;

    res.json(response.data);

  } catch (err) {
    console.log("COIN ERROR:", err.response?.status);

    if (err.response?.status === 429) {
      console.log("RETURNING OLD CACHE");

      const keys = Object.keys(cache);

      if (keys.length > 0) {
        return res.json(cache[keys[keys.length - 1]]);
      }

      return res.json([]);
    }

    res.json([]);
  }
});

module.exports = router;