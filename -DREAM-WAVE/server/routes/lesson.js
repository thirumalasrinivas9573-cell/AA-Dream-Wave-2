const express  = require('express')
const router   = express.Router()
const auth     = require('../middleware/auth')
const { requireRole } = require('../middleware/roleGuard')
const { generateLesson, getSuggestedTopics, generateVideoScript } = require('../controllers/lessonController')

router.use(auth, requireRole('student'))

router.post('/generate',      auth, generateLesson)
router.post('/video-script',  auth, generateVideoScript)
router.get('/suggestions',    auth, getSuggestedTopics)

module.exports = router
