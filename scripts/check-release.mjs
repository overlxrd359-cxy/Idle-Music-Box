#!/usr/bin/env node
/**
 * Release & engineering metadata consistency checker for Idle Music Box.
 *
 * Usage:
 *   node scripts/check-release.mjs [--tag vX.Y.Z] [--require-promo]
 *
 * Checks:
 *   1. SemVer format & synchronization across package.json, Cargo.toml, tauri.conf.json.
 *   2. What's New highlights entry exists in src/data/releaseHighlights.ts (all versions).
 *   3. Release notes exist at docs/release-notes-vX.Y.Z.md.
 *   4. CHANGELOG.md, README.md, README_zh.md, and website/public/index.html match version.
 *   5. Promo image policy:
 *        - Patch (vX.Y.Z, Z > 0): docs/promo-vX.Y.Z.png MUST NOT exist.
 *        - Minor/Major (vX.Y.0): checks docs/promo-vX.Y.0.png (error with --require-promo, warning otherwise).
 *   6. Rust source file size advisory (> 1000 lines triggers warning).
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const args = process.argv.slice(2);

let expectedTag = null;
let requirePromo = false;

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--require-promo") {
    requirePromo = true;
  } else if (arg === "--tag") {
    expectedTag = args[i + 1] ?? null;
    i += 1;
  } else if (arg.startsWith("--tag=")) {
    expectedTag = arg.slice("--tag=".length);
  }
}

const errors = [];
const warnings = [];

function readText(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, "utf8");
}

function parseCargoPackageVersion(toml) {
  const pkgMatch = toml.match(/\[package\][\s\S]*?(?=\n\[|$)/);
  if (!pkgMatch) return null;
  const verMatch = pkgMatch[0].match(/^\s*version\s*=\s*"([^"]+)"/m);
  return verMatch ? verMatch[1] : null;
}

function collectRustFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectRustFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".rs")) {
      out.push(full);
    }
  }
  return out;
}

// 1. Core version files
const pkgRaw = readText("package.json");
const cargoRaw = readText("src-tauri/Cargo.toml");
const tauriRaw = readText("src-tauri/tauri.conf.json");

const pkgVersion = pkgRaw ? JSON.parse(pkgRaw).version : null;
const cargoVersion = cargoRaw ? parseCargoPackageVersion(cargoRaw) : null;
const tauriVersion = tauriRaw ? JSON.parse(tauriRaw).version : null;

const semverRe = /^(\d+)\.(\d+)\.(\d+)$/;
if (!pkgVersion || !semverRe.test(pkgVersion)) {
  errors.push(`package.json version must be strict X.Y.Z SemVer, got: ${String(pkgVersion)}`);
}

if (pkgVersion && cargoVersion !== pkgVersion) {
  errors.push(
    `Version mismatch: package.json=${pkgVersion} vs src-tauri/Cargo.toml=${String(cargoVersion)}`,
  );
}

if (pkgVersion && tauriVersion !== pkgVersion) {
  errors.push(
    `Version mismatch: package.json=${pkgVersion} vs src-tauri/tauri.conf.json=${String(tauriVersion)}`,
  );
}

if (expectedTag) {
  const normalizedTag = expectedTag.replace(/^refs\/tags\//, "");
  if (normalizedTag !== `v${pkgVersion}`) {
    errors.push(`Tag mismatch: git tag=${normalizedTag} vs package.json=v${pkgVersion}`);
  }
}

if (pkgVersion && semverRe.test(pkgVersion)) {
  const [, , , patchStr] = pkgVersion.match(semverRe);
  const patch = Number(patchStr);
  const vTag = `v${pkgVersion}`;

  // 2. What's New highlights (required on EVERY version, including patch)
  const highlightsRaw = readText("src/data/releaseHighlights.ts");
  if (highlightsRaw) {
    const keyRe = new RegExp(`["']${pkgVersion.replaceAll(".", "\\.")}["']\\s*:\\s*\\{`);
    if (!keyRe.test(highlightsRaw)) {
      errors.push(
        `src/data/releaseHighlights.ts is missing What's New entry for "${pkgVersion}" (required for every release).`,
      );
    }
  }

  // 3. Release notes file
  const notesPath = `docs/release-notes-${vTag}.md`;
  const notesRaw = readText(notesPath);
  if (notesRaw !== null && notesRaw.trim().length === 0) {
    errors.push(`${notesPath} exists but is empty.`);
  }

  // 4. CHANGELOG.md
  const changelogRaw = readText("CHANGELOG.md");
  if (changelogRaw && !changelogRaw.includes(`[${vTag}]`) && !changelogRaw.includes(`## ${vTag}`)) {
    errors.push(`CHANGELOG.md does not list ${vTag}.`);
  }

  // 5. README badges
  for (const readmePath of ["README.md", "README_zh.md"]) {
    const readmeRaw = readText(readmePath);
    if (readmeRaw && !readmeRaw.includes(`Release-${vTag}`)) {
      errors.push(`${readmePath} release badge is not updated to Release-${vTag}.`);
    }
  }

  // 6. Website version sync
  const siteRaw = readText("website/public/index.html");
  if (siteRaw) {
    if (!siteRaw.includes(`id="nav-version">${vTag}<`)) {
      errors.push(`website/public/index.html #nav-version is not updated to ${vTag}.`);
    }
    if (!siteRaw.includes(`data-ver="${pkgVersion}"`)) {
      errors.push(`website/public/index.html changelog tab is missing data-ver="${pkgVersion}".`);
    }
  }

  // 7. Promo image policy (only Minor/Major vX.Y.0 may have promo-vX.Y.0.png)
  const promoRel = `docs/promo-${vTag}.png`;
  const promoExists = fs.existsSync(path.join(ROOT, promoRel));
  if (patch > 0) {
    if (promoExists) {
      errors.push(`Patch release ${vTag} must NOT have a promo image, but found ${promoRel}.`);
    }
  } else if (!promoExists) {
    const msg = `Minor/Major release ${vTag} expects promo image at ${promoRel}.`;
    if (requirePromo) {
      errors.push(msg);
    } else {
      warnings.push(`${msg} (Re-run locally with --require-promo before publishing.)`);
    }
  }
}

// 8. Guard against stray pnpm-workspace.yaml (breaks Cloudflare pnpm 9 deploys; see commit 41b898c)
if (fs.existsSync(path.join(ROOT, "pnpm-workspace.yaml"))) {
  errors.push(
    "Found stray pnpm-workspace.yaml in repo root (pnpm 12 auto-generates it; remove it to keep Cloudflare pnpm 9 deploys working).",
  );
}

// 9. Rust modularization advisory (> 1000 lines)
const rustFiles = collectRustFiles(path.join(ROOT, "src-tauri/src"));
for (const file of rustFiles) {
  const lines = fs.readFileSync(file, "utf8").split("\n").length;
  if (lines > 1000) {
    const rel = path.relative(ROOT, file);
    warnings.push(`Rust module ${rel} has ${lines} lines (threshold: 1000). Consider splitting.`);
  }
}

console.log(`Idle Music Box release check (v${pkgVersion ?? "unknown"})`);
for (const w of warnings) {
  console.warn(`  [WARN] ${w}`);
}
for (const e of errors) {
  console.error(`  [FAIL] ${e}`);
}

if (errors.length > 0) {
  console.error(`\nRelease check failed with ${errors.length} error(s).`);
  process.exit(1);
}

console.log("  [OK] All version, changelog, highlights, website, and promo rules passed.");
