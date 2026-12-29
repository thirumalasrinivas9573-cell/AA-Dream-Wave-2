const { robustAiCall } = require('./openaiService')
const { getModel } = require('../utils/openaiClient')
const { AiError } = require('../utils/aiError')

// ── AI Lesson Generator — Cinematic Learning Engine ───────────────────────────
// Generates structured video-style lessons with scenes, narration, visuals

/**
 * Generate a complete cinematic AI lesson for a topic.
 * Returns scenes with narration, visuals, animation descriptions,
 * quiz questions, mind map, and practice exercise.
 */
exports.generateLesson = async (topic, category, difficulty = 'Beginner', context = '') => {
  const messages = [
    {
      role: 'system',
      content: `You are an elite AI learning architect and educational content creator.
You design cinematic, interactive lessons that rival Khan Academy + Brilliant + Apple's educational content.

YOUR MANDATE:
- Create lessons that are visually rich, deeply educational, and engaging
- Every narration must be 100-200 words — real teaching, not summaries
- Every visual description must be specific and implementable
- Real code examples for technical topics
- Real equations for math topics  
- Real experiments for science topics
- Quizzes must have detailed explanations

RETURN ONLY valid JSON. No markdown, no code blocks.`,
    },
    {
      role: 'user',
      content: `Generate a complete cinematic AI lesson for:

TOPIC: "${topic}"
CATEGORY: ${category}
DIFFICULTY: ${difficulty}
${context ? 'CONTEXT: ' + context : ''}

Return JSON with this EXACT structure:
{
  "title": "Engaging lesson title",
  "totalDuration": "X minutes",
  "difficulty": "${difficulty}",
  "keyTakeaways": ["takeaway 1 (20-30 words)", "takeaway 2", "takeaway 3", "takeaway 4"],
  "scenes": [
    {
      "id": 1,
      "title": "Scene title",
      "duration": "2 min",
      "type": "introduction|concept|example|demo|summary",
      "narration": "150-200 words of engaging educational narration. Teach like a great professor. Use analogies. Make it memorable. Connect to real world.",
      "visual": "Specific description of what appears on screen — diagrams, code, animations",
      "animation": "Detailed animation sequence — what moves, when, how",
      "keyPoints": ["point 1", "point 2", "point 3"],
      "codeExample": "actual code if technical topic, null if not"
    }
  ],
  "quiz": [
    {
      "id": 1,
      "type": "mcq",
      "question": "Meaningful question testing deep understanding",
      "options": ["option A", "option B", "option C", "option D"],
      "correct": 0,
      "explanation": "50-80 word explanation of why this answer is correct and what it teaches"
    },
    {
      "id": 2,
      "type": "scenario",
      "question": "Real-world scenario question",
      "options": ["option A", "option B", "option C", "option D"],
      "correct": 1,
      "explanation": "50-80 word explanation"
    },
    {
      "id": 3,
      "type": "true_false",
      "question": "True/false statement about a key concept",
      "correct": true,
      "explanation": "50-80 word explanation"
    },
    {
      "id": 4,
      "type": "mcq",
      "question": "Application question testing practical understanding",
      "options": ["option A", "option B", "option C", "option D"],
      "correct": 2,
      "explanation": "50-80 word explanation"
    },
    {
      "id": 5,
      "type": "mcq",
      "question": "Advanced conceptual question",
      "options": ["option A", "option B", "option C", "option D"],
      "correct": 3,
      "explanation": "50-80 word explanation"
    }
  ],
  "mindMap": {
    "center": "Topic name",
    "branches": [
      { "label": "Branch 1", "children": ["child 1", "child 2", "child 3"] },
      { "label": "Branch 2", "children": ["child 1", "child 2", "child 3"] },
      { "label": "Branch 3", "children": ["child 1", "child 2", "child 3"] },
      { "label": "Branch 4", "children": ["child 1", "child 2", "child 3"] }
    ]
  },
  "practiceExercise": {
    "title": "Hands-on exercise title",
    "description": "100-150 word description of what to build/do and why",
    "steps": ["step 1 (30-50 words)", "step 2", "step 3", "step 4", "step 5"],
    "expectedOutcome": "What the student will have built/learned"
  },
  "resources": [
    { "type": "documentation", "title": "Exact resource name", "description": "Why this resource" },
    { "type": "book", "title": "Exact book title by Author", "description": "What this book teaches" },
    { "type": "practice", "title": "Platform name", "description": "What to practice there" },
    { "type": "video", "title": "Specific video/channel", "description": "Why to watch this" }
  ]
}

Requirements:
- 4-6 scenes minimum
- narration must be 100-200 words each (MANDATORY)
- 5 quiz questions with detailed explanations
- Mind map with 4 branches
- Real code for technical topics, real equations for math, real experiments for science
- practiceExercise steps must be 30-50 words each`
    }
  ]

  const result = await robustAiCall(messages, getModel(), { label: 'aiLessonService.generateLesson' })

  if (!result.scenes || !Array.isArray(result.scenes) || !result.scenes.length) {
    throw new AiError('[aiLessonService] Invalid structure returned by AI.', {
      code: 'AI_UNAVAILABLE',
      statusCode: 503,
      retryable: true,
    })
  }

  return result
}

module.exports = exports

// ── Video Script Generator ─────────────────────────────────────────────────────
// Generates a full cinematic video script with motion graphics directions,
// scene-by-scene breakdowns, and narration timing.

exports.generateVideoScript = async (topic, category, difficulty = 'Beginner') => {
  const messages = [
    {
      role: 'system',
      content: `You are a world-class educational video director and scriptwriter.
You create video scripts for AI-powered learning platforms.
Style reference: 3Blue1Brown + Kurzgesagt + Apple keynote presentations.
Return ONLY valid JSON.`,
    },
    {
      role: 'user',
      content: `Create a complete video script for: "${topic}" (${category}, ${difficulty})

Return JSON with this EXACT structure:
{
  "title": "Engaging video title",
  "totalDuration": "X minutes",
  "format": "16:9 Cinematic",
  "hook": "One sentence that grabs attention immediately",
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Scene name",
      "duration": "30s",
      "narration": "Word-for-word narration script — 50-120 words. Conversational, memorable.",
      "motionGraphics": "Specific animation description — what appears, how it moves, colors, timing",
      "voiceDirection": "How to read this — tone, pace, emphasis, pauses",
      "onScreen": ["text/graphic element 1", "element 2", "element 3"],
      "transition": "How to transition to next scene"
    }
  ],
  "keyConceptVisuals": [
    { "concept": "Term or idea", "visual": "How to visualize it", "animation": "How it animates" }
  ],
  "callToAction": "What to tell viewers at the end",
  "thumbnailSuggestion": "Thumbnail design description",
  "musicMood": "Background music style recommendation"
}

Requirements:
- 4-6 scenes
- Each narration 50-120 words (conversational, no jargon)
- Motion graphics must be specific and implementable
- Include code visualization for technical topics
- Include equation animation for math topics
- Include experiment visualization for science topics`,
    },
  ]

  const result = await robustAiCall(messages, getModel(), { label: 'aiLessonService.generateVideoScript' })

  if (!result.scenes || !Array.isArray(result.scenes) || !result.scenes.length) {
    throw new AiError('[aiLessonService] Invalid video script structure returned by AI.', {
      code: 'AI_UNAVAILABLE',
      statusCode: 503,
      retryable: true,
    })
  }

  return result
}
