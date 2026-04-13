/**
 * @openapi
 * /profiles/organization/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get organization profile
 *     description: Returns the authenticated organization's full profile.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Organization profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/OrganizationProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *   patch:
 *     tags: [Profiles]
 *     summary: Update organization profile
 *     description: |
 *       Update organization profile fields. All fields are optional — send only what changed.
 *       Accepts aliases: businessName/fullName → name, description → bio, phone → contactNumber, type → category.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/OrganizationAboutRequest"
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
 *                       $ref: "#/components/schemas/OrganizationProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/UnprocessableEntity"
 *
 * /profiles/organization/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update organization about info
 *     description: Same as PATCH /profiles/organization/me.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/OrganizationAboutRequest"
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
 *                       $ref: "#/components/schemas/OrganizationProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/UnprocessableEntity"
 */

/**
 * @openapi
 * components:
 *   schemas:
 *     OrganizationProfile:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *           example: organization
 *         name:
 *           type: string
 *           nullable: true
 *           description: Organization name
 *         cityLocation:
 *           type: string
 *           nullable: true
 *         bio:
 *           type: string
 *           nullable: true
 *         contactNumber:
 *           type: string
 *           nullable: true
 *         category:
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
 *         onboarding:
 *           type: object
 *           properties:
 *             step:
 *               type: integer
 *             completed:
 *               type: boolean
 *     OrganizationAboutRequest:
 *       type: object
 *       description: All fields are optional. Accepts aliases for frontend flexibility.
 *       properties:
 *         name:
 *           type: string
 *           description: Organization name
 *         businessName:
 *           type: string
 *           description: Alias for name
 *         fullName:
 *           type: string
 *           description: Alias for name
 *         bio:
 *           type: string
 *         description:
 *           type: string
 *           description: Alias for bio
 *         cityLocation:
 *           type: string
 *         contactNumber:
 *           type: string
 *         phone:
 *           type: string
 *           description: Alias for contactNumber
 *         category:
 *           type: string
 *         type:
 *           type: string
 *           description: Alias for category
 *         photoUrl:
 *           type: string
 *           description: S3 key (must be inside avatars/users/{userId}/)
 */
