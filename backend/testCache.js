
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const CricketCache = require("./models/CricketCache");

const testCache = async () => {
  try {
    await connectDB();

    const record = await CricketCache.findOne({
      cacheKey: "cricket_api_block"
    });

    console.log("Quota record:", record?.data || "Not found");

    const active =
      record?.data?.blockedUntil &&
      new Date(record.data.blockedUntil) > new Date();

    console.log("Quota protection active:", Boolean(active));

  } catch (error) {
    console.error("Test failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

testCache();
