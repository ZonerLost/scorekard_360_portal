/**
 * seed-content.js
 *
 * Seeds blogs, FAQs, and flagged reviews for the Content Moderation module.
 *   - 8 blogs (7 active, 1 inactive)
 *   - 10 FAQs across all 4 categories
 *   - Up to 5 flagged reviews (only if existing programs + users are found)
 *
 * Idempotent — skips each section if its data already exists.
 *
 * Usage: node scripts/seed-content.js
 */

const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const BLOGS_COLLECTION = "blogs";
const FAQS_COLLECTION = "faqs";
const REVIEWS_COLLECTION = "reviews";
const USERS_COLLECTION = "users";
const PROGRAMS_COLLECTION = "programs";
const PROVIDERS_COLLECTION = "providers";
const DEFAULT_ADMIN_EMAIL = "scoredkard@admin.com";
const SEED_BLOG_MARKER = "[seed]";

// ---------------------------------------------------------------------------
// Blog templates
// ---------------------------------------------------------------------------

const BLOG_TEMPLATES = [
  {
    title: "How to Build a Strong Athletic Foundation for Youth",
    description:
      "Discover the fundamental principles that help young athletes develop lasting skills and healthy habits.",
    content:
      "Building a strong athletic foundation starts with consistency, proper technique, and age-appropriate training. Young athletes who learn proper movement patterns early are less likely to suffer injuries as they advance. Focus on fundamentals: balance, coordination, and body awareness before adding intensity. Coaches and parents should prioritize enjoyment and effort over outcomes at early ages. Incorporate rest days, varied activities, and regular feedback to keep motivation high and development on track.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800",
  },
  {
    title: "The Role of Nutrition in Youth Sports Performance",
    description:
      "Learn how proper nutrition fuels young athletes and supports their growth, energy, and recovery.",
    content:
      "Nutrition is the cornerstone of athletic performance at every level, but it is especially critical during childhood and adolescence when the body is still growing. Young athletes need adequate carbohydrates for energy, proteins for muscle repair, and healthy fats for brain development. Hydration is equally important — even mild dehydration can impair focus and coordination. Pre-game meals should be consumed 2–3 hours before activity and should include complex carbs and moderate protein. Post-game recovery meals within 30–45 minutes help replenish glycogen and kick-start muscle repair.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=800",
  },
  {
    title: "Preventing Overuse Injuries in Young Athletes",
    description:
      "Understand the warning signs of overuse injuries and practical strategies to keep your athlete safe and healthy.",
    content:
      "Overuse injuries are the most common type of sports injury in youth athletes, accounting for nearly half of all pediatric sports injuries. They occur when repetitive stress exceeds the body's ability to heal. Early specialisation, year-round single-sport participation, and inadequate rest are the primary culprits. Ensure your athlete plays multiple sports or takes a minimum of 3 months off their primary sport each year. Watch for persistent pain that doesn't go away with a day's rest, and never push through pain. A proper warm-up and cool-down routine, combined with strength training, dramatically reduces risk.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800",
  },
  {
    title: "Coaching Mental Toughness: What Every Youth Coach Should Know",
    description:
      "Mental toughness is trainable. Here's how coaches can help young athletes build resilience and confidence.",
    content:
      "Mental toughness isn't about being emotionless — it's about performing consistently under pressure. Coaches play a pivotal role in shaping the mental landscape of their athletes. Start by setting a culture where mistakes are learning opportunities, not failures. Use process-focused language ('great effort', 'you improved your footwork') rather than outcome-focused praise ('you won'). Teach athletes breathing and centering techniques they can use in high-pressure moments. Encourage athletes to set personal goals and celebrate incremental progress. Resilience is built one small challenge at a time.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?w=800",
  },
  {
    title: "How to Choose the Right Sports Program for Your Child",
    description:
      "A practical guide for parents navigating the growing landscape of youth sports programs.",
    content:
      "Choosing the right program involves more than looking at win records and trophy cases. Start by asking your child what they enjoy — intrinsic motivation is the strongest predictor of long-term participation. Visit practices before committing and observe how coaches communicate with athletes: do they correct with care, celebrate effort, and maintain a positive atmosphere? Check credentials, coach-to-athlete ratios, and safety protocols. Consider logistics — a demanding travel schedule can burn out the whole family. Prioritise programs that emphasise development, character, and fun over elite competition for young children.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?w=800",
  },
  {
    title: "The Benefits of Multi-Sport Participation for Young Athletes",
    description:
      "Research continues to show that playing multiple sports leads to better long-term outcomes than early specialisation.",
    content:
      "Despite the pressure to specialise young, decades of research supports multi-sport participation through at least mid-adolescence. Athletes who play multiple sports develop a broader athletic base — agility, coordination, and strength that transfer across disciplines. They are less prone to burnout and overuse injuries. Many elite professionals credit their success to the varied movement patterns learned from different sports. Encourage your child to try at least two or three sports before age 14. The skills, friendships, and experiences from each will compound into something greater than any single sport could provide.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1547941126-3d5322b218b0?w=800",
  },
  {
    title: "Building a Positive Team Culture in Youth Sports",
    description:
      "Team culture is built intentionally. Learn how coaches and parents can create an environment where every athlete thrives.",
    content:
      "Positive team culture doesn't happen by accident — it's shaped by consistent behaviours, clear expectations, and deliberate leadership. Coaches set the tone first: model respect, accountability, and enthusiasm every single practice. Establish team norms collaboratively with your athletes so they feel ownership. Address negative behaviour immediately but privately and constructively. Celebrate individual growth just as loudly as team wins. Involve parents by communicating expectations and keeping them focused on support rather than coaching from the sideline. The teams with the strongest cultures consistently outperform more talented but less cohesive groups.",
    status: "active",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1505843513577-22bb7d21e455?w=800",
  },
  {
    title: "Understanding the Recruiting Process for High School Athletes",
    description:
      "An overview of the college recruiting timeline, NCAA eligibility, and what scouts actually look for.",
    content:
      "The college recruiting process is often misunderstood and starts earlier than most families realise. NCAA Division I coaches can begin contacting prospective athletes as early as June 15 after their sophomore year (for most sports). Building an online profile on recruiting platforms, creating a highlight reel, and proactively emailing coaches are all essential steps. Academic eligibility — specifically NCAA core GPA and standardised test score requirements — must be maintained from freshman year onward. Attend camps hosted by target schools and get evaluated directly by coaching staff. Understand the difference between verbal commitments and National Letters of Intent. Most importantly, keep playing for the love of the game.",
    status: "inactive",
    thumbnailExternalUrl:
      "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800",
  },
];

// ---------------------------------------------------------------------------
// FAQ templates
// ---------------------------------------------------------------------------

const FAQ_TEMPLATES = [
  // Programs
  {
    question: "How do I enrol my child in a sports program on Scorekard?",
    answer:
      "Browse programs by sport, location, or age group using the search and filter tools. Once you find a suitable program, tap 'View Details' to review the schedule, fees, and coach profile. You can then contact the program owner directly through the platform to confirm enrolment and payment.",
    category: "Programs",
  },
  {
    question: "Can I try a program before committing to a full season?",
    answer:
      "Many programs on Scorekard offer trial sessions or open days. Look for the 'Trial Available' badge on the program card, or contact the program owner directly and ask. It's always worth requesting a trial — most coaches are happy to let new athletes attend a session before making a seasonal commitment.",
    category: "Programs",
  },
  {
    question: "How are program ratings and reviews calculated?",
    answer:
      "Ratings on Scorekard are submitted by verified parents and athletes who have participated in a program. Each review includes an overall star rating and written feedback. The displayed rating is the average of all approved reviews. Our moderation team reviews submissions to ensure they meet community guidelines before they appear publicly.",
    category: "Programs",
  },
  // Coach
  {
    question: "How do coaches get verified on Scorekard?",
    answer:
      "Coaches go through a verification process that includes submitting government-issued ID and relevant coaching certifications. Our admin team reviews all submitted documents and approves or requests additional information. Verified coaches display a verification badge on their profile, giving families confidence in their credentials.",
    category: "Coach",
  },
  {
    question: "Can I message a coach before signing up for their program?",
    answer:
      "Yes. You can send a message to any coach directly from their profile or program page. We recommend introducing yourself, sharing your child's age and current experience level, and asking any specific questions about the program structure, coaching philosophy, or availability before committing.",
    category: "Coach",
  },
  // Parent
  {
    question: "How does Scorekard protect my child's privacy?",
    answer:
      "Scorekard takes child privacy seriously. Athlete profiles default to private visibility — only information you choose to make public is visible to others. We never share personal data with third parties for advertising purposes. You can review and adjust your child's privacy settings at any time from the account settings page.",
    category: "Parent",
  },
  {
    question: "What should I do if I have a concern about a coach or program?",
    answer:
      "If you have a concern about unsafe behaviour, inappropriate conduct, or misleading information, please report it directly through the platform using the 'Report' button on the relevant profile or program. Our trust and safety team reviews all reports within 48 hours. For urgent matters, contact our support team directly.",
    category: "Parent",
  },
  // Athlete
  {
    question: "How do I add my athletic achievements to my profile?",
    answer:
      "Navigate to your profile and tap 'Edit Profile'. In the Achievements section, you can add competition results, awards, personal bests, and any other milestones. You can control the visibility of each achievement — public, parents only, or private — so you decide who sees your accomplishments.",
    category: "Athlete",
  },
  {
    question: "Can I follow multiple programs at once?",
    answer:
      "Yes, you can follow as many programs as you like. Following a program adds it to your watchlist so you can track updates, new reviews, schedule changes, and upcoming tryouts. You'll receive in-app notifications for any changes to programs you follow.",
    category: "Athlete",
  },
  {
    question: "How do I write a review for a program I've attended?",
    answer:
      "After participating in a program, go to the program page and tap 'Write a Review'. You'll rate the program across several dimensions and provide written feedback. Reviews are submitted for moderation and typically approved within 24 hours. Your identity can be kept anonymous if you prefer.",
    category: "Athlete",
  },
];

// ---------------------------------------------------------------------------
// Flagged review templates (attached to real programs/users at runtime)
// ---------------------------------------------------------------------------

const FLAGGED_REVIEW_TEXTS = [
  "This program was completely misrepresented. The coach barely showed up and the facility had broken equipment. I would not recommend this to anyone.",
  "I had a great experience overall but one parent was extremely rude and aggressive during a scrimmage. The coaching staff didn't address it at all.",
  "The program description says certified coaches but none of them had visible credentials. When I asked, the head coach became defensive.",
  "Scheduling was a disaster. Three sessions were cancelled with less than an hour's notice and no refunds were offered.",
  "Great drills but the language used by some staff members was inappropriate for a youth environment. Needs better supervision.",
];

// ---------------------------------------------------------------------------
// Helper utilities
// ---------------------------------------------------------------------------

function normalizeText(value) {
  return String(value || "").trim();
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

// ---------------------------------------------------------------------------
// Seed functions
// ---------------------------------------------------------------------------

async function seedBlogs(blogsCol, adminId, now) {
  const existingCount = await blogsCol.countDocuments({
    title: { $regex: SEED_BLOG_MARKER, $options: "i" },
    deletedAt: null,
  });

  // Also check by a unique title from the first template
  const firstTitle = BLOG_TEMPLATES[0].title;
  const existsByTitle = await blogsCol.countDocuments({
    title: firstTitle,
    deletedAt: null,
  });

  if (existingCount > 0 || existsByTitle > 0) {
    return { skipped: true, reason: "Blog seed data already exists.", insertedCount: 0 };
  }

  const docs = BLOG_TEMPLATES.map((t, i) => ({
    title: t.title,
    description: t.description,
    content: t.content,
    status: t.status,
    thumbnailKey: null,
    thumbnailExternalUrl: t.thumbnailExternalUrl,
    createdBy: adminId,
    updatedBy: adminId,
    deletedAt: null,
    createdAt: daysAgo(BLOG_TEMPLATES.length - i),
    updatedAt: daysAgo(BLOG_TEMPLATES.length - i),
  }));

  const result = await blogsCol.insertMany(docs);
  return { skipped: false, insertedCount: Object.keys(result.insertedIds).length };
}

async function seedFaqs(faqsCol, adminId, now) {
  const firstQuestion = FAQ_TEMPLATES[0].question;
  const existsByQuestion = await faqsCol.countDocuments({
    question: firstQuestion,
    deletedAt: null,
  });

  if (existsByQuestion > 0) {
    return { skipped: true, reason: "FAQ seed data already exists.", insertedCount: 0 };
  }

  const docs = FAQ_TEMPLATES.map((t, i) => ({
    question: t.question,
    answer: t.answer,
    category: t.category,
    createdBy: adminId,
    updatedBy: adminId,
    deletedAt: null,
    createdAt: daysAgo(FAQ_TEMPLATES.length - i),
    updatedAt: daysAgo(FAQ_TEMPLATES.length - i),
  }));

  const result = await faqsCol.insertMany(docs);
  return { skipped: false, insertedCount: Object.keys(result.insertedIds).length };
}

async function seedFlaggedReviews(reviewsCol, programsCol, usersCol) {
  // Find published programs to attach reviews to
  const programs = await programsCol
    .find({ status: "published" }, { projection: { _id: 1, name: 1 } })
    .limit(FLAGGED_REVIEW_TEXTS.length)
    .toArray();

  if (!programs.length) {
    return {
      skipped: true,
      reason: "No published programs found — flagged reviews require at least one program.",
      insertedCount: 0,
    };
  }

  // Find parent/athlete users to act as review authors (exclude admins and vendors)
  const authors = await usersCol
    .find(
      { role: { $in: ["parent", "athlete"] }, isActive: true },
      { projection: { _id: 1, role: 1 } },
    )
    .limit(FLAGGED_REVIEW_TEXTS.length)
    .toArray();

  if (!authors.length) {
    return {
      skipped: true,
      reason: "No parent/athlete users found — flagged reviews require user authors.",
      insertedCount: 0,
    };
  }

  const count = Math.min(programs.length, authors.length, FLAGGED_REVIEW_TEXTS.length);

  // Check if any seed flagged reviews already exist for these programs
  const programIds = programs.slice(0, count).map((p) => p._id);
  const existingCount = await reviewsCol.countDocuments({
    programId: { $in: programIds },
    "moderation.state": { $in: ["pending", "flagged"] },
    text: { $in: FLAGGED_REVIEW_TEXTS.slice(0, count) },
  });

  if (existingCount > 0) {
    return {
      skipped: true,
      reason: `Flagged review seed data already exists (${existingCount}).`,
      insertedCount: 0,
    };
  }

  const now = new Date();
  const docs = [];

  for (let i = 0; i < count; i++) {
    const program = programs[i];
    const author = authors[i];
    const moderationState = i % 3 === 0 ? "flagged" : "pending";

    docs.push({
      targetType: "program",
      targetId: program._id,
      programId: program._id,
      authorUserId: author._id,
      authorRole: author.role === "athlete" ? "athlete" : "parent",
      athleteId: null,
      ratings: { overall: 2 },
      overallRating: 2,
      overall: 2,
      text: FLAGGED_REVIEW_TEXTS[i],
      media: [],
      anonymous: false,
      commentsEnabled: true,
      coachResponse: null,
      moderation: {
        state: moderationState,
        reason: moderationState === "flagged" ? "Reported by another user" : "",
        reviewedBy: null,
        reviewedAt: null,
      },
      deletedAt: null,
      createdAt: daysAgo(count - i),
      updatedAt: daysAgo(count - i),
    });
  }

  const result = await reviewsCol.insertMany(docs);
  return { skipped: false, insertedCount: Object.keys(result.insertedIds).length };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function seedContent() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) throw new Error("MONGO_URI is not set.");

  await mongoose.connect(mongoUri);

  const usersCol = mongoose.connection.collection(USERS_COLLECTION);
  const blogsCol = mongoose.connection.collection(BLOGS_COLLECTION);
  const faqsCol = mongoose.connection.collection(FAQS_COLLECTION);
  const reviewsCol = mongoose.connection.collection(REVIEWS_COLLECTION);
  const programsCol = mongoose.connection.collection(PROGRAMS_COLLECTION);

  const adminEmail = normalizeText(
    process.env.CONTENT_SEED_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL,
  ).toLowerCase();

  const adminUser =
    (await usersCol.findOne(
      { email: adminEmail, role: "admin" },
      { projection: { _id: 1 } },
    )) || (await usersCol.findOne({ role: "admin" }, { projection: { _id: 1 } }));

  if (!adminUser) {
    throw new Error(
      "No admin user found. Run `npm run create:admin` first.",
    );
  }

  const adminId = adminUser._id;
  const now = new Date();

  const blogResult = await seedBlogs(blogsCol, adminId, now);
  const faqResult = await seedFaqs(faqsCol, adminId, now);
  const flaggedResult = await seedFlaggedReviews(reviewsCol, programsCol, usersCol);

  return { blogResult, faqResult, flaggedResult };
}

async function main() {
  try {
    const { blogResult, faqResult, flaggedResult } = await seedContent();

    // Blogs
    if (blogResult.skipped) {
      console.log(`[seed:content] blogs — skipped: ${blogResult.reason}`);
    } else {
      console.log(`[seed:content] blogs — inserted ${blogResult.insertedCount} (7 active, 1 inactive)`);
    }

    // FAQs
    if (faqResult.skipped) {
      console.log(`[seed:content] faqs — skipped: ${faqResult.reason}`);
    } else {
      console.log(`[seed:content] faqs — inserted ${faqResult.insertedCount} across Programs, Coach, Parent, Athlete`);
    }

    // Flagged reviews
    if (flaggedResult.skipped) {
      console.log(`[seed:content] flagged reviews — skipped: ${flaggedResult.reason}`);
    } else {
      console.log(`[seed:content] flagged reviews — inserted ${flaggedResult.insertedCount} (pending + flagged states)`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error(`[seed:content] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
