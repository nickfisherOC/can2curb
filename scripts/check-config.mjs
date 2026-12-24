#!/usr/bin/env node
/* ==========================================================================
   CAN 2 CURB — production config gate
   Fails (exit 1) if the landing/ads config is incomplete or still points at
   Stripe TEST links. Wire this as the Sevalla build command so a bad config
   blocks the deploy:   node scripts/check-config.mjs
   Run locally the same way.
   ========================================================================== */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const configPath = resolve(here, "../assets/js/landing-config.js");

let cfg;
try {
  const src = readFileSync(configPath, "utf8");
  const sandbox = { window: {}, module: { exports: {} } };
  vm.runInNewContext(src, sandbox, { filename: "landing-config.js" });
  cfg = sandbox.window.CAN2CURB_LANDING || sandbox.module.exports || {};
} catch (e) {
  console.error("\n✗ Could not load assets/js/landing-config.js:\n  " + e.message + "\n");
  process.exit(1);
}

const errors = [];
const required = ["STRIPE_LINK_CURBSIDE", "STRIPE_LINK_CURBSIDE_CLEAN", "META_PIXEL_ID"];
for (const k of required) {
  const v = cfg[k];
  if (v === undefined || v === null || String(v).trim() === "") errors.push(`${k} is missing or empty.`);
}

for (const k of ["STRIPE_LINK_CURBSIDE", "STRIPE_LINK_CURBSIDE_CLEAN"]) {
  const v = String(cfg[k] || "");
  if (v && !/^https:\/\/buy\.stripe\.com\//.test(v)) errors.push(`${k} is not a https://buy.stripe.com/ link.`);
  if (v.includes("/test_")) errors.push(`${k} is a Stripe TEST link ("/test_") — use the LIVE link for production.`);
}

if (cfg.META_PIXEL_ID && !/^\d{5,}$/.test(String(cfg.META_PIXEL_ID))) {
  errors.push("META_PIXEL_ID should be digits only (e.g. 123456789012345).");
}

if (!Array.isArray(cfg.SERVICE_POSTAL_PREFIXES) || cfg.SERVICE_POSTAL_PREFIXES.length === 0) {
  errors.push("SERVICE_POSTAL_PREFIXES must be a non-empty array.");
}

if (errors.length) {
  console.error("\n✗ Landing config check FAILED — not safe to deploy:\n" + errors.map((e) => "  - " + e).join("\n") + "\n");
  process.exit(1);
}
console.log("✓ Landing config check passed.");
