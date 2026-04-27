/**
 * @openapi
 * /profiles/athlete/me:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update athlete profile
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *               bio:
 *                 type: string
 *               gender:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *               dob:
 *                 type: string
 *               sport:
 *                 type: string
 *               position:
 *                 type: string
 *               achievementsText:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/linked-parent:
 *   get:
 *     tags: [Profiles]
 *     summary: Get linked parent and pending request state (athlete)
 *     description: >
 *       Returns the single linked parent (an athlete can only be linked to one
 *       parent at a time) plus all pending parent-link requests.
 *       Response shape:
 *       `{ linkedParent: { id, displayName, photo } | null,
 *          requests: [{ parentId, status, createdAt }] }`
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Linked parent and request list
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
 *                     linkedParent:
 *                       nullable: true
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         displayName:
 *                           type: string
 *                           nullable: true
 *                         photo:
 *                           type: object
 *                           properties:
 *                             key:
 *                               type: string
 *                               nullable: true
 *                             url:
 *                               type: string
 *                               nullable: true
 *                     requests:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           parentId:
 *                             type: string
 *                           status:
 *                             type: string
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *   delete:
 *     tags: [Profiles]
 *     summary: Remove linked parent (athlete)
 *     description: Unlinks the athlete from their current parent. Both sides are updated atomically.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Parent removed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/linked-parent/reject:
 *   post:
 *     tags: [Profiles]
 *     summary: Reject a parent-originated link request (athlete)
 *     description: >
 *       Athlete rejects a pending link request that was initiated by a parent
 *       via `POST /onboarding/parent/link-athlete/request`.
 *       Use `POST /profiles/athlete/link-parent/request` when the ATHLETE
 *       wants to initiate the request instead.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [parentId]
 *             properties:
 *               parentId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Request rejected
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       404:
 *         description: Request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /profiles/athlete/link-parent/request:
 *   post:
 *     tags: [Profiles]
 *     summary: Athlete initiates a link request to a parent
 *     description: >
 *       **Athlete-initiated flow** — the athlete sends a request to a parent by parentId.
 *       The parent receives an in-app notification and can respond via:
 *       - `GET  /profiles/parent/link-requests` — list pending requests
 *       - `POST /profiles/parent/link-requests/{athleteId}/accept` — accept
 *       - `POST /profiles/parent/link-requests/{athleteId}/reject` — reject
 *
 *       For the **parent-initiated flow** (parent invites athlete first), use:
 *       - `POST /onboarding/parent/link-athlete/request` — parent sends request
 *       - `POST /onboarding/athlete/accept-parent` — athlete accepts
 *
 *       An athlete can only be linked to one parent at a time (409 if already linked).
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [parentId]
 *             properties:
 *               parentId:
 *                 type: string
 *                 description: ID of the parent user to link with
 *     responses:
 *       200:
 *         description: Link request sent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       404:
 *         description: Parent not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 *       409:
 *         description: Already linked to a parent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /profiles/athlete/following:
 *   get:
 *     tags: [Profiles]
 *     summary: List athlete following programs
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 */

/**
 * @openapi
 * /profiles/athlete/following/{programId}:
 *   post:
 *     tags: [Profiles]
 *     summary: Follow a program as athlete
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: programId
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
 *   delete:
 *     tags: [Profiles]
 *     summary: Unfollow a program as athlete
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: programId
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
 */

export {};

