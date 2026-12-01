import { execSync } from "node:child_process";
import fs from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const distDir = path.resolve(process.cwd(), ".test-dist");
fs.rmSync(distDir, { recursive: true, force: true });

try {
  execSync("npx tsc -p tsconfig.test.json", { stdio: "inherit" });
} catch (err) {
  fs.rmSync(distDir, { recursive: true, force: true });
  throw err;
}

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith("@/")) {
    request = path.join(distDir, request.slice(2));
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

const require = createRequire(import.meta.url);
const testsDir = path.join(distDir, "__tests__");
for (const file of fs.readdirSync(testsDir).sort()) {
  if (file.endsWith(".test.js")) {
    require(path.join(testsDir, file));
  }
}

process.on("exit", () => {
  fs.rmSync(distDir, { recursive: true, force: true });
});
