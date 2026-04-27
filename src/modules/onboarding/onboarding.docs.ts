/**
 * @openapi
 * /onboarding/parent/me:
 *   get:
 *     tags: [Onboarding]
 *     summary: Get parent onboarding profile
 *     security:
 *       - bearerAuth: []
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
 * /onboarding/parent/about:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update parent basic profile details
 *     description: >
 *       `photoUrl` accepts either a bare S3 key (`avatars/users/{id}/file.jpg`)
 *       **or** the full HTTPS URL returned by `POST /uploads/presign`
 *       (`publicUrl` field). The backend normalises the value to a key before
 *       storing, so the DB always holds only the key. The same behaviour applies
 *       to `PATCH /onboarding/athlete/about`.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName]
 *             properties:
 *               fullName:
 *                 type: string
 *               gender:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *                 description: >
 *                   S3 key (e.g. `avatars/users/abc/photo.jpg`) **or** the full
 *                   presigned / public HTTPS URL returned by the upload flow.
 *                   Must be inside `avatars/users/{userId}/` — the backend
 *                   rejects keys belonging to other users.
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       422:
 *         description: Validation error (invalid key path or wrong user folder)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/parent/interests:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update parent interests
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               interests:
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/parent/link-athlete/request:
 *   post:
 *     tags: [Onboarding]
 *     summary: Send a link request to an athlete (parent — "Link Your Athlete" screen)
 *     description: >
 *       **Step 3 of parent onboarding.** Parent taps the **Request** button next
 *       to an athlete found via `GET /profiles/parent/athletes/search`.
 *
 *       - Writes a `"requested"` entry into both `parent.athleteRequests` and
 *         `athlete.parentRequests` so both sides see the pending state.
 *       - Sends an in-app notification to the athlete.
 *       - Idempotent — calling again for the same athlete while a request is
 *         already pending returns success without creating a duplicate.
 *
 *       **Athlete responds via:**
 *       - `POST /onboarding/athlete/accept-parent` — accept
 *       - `POST /profiles/athlete/linked-parent/reject` — reject
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [athleteId]
 *             properties:
 *               athleteId:
 *                 type: string
 *                 description: >
 *                   The `id` field from a `GET /profiles/parent/athletes/search` result.
 *                   Only send a request to athletes whose `status` is "none", "rejected",
 *                   or "removed" and `isLinkedToAnotherParent` is false.
 *     responses:
 *       200:
 *         description: Request sent (or already pending — idempotent)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       404:
 *         description: Athlete not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/parent/document:
 *   post:
 *     tags: [Onboarding]
 *     summary: Upload parent verification document
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [documentUrl]
 *             properties:
 *               documentUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/parent/invite-athlete:
 *   post:
 *     tags: [Onboarding]
 *     summary: Invite athlete by email
 *     security:
 *       - bearerAuth: []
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
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/me:
 *   get:
 *     tags: [Onboarding]
 *     summary: Get athlete onboarding profile
 *     security:
 *       - bearerAuth: []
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
 * /onboarding/athlete/about:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete basic profile details
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName]
 *             properties:
 *               fullName:
 *                 type: string
 *               gender:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/dob:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete date of birth
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [dob]
 *             properties:
 *               dob:
 *                 type: string
 *                 example: 2010-10-10
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/sport:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete sport details
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport]
 *             properties:
 *               sport:
 *                 type: string
 *               position:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/privacy:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete privacy settings
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               location:
 *                 type: string
 *               positions:
 *                 type: string
 *               achievements:
 *                 type: string
 *               badges:
 *                 type: string
 *               following:
 *                 type: string
 *               reviews:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/document:
 *   post:
 *     tags: [Onboarding]
 *     summary: Upload athlete verification document
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [documentUrl]
 *             properties:
 *               documentUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /onboarding/athlete/accept-parent:
 *   post:
 *     tags: [Onboarding]
 *     summary: Athlete accepts a parent-originated link request
 *     description: >
 *       **Athlete responds to a parent's request** (parent initiated via
 *       `POST /onboarding/parent/link-athlete/request`).
 *
 *       On success:
 *       - `athlete.linkedParent` is set to the parent's ID
 *       - `parent.linkedAthletes` array gains this athlete
 *       - Both request entries are marked `"accepted"`
 *       - Notification sent to parent
 *
 *       **To reject instead:** `POST /profiles/athlete/linked-parent/reject`
 *       with `{ parentId }` in the body.
 *
 *       **For the athlete-initiated flow** (athlete sends the first request):
 *       use `POST /profiles/athlete/link-parent/request` + parent accepts via
 *       `POST /profiles/parent/link-requests/{athleteId}/accept`.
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
 *                 description: ID of the parent who sent the request
 *     responses:
 *       200:
 *         description: Parent linked successfully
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

export {};
