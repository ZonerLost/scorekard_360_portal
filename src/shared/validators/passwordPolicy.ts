import { z } from "zod";

export const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 8 characters and include letters, numbers, and symbols.";

const passwordPolicyRegex =
  /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

export const passwordSchema = z
  .string()
  .min(8, PASSWORD_POLICY_MESSAGE)
  .regex(passwordPolicyRegex, PASSWORD_POLICY_MESSAGE);
