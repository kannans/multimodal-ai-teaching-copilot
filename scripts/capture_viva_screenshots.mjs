#!/usr/bin/env node
/**
 * Capture fresh dashboard screenshots for Mid-Semester Viva deck.
 * Requires: services running (make start), Ollama optional but recommended.
 *
 * Usage: node scripts/capture_viva_screenshots.mjs
 */

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'artifacts/screenshots');
const BASE = process.env.DASHBOARD_URL || 'http://127.0.0.1:5173';

async function shot(page, name, opts = {}) {
  const file = path.join(OUT, name);
  if (opts.locator) {
    await opts.locator.screenshot({ path: file });
  } else {
    await page.screenshot({
      path: file,
      fullPage: opts.fullPage ?? false,
      ...opts
    });
  }
  console.log('  saved', name);
}

async function main() {
  await mkdir(OUT, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  page.setDefaultTimeout(180_000);

  console.log('Opening dashboard…');
  await page.goto(BASE, { waitUntil: 'networkidle' });

  await shot(page, '00-landing-choices.png');

  await page.getByRole('button', { name: 'Generate New Lesson Plan' }).click();
  await page.waitForSelector('form.landing-form');
  await shot(page, '01-generate-form.png');

  console.log('Generating lesson plan (may take 15–90s with Ollama)…');
  await page.getByRole('button', { name: 'Generate Lesson Plan' }).click();
  await page.waitForSelector('section.workspace', { timeout: 180_000 });
  await page.waitForSelector('#lesson-output h2', { timeout: 180_000 });

  await page.getByRole('button', { name: 'Preview' }).click().catch(() => {});
  const citations = page.locator('details.citations-details summary');
  if (await citations.count()) {
    await citations.click();
  }
  await page.waitForTimeout(500);
  await shot(page, '01-generate-lesson.png', { locator: page.locator('section.workspace') });

  console.log('Evaluating pedagogical quality…');
  await page.getByRole('button', { name: 'Evaluate Pedagogical Quality' }).click();
  await page.getByRole('button', { name: 'Evaluating…' }).waitFor({ state: 'hidden', timeout: 180_000 });
  await page.locator('#review-output').waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot(page, '02-pedagogical-scorecard.png', { locator: page.locator('section.workspace') });

  console.log('Applying refinement…');
  await page.locator('.refinement-panel textarea').fill(
    'Add a collaborative group activity for the middle section'
  );
  await page.getByRole('button', { name: 'Apply Refinement' }).click();
  await page.getByRole('button', { name: /AI is updating/ }).waitFor({ state: 'hidden', timeout: 120_000 });
  await page.locator('.score-was, .delta-up, .delta-down').first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1000);
  await shot(page, '03-refinement-history.png', { locator: page.locator('section.workspace') });

  console.log('Generating teaching resources…');
  await page.getByRole('button', { name: /Generate Quiz, Activity/i }).click();
  await page.getByRole('button', { name: /Generating resources/ }).waitFor({ state: 'hidden', timeout: 120_000 });
  await page.locator('.generated-resources-panel').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(500);
  await shot(page, '04-teaching-resources.png', { locator: page.locator('section.workspace') });

  await browser.close();
  console.log('Done. Screenshots in artifacts/screenshots/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
