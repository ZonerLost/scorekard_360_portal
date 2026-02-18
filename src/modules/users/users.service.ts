import { UserModel } from "./user.model";

export async function getMe(userId: string) {
  const u = await UserModel.findById(userId).lean();
  return u;
}

export async function searchAthletes(query: string, limit = 10) {
  // used in parent "Link your athlete" screen
  const q = query.trim();
  return UserModel.find({
    role: "athlete",
    $or: [
      { email: new RegExp(q, "i") },
      { displayName: new RegExp(q, "i") },
      { "athlete.fullName": new RegExp(q, "i") },
    ],
  })
    .limit(limit)
    .select("_id email role displayName avatarUrl athlete.fullName")
    .lean();
}
