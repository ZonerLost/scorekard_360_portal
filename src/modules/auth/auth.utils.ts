import { AppError } from "../../middlewares/error.middleware";

export function assert13Plus(dob: Date) {
  const now = new Date();
  const age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  const d = now.getDate() - dob.getDate();
  const actualAge = m < 0 || (m === 0 && d < 0) ? age - 1 : age;
  if (actualAge < 13)
    throw new AppError("Athlete must be 13+ years old", 400, "AGE_RESTRICTION");
}
