/**
 * @openapi
 * /profiles/coach/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get my coach profile
 *     description: Returns the authenticated coach's full profile including sports, certifications, onboarding step.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Coach profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/CoachProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *   patch:
 *     tags: [Profiles]
 *     summary: Update coach profile (about fields)
 *     description: Updates name, bio, photo, gender, cityLocation. Same as PATCH /profiles/coach/about.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/CoachAboutRequest"
 *     responses:
 *       200:
 *         description: Updated profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/CoachProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *
 * /profiles/coach/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update coach about info
 *     description: Update name, bio, photo (S3 key), gender, cityLocation. Advances onboarding step to at least 1.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/CoachAboutRequest"
 *     responses:
 *       200:
 *         description: Updated profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/CoachProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/UnprocessableEntity"
 *
 * /profiles/coach/my-programs:
 *   get:
 *     tags: [Profiles]
 *     summary: List programs where coach is head coach
 *     description: Returns all programs where the authenticated coach is assigned as headCoach, matched by userId or email. A coach can be headCoach on multiple programs.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of programs
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *
 * /profiles/coach/sports:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update coach sports & credentials
 *     description: Update sports, specializations, experienceYears, certifications, currentTeams, achievements. Advances onboarding step to at least 2.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/CoachSportsRequest"
 *     responses:
 *       200:
 *         description: Updated profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/CoachProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */

/**
 * @openapi
 * components:
 *   schemas:
 *     CoachProfile:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *           example: coach
 *         fullName:
 *           type: string
 *           nullable: true
 *         gender:
 *           type: string
 *           nullable: true
 *         cityLocation:
 *           type: string
 *           nullable: true
 *         bio:
 *           type: string
 *           nullable: true
 *         photoUrl:
 *           type: string
 *           description: Resolved public URL for profile photo
 *         photo:
 *           type: object
 *           properties:
 *             key:
 *               type: string
 *               nullable: true
 *             url:
 *               type: string
 *         sports:
 *           type: array
 *           items:
 *             type: string
 *         specializations:
 *           type: array
 *           items:
 *             type: string
 *         experienceYears:
 *           type: integer
 *         certifications:
 *           type: array
 *           items:
 *             type: string
 *         currentTeams:
 *           type: array
 *           items:
 *             type: string
 *         achievements:
 *           type: array
 *           items:
 *             type: string
 *         onboarding:
 *           type: object
 *           properties:
 *             step:
 *               type: integer
 *             completed:
 *               type: boolean
 *     CoachAboutRequest:
 *       type: object
 *       properties:
 *         fullName:
 *           type: string
 *         gender:
 *           type: string
 *         cityLocation:
 *           type: string
 *         photoUrl:
 *           type: string
 *           description: S3 key (must be inside avatars/users/{userId}/)
 *         bio:
 *           type: string
 *     CoachSportsRequest:
 *       type: object
 *       properties:
 *         sports:
 *           type: array
 *           items:
 *             type: string
 *         specializations:
 *           type: array
 *           items:
 *             type: string
 *         experienceYears:
 *           type: integer
 *         certifications:
 *           type: array
 *           items:
 *             type: string
 *         currentTeams:
 *           type: array
 *           items:
 *             type: string
 *         achievements:
 *           type: array
 *           items:
 *             type: string
 *   responses:
 *     Unauthorized:
 *       description: Unauthorized
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ApiError"
 *     Forbidden:
 *       description: Forbidden - wrong role
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ApiError"
 *     UnprocessableEntity:
 *       description: Validation error
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ApiError"
 */
