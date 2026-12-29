const mongoose = require('mongoose')
const { COLLABORATION_STATUSES } = require('../constants/community')

const collaborationRequestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    requesterUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      default: null,
    },
    projectId: { type: String, default: '' },
    projectTitle: { type: String, trim: true, default: '', maxlength: 200 },
    roleNeeded: { type: String, trim: true, default: '', maxlength: 120 },
    skillsNeeded: { type: [String], default: [] },
    topics: { type: [String], default: [] },
    description: { type: String, trim: true, default: '', maxlength: 2000 },
    visibility: { type: String, enum: ['PUBLIC', 'FOLLOWERS', 'PRIVATE'], default: 'PUBLIC' },
    linkedEntityType: { type: String, default: '' },
    linkedEntityId: { type: String, default: '' },
    message: { type: String, trim: true, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: COLLABORATION_STATUSES,
      default: 'pending',
      index: true,
    },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

collaborationRequestSchema.index(
  { requesterUserId: 1, targetUserId: 1, postId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
)

module.exports = mongoose.model('CollaborationRequest', collaborationRequestSchema)
