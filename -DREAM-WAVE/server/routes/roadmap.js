const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');
const {
  createRoadmap,
  getRoadmap,
  getRoadmaps,
  initializeRoadmap,
  updateArchitecture,
  updateTaskStatus,
} = require('../controllers/roadmapController');

router.use(auth, requireRole('student'));

router.get('/', auth, getRoadmaps);
router.post('/initialize', auth, initializeRoadmap);
router.post('/generate', auth, createRoadmap);
router.get('/:goalId', auth, getRoadmap);
router.put('/:goalId/architecture', auth, updateArchitecture);
router.put('/:goalId/task', auth, updateTaskStatus);

module.exports = router;
