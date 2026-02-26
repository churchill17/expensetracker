// models/User.js - Update the settings schema
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    email: { type: String, unique: true, required: true },
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    passwordHash: { type: String, required: true },
    profileImage: { type: String },
    refreshTokens: [{ token: String, createdAt: Date }],
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    settings: {
      notifications: { type: Boolean, default: true },
      currency: { type: String, default: "NGN" },
      language: { type: String, default: "en" },
      theme: { type: String, default: "light" },
      startOfWeek: { type: String, default: "sunday" }, // 'sunday' or 'monday'
      dateFormat: { type: String, default: "MM/DD/YYYY" },
      timeFormat: { type: String, default: "12" }, // '12' or '24'
      biometricAuth: { type: Boolean, default: false },
      exportFormat: { type: String, default: "csv" }, // 'csv' or 'pdf'
    },
  },
  { timestamps: true },
);

// Virtual for combined full name
userSchema.virtual("fullName").get(function () {
  const first = this.firstName || "";
  const last = this.lastName || "";
  return `${first} ${last}`.trim();
});

// Include virtuals in JSON/Object output
userSchema.set("toJSON", { virtuals: true });
userSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("User", userSchema);
