// routes/analyticsRoutes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const analytics = require('../controllers/analyticsController');

router.use(auth);
router.get('/summary', analytics.summary);
router.get('/expenses-by-category', analytics.expensesByCategory);
router.get('/incomes-by-category', analytics.incomesByCategory);
router.get('/trends', analytics.trends);

module.exports = router;