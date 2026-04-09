/**
 * @openapi
 * /profiles/vendor/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get vendor profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *
 *   patch:
 *     tags: [Profiles]
 *     summary: Update vendor profile basics
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               companyName:
 *                 type: string
 *               businessName:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               contactNumber:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               category:
 *                 type: string
 *                 description: Service provider category (e.g. "training", "nutrition")
 *               description:
 *                 type: string
 *               sport:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *               companyLogoKey:
 *                 type: string
 *               logoKey:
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
 * /profiles/vendor/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update vendor profile basics
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               companyName:
 *                 type: string
 *               businessName:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               contactNumber:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               category:
 *                 type: string
 *                 description: Service provider category (e.g. "training", "nutrition")
 *               description:
 *                 type: string
 *               sport:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *               companyLogoKey:
 *                 type: string
 *               logoKey:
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
 * /profiles/vendor/document:
 *   post:
 *     tags: [Profiles]
 *     summary: Submit vendor verification documents
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               documentUrl:
 *                 type: string
 *               documentUrls:
 *                 type: array
 *                 items:
 *                   type: string
 *               documentKeys:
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

export {};
