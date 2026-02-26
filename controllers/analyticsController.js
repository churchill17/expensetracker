// controllers/analyticsController.js
const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");

const toObjectId = (id) => {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  try {
    return new mongoose.Types.ObjectId(id);
  } catch (e) {
    console.error("Invalid ObjectId:", id, e.message);
    return null;
  }
};

// GET /analytics/summary?from=...&to=...
exports.summary = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id || req.user?.userId;
    console.log("Summary - User ID:", userId);

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const userIdObj = toObjectId(userId);
    if (!userIdObj) return res.status(400).json({ message: "Invalid user ID" });

    const match = { userId: userIdObj };
    if (req.query.from || req.query.to) {
      match.date = {};
      if (req.query.from) match.date.$gte = new Date(req.query.from);
      if (req.query.to) match.date.$lte = new Date(req.query.to);
    }

    console.log("Summary match query:", JSON.stringify(match));

    const agg = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: {
              $cond: [{ $eq: ["$type", "income"] }, "$amount", 0],
            },
          },
          totalExpense: {
            $sum: {
              $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0],
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    console.log("Summary aggregation result:", agg);

    const result = agg[0] || { totalIncome: 0, totalExpense: 0, count: 0 };
    res.json({
      totalIncome: result.totalIncome || 0,
      totalExpense: result.totalExpense || 0,
      balance: (result.totalIncome || 0) - (result.totalExpense || 0),
      count: result.count || 0,
    });
  } catch (err) {
    console.error("Summary error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /analytics/expenses-by-category?from=...&to=...
exports.expensesByCategory = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id || req.user?.userId;
    console.log("Expenses by category - User ID:", userId);

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const userIdObj = toObjectId(userId);
    if (!userIdObj) return res.status(400).json({ message: "Invalid user ID" });

    const match = {
      userId: userIdObj,
      type: "expense",
    };

    if (req.query.from || req.query.to) {
      match.date = {};
      if (req.query.from) match.date.$gte = new Date(req.query.from);
      if (req.query.to) match.date.$lte = new Date(req.query.to);
    }

    console.log("Expenses by category match:", JSON.stringify(match));

    const pipeline = [
      { $match: match },
      {
        $group: {
          _id: "$categoryId",
          total: { $sum: "$amount" },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          categoryId: "$_id",
          total: 1,
          name: "$category.name",
          icon: "$category.icon",
          color: "$category.color",
        },
      },
      { $sort: { total: -1 } },
    ];

    const rows = await Transaction.aggregate(pipeline);
    console.log("Expenses by category result:", rows);

    res.json(rows);
  } catch (err) {
    console.error("Expenses by category error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /analytics/incomes-by-category?from=...&to=...
exports.incomesByCategory = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id || req.user?.userId;
    console.log("Incomes by category - User ID:", userId);

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const userIdObj = toObjectId(userId);
    if (!userIdObj) return res.status(400).json({ message: "Invalid user ID" });

    const match = {
      userId: userIdObj,
      type: "income",
    };

    if (req.query.from || req.query.to) {
      match.date = {};
      if (req.query.from) match.date.$gte = new Date(req.query.from);
      if (req.query.to) match.date.$lte = new Date(req.query.to);
    }

    console.log("Incomes by category match:", JSON.stringify(match));

    const pipeline = [
      { $match: match },
      {
        $group: {
          _id: "$categoryId",
          total: { $sum: "$amount" },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          categoryId: "$_id",
          total: 1,
          name: "$category.name",
          icon: "$category.icon",
          color: "$category.color",
        },
      },
      { $sort: { total: -1 } },
    ];

    const rows = await Transaction.aggregate(pipeline);
    console.log("Incomes by category result:", rows);

    res.json(rows);
  } catch (err) {
    console.error("Incomes by category error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /analytics/trends?interval=day|month&from=...&to=...
exports.trends = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id || req.user?.userId;
    console.log("Trends - User ID:", userId);

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const userIdObj = toObjectId(userId);
    if (!userIdObj) return res.status(400).json({ message: "Invalid user ID" });

    const interval = req.query.interval === "month" ? "month" : "day";
    const format = interval === "month" ? "%Y-%m" : "%Y-%m-%d";

    const match = { userId: userIdObj };
    if (req.query.from || req.query.to) {
      match.date = {};
      if (req.query.from) match.date.$gte = new Date(req.query.from);
      if (req.query.to) match.date.$lte = new Date(req.query.to);
    }

    console.log("Trends match:", JSON.stringify(match));

    const pipeline = [
      { $match: match },
      {
        $group: {
          _id: {
            period: { $dateToString: { format, date: "$date" } },
          },
          income: {
            $sum: {
              $cond: [{ $eq: ["$type", "income"] }, "$amount", 0],
            },
          },
          expense: {
            $sum: {
              $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          period: "$_id.period",
          income: 1,
          expense: 1,
        },
      },
      { $sort: { period: 1 } },
    ];

    const rows = await Transaction.aggregate(pipeline);
    console.log("Trends result:", rows);

    res.json(rows);
  } catch (err) {
    console.error("Trends error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
