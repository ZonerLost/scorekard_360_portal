/**
 * @openapi
 * /programs/compare:
 *   get:
 *     tags: [Programs]
 *     summary: Compare programs by ids
 *     security: []
 *     parameters:
 *       - in: query
 *         name: ids
 *         required: true
 *         schema:
 *           type: string
 *           example: id1,id2,id3
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *       - in: query
 *         name: lng
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/compare/list:
 *   get:
 *     tags: [Programs]
 *     summary: Legacy alias for program compare
 *     security: []
 *     parameters:
 *       - in: query
 *         name: ids
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/search:
 *   get:
 *     tags: [Programs]
 *     summary: Search public programs
 *     security: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: sport
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/nearby:
 *   get:
 *     tags: [Programs]
 *     summary: Find nearby programs by coordinates
 *     security: []
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: lng
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: radiusKm
 *         schema:
 *           type: number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/following:
 *   get:
 *     tags: [Programs]
 *     summary: List programs followed by the authenticated user
 *     description: >
 *       Returns all programs the current user has followed via
 *       `POST /programs/{id}/follow`. Use this on app load / login to restore
 *       the follow state for every program card. Backed by the same Watchlist
 *       collection as `GET /watchlist/following` — either endpoint returns
 *       identical data.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 200
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         items:
 *                           type: array
 *                           items:
 *                             type: object
 *                             properties:
 *                               id:
 *                                 type: string
 *                               name:
 *                                 type: string
 *                               kind:
 *                                 type: string
 *                                 enum: [follow]
 *                               targetType:
 *                                 type: string
 *                                 enum: [program]
 *                               sportLabel:
 *                                 type: string
 *                               typeLabel:
 *                                 type: string
 *                               city:
 *                                 type: string
 *                               state:
 *                                 type: string
 *                               ratingAvg:
 *                                 type: number
 *                               ratingCount:
 *                                 type: integer
 *                               cover:
 *                                 type: object
 *                                 properties:
 *                                   key:
 *                                     type: string
 *                                     nullable: true
 *                                   url:
 *                                     type: string
 *                                     nullable: true
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/my:
 *   get:
 *     tags: [Programs]
 *     summary: List my programs (owner)
 *     description: Returns paginated list of programs owned by the authenticated user (all statuses).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 50
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, published]
 *         description: Filter by program status
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         items:
 *                           type: array
 *                           items:
 *                             type: object
 *                             properties:
 *                               id:
 *                                 type: string
 *                               name:
 *                                 type: string
 *                               type:
 *                                 type: string
 *                               sports:
 *                                 type: array
 *                                 items:
 *                                   type: string
 *                               ageGroups:
 *                                 type: array
 *                                 items:
 *                                   type: string
 *                               city:
 *                                 type: string
 *                               state:
 *                                 type: string
 *                               ratingAvg:
 *                                 type: number
 *                               ratingCount:
 *                                 type: integer
 *                               followersCount:
 *                                 type: integer
 *                               thumbnailUrl:
 *                                 type: string
 *                                 description: Resolved S3 URL for thumbnail
 *                               coverImageUrl:
 *                                 type: string
 *                                 description: Resolved S3 URL for cover image
 *                               cover:
 *                                 type: object
 *                                 properties:
 *                                   key:
 *                                     type: string
 *                                     nullable: true
 *                                   url:
 *                                     type: string
 *                                     nullable: true
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}:
 *   get:
 *     tags: [Programs]
 *     summary: Get public program detail
 *     description: >
 *       Public endpoint — no auth required. Optionally include a Bearer token to
 *       receive the `isFollowing` field, which reflects the authenticated user's
 *       current follow state for this program. Use this to restore the Follow /
 *       Unfollow button state after a page refresh or app restart without
 *       fetching the full following list.
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                         isFollowing:
 *                           type: boolean
 *                           description: >
 *                             True when the token user currently follows this
 *                             program. Always false when no token is sent.
 *                         coverKey:
 *                           type: string
 *                           nullable: true
 *                           description: S3 key for the hero/cover image
 *                         coverImageUrl:
 *                           type: string
 *                           description: Resolved URL for the cover image
 *                         cover:
 *                           type: object
 *                           properties:
 *                             key:
 *                               type: string
 *                               nullable: true
 *                             url:
 *                               type: string
 *                         thumbnailKey:
 *                           type: string
 *                           nullable: true
 *                           description: S3 key for the card thumbnail (may differ from cover)
 *                         thumbnailUrl:
 *                           type: string
 *                           description: Resolved URL for the thumbnail
 *                         thumbnail:
 *                           type: object
 *                           properties:
 *                             key:
 *                               type: string
 *                               nullable: true
 *                             url:
 *                               type: string
 *                         profileViews:
 *                           type: integer
 *                           description: Lifetime view count incremented by POST /programs/{id}/view
 *                         followersCount:
 *                           type: integer
 *       404:
 *         description: Not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs:
 *   post:
 *     tags: [Programs]
 *     summary: Create program
 *     description: >
 *       Upload images via `POST /uploads/presign` first, then include the
 *       returned S3 keys here. `coverKey` (or its aliases `heroImageKey` /
 *       `coverImageKey`) is the full-screen hero image. `thumbnailKey` is the
 *       small card image shown in lists — it is stored independently and may
 *       point to a different file. Both fields are returned in the response so
 *       the UI can display them separately without a follow-up GET.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, lat, lng]
 *             properties:
 *               name:
 *                 type: string
 *               lat:
 *                 type: number
 *               lng:
 *                 type: number
 *               type:
 *                 type: string
 *                 enum: [club, team, league]
 *               sports:
 *                 type: array
 *                 items:
 *                   type: string
 *               ageGroups:
 *                 type: array
 *                 items:
 *                   type: string
 *               coverKey:
 *                 type: string
 *                 description: S3 key for the hero/cover image
 *               thumbnailKey:
 *                 type: string
 *                 description: >
 *                   S3 key for the card thumbnail. When omitted the cover key
 *                   is used as fallback so existing clients are unaffected.
 *               heroImageKey:
 *                 type: string
 *                 description: Alias for coverKey (backward compatible)
 *               coverImageKey:
 *                 type: string
 *                 description: Alias for coverKey (backward compatible)
 *               about:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               addressLine:
 *                 type: string
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [draft, published]
 *     responses:
 *       201:
 *         description: Program created
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         coverKey:
 *                           type: string
 *                           nullable: true
 *                         coverImageUrl:
 *                           type: string
 *                         cover:
 *                           type: object
 *                           properties:
 *                             key:
 *                               type: string
 *                               nullable: true
 *                             url:
 *                               type: string
 *                         thumbnailKey:
 *                           type: string
 *                           nullable: true
 *                         thumbnailUrl:
 *                           type: string
 *                         thumbnail:
 *                           type: object
 *                           properties:
 *                             key:
 *                               type: string
 *                               nullable: true
 *                             url:
 *                               type: string
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}:
 *   patch:
 *     tags: [Programs]
 *     summary: Update program
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/publish:
 *   post:
 *     tags: [Programs]
 *     summary: Publish program
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/unpublish:
 *   post:
 *     tags: [Programs]
 *     summary: Unpublish program
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/view:
 *   post:
 *     tags: [Programs]
 *     summary: Record a profile view
 *     description: >
 *       Fire-and-forget — call once when a user opens the program profile
 *       screen. No auth required. Atomically increments the `profileViews`
 *       counter on the program document and returns the updated count.
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: View recorded
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         profileViews:
 *                           type: integer
 *       404:
 *         description: Program not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/follow:
 *   post:
 *     tags: [Programs]
 *     summary: Follow a program
 *     description: >
 *       Increments the program's `followersCount` and records the authenticated
 *       user's follow in the Watchlist collection. The follow state can be
 *       restored on the next app launch via `GET /programs/following` (returns
 *       all followed programs) or by checking `isFollowing` on
 *       `GET /programs/{id}` (per-program flag when a token is sent).
 *       Calling this endpoint when already following is idempotent — the
 *       Watchlist entry is not duplicated.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Followed
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         followersCount:
 *                           type: integer
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/unfollow:
 *   post:
 *     tags: [Programs]
 *     summary: Unfollow a program
 *     description: >
 *       Decrements the program's `followersCount` and removes the Watchlist
 *       follow record. After this call, `GET /programs/{id}` will return
 *       `isFollowing: false` for the current user.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Unfollowed
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         followersCount:
 *                           type: integer
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/coaches/invite:
 *   post:
 *     tags: [Programs]
 *     summary: Invite a coach to a program (owner only)
 *     description: >
 *       The program owner invites a coach by email. If the coach already has a
 *       ScoreKard account they will receive an in-app notification. A pending
 *       invite expires after 7 days. A coach can be head-coach of more than one
 *       program — each program stores its own embedded headCoach record.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Program ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email address of the coach to invite
 *     responses:
 *       201:
 *         description: Invite created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       403:
 *         description: Not the program owner
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       404:
 *         description: Program not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       409:
 *         description: Pending invite already exists for this email
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/coaches/invites:
 *   get:
 *     tags: [Programs]
 *     summary: List coach invites for a program (owner only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Program ID
 *     responses:
 *       200:
 *         description: List of invites
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       403:
 *         description: Not the program owner
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/coaches/invites/me:
 *   get:
 *     tags: [Programs]
 *     summary: List pending coach invites for the authenticated coach
 *     description: Returns all pending, non-expired invites sent to the coach's email or user account. Includes basic program info.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of pending invites
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /programs/coaches/invites/{inviteId}/accept:
 *   post:
 *     tags: [Programs]
 *     summary: Accept a coach invite
 *     description: >
 *       The invited coach accepts the invite. The program's headCoach field is
 *       updated with the coach's profile data. The program owner receives an
 *       in-app notification. A coach may accept invites for multiple programs —
 *       each program maintains its own headCoach record independently.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: inviteId
 *         required: true
 *         schema:
 *           type: string
 *         description: Invite ID
 *     responses:
 *       200:
 *         description: Invite accepted, program headCoach updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       404:
 *         description: Invite not found or does not belong to this coach
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       409:
 *         description: Invite already responded to
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       410:
 *         description: Invite has expired
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/coaches/invites/{inviteId}/decline:
 *   post:
 *     tags: [Programs]
 *     summary: Decline a coach invite
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: inviteId
 *         required: true
 *         schema:
 *           type: string
 *         description: Invite ID
 *     responses:
 *       200:
 *         description: Invite declined
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       404:
 *         description: Invite not found or does not belong to this coach
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/coach/my-programs:
 *   get:
 *     tags: [Programs]
 *     summary: List programs where the authenticated coach is head coach (coach only)
 *     description: >
 *       Returns all programs where `headCoach.userId` matches the authenticated
 *       coach. A coach receives this role on a program after accepting a coach
 *       invite via `POST /programs/coaches/invites/{inviteId}/accept`.
 *       Requires `role = coach`.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Paginated list of programs the coach manages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           name:
 *                             type: string
 *                           type:
 *                             type: string
 *                           sports:
 *                             type: array
 *                             items:
 *                               type: string
 *                           city:
 *                             type: string
 *                           state:
 *                             type: string
 *                           status:
 *                             type: string
 *                           cover:
 *                             type: object
 *                             properties:
 *                               key:
 *                                 type: string
 *                               url:
 *                                 type: string
 *                           thumbnail:
 *                             type: object
 *                             properties:
 *                               key:
 *                                 type: string
 *                               url:
 *                                 type: string
 *       403:
 *         description: Not a coach role
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /programs/{id}/coaches:
 *   get:
 *     tags: [Programs]
 *     summary: List active (accepted) coaches for a program (owner only)
 *     description: >
 *       Returns all coaches who have accepted an invite for this program.
 *       Each item includes the coach's profile snapshot and whether they are
 *       currently set as the program's `headCoach`. Only the program owner
 *       can call this endpoint.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Program ID
 *     responses:
 *       200:
 *         description: List of active coaches
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           inviteId:
 *                             type: string
 *                           coachId:
 *                             type: string
 *                             nullable: true
 *                           invitedEmail:
 *                             type: string
 *                           isHeadCoach:
 *                             type: boolean
 *                             description: Whether this coach is currently set as headCoach on the program
 *                           acceptedAt:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                           profile:
 *                             nullable: true
 *                             type: object
 *                             properties:
 *                               displayName:
 *                                 type: string
 *                               email:
 *                                 type: string
 *                               avatarUrl:
 *                                 type: string
 *                                 nullable: true
 *                               sports:
 *                                 type: array
 *                                 items:
 *                                   type: string
 *                               experienceYears:
 *                                 type: integer
 *       403:
 *         description: Not the program owner
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       404:
 *         description: Program not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

export {};
