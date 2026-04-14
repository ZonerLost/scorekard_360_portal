/**
 * Standalone validation test — run with: npx ts-node tests/register-validation.test.ts
 */
import { registerSchema } from "../src/shared/validators/auth.validators";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err: any) {
    failed++;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

console.log("\n=== Register Validation Tests ===\n");

// --- Standard roles ---
for (const role of ["parent", "athlete", "coach", "organization"] as const) {
  test(`${role} register with valid data passes`, () => {
    const result = registerSchema.safeParse({
      body: { role, email: "test@example.com", password: "Pass@123!" },
    });
    assert(result.success, `Expected success, got: ${JSON.stringify(result.error?.flatten())}`);
  });

  test(`${role} register with weak password fails`, () => {
    const result = registerSchema.safeParse({
      body: { role, email: "test@example.com", password: "password123" },
    });
    assert(!result.success, "Expected validation failure for weak password");
  });
}

// --- Vendor role ---
test("vendor register with only role+email+password fails (missing required fields)", () => {
  const result = registerSchema.safeParse({
    body: { role: "vendor", email: "v@test.com", password: "Pass@123!" },
  });
  assert(!result.success, "Expected validation failure");
  // discriminatedUnion correctly picks vendor schema and shows missing field errors
  const issues = result.error!.issues;
  const missingPaths = issues.map((i) => i.path.join("."));
  assert(
    missingPaths.some((p) => p.includes("registrationScope") || p.includes("contactNumber") || p.includes("sport")),
    `Expected errors for missing vendor fields, got paths: ${JSON.stringify(missingPaths)}`,
  );
});

test("vendor register with required fields (no documents) passes", () => {
  const result = registerSchema.safeParse({
    body: {
      role: "vendor",
      email: "vendor@test.com",
      password: "Vendor@123!",
      registrationScope: "test-scope-12345",
      companyName: "Test Company",
      contactNumber: "+1234567890",
      description: "We do testing",
      sport: "Soccer",
    },
  });
  assert(result.success, `Expected success (no docs required), got: ${JSON.stringify(result.error?.flatten())}`);
});

test("vendor register with documents also passes", () => {
  const result = registerSchema.safeParse({
    body: {
      role: "vendor",
      email: "vendor@test.com",
      password: "Vendor@123!",
      registrationScope: "test-scope-12345",
      companyName: "Test Company",
      contactNumber: "+1234567890",
      description: "We do testing",
      sport: "Soccer",
      documentKeys: ["documents/registrations/vendors/test-scope-12345/doc.pdf"],
    },
  });
  assert(result.success, `Expected success, got: ${JSON.stringify(result.error?.flatten())}`);
});

test("vendor register missing companyName fails with clear error", () => {
  const result = registerSchema.safeParse({
    body: {
      role: "vendor",
      email: "vendor@test.com",
      password: "Vendor@123!",
      registrationScope: "test-scope-12345",
      contactNumber: "+1234567890",
      description: "We do testing",
      sport: "Soccer",
    },
  });
  // companyName superRefine check should fire
  assert(!result.success, "Expected failure for missing companyName");
});

test("invalid role gives clear discriminator error", () => {
  const result = registerSchema.safeParse({
    body: { role: "invalid", email: "t@test.com", password: "Pass@123!" },
  });
  assert(!result.success, "Expected failure for invalid role");
});

// --- Summary ---
console.log(`\n  Results: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
