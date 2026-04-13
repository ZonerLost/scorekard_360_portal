# User ↔ Program Linking — Current Backend Flow

This document describes how a user becomes "linked" to a program in the current backend, and the three independent mechanisms that exist for it today.

> **TL;DR** — There is no single source of truth for "is user X following program Y". Three different mechanisms exist, each writing to a different place, and they do not talk to each other.

---

## Overview of the three mechanisms

| # | Mechanism | Storage | Who writes it | Has userId? | Hydrates program data? |
|---|-----------|---------|---------------|-------------|------------------------|
| 1 | Profile "Following Programs" | `ProgramFollowModel` collection | `/profiles/athlete/following/*`, `/profiles/parent/following/*` | Yes | No (only returns programId) |
| 2 | Watchlist / Follow | `Watchlist` collection | `/watchlist/*` | Yes | Yes (returns full cards) |
| 3 | Program counter | `Program.followersCount` field | `/programs/:id/follow` | **No** | N/A |

---

## Mechanism 1 — `ProgramFollowModel` (profile-based follow)

### Collection schema
**File:** `src/modules/programs/programFollow.model.ts`

```ts
{
  userId:    ObjectId  // ref: User
  programId: ObjectId  // ref: Program
  createdAt: Date
}
// unique index on (userId, programId)
```

A dedicated join collection. This is the only place where "user X follows program Y" is represented as a unique, queryable record.

### Endpoints (athlete)
**File:** `src/modules/profiles/athlete/athlete.routes.ts`

| Method | Path | Handler | Description |
|--------|------|---------|-------------|
| `POST` | `/profiles/athlete/following/:programId` | `athlete.service.ts:209` `followProgram` | Creates a `ProgramFollow` row. Duplicate errors are swallowed (idempotent). |
| `DELETE` | `/profiles/athlete/following/:programId` | `athlete.service.ts:218` `unfollowProgram` | Deletes the `ProgramFollow` row. |
| `GET` | `/profiles/athlete/following` | `athlete.service.ts:182` `listFollowingPrograms` | Paginated list — **returns only `{ programId, followedAt }`**. Does not populate program details. |

### Endpoints (parent)
**File:** `src/modules/profiles/parent/parent.routes.ts` — same triple exists at `/profiles/parent/following/*`, backed by `parent.service.ts:248-285`.

### Where it is read
- Athlete profile `GET /profiles/athlete/me` → `stats.followingPrograms` is `ProgramFollowModel.countDocuments({ userId })` (`athlete.service.ts:36`).
- Parent profile `GET /profiles/parent/me` → same (`parent.service.ts:42`).

### Flow diagram
```
┌────────────────┐   POST /profiles/athlete/following/:programId
│  Athlete app   │ ─────────────────────────────────────────────► athlete.controller.follow
└────────────────┘                                                         │
                                                                           ▼
                                                      ProgramFollowModel.create({ userId, programId })
                                                                           │
                                                                           ▼
                                                           { userId, programId, createdAt }
                                                            stored in programfollows

┌────────────────┐   GET /profiles/athlete/me
│  Athlete app   │ ─────────────────────────────────────────────► athlete.controller.me
└────────────────┘                                                         │
                                                                           ▼
                                             ProgramFollowModel.countDocuments({ userId })
                                                                           │
                                                                           ▼
                                                stats.followingPrograms: <count>
```

### Limitations
- `GET /profiles/athlete/following` does not return program name/cover/etc. The client has to hydrate each program separately.
- No link from this collection back into `Program.followersCount` — incrementing one does not affect the other.

---

## Mechanism 2 — `Watchlist` collection (generic follow + bookmark)

### Collection schema
**File:** `src/modules/watchlist/watchlist.model.ts`

```ts
{
  userId:     ObjectId                          // ref: User
  targetType: "program" | "provider"
  targetId:   ObjectId
  kind:       "watchlist" | "follow"            // default: "watchlist"
  createdAt:  Date
  updatedAt:  Date
}
// unique index on (userId, targetType, targetId, kind)
```

A generic join collection that supports both programs and providers, and two "flavours" (`watchlist` for bookmarks, `follow` for follows).

### Endpoints
**File:** `src/modules/watchlist/watchlist.routes.ts`

| Method | Path | Kind | Purpose |
|--------|------|------|---------|
| `POST` | `/watchlist/:programId/follow` | `follow` | Add follow entry for a program. |
| `DELETE` | `/watchlist/:programId/follow` | `follow` | Remove follow entry. |
| `GET` | `/watchlist/following` | `follow` | List followed programs — **returns fully hydrated cards** (name, cover, rating, location, etc). |
| `POST` | `/watchlist/:programId` | `watchlist` | Bookmark a program. |
| `DELETE` | `/watchlist/:programId` | `watchlist` | Remove bookmark. |
| `GET` | `/watchlist/` | `watchlist` | List bookmarks. |
| `POST` | `/watchlist/toggle` | `watchlist` | Toggle bookmark on/off in one call. |
| `GET` | `/watchlist/compare` | - | Legacy compare endpoint. |

### Flow diagram
```
┌────────────────┐   POST /watchlist/:programId/follow
│    Any user    │ ─────────────────────────────────────────────► watchlist.controller.followProgram
└────────────────┘                                                         │
                                                                           ▼
                                            Watchlist.create({ userId, targetType: "program",
                                                               targetId, kind: "follow" })

┌────────────────┐   GET /watchlist/following
│    Any user    │ ─────────────────────────────────────────────► watchlist.controller.listFollowing
└────────────────┘                                                         │
                                                                           ▼
                                               Watchlist.find({ userId, kind: "follow" })
                                                                           │
                                                                           ▼
                                                 join Program docs → return cards
                                                 (name, cover, rating, city, state, …)
```

### Notes
- Returns rich cards, so the client does not need a second round trip.
- Exists in parallel to Mechanism 1 — a follow created here is **not** visible in `ProgramFollowModel`, and vice versa.
- Supports providers too, not just programs.

---

## Mechanism 3 — `Program.followersCount` counter

### Endpoints
**File:** `src/modules/programs/programs.routes.ts`

| Method | Path | Handler |
|--------|------|---------|
| `POST` | `/programs/:id/follow` | `programs.controller.ts:187` → `programs.service.ts:561` `followProgram` |
| `POST` | `/programs/:id/unfollow` | `programs.controller.ts:197` → `programs.service.ts:575` `unfollowProgram` |

### What it actually does
**File:** `src/modules/programs/programs.service.ts:561`

```ts
export async function followProgram(programId: string) {
  const program = await Program.findByIdAndUpdate(
    programId,
    { $inc: { followersCount: 1 } },
    { new: true },
  ).lean();
  // ...
}
```

The controller does **not** pull the authenticated user off the request, and the service signature does not accept a `userId`. This endpoint:

- Blindly increments `Program.followersCount`.
- Stores **no record of which user followed**.
- Can be called repeatedly by the same user, double-counting.
- `unfollow` is only guarded with `Math.max(0, ...)` in the response — the DB field can still go negative.
- Does **not** update `ProgramFollowModel` or `Watchlist`.

### Flow diagram
```
┌────────────────┐   POST /programs/:id/follow
│    Any user    │ ─────────────────────────────────────────────► programs.controller.follow
└────────────────┘                                                         │
                                                                           ▼
                                          Program.findByIdAndUpdate(id, { $inc: { followersCount: 1 } })

                                          ⚠  userId is NOT stored anywhere
                                          ⚠  no uniqueness — same user can hit it many times
```

---

## Side-by-side: what happens when a user "follows" a program

| Action | ProgramFollow row | Watchlist row | Program.followersCount |
|--------|-------------------|---------------|-------------------------|
| `POST /profiles/athlete/following/:id` | **+1** | unchanged | unchanged |
| `POST /watchlist/:id/follow` | unchanged | **+1** | unchanged |
| `POST /programs/:id/follow` | unchanged | unchanged | **+1** |

Three endpoints, three different effects, no cross-update.

---

## Problems with the current state

1. **No single source of truth.** A user appearing as "following" in one view can be absent from another view depending on which endpoint was called.
2. **`/programs/:id/follow` is effectively broken as a follow mechanism.** It only bumps a counter — no user identity is recorded, so you cannot:
   - Query "who follows this program?"
   - Prevent duplicate follows
   - Reliably undo a follow from another device
3. **`Program.followersCount` is decoupled** from the two real follow collections. Counting actual followers would require querying `ProgramFollowModel` or `Watchlist`, not reading the counter field.
4. **Unfollowing via one channel does not unfollow via the others.** A user who followed via the profile screen cannot unfollow via the watchlist screen (and vice versa).
5. **`GET /profiles/athlete/following` is thin** — returns only `programId` + `followedAt`, forcing the client into N+1 fetches for program details.

---

## Recommended consolidation

Pick **one** follow mechanism and retire the others:

**Option A — standardise on `ProgramFollowModel`** (recommended for the profile "following programs" feature)
- Redirect `POST /programs/:id/follow` to the same service that writes `ProgramFollowModel`, passing the authenticated user id.
- Compute `Program.followersCount` in the same transaction (or derive it on read).
- Enrich `GET /profiles/athlete/following` to hydrate program cards.
- Drop the `follow` kind from `Watchlist`, leaving it as a pure bookmark collection.

**Option B — standardise on `Watchlist` with `kind: "follow"`**
- Already returns hydrated cards.
- Already supports providers in addition to programs.
- Migrate existing `ProgramFollowModel` rows to `Watchlist` with `kind: "follow"`.
- Keep `Program.followersCount` in sync on every `Watchlist` insert/delete of `kind: "follow"`.

Either way, the non-user-aware `/programs/:id/follow` endpoint should be rewritten to:
```ts
router.post("/:id/follow", requireAuth, c.follow);
// controller: getAuthenticatedUser(req).id → service(userId, programId)
```
and the counter should be updated in the same call that writes the follow row.

---

## File reference

| File | Purpose |
|------|---------|
| `src/modules/programs/programFollow.model.ts` | Mechanism 1 schema |
| `src/modules/profiles/athlete/athlete.service.ts` | Mechanism 1 writes (athlete) |
| `src/modules/profiles/parent/parent.service.ts` | Mechanism 1 writes (parent) |
| `src/modules/watchlist/watchlist.model.ts` | Mechanism 2 schema |
| `src/modules/watchlist/watchlist.service.ts` | Mechanism 2 writes |
| `src/modules/watchlist/watchlist.routes.ts` | Mechanism 2 routes |
| `src/modules/programs/programs.service.ts` | Mechanism 3 counter |
| `src/modules/programs/programs.controller.ts` | Mechanism 3 controller (missing userId) |
| `src/modules/programs/programs.routes.ts` | Mechanism 3 route mount |
