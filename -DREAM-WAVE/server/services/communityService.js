const mongoose = require('mongoose')
const Post = require('../models/Post')
const CommunityFollow = require('../models/CommunityFollow')
const StudentFollow = require('../models/StudentFollow')
const StudentBlock = require('../models/StudentBlock')
const StudentProfile = require('../models/StudentProfile')
const Bookmark = require('../models/Bookmark')
const CollaborationRequest = require('../models/CollaborationRequest')
const CommunityReport = require('../models/CommunityReport')
const User = require('../models/User')
const UserProfile = require('../models/UserProfile')
const Institution = require('../models/Institution')
const Company = require('../models/Company')
const RecruitmentJob = require('../models/RecruitmentJob')
const RecruitmentInternship = require('../models/RecruitmentInternship')
const CampusOpportunity = require('../models/CampusOpportunity')
const { notifyUser } = require('./platformNotificationService')
const {
  POST_TYPES,
  LEGACY_TAG_TO_POST_TYPE,
  VISIBILITY,
  REACTION_TYPES,
  FEED_MODES,
} = require('../constants/community')
const { classifyPost, buildFeedSuggestions } = require('./communityAiService')

function oid(value) {
  return new mongoose.Types.ObjectId(value)
}

function err(message, statusCode = 400) {
  const e = new Error(message)
  e.statusCode = statusCode
  return e
}

function authorInitials(name = '') {
  return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

async function resolveAuthorContext(user) {
  const base = {
    userId: user._id,
    authorName: user.name,
    authorInitials: authorInitials(user.name),
    authorRole: user.role === 'institution' || user.role === 'company' ? user.role : 'student',
    organizationId: null,
  }

  if (user.role === 'institution') {
    const inst = await Institution.findOne({ ownerUserId: user._id }).select('_id name')
    if (inst) {
      base.organizationId = inst._id
      base.authorName = inst.name || user.name
    }
  } else if (user.role === 'company') {
    const comp = await Company.findOne({ ownerUserId: user._id }).select('_id name')
    if (comp) {
      base.organizationId = comp._id
      base.authorName = comp.name || user.name
    }
  }

  return base
}

function text(value, maxLen = 500) {
  if (value === undefined || value === null) return ''
  return String(value).replace(/\s+/g, ' ').trim().slice(0, maxLen)
}

function canViewPostSync(post, viewerId, followingUserIds = new Set()) {
  const authorId = post.userId?.toString()
  const viewer = viewerId?.toString()
  const vis = String(post.visibility || 'public').toLowerCase()
  if (!viewer) return vis === 'public'
  if (authorId === viewer) return true

  switch (vis) {
    case 'private':
      return false
    case 'followers':
      return followingUserIds.has(authorId)
    case 'shared':
    case 'public':
    default:
      return true
  }
}

function canViewPost(post, viewerId, followingUserIds) {
  // 3-arg synchronous call (internal Lasya callers)
  if (followingUserIds instanceof Set) {
    return canViewPostSync(post, viewerId, followingUserIds)
  }
  // 2-arg async call (student communityController)
  return (async () => {
    const authorId = post?.userId?.toString()
    const viewer = viewerId?.toString()
    const vis = String(post?.visibility || 'public').toLowerCase()
    if (!viewer) return vis === 'public'
    if (authorId === viewer) return true

    const blocked = await StudentBlock.exists({
      $or: [
        { blockerId: viewerId, blockedId: post.userId },
        { blockerId: post.userId, blockedId: viewerId },
      ],
    })
    if (blocked) return false
    if (vis === 'private') return false
    if (vis === 'followers') {
      const following = await StudentFollow.exists({ followerId: viewerId, followingId: post.userId })
      if (following) return true
      const communityFollow = await CommunityFollow.exists({
        followerUserId: viewerId,
        targetType: 'user',
        targetId: post.userId,
      })
      return Boolean(communityFollow)
    }
    return true
  })()
}

function serializeReactions(post, viewerId) {
  const uid = viewerId?.toString()
  const liked = (post.likes || []).some((id) => id.toString() === uid)
  const insight = (post.reactions?.insight || []).some((id) => id.toString() === uid)
  const helpful = (post.reactions?.helpful || []).some((id) => id.toString() === uid)

  return {
    like: { count: post.likes?.length || 0, reactedByMe: liked },
    insight: { count: post.reactions?.insight?.length || 0, reactedByMe: insight },
    helpful: { count: post.reactions?.helpful?.length || 0, reactedByMe: helpful },
    likeCount: post.likes?.length || 0,
    likedByMe: liked,
  }
}

function serializePost(post, viewerId, extra = {}) {
  const p = post.toObject ? post.toObject() : post
  const reactions = serializeReactions(p, viewerId)
  const uid = viewerId?.toString()

  return {
    id: p._id.toString(),
    _id: p._id.toString(),
    userId: p.userId?.toString(),
    authorName: p.authorName,
    authorInitials: p.authorInitials,
    authorRole: p.authorRole,
    organizationId: p.organizationId?.toString() || null,
    title: p.title || '',
    content: p.content,
    tag: p.tag,
    postType: p.postType,
    visibility: p.visibility,
    linkedEntity: p.linkedEntity || null,
    comments: (p.comments || []).map((c, i) => ({
      id: c._id?.toString() || `c-${i}`,
      _id: c._id?.toString() || `c-${i}`,
      userId: c.userId?.toString(),
      name: c.name,
      content: c.content,
      createdAt: c.createdAt,
    })),
    ...reactions,
    bookmarkedByMe: (p.bookmarkedBy || []).some((id) => id.toString() === uid),
    commentCount: (p.comments || []).length,
    aiClassification: p.aiClassification || '',
    relevanceReason: extra.relevanceReason || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

async function getFollowingUserIds(viewerId) {
  const follows = await CommunityFollow.find({
    followerUserId: viewerId,
    targetType: 'user',
  }).select('targetId')
  return new Set(follows.map((f) => f.targetId.toString()))
}

async function buildLinkedEntitySnapshot(user, linkedEntity) {
  if (!linkedEntity?.entityType || !linkedEntity?.entityId) return null

  const { entityType, entityId } = linkedEntity

  if (entityType === 'project') {
    const MJProject = mongoose.models.MJProject
    if (!MJProject) throw err('Project system unavailable', 503)
    const project = await MJProject.findOne({
      _id: entityId,
      userId: user._id.toString(),
      status: { $ne: 'archived' },
    }).lean()
    if (!project) throw err('Project not found or not accessible', 404)
    return {
      entityType: 'project',
      entityId: String(entityId),
      snapshot: {
        title: project.name,
        description: project.description || '',
        status: project.status,
        technologies: [],
      },
    }
  }

  if (entityType === 'job') {
    const job = await RecruitmentJob.findOne({
      _id: entityId,
      status: { $in: ['open', 'published'] },
    }).lean()
    if (!job) throw err('Job not found or not publicly available', 404)
    return {
      entityType: 'job',
      entityId: String(entityId),
      snapshot: {
        title: job.title,
        companyId: job.companyId?.toString(),
        location: job.location || '',
        employmentType: job.employmentType || '',
        deadline: job.deadline,
        status: job.status,
        requiredSkills: job.requiredSkills || [],
      },
    }
  }

  if (entityType === 'internship') {
    const internship = await RecruitmentInternship.findOne({
      _id: entityId,
      status: { $in: ['open', 'published'] },
    }).lean()
    if (!internship) throw err('Internship not found or not publicly available', 404)
    return {
      entityType: 'internship',
      entityId: String(entityId),
      snapshot: {
        title: internship.title,
        companyId: internship.companyId?.toString(),
        location: internship.location || '',
        duration: internship.duration || '',
        deadline: internship.deadline,
        status: internship.status,
        requiredSkills: internship.requiredSkills || [],
      },
    }
  }

  if (entityType === 'campus_opportunity') {
    const opp = await CampusOpportunity.findOne({
      _id: entityId,
      status: { $in: ['open', 'ongoing'] },
    }).lean()
    if (!opp) throw err('Opportunity not found or closed', 404)
    return {
      entityType: 'campus_opportunity',
      entityId: String(entityId),
      snapshot: {
        title: opp.title,
        opportunityType: opp.opportunityType,
        institutionId: opp.institutionId?.toString(),
        companyId: opp.companyId?.toString(),
        deadline: opp.deadline,
        status: opp.status,
        requiredSkills: opp.requiredSkills || [],
      },
    }
  }

  if (entityType === 'learning') {
    const MJLearning = mongoose.models.MJLearning
    if (!MJLearning) throw err('Learning system unavailable', 503)
    const learning = await MJLearning.findOne({
      _id: entityId,
      userId: user._id.toString(),
    }).lean()
    if (!learning) throw err('Learning record not found', 404)
    return {
      entityType: 'learning',
      entityId: String(entityId),
      snapshot: {
        topic: learning.topic,
        skillLevel: learning.skillLevel,
        progress: learning.progress,
      },
    }
  }

  throw err('Unsupported linked entity type', 400)
}

function computeRelevanceReason(post, profile, followingIds) {
  const authorId = post.userId?.toString()
  if (followingIds.has(authorId)) {
    return 'Because you follow this author.'
  }

  const userSkills = new Set((profile?.skills || []).map((s) => s.toLowerCase()))
  const postSkills = [
    ...(post.linkedEntity?.snapshot?.requiredSkills || []),
    ...(post.linkedEntity?.snapshot?.technologies || []),
    post.linkedEntity?.snapshot?.topic,
  ].filter(Boolean)

  for (const skill of postSkills) {
    if (userSkills.has(String(skill).toLowerCase())) {
      return `Because this content relates to ${skill} in your profile.`
    }
  }

  if (profile?.targetRole && post.postType === 'OPPORTUNITY') {
    return 'Because this is an opportunity related to your career interests.'
  }

  if (post.postType === 'PROJECT') return 'Because you may be interested in project collaboration.'
  if (post.postType === 'RESEARCH') return 'Because you may be interested in research activity.'

  return null
}

async function listFeed(user, filters = {}) {
  const page = Math.max(1, parseInt(filters.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, parseInt(filters.limit, 10) || 20))
  const skip = (page - 1) * limit
  const mode = FEED_MODES.includes(filters.mode) ? filters.mode : 'for_you'

  const query = {}
  if (mode === 'projects') query.postType = 'PROJECT'
  else if (mode === 'research') query.postType = 'RESEARCH'
  else if (mode === 'opportunities') query.postType = 'OPPORTUNITY'

  if (filters.postType && POST_TYPES.includes(filters.postType)) {
    query.postType = filters.postType
  }

  if (filters.q) {
    const escaped = String(filters.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (escaped) {
      query.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { content: { $regex: escaped, $options: 'i' } },
      ]
    }
  }

  const [posts, followingIds, profile] = await Promise.all([
    Post.find(query).sort({ createdAt: -1 }).limit(200).lean(),
    getFollowingUserIds(user._id),
    UserProfile.findOne({ userId: user._id }).lean(),
  ])

  let visible = posts.filter((p) => canViewPost(p, user._id, followingIds))

  if (mode === 'following') {
    visible = visible.filter((p) => followingIds.has(p.userId?.toString()))
  }

  if (mode === 'for_you') {
    visible.sort((a, b) => {
      const score = (post) => {
        let s = 0
        if (followingIds.has(post.userId?.toString())) s += 3
        if (post.postType === 'OPPORTUNITY' && profile?.targetRole) s += 2
        if (post.linkedEntity?.snapshot) s += 1
        return s
      }
      return score(b) - score(a) || new Date(b.createdAt) - new Date(a.createdAt)
    })
  }

  const total = visible.length
  const pageItems = visible.slice(skip, skip + limit)

  return {
    posts: pageItems.map((p) =>
      serializePost(p, user._id, {
        relevanceReason: computeRelevanceReason(p, profile, followingIds),
      }),
    ),
    total,
    page,
    limit,
    pageCount: Math.ceil(total / limit) || 1,
    mode,
  }
}

async function createPost(user, payload = {}) {
  const content = payload.content?.trim()
  if (!content) throw err('Content is required')

  const author = await resolveAuthorContext(user)
  const postType = POST_TYPES.includes(payload.postType)
    ? payload.postType
    : LEGACY_TAG_TO_POST_TYPE[payload.tag] || 'GENERAL'

  const visibility = VISIBILITY.includes(payload.visibility) ? payload.visibility : 'public'

  let linkedEntity = null
  if (payload.linkedEntity?.entityType && payload.linkedEntity?.entityId) {
    linkedEntity = await buildLinkedEntitySnapshot(user, payload.linkedEntity)
    if (!POST_TYPES.includes(payload.postType)) {
      const typeMap = {
        project: 'PROJECT',
        research: 'RESEARCH',
        learning: 'LEARNING',
        job: 'OPPORTUNITY',
        internship: 'OPPORTUNITY',
        campus_opportunity: 'OPPORTUNITY',
      }
      payload.postType = typeMap[linkedEntity.entityType] || postType
    }
  }

  const classification = await classifyPost({
    content,
    title: payload.title,
    postType: payload.postType || postType,
    linkedEntity,
  })

  const post = await Post.create({
    ...author,
    title: payload.title?.trim() || '',
    content,
    tag: payload.tag || 'General',
    postType: payload.postType || postType,
    visibility,
    linkedEntity,
    aiClassification: classification.classification,
    relevanceTags: classification.tags || [],
  })

  return serializePost(post, user._id)
}

async function updatePost(user, postId, payload = {}) {
  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)
  if (!post.userId.equals(user._id)) throw err('Not authorized to edit this post', 403)

  if (payload.content !== undefined) {
    const trimmed = payload.content?.trim()
    if (!trimmed) throw err('Content is required')
    post.content = trimmed
  }
  if (payload.title !== undefined) post.title = payload.title?.trim() || ''
  if (payload.visibility && VISIBILITY.includes(payload.visibility)) {
    post.visibility = payload.visibility
  }
  if (payload.postType && POST_TYPES.includes(payload.postType)) {
    post.postType = payload.postType
  }

  await post.save()
  return serializePost(post, user._id)
}

async function deletePost(user, postId) {
  const post = await Post.findOneAndDelete({ _id: postId, userId: user._id })
  if (!post) throw err('Post not found or not yours', 404)
  return { deleted: true }
}

async function getPost(user, postId) {
  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  const followingIds = await getFollowingUserIds(user._id)
  if (!canViewPost(post, user._id, followingIds)) throw err('Post not found', 404)

  const profile = await UserProfile.findOne({ userId: user._id }).lean()
  return serializePost(post, user._id, {
    relevanceReason: computeRelevanceReason(post, profile, followingIds),
  })
}

async function toggleReaction(user, postId, reactionType) {
  if (!REACTION_TYPES.includes(reactionType)) throw err('Invalid reaction type')

  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  const followingIds = await getFollowingUserIds(user._id)
  if (!canViewPost(post, user._id, followingIds)) throw err('Post not found', 404)

  const uid = user._id
  let reacted = false

  if (reactionType === 'like') {
    const exists = post.likes.some((id) => id.equals(uid))
    if (exists) {
      post.likes = post.likes.filter((id) => !id.equals(uid))
    } else {
      post.likes.push(uid)
      reacted = true
      if (!post.userId.equals(uid)) {
        await notifyUser({
          recipientUserId: post.userId,
          recipientRole: 'student',
          type: 'community_post_like',
          title: 'New reaction on your post',
          body: `${user.name} reacted to your community post.`,
          metadata: { postId: post._id.toString(), reactionType: 'like' },
          idempotencyKey: `like:${post._id}:${uid}`,
          actorUserId: user._id,
        }).catch(() => {})
      }
    }
  } else {
    if (!post.reactions) post.reactions = { insight: [], helpful: [] }
    const list = post.reactions[reactionType] || []
    const exists = list.some((id) => id.equals(uid))
    if (exists) {
      post.reactions[reactionType] = list.filter((id) => !id.equals(uid))
    } else {
      post.reactions[reactionType].push(uid)
      reacted = true
    }
    post.markModified('reactions')
  }

  await post.save()
  const serialized = serializePost(post, user._id)
  return {
    reactionType,
    reactedByMe: reactionType === 'like' ? serialized.likedByMe : serialized[reactionType]?.reactedByMe,
    count: reactionType === 'like' ? serialized.likeCount : serialized[reactionType]?.count,
    ...serialized,
  }
}

async function addComment(user, postId, content) {
  const trimmed = content?.trim()
  if (!trimmed) throw err('Comment content is required')

  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  const followingIds = await getFollowingUserIds(user._id)
  if (!canViewPost(post, user._id, followingIds)) throw err('Post not found', 404)

  post.comments.push({
    userId: user._id,
    name: user.name,
    content: trimmed.slice(0, 500),
  })
  await post.save()

  const comment = post.comments[post.comments.length - 1]

  if (!post.userId.equals(user._id)) {
    await notifyUser({
      recipientUserId: post.userId,
      recipientRole: 'student',
      type: 'community_post_comment',
      title: 'New comment on your post',
      body: `${user.name} commented on your community post.`,
      metadata: { postId: post._id.toString(), commentId: comment._id.toString() },
    }).catch(() => {})
  }

  return {
    comment: {
      id: comment._id.toString(),
      userId: user._id.toString(),
      name: user.name,
      content: comment.content,
      createdAt: comment.createdAt,
    },
    commentCount: post.comments.length,
  }
}

async function deleteComment(user, postId, commentId) {
  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  const comment = post.comments.id(commentId)
  if (!comment) throw err('Comment not found', 404)
  if (!comment.userId.equals(user._id) && !post.userId.equals(user._id)) {
    throw err('Not authorized to delete this comment', 403)
  }

  comment.deleteOne()
  await post.save()
  return { commentCount: post.comments.length }
}

async function toggleBookmark(user, postId) {
  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  const followingIds = await getFollowingUserIds(user._id)
  if (!canViewPost(post, user._id, followingIds)) throw err('Post not found', 404)

  const exists = post.bookmarkedBy.some((id) => id.equals(user._id))
  if (exists) {
    post.bookmarkedBy = post.bookmarkedBy.filter((id) => !id.equals(user._id))
  } else {
    post.bookmarkedBy.push(user._id)
  }
  await post.save()
  return { bookmarkedByMe: !exists }
}

async function listBookmarks(user, pagination = {}) {
  const page = Math.max(1, parseInt(pagination.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, parseInt(pagination.limit, 10) || 20))
  const skip = (page - 1) * limit

  const query = { bookmarkedBy: user._id }
  const [posts, total] = await Promise.all([
    Post.find(query).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Post.countDocuments(query),
  ])

  return {
    posts: posts.map((p) => serializePost(p, user._id)),
    total,
    page,
    limit,
    pageCount: Math.ceil(total / limit) || 1,
  }
}

async function follow(user, targetType, targetId) {
  if (!['user', 'institution', 'company'].includes(targetType)) throw err('Invalid follow target type')
  if (targetType === 'user' && user._id.equals(targetId)) throw err('Cannot follow yourself')

  try {
    await CommunityFollow.create({
      followerUserId: user._id,
      targetType,
      targetId: oid(targetId),
    })
  } catch (e) {
    if (e.code === 11000) return { following: true, alreadyFollowing: true }
    throw e
  }

  if (targetType === 'user') {
    await notifyUser({
      recipientUserId: oid(targetId),
      recipientRole: 'student',
      type: 'community_new_follower',
      title: 'New follower',
      body: `${user.name} started following you.`,
      metadata: { followerUserId: user._id.toString() },
    }).catch(() => {})
  }

  return { following: true }
}

async function unfollow(user, targetType, targetId) {
  const result = await CommunityFollow.findOneAndDelete({
    followerUserId: user._id,
    targetType,
    targetId: oid(targetId),
  })
  if (!result) throw err('Follow relationship not found', 404)
  return { following: false }
}

async function listFollowing(user) {
  const follows = await CommunityFollow.find({ followerUserId: user._id }).lean()
  return {
    following: follows.map((f) => ({
      targetType: f.targetType,
      targetId: f.targetId.toString(),
      createdAt: f.createdAt,
    })),
    total: follows.length,
  }
}

async function createCollaborationRequest(user, payload = {}) {
  const targetUserId = payload.targetUserId
  if (!targetUserId) throw err('targetUserId is required')
  if (user._id.equals(targetUserId)) throw err('Cannot collaborate with yourself')

  const target = await User.findById(targetUserId)
  if (!target) throw err('Target user not found', 404)

  try {
    const request = await CollaborationRequest.create({
      requesterUserId: user._id,
      targetUserId: oid(targetUserId),
      postId: payload.postId || null,
      linkedEntityType: payload.linkedEntityType || '',
      linkedEntityId: payload.linkedEntityId || '',
      message: payload.message?.trim() || '',
      status: 'pending',
    })

    await notifyUser({
      recipientUserId: oid(targetUserId),
      recipientRole: target.role === 'company' ? 'company' : target.role === 'institution' ? 'institution' : 'student',
      type: 'community_collaboration_request',
      title: 'Collaboration request',
      body: `${user.name} wants to collaborate${payload.message ? `: ${payload.message.slice(0, 80)}` : '.'}`,
      metadata: { requestId: request._id.toString(), postId: payload.postId || null },
    }).catch(() => {})

    return {
      id: request._id.toString(),
      status: request.status,
      message: request.message,
    }
  } catch (e) {
    if (e.code === 11000) throw err('Collaboration request already pending', 409)
    throw e
  }
}

async function respondCollaborationRequest(user, requestId, action) {
  const request = await CollaborationRequest.findById(requestId)
  if (!request) throw err('Request not found', 404)
  if (!request.targetUserId.equals(user._id)) throw err('Not authorized', 403)
  if (request.status !== 'pending') throw err('Request already responded', 409)

  request.status = action === 'accept' ? 'accepted' : 'declined'
  request.respondedAt = new Date()
  await request.save()

  const type = action === 'accept' ? 'community_collaboration_accepted' : 'community_collaboration_declined'
  await notifyUser({
    recipientUserId: request.requesterUserId,
    recipientRole: 'student',
    type,
    title: action === 'accept' ? 'Collaboration accepted' : 'Collaboration declined',
    body: `${user.name} ${action === 'accept' ? 'accepted' : 'declined'} your collaboration request.`,
    metadata: { requestId: request._id.toString() },
  }).catch(() => {})

  return { id: request._id.toString(), status: request.status }
}

async function listCollaborationRequests(user, role = 'incoming') {
  const query =
    role === 'outgoing'
      ? { requesterUserId: user._id }
      : { targetUserId: user._id }

  const requests = await CollaborationRequest.find(query).sort({ createdAt: -1 }).limit(50).lean()
  return {
    requests: requests.map((r) => ({
      id: r._id.toString(),
      requesterUserId: r.requesterUserId.toString(),
      targetUserId: r.targetUserId.toString(),
      postId: r.postId?.toString() || null,
      message: r.message,
      status: r.status,
      createdAt: r.createdAt,
    })),
    total: requests.length,
  }
}

async function reportPost(user, postId, payload = {}) {
  const { REPORT_REASONS } = require('../constants/community')
  if (!REPORT_REASONS.includes(payload.reason)) throw err('Invalid report reason')

  const post = await Post.findById(postId)
  if (!post) throw err('Post not found', 404)

  try {
    await CommunityReport.create({
      reporterUserId: user._id,
      postId: post._id,
      reason: payload.reason,
      detail: payload.detail?.trim() || '',
    })
    post.reportCount = (post.reportCount || 0) + 1
    await post.save()
  } catch (e) {
    if (e.code === 11000) throw err('You already reported this post', 409)
    throw e
  }

  return { reported: true }
}

async function searchCommunity(user, q, filters = {}) {
  const escaped = String(q || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (!escaped) return { posts: [], users: [], total: 0 }

  const followingIds = await getFollowingUserIds(user._id)
  const posts = await Post.find({
    $or: [
      { title: { $regex: escaped, $options: 'i' } },
      { content: { $regex: escaped, $options: 'i' } },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean()

  const visiblePosts = posts
    .filter((p) => canViewPost(p, user._id, followingIds))
    .map((p) => serializePost(p, user._id))

  const users = await User.find({
    name: { $regex: escaped, $options: 'i' },
    role: { $in: ['student', 'institution', 'company'] },
  })
    .select('name role')
    .limit(10)
    .lean()

  return {
    posts: visiblePosts,
    users: users.map((u) => ({ id: u._id.toString(), name: u.name, role: u.role })),
    total: visiblePosts.length + users.length,
  }
}

async function getPostAiSuggestions(user, postId) {
  const post = await getPost(user, postId)
  return buildFeedSuggestions(post)
}

async function getFollowingIds(viewerId) {
  if (!viewerId) return []
  const [studentFollows, communityFollows] = await Promise.all([
    StudentFollow.find({ followerId: viewerId }).select('followingId').lean(),
    CommunityFollow.find({ followerUserId: viewerId, targetType: 'user' }).select('targetId').lean(),
  ])
  const ids = new Set()
  for (const f of studentFollows) if (f.followingId) ids.add(String(f.followingId))
  for (const f of communityFollows) if (f.targetId) ids.add(String(f.targetId))
  return [...ids].map((id) => oid(id))
}

async function getBlockedIds(viewerId) {
  if (!viewerId) return []
  const blocks = await StudentBlock.find({
    $or: [{ blockerId: viewerId }, { blockedId: viewerId }],
  }).lean()
  const ids = new Set()
  const me = String(viewerId)
  for (const b of blocks) {
    const a = String(b.blockerId)
    const c = String(b.blockedId)
    if (a !== me) ids.add(a)
    if (c !== me) ids.add(c)
  }
  return [...ids].map((id) => oid(id))
}

function visibilityFilter(viewerId, followingIds = [], blockedIds = []) {
  const publicValues = ['PUBLIC', 'public', 'shared']
  const followerValues = ['FOLLOWERS', 'followers']
  const clauses = [{ visibility: { $in: publicValues } }]
  if (viewerId) {
    clauses.push({ userId: viewerId })
    if (followingIds.length) {
      clauses.push({ visibility: { $in: followerValues }, userId: { $in: followingIds } })
    }
  }
  const filter = {
    status: { $ne: 'removed' },
    $or: clauses,
  }
  if (blockedIds.length) {
    filter.userId = { $nin: blockedIds }
  }
  return filter
}

async function attachAuthors(posts = []) {
  if (!posts.length) return []
  const userIds = [...new Set(posts.map((p) => String(p.userId)).filter(Boolean))]
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('name role profileImage').lean(),
    StudentProfile.find({ userId: { $in: userIds } }).select('userId username displayName headline profilePhoto').lean(),
  ])
  const userMap = new Map(users.map((u) => [String(u._id), u]))
  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]))

  return posts.map((raw) => {
    const post = raw.toObject ? raw.toObject() : { ...raw }
    const uid = String(post.userId || '')
    const u = userMap.get(uid)
    const prof = profileMap.get(uid)
    const displayName = prof?.displayName || u?.name || post.authorName || 'Student'
    return {
      ...post,
      authorName: displayName,
      authorInitials: post.authorInitials || authorInitials(displayName),
      author: {
        userId: uid,
        name: displayName,
        username: prof?.username || '',
        headline: prof?.headline || '',
        profilePhoto: prof?.profilePhoto || u?.profileImage || '',
        role: u?.role || post.authorRole || 'student',
      },
    }
  })
}

async function attachEngagement(posts = [], viewerId = null) {
  if (!posts.length) return []
  const uid = viewerId ? String(viewerId) : ''
  const postIds = posts.map((p) => p._id).filter(Boolean)
  const savedSet = new Set()
  if (viewerId && postIds.length) {
    const bookmarks = await Bookmark.find({
      studentId: viewerId,
      targetType: 'post',
      targetId: { $in: postIds },
    }).select('targetId').lean()
    for (const b of bookmarks) savedSet.add(String(b.targetId))
  }

  return posts.map((post) => {
    const likes = Array.isArray(post.likes) ? post.likes : []
    const comments = Array.isArray(post.comments) ? post.comments.filter((c) => c.status !== 'removed') : []
    const likedByMe = uid ? likes.some((id) => String(id) === uid) : false
    const savedByMe = uid
      ? savedSet.has(String(post._id)) || (post.bookmarkedBy || []).some((id) => String(id) === uid)
      : false
    return {
      ...post,
      likeCount: typeof post.likeCount === 'number' && post.likeCount > likes.length ? post.likeCount : likes.length,
      commentCount: comments.length,
      likedByMe,
      savedByMe,
      isMine: uid ? String(post.userId) === uid : false,
    }
  })
}

async function fetchFeed({ viewerId, tab = 'for-you', postType, topic, groupId, limit = 20, cursor } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50)
  const [followingIds, blockedIds] = await Promise.all([
    getFollowingIds(viewerId),
    getBlockedIds(viewerId),
  ])
  const followingSet = new Set(followingIds.map((id) => String(id)))
  const baseFilter = visibilityFilter(viewerId, followingIds, blockedIds)

  const andClauses = [baseFilter]
  if (cursor && !Number.isNaN(new Date(cursor).getTime())) {
    andClauses.push({ createdAt: { $lt: new Date(cursor) } })
  }
  if (postType) {
    andClauses.push({ postType: String(postType).toUpperCase() })
  }
  if (topic) {
    const safeTopic = text(topic, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    andClauses.push({ $or: [{ topics: new RegExp(safeTopic, 'i') }, { skills: new RegExp(safeTopic, 'i') }] })
  }
  if (groupId && mongoose.isValidObjectId(groupId)) {
    andClauses.push({ groupId })
  }

  if (tab === 'following') {
    andClauses.push({ userId: { $in: followingIds } })
  } else if (tab === 'projects') {
    andClauses.push({ postType: 'PROJECT' })
  } else if (tab === 'knowledge') {
    andClauses.push({ postType: { $in: ['LEARNING_UPDATE', 'LEARNING', 'RESOURCE', 'RESEARCH'] } })
  } else if (tab === 'questions') {
    andClauses.push({ postType: 'QUESTION' })
  } else if (tab === 'achievements') {
    andClauses.push({ postType: 'ACHIEVEMENT' })
  } else if (tab === 'saved' && viewerId) {
    const saved = await Bookmark.find({ studentId: viewerId, targetType: 'post' }).select('targetId').lean()
    andClauses.push({ _id: { $in: saved.map((b) => b.targetId) } })
  }

  const query = andClauses.length === 1 ? andClauses[0] : { $and: andClauses }
  const rawPosts = await Post.find(query).sort({ createdAt: -1 }).limit(safeLimit + 1).lean()
  const hasMore = rawPosts.length > safeLimit
  let sliced = hasMore ? rawPosts.slice(0, safeLimit) : rawPosts

  let enriched = await attachEngagement(await attachAuthors(sliced), viewerId)

  if (tab === 'for-you') {
    enriched = enriched
      .map((post) => {
        const isFollowed = followingSet.has(String(post.userId))
        const engagement = (post.likeCount || 0) * 2 + (post.commentCount || 0) * 3 + (post.saveCount || 0)
        const recencyHours = Math.max(0, (Date.now() - new Date(post.createdAt || Date.now()).getTime()) / 3600000)
        const score = (isFollowed ? 50 : 0) + engagement * 5 - recencyHours * 0.25
        const feedReason = isFollowed
          ? 'From a student you follow'
          : engagement > 0
            ? 'Popular in student community'
            : 'Recent community update'
        return { ...post, _rankScore: score, feedReason }
      })
      .sort((a, b) => b._rankScore - a._rankScore || new Date(b.createdAt) - new Date(a.createdAt))
      .map(({ _rankScore, ...rest }) => rest)
  }

  const nextCursor = hasMore && sliced.length ? sliced[sliced.length - 1].createdAt : null
  return { posts: enriched, nextCursor }
}

async function getTrendingTopics(limit = 8) {
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 20)
  const posts = await Post.find({
    status: { $ne: 'removed' },
    visibility: { $in: ['PUBLIC', 'public'] },
  })
    .select('topics skills')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean()
  const counts = new Map()
  for (const p of posts) {
    for (const item of [...(p.topics || []), ...(p.skills || [])]) {
      const label = text(item, 60)
      if (!label) continue
      const key = label.toLowerCase()
      const entry = counts.get(key) || { topic: label, count: 0 }
      entry.count += 1
      counts.set(key, entry)
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, safeLimit)
}

async function discoverStudents({ viewerId, q, skill, topic, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50)
  const [followingIds, blockedIds] = await Promise.all([
    getFollowingIds(viewerId),
    getBlockedIds(viewerId),
  ])
  const followingSet = new Set(followingIds.map((id) => String(id)))
  const excludedIds = [...blockedIds, ...(viewerId ? [oid(viewerId)] : [])]

  const filter = {
    'privacy.visibility': 'public',
    ...(excludedIds.length ? { userId: { $nin: excludedIds } } : {}),
  }
  const rx = q ? new RegExp(text(q, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null
  if (rx) {
    filter.$or = [{ displayName: rx }, { username: rx }, { headline: rx }, { 'skills.name': rx }]
  }
  if (skill) {
    const srx = new RegExp(text(skill, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter['skills.name'] = srx
  }
  if (topic) {
    const trx = new RegExp(text(topic, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = [...(filter.$or || []), { headline: trx }, { 'skills.name': trx }]
  }

  const profiles = await StudentProfile.find(filter)
    .select('userId username displayName headline profilePhoto skills')
    .sort({ updatedAt: -1 })
    .limit(safeLimit)
    .lean()

  return {
    students: profiles.map((p) => ({
      userId: String(p.userId),
      username: p.username || '',
      displayName: p.displayName || 'Student',
      headline: p.headline || '',
      profilePhoto: p.profilePhoto || '',
      publicSkills: (p.skills || []).filter((s) => s.visibility !== 'private').map((s) => s.name).slice(0, 8),
      isFollowing: followingSet.has(String(p.userId)),
    })),
  }
}

module.exports = {
  text,
  getFollowingIds,
  getBlockedIds,
  visibilityFilter,
  attachAuthors,
  attachEngagement,
  fetchFeed,
  getTrendingTopics,
  discoverStudents,
  listFeed,
  createPost,
  updatePost,
  deletePost,
  getPost,
  toggleReaction,
  addComment,
  deleteComment,
  toggleBookmark,
  listBookmarks,
  follow,
  unfollow,
  listFollowing,
  createCollaborationRequest,
  respondCollaborationRequest,
  listCollaborationRequests,
  reportPost,
  searchCommunity,
  getPostAiSuggestions,
  serializePost,
  canViewPost,
}
