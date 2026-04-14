import path from "path";
import swaggerJSDoc, { type Options } from "swagger-jsdoc";

const cwd = process.cwd();
const toGlob = (pattern: string) =>
  path.resolve(cwd, pattern).replace(/\\/g, "/");

const apis = [
  toGlob("src/routes/**/*.ts"),
  toGlob("src/modules/**/*.routes.ts"),
  toGlob("src/routes/**/*.js"),
  toGlob("src/modules/**/*.routes.js"),
  toGlob("dist/routes/**/*.js"),
  toGlob("dist/modules/**/*.routes.js"),
  toGlob("src/**/*.routes.ts"),
  toGlob("src/**/*.docs.ts"),
  toGlob("dist/**/*.routes.js"),
  toGlob("dist/**/*.docs.js"),
];

const options: Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "ScoreKard API",
      version: "1.0.0",
      description: "OpenAPI documentation for the ScoreKard backend.",
    },
    servers: [
      {
        url: "https://scoredkard-apis.vercel.app/api/v1",
        description: "Production",
      },
      {
        url: "http://localhost:4000/api/v1",
        description: "Local",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        ApiSuccess: {
          type: "object",
          properties: {
            status: { type: "string", example: "success" },
            message: { type: "string", example: "OK" },
            data: { type: "object", additionalProperties: true },
          },
        },
        ApiError: {
          type: "object",
          properties: {
            status: { type: "string", example: "error" },
            message: { type: "string", example: "Invalid request" },
            code: { type: "string", example: "BAD_REQUEST" },
            details: { type: "object", additionalProperties: true },
          },
        },
        RegisterRequest: {
          oneOf: [
            { $ref: "#/components/schemas/RegisterStandardRequest" },
            { $ref: "#/components/schemas/RegisterVendorRequest" },
          ],
          discriminator: {
            propertyName: "role",
          },
        },
        RegisterStandardRequest: {
          type: "object",
          description:
            "Register a non-vendor user (parent, athlete, coach, organization).",
          required: ["role", "email", "password"],
          properties: {
            role: {
              type: "string",
              enum: ["parent", "athlete", "coach", "organization", "admin"],
            },
            email: { type: "string", format: "email" },
            password: {
              type: "string",
              minLength: 8,
              description:
                "Min 8 chars. Must include letters, numbers, and at least one symbol.",
            },
          },
        },
        RegisterVendorRequest: {
          type: "object",
          description:
            "Register a vendor (service-provider). Requires business info. Verification documents are optional at signup — submit later via POST /profiles/vendor/document. Use POST /auth/signup-upload/presign (public, no auth) to upload files.",
          required: [
            "role",
            "email",
            "password",
            "registrationScope",
            "contactNumber",
            "sport",
          ],
          properties: {
            role: { type: "string", enum: ["vendor"] },
            email: { type: "string", format: "email" },
            password: {
              type: "string",
              minLength: 8,
              description:
                "Min 8 chars. Must include letters, numbers, and at least one symbol.",
            },
            registrationScope: {
              type: "string",
              description:
                "Unique scope key (8-80 alphanumeric/dash/underscore). Used to namespace pre-signup uploads.",
              pattern: "^[a-zA-Z0-9_-]{8,80}$",
            },
            companyName: {
              type: "string",
              description:
                "Business name (required — send companyName or businessName).",
            },
            businessName: {
              type: "string",
              description: "Alias for companyName.",
            },
            contactNumber: { type: "string", description: "Required." },
            description: {
              type: "string",
              description:
                "Business description (required — send description or bio).",
            },
            bio: { type: "string", description: "Alias for description." },
            sport: { type: "string", description: "Primary sport. Required." },
            cityLocation: { type: "string" },
            photoUrl: {
              type: "string",
              description: "S3 key from /auth/signup-upload/presign.",
            },
            companyLogoKey: {
              type: "string",
              description: "Alias for photoUrl.",
            },
            logoKey: { type: "string", description: "Alias for photoUrl." },
            documentUrl: {
              type: "string",
              description:
                "S3 key for verification doc. Optional at signup — can submit later via POST /profiles/vendor/document.",
            },
            documentUrls: {
              type: "array",
              items: { type: "string" },
              description: "Array of S3 keys for verification docs. Optional at signup.",
            },
            documentKeys: {
              type: "array",
              items: { type: "string" },
              description: "Alias for documentUrls. Optional at signup.",
            },
          },
        },
        VerifyEmailRequest: {
          type: "object",
          required: ["email", "code"],
          properties: {
            email: { type: "string", format: "email" },
            code: { type: "string", minLength: 4, maxLength: 8 },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string" },
          },
        },
        RefreshRequest: {
          type: "object",
          required: ["refreshToken"],
          properties: {
            refreshToken: { type: "string", minLength: 10 },
          },
        },
        AcceptInviteRequest: {
          type: "object",
          required: ["token", "password"],
          properties: {
            token: { type: "string", minLength: 20 },
            password: { type: "string", minLength: 8 },
            confirmPassword: { type: "string", minLength: 8 },
          },
        },
        PresignUploadRequest: {
          type: "object",
          required: ["fileName", "contentType"],
          properties: {
            fileName: { type: "string", example: "avatar.png" },
            contentType: { type: "string", example: "image/png" },
            folder: {
              type: "string",
              enum: [
                "avatars",
                "campaigns",
                "documents",
                "highlights",
                "reviews",
                "programs",
                "sponsors",
                "misc",
              ],
            },
          },
        },
        ReviewCreateRequest: {
          type: "object",
          required: ["ratings", "text"],
          properties: {
            programId: { type: "string" },
            targetType: { type: "string", enum: ["program", "provider"] },
            targetId: { type: "string" },
            ratings: {
              type: "object",
              additionalProperties: { type: "number", minimum: 0, maximum: 5 },
            },
            text: { type: "string", minLength: 100 },
            anonymous: { type: "boolean" },
            commentsEnabled: { type: "boolean" },
          },
        },
        CoachResponseRequest: {
          type: "object",
          required: ["text"],
          properties: {
            text: { type: "string", minLength: 10 },
          },
        },
        WatchlistToggleRequest: {
          type: "object",
          required: ["programId"],
          properties: {
            programId: { type: "string" },
          },
        },
        Notification: {
          type: "object",
          properties: {
            id: { type: "string" },
            type: {
              type: "string",
              enum: [
                "system",
                "system_update",
                "program_update",
                "provider_update",
                "review_response",
                "review_moderated",
                "review_submitted",
                "verification_status",
                "verification_requested",
                "link_request",
                "link_accepted",
                "account_status",
                "user_registered",
                "coach_application",
                "content_reported",
              ],
            },
            intent: {
              type: "string",
              enum: ["info", "success", "warning", "danger"],
            },
            title: { type: "string" },
            message: { type: "string" },
            image: {
              type: "object",
              properties: {
                key: { type: "string", nullable: true },
                url: { type: "string", nullable: true },
              },
            },
            entityType: {
              type: "string",
              nullable: true,
              enum: ["program", "provider", "review", "user", "system", null],
            },
            entityId: { type: "string", nullable: true },
            isRead: { type: "boolean" },
            readAt: { type: "string", format: "date-time", nullable: true },
            meta: { type: "object", additionalProperties: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    tags: [
      { name: "Auth", description: "Authentication endpoints" },
      { name: "Onboarding", description: "User onboarding flows" },
      { name: "Profiles", description: "User profile management" },
      { name: "Programs", description: "Program management" },
      { name: "Providers", description: "Service provider management" },
      { name: "Reviews", description: "Review management" },
      { name: "Watchlist", description: "Watchlist management" },
      { name: "Campaigns", description: "Vendor sponsor campaign management" },
      {
        name: "SponsoredPrograms",
        description: "Vendor sponsorship requests for programs",
      },
      { name: "Coupons", description: "Vendor coupon management" },
      { name: "Uploads", description: "File upload endpoints" },
      { name: "Admin", description: "Admin operations" },
      { name: "Users", description: "User management" },
      { name: "Notifications", description: "In-app notification management" },
    ],
    security: [{ bearerAuth: [] }],
  },
  apis,
};

export const swaggerSpec = swaggerJSDoc(options);
