#!/usr/bin/env node

/**
 * Auth Setup Verification Script
 * Run this to verify authentication is properly configured
 */

console.log("\n🔍 Verifying Authentication Setup...\n");

const checks = [];

// Check 1: Environment Variables
console.log("1️⃣ Checking environment variables...");
const requiredEnvVars = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
];

requiredEnvVars.forEach((envVar) => {
  if (process.env[envVar]) {
    console.log(`   ✅ ${envVar} is set`);
    checks.push(true);
  } else {
    console.log(`   ❌ ${envVar} is missing`);
    checks.push(false);
  }
});

// Check 2: Auth Files
console.log("\n2️⃣ Checking auth files...");
const fs = require("fs");
const path = require("path");

const requiredFiles = [
  "lib/supabase/client.ts",
  "lib/supabase/server.ts",
  "lib/auth/context.tsx",
  "lib/auth/hooks.ts",
  "components/signin-form.tsx",
  "components/signup-form.tsx",
  "app/auth/callback/route.ts",
  "middleware.ts",
];

requiredFiles.forEach((file) => {
  const filePath = path.join(process.cwd(), file);
  if (fs.existsSync(filePath)) {
    console.log(`   ✅ ${file} exists`);
    checks.push(true);
  } else {
    console.log(`   ❌ ${file} is missing`);
    checks.push(false);
  }
});

// Summary
console.log("\n" + "=".repeat(50));
const passed = checks.filter(Boolean).length;
const total = checks.length;
const percentage = Math.round((passed / total) * 100);

if (percentage === 100) {
  console.log("✅ All checks passed! Authentication is ready.");
  console.log("\n📋 Next Steps:");
  console.log("   1. Configure Google OAuth in Supabase Dashboard");
  console.log("   2. Run: pnpm dev");
  console.log("   3. Test signup at: http://localhost:3000/signup");
  console.log("   4. Test signin at: http://localhost:3000/signin");
  console.log("   5. Verify auth at: http://localhost:3000/auth-test");
} else {
  console.log(`⚠️  ${passed}/${total} checks passed (${percentage}%)`);
  console.log(
    "\n❌ Some issues need to be fixed before authentication will work."
  );
}

console.log("=".repeat(50) + "\n");
