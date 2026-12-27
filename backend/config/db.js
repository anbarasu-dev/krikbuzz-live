const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Connected Successfully");
    console.log("Database Name:", mongoose.connection.name);
    console.log("MongoDB Host:", mongoose.connection.host);

    const CricketCache = require("../models/CricketCache");

    const scorecardCount = await CricketCache.countDocuments({
      cacheKey: /^scorecard_/
    });

    console.log("Cached Scorecards:", scorecardCount);

  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
