/**
 * @openapi
 * /profiles/parent/me:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update parent profile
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
 *               sportInterests:
 *                 type: array
 *                 items:
 *                   type: string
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
 * /profiles/parent/linked-athletes:
 *   get:
 *     tags: [Profiles]
 *     summary: List parent linked athletes
 *     security:
 *       - bearerAuth: []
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
 * /profiles/parent/linked-athletes/{athleteId}:
 *   delete:
 *     tags: [Profiles]
 *     summary: Remove linked athlete
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: athleteId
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

/**
 * @openapi
 * /profiles/parent/link-requests:
 *   get:
 *     tags: [Profiles]
 *     summary: List pending athlete-originated link requests (parent)
 *     description: >
 *       **Athlete-initiated flow** — returns all athlete link requests with
 *       status "requested" waiting for the parent to accept or reject.
 *
 *       Response: `{ items: [{ athleteId, displayName, photo, status, createdAt }] }`
 *
 *       For the **parent-initiated flow** (parent sends the first invite), use
 *       `POST /onboarding/parent/link-athlete/request` and the athlete responds
 *       via `POST /onboarding/athlete/accept-parent`.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pending athlete link requests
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
 *                           athleteId:
 *                             type: string
 *                           displayName:
 *                             type: string
 *                             nullable: true
 *                           photo:
 *                             type: object
 *                             properties:
 *                               key:
 *                                 type: string
 *                                 nullable: true
 *                               url:
 *                                 type: string
 *                                 nullable: true
 *                           status:
 *                             type: string
 *                             example: requested
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 */

/**
 * @openapi
 * /profiles/parent/link-requests/{athleteId}/accept:
 *   post:
 *     tags: [Profiles]
 *     summary: Accept an athlete-originated link request (parent)
 *     description: >
 *       Parent accepts a pending link request sent by an athlete via
 *       `POST /profiles/athlete/link-parent/request`.
 *       Sets `athlete.linkedParent` and adds the athlete to `parent.linkedAthletes`.
 *       Sends an in-app notification to the athlete.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: athleteId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the athlete whose request to accept
 *     responses:
 *       200:
 *         description: Link accepted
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
 * /profiles/parent/link-requests/{athleteId}/reject:
 *   post:
 *     tags: [Profiles]
 *     summary: Reject an athlete-originated link request (parent)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: athleteId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the athlete whose request to reject
 *     responses:
 *       200:
 *         description: Link rejected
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
 * /profiles/parent/athletes/search:
 *   get:
 *     tags: [Profiles]
 *     summary: Search athletes by name or email (parent — "Link Your Athlete" screen)
 *     description: >
 *       Used on the **Link Your Athlete** screen. Returns up to 20 athletes
 *       sorted alphabetically. Pass `q` to filter by display name, full name,
 *       or email (case-insensitive partial match). Omit `q` to get a default
 *       alphabetical list.
 *
 *       **`status` field values:**
 *       - `"none"` → no request sent yet → show **Request** button
 *       - `"requested"` → parent has already sent a request → show **Sent**
 *       - `"accepted"` → athlete is already linked to this parent → show **Linked**
 *       - `"rejected"` → previous request was rejected → show **Request** button again
 *       - `"removed"` → link was removed → show **Request** button again
 *
 *       **`isLinkedToAnotherParent`** — `true` means the athlete already has a
 *       different parent linked. Disable or hide the Request button in this case.
 *
 *       **To send a request after the parent taps "Request":**
 *       `POST /onboarding/parent/link-athlete/request` with `{ athleteId }`
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Search term — matches display name, full name, or email (partial, case-insensitive). Omit for default alphabetical list.
 *     responses:
 *       200:
 *         description: List of matching athletes with link status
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
 *                           id:
 *                             type: string
 *                             description: Athlete user ID — pass this as athleteId to the request endpoint
 *                           email:
 *                             type: string
 *                           displayName:
 *                             type: string
 *                             nullable: true
 *                           photo:
 *                             type: object
 *                             properties:
 *                               key:
 *                                 type: string
 *                                 nullable: true
 *                               url:
 *                                 type: string
 *                                 nullable: true
 *                                 description: Pre-signed S3 URL — use directly in <Image> src
 *                           status:
 *                             type: string
 *                             enum: [none, requested, accepted, rejected, removed]
 *                             description: Link relationship between this parent and athlete
 *                           isLinkedToAnotherParent:
 *                             type: boolean
 *                             description: True if athlete is already fully linked to a different parent — disable the Request button
 */

/**
 * @openapi
 * /profiles/parent/athletes/{athleteId}/profile:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update linked athlete profile
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: athleteId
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
 */

/**
 * @openapi
 * /profiles/parent/athletes/{athleteId}/privacy:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update linked athlete privacy
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: athleteId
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
 */

/**
 * @openapi
 * /profiles/parent/following:
 *   get:
 *     tags: [Profiles]
 *     summary: List parent following programs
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
 * /profiles/parent/following/{programId}:
 *   post:
 *     tags: [Profiles]
 *     summary: Follow a program as parent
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
 *     summary: Unfollow a program as parent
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
