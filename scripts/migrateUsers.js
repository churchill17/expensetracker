// scripts/migrateUsers.js
const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/User");

function capitalize(s) {
  if (!s || typeof s !== "string") return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function migrateUsers() {
  try {
    if (!process.env.MONGO_URI) {
      console.error("MONGO_URI is not set in environment");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const users = await User.find({});
    console.log(`Found ${users.length} users total`);

    let updated = 0;
    for (const user of users) {
      try {
        const needsFirst =
          !user.firstName ||
          typeof user.firstName !== "string" ||
          user.firstName.trim().length < 2;
        const needsLast =
          !user.lastName ||
          typeof user.lastName !== "string" ||
          user.lastName.trim().length < 2;

        if (!needsFirst && !needsLast) continue;

        let first = "User";
        let last = "Name";

        if (user.email && typeof user.email === "string") {
          const local = user.email.split("@")[0] || "";
          // split on common separators
          const parts = local.split(/[._\-]/).filter(Boolean);
          if (parts[0] && parts[0].length >= 2) first = parts[0];
          if (parts[1] && parts[1].length >= 2) last = parts[1];
          // fallback to local part as first name if it's long enough
          if ((!first || first.length < 2) && local.length >= 2) first = local;
        }

        first = capitalize(first).slice(0, 50);
        last = capitalize(last).slice(0, 50);

        if (needsFirst) user.firstName = first;
        if (needsLast) user.lastName = last;

        await user.save();
        console.log(
          `Updated user: ${user.email || user._id} -> ${user.firstName} ${user.lastName}`,
        );
        updated++;
      } catch (err) {
        console.error(
          `Failed to update user ${user.email || user._id}:`,
          err.message || err,
        );
        // continue with next user
      }
    }

    console.log(`Migration completed: ${updated} users updated`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    try {
      await mongoose.disconnect();
    } catch (e) {}
    process.exit(1);
  }
}

migrateUsers();
