#!/usr/bin/env node
/**
 * Capture dashboard screenshots for the final report figures and the viva deck.
 * Requires: services running (make start) and Ollama, since every plan shown is
 * really generated rather than mocked.
 *
 * The voice shot drives a real recording: Chromium is launched with a fake audio
 * device fed from data/eval/stt/sample-01.wav, so the transcript in the figure is
 * produced by the actual speech pipeline.
 *
 * Usage: node scripts/capture_viva_screenshots.mjs
 *        node scripts/capture_viva_screenshots.mjs --only 05,06,07
 */

import { chromium } from 'playwright';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'artifacts/screenshots');
const BASE = process.env.DASHBOARD_URL || 'http://127.0.0.1:5173';
const ADMIN_BASE = process.env.ADMIN_DASHBOARD_URL || 'http://127.0.0.1:5174';
const VOICE_SAMPLE = path.join(ROOT, 'data/eval/stt/sample-01.wav');

const VIEWPORT = { width: 1440, height: 900 };
const TALL_VIEWPORT = { width: 1440, height: 1600 };
// Below the 960px breakpoint the workspace stacks and the evaluation panel goes
// full width, which gives the judge rationales a printable aspect ratio.
const STACKED_VIEWPORT = { width: 940, height: 1400 };

// A deliberately thin teacher-authored draft, so the review of an imported plan
// shows low dimensions and actionable suggestions rather than a perfect score.
const IMPORTED_PLAN_TITLE = 'Ratios and Proportions - Grade 7';
const IMPORTED_PLAN_BODY = `## Learning Objectives
Students will learn about ratios.

## Warm-up
Ask the class what a ratio is.

## Core Teaching
Explain ratios on the board and work through examples from the textbook.
Give the class practice problems from page 42.

## Assessment
Homework: exercises 1 to 10.`;

const only = (() => {
  const idx = process.argv.indexOf('--only');
  if (idx === -1) return null;
  return new Set((process.argv[idx + 1] || '').split(',').map((s) => s.trim()));
})();

function wanted(name) {
  if (!only) return true;
  return [...only].some((prefix) => name.startsWith(prefix));
}

async function shot(page, name, opts = {}) {
  const file = path.join(OUT, name);
  if (opts.locator) {
    await opts.locator.screenshot({ path: file });
  } else {
    await page.screenshot({ path: file, fullPage: opts.fullPage ?? false });
  }
  console.log('  saved', name);
}

/** Chromium's fake audio capture wants 16-bit PCM; resample to 48 kHz mono. */
async function prepareVoiceSample() {
  if (!existsSync(VOICE_SAMPLE)) return null;
  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (probe.error) {
    console.log('  ffmpeg not found, using the sample at its original rate');
    return VOICE_SAMPLE;
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'copilot-voice-'));
  const converted = path.join(dir, 'sample-48k.wav');
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-i', VOICE_SAMPLE, '-ar', '48000', '-ac', '1',
     '-acodec', 'pcm_s16le', converted],
    { stdio: 'inherit' }
  );
  return result.status === 0 ? converted : VOICE_SAMPLE;
}

async function fillGenerateForm(page) {
  await page.getByRole('button', { name: 'Generate New Lesson Plan' }).click();
  await page.waitForSelector('form.landing-form');
}

async function generatePlan(page, { captureProgress = false } = {}) {
  await page.getByRole('button', { name: 'Generate Lesson Plan' }).click();
  if (captureProgress) {
    // The stage advances to "Generating lesson plan with LLM" after ~1.2s; catch
    // it there so the figure shows two steps done and one in flight.
    await page.locator('.generating-view').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(2200);
    await shot(page, '08-generation-progress.png', {
      locator: page.locator('.generating-view')
    });
  }
  await page.waitForSelector('section.workspace', { timeout: 240_000 });
  await page.waitForSelector('#lesson-output h2', { timeout: 240_000 });
}

async function evaluatePlan(page) {
  await page.getByRole('button', { name: 'Evaluate Pedagogical Quality' }).click();
  await page
    .getByRole('button', { name: 'Evaluating…' })
    .waitFor({ state: 'hidden', timeout: 240_000 });
  await page.locator('#review-output').waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(800);
}

async function captureLessonFlow(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(240_000);

  console.log('Opening dashboard…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  if (wanted('00')) await shot(page, '00-landing-choices.png');

  await fillGenerateForm(page);
  if (wanted('01-generate-form')) {
    await shot(page, '01-generate-form.png', {
      locator: page.locator('form.landing-form')
    });
  }

  console.log('Generating lesson plan (15–90s with Ollama)…');
  await generatePlan(page, { captureProgress: wanted('08') });

  await page.getByRole('button', { name: 'Preview' }).click().catch(() => {});
  const citations = page.locator('details.citations-details summary');
  if (await citations.count()) {
    await citations.click();
  }
  await page.waitForTimeout(500);
  if (wanted('01-generate-lesson')) {
    await shot(page, '01-generate-lesson.png', {
      locator: page.locator('section.workspace')
    });
  }

  console.log('Evaluating pedagogical quality…');
  await evaluatePlan(page);
  if (wanted('02')) {
    await shot(page, '02-pedagogical-scorecard.png', {
      locator: page.locator('section.workspace')
    });
  }

  console.log('Applying text refinement…');
  await page
    .locator('.refinement-panel textarea')
    .fill('Add a collaborative group activity for the middle section');
  await page.getByRole('button', { name: 'Apply Refinement' }).click();
  await page
    .getByRole('button', { name: /AI is updating/ })
    .waitFor({ state: 'hidden', timeout: 240_000 });
  await page
    .locator('.score-was, .delta-up, .delta-down')
    .first()
    .waitFor({ timeout: 60_000 })
    .catch(() => {});
  await page.waitForTimeout(1000);
  if (wanted('03')) {
    await shot(page, '03-refinement-history.png', {
      locator: page.locator('section.workspace')
    });
  }

  console.log('Generating teaching resources…');
  await page.getByRole('button', { name: /Generate Quiz, Activity/i }).click();
  await page
    .getByRole('button', { name: /Generating resources/ })
    .waitFor({ state: 'hidden', timeout: 240_000 });
  await page.locator('.generated-resources-panel').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(500);
  if (wanted('04')) {
    await shot(page, '04-teaching-resources.png', {
      locator: page.locator('section.workspace')
    });
  }

  await page.close();
}

async function captureImportReview(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(240_000);

  console.log('Importing a teacher-authored plan and reviewing it…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Import & Evaluate Existing Plan/i }).click();
  await page.waitForSelector('form.landing-form');
  await page.getByLabel('Plan title').fill(IMPORTED_PLAN_TITLE);
  await page.locator('textarea.import-textarea').fill(IMPORTED_PLAN_BODY);
  await shot(page, '09-import-form.png', {
    locator: page.locator('form.landing-form')
  });

  await page.getByRole('button', { name: 'Open in Workspace' }).click();
  await page.waitForSelector('section.workspace', { timeout: 60_000 });
  await evaluatePlan(page);
  await shot(page, '09-import-review.png', {
    locator: page.locator('section.workspace')
  });

  await page.close();
}

/** The judge rationales are the explainability evidence, so give them their own
 *  shot in the stacked layout where the panel is full width and nothing clips. */
async function captureJudgeExplanations(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(240_000);

  console.log('Capturing heuristic and LLM-judge scorecards side by side…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Import & Evaluate Existing Plan/i }).click();
  await page.waitForSelector('form.landing-form');
  await page.getByLabel('Plan title').fill(IMPORTED_PLAN_TITLE);
  await page.locator('textarea.import-textarea').fill(IMPORTED_PLAN_BODY);
  await page.getByRole('button', { name: 'Open in Workspace' }).click();
  await page.waitForSelector('section.workspace', { timeout: 60_000 });
  await evaluatePlan(page);
  await shot(page, '09-judge-explanations.png', {
    locator: page.locator('#review-output')
  });

  await page.close();
}

async function captureCompare(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(300_000);

  console.log('Running Copilot vs naive-LLM comparison (two LLM calls)…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Compare Copilot vs Naive LLM/i }).click();
  await page.locator('section.compare-view').waitFor();
  await page.getByRole('button', { name: 'Compare side by side' }).click();
  await page.locator('.compare-grid').waitFor({ timeout: 300_000 });
  await page.waitForTimeout(800);
  await shot(page, '05-compare-copilot-vs-naive.png', {
    locator: page.locator('section.compare-view')
  });

  await page.close();
}

/** Screenshot the union bounding box of several elements, with a little padding. */
async function shotRegion(page, name, locators, pad = 12) {
  const boxes = [];
  for (const locator of locators) {
    const box = await locator.boundingBox();
    if (box) boxes.push(box);
  }
  if (!boxes.length) {
    console.log('  skipped', name, '(no elements matched)');
    return;
  }
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  await page.screenshot({
    path: path.join(OUT, name),
    clip: {
      x: Math.max(0, x - pad),
      y: Math.max(0, y - pad),
      width: right - x + pad * 2,
      height: bottom - y + pad * 2
    }
  });
  console.log('  saved', name);
}

function reportCard(page, headingText) {
  return page.locator('article.reports-chart-card', {
    has: page.locator(`h3:has-text("${headingText}")`)
  });
}

async function captureReports(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);

  console.log('Capturing the Reports & Evaluation dashboard…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Reports' }).click();
  await page.locator('section.reports-view').waitFor();
  await page.locator('.reports-grid').waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1500);

  // Whole dashboard, for the viva deck and the appendix.
  await shot(page, '06-reports-evaluation.png', {
    locator: page.locator('section.reports-view')
  });

  // The full view is roughly 1:3, far too tall for a report figure, so the
  // report uses these two legible regions instead.
  const cards = page.locator('article.reports-chart-card');
  await shotRegion(page, '06-reports-overview.png', [
    page.locator('.reports-intro'),
    cards.nth(0),
    cards.nth(1),
    cards.nth(2)
  ]);
  await shotRegion(page, '06-reports-retrieval.png', [
    reportCard(page, 'Retrieval comparison')
  ]);
  await shotRegion(page, '06-reports-judge.png', [
    reportCard(page, 'Judge agreement')
  ]);

  await page.close();
}

async function captureHealth(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);

  console.log('Capturing System Health…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'System Health' }).click();
  await page.locator('section.health-view').waitFor();
  await page.locator('.health-grid').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  await shot(page, '07-system-health.png', {
    locator: page.locator('section.health-view')
  });

  await page.close();
}

async function captureAdminCorpus(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);

  console.log('Capturing Admin corpus library…');
  await page.goto(ADMIN_BASE, { waitUntil: 'networkidle' });
  await page.locator('.library-panel').waitFor({ timeout: 120_000 });
  await page.locator('.stat-strip').waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1000);
  await shot(page, '11-admin-corpus-library.png', {
    locator: page.locator('.shell')
  });

  console.log('Capturing Admin upload drawer…');
  await page.getByRole('button', { name: 'Add document' }).first().click();
  await page.locator('.drawer').waitFor();
  await page.waitForTimeout(500);
  await shot(page, '11-admin-upload-drawer.png', {
    locator: page.locator('.drawer')
  });

  await page.close();
}

async function captureSusSurvey(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);

  console.log('Capturing Usability Survey instrument…');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Usability Survey' }).click();
  await page.locator('section.sus-survey-view').waitFor();
  await page.waitForTimeout(500);
  await shot(page, '12-sus-survey.png', {
    locator: page.locator('section.sus-survey-view')
  });

  await page.close();
}

async function captureVoice(voiceFile) {
  console.log('Capturing voice-driven refinement with a fake audio device…');
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${voiceFile}`,
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    permissions: ['microphone']
  });
  const page = await context.newPage();
  page.setDefaultTimeout(240_000);

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await fillGenerateForm(page);
  await generatePlan(page);
  await page.getByRole('button', { name: 'Preview' }).click().catch(() => {});

  const mic = page.locator('button.mic-btn');
  await mic.click();
  // Chromium loops the fake capture file, so stop at the sample's own length
  // (4.3s) or the utterance is transcribed twice.
  await page.waitForTimeout(4300);
  await mic.click();

  await page.locator('.transcript-hint').waitFor({ timeout: 240_000 });
  await page.waitForTimeout(400);
  await shot(page, '10-voice-transcript.png', {
    locator: page.locator('.refinement-panel')
  });

  // Voice fills the refinement box but does not submit, so apply it explicitly.
  console.log('  applying the transcribed refinement…');
  await page.getByRole('button', { name: 'Apply Refinement' }).click();
  await page
    .getByRole('button', { name: /AI is updating/ })
    .waitFor({ state: 'hidden', timeout: 240_000 })
    .catch(() => {});
  const session = page.locator('details.session-details summary');
  if (await session.count()) {
    await session.click();
  }
  await page.waitForTimeout(1200);
  await shot(page, '10-voice-refinement.png', {
    locator: page.locator('section.workspace')
  });

  await browser.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const voiceFile = await prepareVoiceSample();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2
  });
  const tallContext = await browser.newContext({
    viewport: TALL_VIEWPORT,
    deviceScaleFactor: 2
  });
  const stackedContext = await browser.newContext({
    viewport: STACKED_VIEWPORT,
    deviceScaleFactor: 2
  });

  try {
    if (wanted('00') || wanted('01') || wanted('02') || wanted('03') ||
        wanted('04') || wanted('08')) {
      await captureLessonFlow(context);
    }
    if (wanted('09-import')) await captureImportReview(tallContext);
    if (wanted('09-judge')) await captureJudgeExplanations(stackedContext);
    if (wanted('05')) await captureCompare(tallContext);
    if (wanted('06')) await captureReports(tallContext);
    if (wanted('07')) await captureHealth(context);
    if (wanted('11-admin')) await captureAdminCorpus(tallContext);
    if (wanted('12-sus')) await captureSusSurvey(context);
  } finally {
    await stackedContext.close();
    await tallContext.close();
    await context.close();
    await browser.close();
  }

  if (wanted('10')) {
    if (!voiceFile) {
      console.log('  skipping voice shot: no sample at data/eval/stt/sample-01.wav');
    } else {
      await captureVoice(voiceFile);
    }
  }

  console.log('Done. Screenshots in artifacts/screenshots/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
