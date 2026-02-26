// routes/exportRoutes.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const exportController = require('../controllers/exportController');

router.use(authMiddleware);
router.get('/data', exportController.exportData);

module.exports = router;