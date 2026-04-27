const express = require('express');
const router = express.Router();
const severityController = require('../controllers/severityController');

router.post('/generateAnalysis', severityController.generateAnalysis);
router.get('/analysisList', severityController.getAllAnaysis);

module.exports = router;