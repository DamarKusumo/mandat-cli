#!/usr/bin/env node
const { spawnSync } = require("child_process");
const { readFileSync, existsSync } = require("fs");
const path = require("path");

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: true, cwd });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

function writeLine(message) {
  process.stdout.write(`${message}\n`);
}

// Lint both packages
writeLine("Running lint for agent...");
run("npm", ["run", "lint"], path.resolve(__dirname, "..", "agent"));
writeLine("Running lint for mobile...");
run("npm", ["run", "lint"], path.resolve(__dirname, "..", "mobile"));

// Run tests with coverage for both packages
writeLine("Running tests+coverage for agent...");
run("npm", ["run", "test:coverage"], path.resolve(__dirname, "..", "agent"));
writeLine("Running tests+coverage for mobile...");
run("npm", ["run", "test:coverage"], path.resolve(__dirname, "..", "mobile"));

// Verify coverage thresholds
const threshold = Number(process.env.COVERAGE_THRESHOLD || 80);
function checkCoverage(reportPath, label) {
  if (!existsSync(reportPath)) {
    console.error(`${label}: coverage summary not found at ${reportPath}`);
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(reportPath, "utf8"));
  const total = data.total || {};
  const statements = (total.statements && total.statements.pct) || 0;
  const lines = (total.lines && total.lines.pct) || 0;
  const branches = (total.branches && total.branches.pct) || 0;
  const functions = (total.functions && total.functions.pct) || 0;

  writeLine(
    `${label} coverage — statements: ${statements}%, lines: ${lines}%, branches: ${branches}%, functions: ${functions}%`,
  );

  if (
    statements < threshold ||
    lines < threshold ||
    branches < threshold ||
    functions < threshold
  ) {
    console.error(
      `${label}: coverage threshold not met (required ${threshold}%). Commit aborted.`,
    );
    process.exit(1);
  }
}

const agentReport = path.resolve(
  __dirname,
  "..",
  "agent",
  "coverage",
  "coverage-summary.json",
);
const mobileReport = path.resolve(
  __dirname,
  "..",
  "mobile",
  "coverage",
  "coverage-summary.json",
);

checkCoverage(agentReport, "agent");
checkCoverage(mobileReport, "mobile");

writeLine("All checks passed.");
