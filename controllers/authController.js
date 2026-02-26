// controllers/authController.js
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const signAccessToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES,
    },
  );

// long-lived refresh token (use separate secret in production)
const signRefreshToken = (user) =>
  jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES,
    },
  );

// Update the register function
exports.register = async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        message: "Email, password, first name and last name are required",
      });
    }

    // Validate name length
    if (firstName.length < 2 || firstName.length > 50) {
      return res.status(400).json({
        message: "First name must be between 2 and 50 characters",
      });
    }

    if (lastName.length < 2 || lastName.length > 50) {
      return res.status(400).json({
        message: "Last name must be between 2 and 50 characters",
      });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(409).json({ message: "Email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await new User({
      email,
      passwordHash,
      firstName,
      lastName,
    }).save();

    const token = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    user.refreshTokens.push({ token: refreshToken, createdAt: new Date() });
    await user.save();

    res.status(201).json({
      token,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update the login function to return firstName and lastName
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const token = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    user.refreshTokens.push({ token: refreshToken, createdAt: new Date() });
    await user.save();

    res.json({
      token,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken)
      return res.status(401).json({ message: "No refresh token" });

    // find a user who has this refresh token stored
    const user = await User.findOne({ "refreshTokens.token": refreshToken });
    if (!user)
      return res.status(403).json({ message: "Invalid refresh token" });

    // verify token
    jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
      (err, payload) => {
        if (err)
          return res.status(403).json({ message: "Invalid refresh token" });
        const access = signAccessToken(user);
        res.json({ token: access });
      },
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken)
      return res.status(400).json({ message: "Refresh token required" });

    await User.updateOne(
      {},
      { $pull: { refreshTokens: { token: refreshToken } } },
    );
    res.json({ message: "Logged out" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ messsage: "Server error" });
  }
};

// controllers/authController.js - Add these functions at the bottom

exports.changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Both current and new password are required" });
    }

    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "New password must be at least 6 characters" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    // Hash new password and update
    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    user.passwordHash = newPasswordHash;
    await user.save();

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select(
      "-passwordHash -refreshTokens",
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ user });
  } catch (err) {
    console.error("Get profile error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update the updateProfile function
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { email, firstName, lastName } = req.body;

    // Check if email is provided and valid
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      // Check if email is already taken by another user
      const existingUser = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: userId },
      });

      if (existingUser) {
        return res.status(400).json({ message: "Email already in use" });
      }
    }

    // Validate first name if provided
    if (firstName) {
      if (firstName.length < 2 || firstName.length > 50) {
        return res.status(400).json({
          message: "First name must be between 2 and 50 characters",
        });
      }
    }

    // Validate last name if provided
    if (lastName) {
      if (lastName.length < 2 || lastName.length > 50) {
        return res.status(400).json({
          message: "Last name must be between 2 and 50 characters",
        });
      }
    }

    const updateData = {};
    if (email) updateData.email = email.toLowerCase();
    if (firstName) updateData.firstName = firstName.trim();
    if (lastName) updateData.lastName = lastName.trim();

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true, select: "-passwordHash -refreshTokens" },
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      message: "Profile updated successfully",
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
      },
    });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// controllers/authController.js - Add this function
exports.updateProfileImage = async (req, res) => {
  try {
    const userId = req.user.id;
    const { profileImage } = req.body;

    if (!profileImage) {
      return res.status(400).json({ message: "Profile image is required" });
    }

    // Optional: validate base64 string size (max 2MB)
    if (profileImage.length > 2800000) {
      // ~2MB base64 string
      return res
        .status(400)
        .json({ message: "Image size is too large. Maximum allowed is 2MB." });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { profileImage } },
      { new: true, select: "-passwordHash -refreshTokens" },
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      message: "Profile image updated successfully",
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        profileImage: user.profileImage,
      },
    });
  } catch (err) {
    console.error("Update profile image error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// controllers/authController.js - Add these functions at the bottom

const crypto = require("crypto");
const nodemailer = require("nodemailer");

// Create a transporter that uses OAuth2 when OAuth env vars are present,
// otherwise falls back to basic auth (App Password).
let transporter;
if (
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  process.env.GOOGLE_REFRESH_TOKEN &&
  process.env.EMAIL_USER
) {
  try {
    const { google } = require("googleapis");
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      "https://developers.google.com/oauthplayground",
    );

    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });

    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: process.env.EMAIL_USER,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
      },
    });
    console.log("Email transporter configured with OAuth2");
  } catch (err) {
    console.error(
      "Failed to configure OAuth2 transporter, falling back to basic auth:",
      err,
    );
  }
}

if (!transporter) {
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
  console.log(
    "Email transporter configured with basic auth (App Password expected)",
  );
}

// Forgot password - Send reset email
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // For security, don't reveal that the user doesn't exist
      return res.json({
        message:
          "If an account exists with this email, you will receive a password reset link",
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Hash token and set to resetPasswordToken field
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Set token expiry (1 hour from now)
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

    await user.save();

    // Create reset URL (frontend URL)
    const resetUrl = `${process.env.DEEP_LINK_BASE}/reset-password/${resetToken}`;

    // Email message
    const message = `
      <h2>Password Reset Request</h2>
      <p>You requested to reset your password for your SpendWise account.</p>
      <p>Please click the link below to reset your password:</p>
      <a href="${resetUrl}" style="
        display: inline-block;
        padding: 10px 20px;
        background-color: #4A148C;
        color: white;
        text-decoration: none;
        border-radius: 5px;
        margin: 10px 0;
      ">Reset Password</a>
      <p>This link will expire in 1 hour.</p>
      <p>If you didn't request this, please ignore this email.</p>
      <hr>
      <p><strong>SpendWise Expense Tracker</strong></p>
    `;

    try {
      // Send email
      await transporter.sendMail({
        from: process.env.EMAIL_USER || "noreply@spendwise.com",
        to: user.email,
        subject: "Password Reset Request - SpendWise",
        html: message,
      });

      res.json({
        message:
          "If an account exists with this email, you will receive a password reset link",
      });
    } catch (emailError) {
      console.error("Email sending failed:", emailError);
      // Clear the reset token since email failed
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();

      return res.status(500).json({
        message: "Failed to send reset email. Please try again later.",
      });
    }
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Reset password - Verify token and update password
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        message: "Token and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    // Hash the token from the URL to compare with stored hash
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    // Find user with valid token and not expired
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired reset token",
      });
    }

    // Update password
    const passwordHash = await bcrypt.hash(password, 10);
    user.passwordHash = passwordHash;

    // Clear reset token fields
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    // Send confirmation email
    const confirmMessage = `
      <h2>Password Updated Successfully</h2>
      <p>Your password has been successfully reset for your SpendWise account.</p>
      <p>If you did not make this change, please contact support immediately.</p>
      <hr>
      <p><strong>SpendWise Expense Tracker</strong></p>
    `;

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER || "noreply@spendwise.com",
        to: user.email,
        subject: "Password Updated - SpendWise",
        html: confirmMessage,
      });
    } catch (emailError) {
      console.error("Confirmation email failed:", emailError);
      // Don't fail the reset if email fails
    }

    res.json({
      message:
        "Password has been reset successfully. You can now login with your new password.",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Verify reset token
exports.verifyResetToken = async (req, res) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({
        message: "Token is required",
      });
    }

    // Hash the token
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    // Find user with valid token
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired reset token",
        valid: false,
      });
    }

    res.json({
      message: "Token is valid",
      valid: true,
      email: user.email,
    });
  } catch (err) {
    console.error("Verify token error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
