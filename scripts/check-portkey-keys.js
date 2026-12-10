#!/usr/bin/env node

/**
 * Portkey Virtual Key Validator
 *
 * This script checks if your Portkey virtual keys are valid by making test API calls.
 */

const Portkey = require("portkey-ai").default;
require("dotenv").config({ path: ".env.local" });

const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
};

function log(color, ...args) {
  console.log(color, ...args, colors.reset);
}

async function testVirtualKey(name, virtualKey, model) {
  if (!virtualKey || virtualKey.includes("xxxxxx")) {
    log(colors.gray, `⊘ ${name}: Not configured (placeholder or missing)`);
    return { valid: false, reason: "not_configured" };
  }

  try {
    log(colors.blue, `\n🔍 Testing ${name}...`);
    log(colors.gray, `   Virtual Key: ${virtualKey}`);
    log(colors.gray, `   Test Model: ${model}`);

    const portkey = new Portkey({
      apiKey: process.env.PORTKEY_API_KEY,
      virtualKey: virtualKey,
    });

    const startTime = Date.now();

    const completion = await portkey.chat.completions.create({
      model: model,
      messages: [{ role: "user", content: 'Say "test" if you can hear me.' }],
      max_tokens: 10,
      stream: false,
    });

    const duration = Date.now() - startTime;
    const response = completion.choices[0]?.message?.content || "No response";

    log(colors.green, `✓ ${name}: VALID`);
    log(colors.gray, `   Response: "${response.trim()}"`);
    log(colors.gray, `   Duration: ${duration}ms`);

    return { valid: true, duration, response };
  } catch (error) {
    log(colors.red, `✗ ${name}: INVALID`);

    if (error.status === 400) {
      log(colors.red, `   Error: Virtual key not recognized by Portkey`);
      log(
        colors.yellow,
        `   Action: Recreate this key at https://app.portkey.ai/virtual-keys`
      );
    } else if (error.status === 401) {
      log(colors.red, `   Error: Portkey API key invalid`);
      log(colors.yellow, `   Action: Check PORTKEY_API_KEY in .env.local`);
    } else if (error.status === 403) {
      log(
        colors.red,
        `   Error: Virtual key exists but underlying provider API key is invalid`
      );
      log(
        colors.yellow,
        `   Action: Update the provider API key in Portkey dashboard`
      );
    } else {
      log(colors.red, `   Error: ${error.message}`);
      if (error.error) {
        log(colors.gray, `   Details: ${JSON.stringify(error.error, null, 2)}`);
      }
    }

    return { valid: false, error: error.message };
  }
}

async function main() {
  console.log("\n" + "=".repeat(70));
  log(colors.cyan, "🔑 Portkey Virtual Key Validator");
  console.log("=".repeat(70) + "\n");

  // Check Portkey API Key
  if (!process.env.PORTKEY_API_KEY) {
    log(colors.red, "✗ PORTKEY_API_KEY is not set in .env.local");
    log(
      colors.yellow,
      "  Get your API key from: https://app.portkey.ai/api-keys"
    );
    process.exit(1);
  }

  log(
    colors.green,
    `✓ Portkey API Key found: ${process.env.PORTKEY_API_KEY.substring(
      0,
      10
    )}...`
  );

  // Test each virtual key
  const tests = [
    {
      name: "OpenAI (GPT)",
      key: process.env.PORTKEY_VIRTUAL_KEY_OPENAI,
      model: "gpt-4o-mini", // Using mini for faster/cheaper test
    },
    {
      name: "Anthropic (Claude)",
      key: process.env.PORTKEY_VIRTUAL_KEY_ANTHROPIC,
      model: "claude-3-haiku-20240307", // Using haiku for cheaper test
    },
    {
      name: "Groq",
      key: process.env.PORTKEY_VIRTUAL_KEY_GROQ,
      model: "llama-3.1-8b-instant", // Fast and free on Groq
    },
    {
      name: "AWS Bedrock",
      key: process.env.PORTKEY_VIRTUAL_KEY_AWS,
      model: "anthropic.claude-3-haiku-20240307-v1:0",
    },
    {
      name: "OpenRouter",
      key: process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER,
      model: "openai/gpt-3.5-turbo",
    },
  ];

  const results = {
    valid: [],
    invalid: [],
    notConfigured: [],
  };

  for (const test of tests) {
    const result = await testVirtualKey(test.name, test.key, test.model);

    if (result.reason === "not_configured") {
      results.notConfigured.push(test.name);
    } else if (result.valid) {
      results.valid.push(test.name);
    } else {
      results.invalid.push(test.name);
    }
  }

  // Summary
  console.log("\n" + "=".repeat(70));
  log(colors.cyan, "📊 Summary");
  console.log("=".repeat(70) + "\n");

  if (results.valid.length > 0) {
    log(colors.green, `✓ Valid Keys (${results.valid.length}):`);
    results.valid.forEach((name) => log(colors.green, `  • ${name}`));
  }

  if (results.invalid.length > 0) {
    log(colors.red, `\n✗ Invalid Keys (${results.invalid.length}):`);
    results.invalid.forEach((name) => log(colors.red, `  • ${name}`));
    log(colors.yellow, "\n  Action Required:");
    log(colors.yellow, "  1. Go to https://app.portkey.ai/virtual-keys");
    log(colors.yellow, "  2. Delete the invalid virtual keys");
    log(
      colors.yellow,
      "  3. Create new virtual keys with valid provider API keys"
    );
    log(colors.yellow, "  4. Update the virtual key IDs in .env.local");
  }

  if (results.notConfigured.length > 0) {
    log(colors.gray, `\n⊘ Not Configured (${results.notConfigured.length}):`);
    results.notConfigured.forEach((name) => log(colors.gray, `  • ${name}`));
  }

  console.log("\n" + "=".repeat(70));

  if (results.valid.length > 0) {
    log(colors.green, `\n✓ You can use these providers in your app!`);
    log(
      colors.cyan,
      "\nUpdate your default model in app/api/chat/route.ts to use a working provider."
    );
  } else {
    log(colors.red, `\n✗ No valid virtual keys found!`);
    log(
      colors.yellow,
      "\nYou need to configure at least one virtual key to use the chat feature."
    );
  }

  console.log("\n" + "=".repeat(70) + "\n");
}

main().catch((error) => {
  log(colors.red, "\n✗ Script error:", error.message);
  process.exit(1);
});
