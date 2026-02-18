import { AppError } from "../../middlewares/error.middleware";
import { assert13Plus } from "../auth/auth.utils";

export function parseDobAndValidate13Plus(dobISO: string) {
  const dob = new Date(dobISO);
  if (Number.isNaN(dob.getTime()))
    throw new AppError("Invalid DOB", 400, "VALIDATION_ERROR");
  assert13Plus(dob);
  return dob;
}
