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
          type: "object",
          required: ["role", "email", "password"],
          properties: {
            role: {
              type: "string",
              enum: [
                "parent",
                "athlete",
                "coach",
                "organization",
                "vendor",
                "admin",
              ],
            },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8 },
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
                "documents",
                "highlights",
                "reviews",
                "programs",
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
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis,
};

export const swaggerSpec = swaggerJSDoc(options);
