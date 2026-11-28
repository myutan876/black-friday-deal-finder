// DealBeacon hand-in program (Node 22, standard library only).
//
// The site lives in this repository's app/ folder: plain static files that a
// browser opens at app/index.html, with the deals held in app/data.js. This
// program hands the entry in: it copies app/ and screenshots/ beside this
// file into the output directory and writes output/dossier.json, the summary
// the judge reads, using the vendored make.fun library. The library file in
// vendor/ is the kit's copy, unchanged.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function copyTree(sourceDir, targetDir) {
  mkdirSync(targetDir, { recursive: true });
  if (existsSync(sourceDir)) {
    cpSync(sourceDir, targetDir, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, "app"), join(outputDir, "app"));
copyTree(join(repoRoot, "screenshots"), join(outputDir, "screenshots"));

writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, dossierCaps));
