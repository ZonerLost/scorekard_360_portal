/**
 * @openapi
 * /profiles/vendor/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get my vendor (service provider) profile
 *     description: Returns the authenticated vendor's full profile including businessName, bio, location, and onboarding step.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Vendor profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: "#/components/schemas/ApiSuccess"
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: "#/components/schemas/VendorProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *   patch:
 *     tags: [Profiles]
 *     summary: Update vendor profile (about fields)
 *     description: Updates businessName, bio, photo, cityLocation. Same as PATCH /profiles/vendor/about.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/VendorAboutRequest"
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
 *                       $ref: "#/components/schemas/VendorProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *
 * /profiles/vendor/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update vendor about info
 *     description: Update businessName, bio, photo (S3 key), cityLocation. Advances onboarding step to at least 1.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/VendorAboutRequest"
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
 *                       $ref: "#/components/schemas/VendorProfile"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/UnprocessableEntity"
 */

/**
 * @openapi
 * components:
 *   schemas:
 *     VendorProfile:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *           example: vendor
 *         businessName:
 *           type: string
 *           nullable: true
 *           description: Business / service provider name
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
 *         onboarding:
 *           type: object
 *           properties:
 *             step:
 *               type: integer
 *             completed:
 *               type: boolean
 *     VendorAboutRequest:
 *       type: object
 *       properties:
 *         businessName:
 *           type: string
 *           description: Business / service provider name
 *         cityLocation:
 *           type: string
 *         photoUrl:
 *           type: string
 *           description: S3 key (must be inside avatars/users/{userId}/)
 *         bio:
 *           type: string
 */
