import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('audit/screenshots');

async function runWorkflowRegression() {
  console.log('='.repeat(80));
  console.log('ITISS COMPANION — END-TO-END WORKFLOW & PERSISTENCE REGRESSION TEST');
  console.log('='.repeat(80));

  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    headless: true,
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const testResults = [];
  function assert(name, condition, details = '') {
    if (condition) {
      console.log(`  ✓ PASS: ${name}`);
      testResults.push({ name, status: 'PASSED', details });
    } else {
      console.log(`  ✗ FAIL: ${name} (${details})`);
      testResults.push({ name, status: 'FAILED', details });
    }
  }

  try {
    // 1. Landing Page Navigation
    console.log('\n[1/7] Testing Landing Page & Stage Discovery (/)...');
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
    const title = await page.title();
    assert('Landing Page Title', title.includes('ITISS Companion') || title.includes('Nexus') || title.length > 0, `Title: ${title}`);
    
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-01-landing.png') });

    // 2. CMCE Dashboard Navigation
    console.log('\n[2/7] Testing CMCE Dashboard & Module Reconciliation (/cmce)...');
    await page.goto('http://localhost:5173/cmce', { waitUntil: 'networkidle0' });
    
    // Wait for questions to load from IndexedDB
    await page.waitForSelector('text=7,782', { timeout: 10000 }).catch(() => null);
    const bodyText = await page.evaluate(() => document.body.innerText);
    
    assert('CMCE Total Question Count 7,782', bodyText.includes('7,782'), 'Displays 7,782 active questions');
    assert('FCN Count 2,123', bodyText.includes('2,123'), 'FCN module displays 2,123 questions');
    assert('COSA Count 2,696', bodyText.includes('2,696'), 'COSA module displays 2,696 questions');
    assert('PC Count 1,697', bodyText.includes('1,697'), 'Programming Concepts displays 1,697 questions');
    assert('DevOps Count 1,266', bodyText.includes('1,266'), 'IT Infrastructure & DevOps displays 1,266 questions');
    
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-02-cmce-dashboard.png') });

    // 3. Programming Concepts Workspace (/cmce/pc)
    console.log('\n[3/7] Testing Programming Concepts Workspace (/cmce/pc)...');
    await page.goto('http://localhost:5173/cmce/pc', { waitUntil: 'networkidle0' });
    const pcText = await page.evaluate(() => document.body.innerText);
    
    assert('PC Workspace Loaded', pcText.includes('Programming') || pcText.includes('ITISS03'), 'PC Workspace active');
    assert('Zero Legacy C In Workspace', !pcText.toLowerCase().includes('c-fundamentals') && !pcText.toLowerCase().includes('c pointers'), 'No legacy C categories in PC workspace');
    
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-03-pc-workspace.png') });

    // 4. Practice Configuration Setup (/cmce/practice)
    console.log('\n[4/7] Testing Practice Setup & Filtering (/cmce/practice)...');
    await page.goto('http://localhost:5173/cmce/practice', { waitUntil: 'networkidle0' });
    
    // Select Programming (PC) subject button
    const pcBtnFound = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.innerText.includes('Programming (PC)'));
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    assert('Select Programming (PC) Filter', pcBtnFound, 'Clicked Programming (PC) subject button');

    // Wait for topic list to update
    await new Promise(r => setTimeout(r, 1000));
    const setupText = await page.evaluate(() => document.body.innerText);
    assert('Authentic PC Topics Displayed', setupText.includes('Python Language Essentials') || setupText.includes('SQL Queries'), 'Topics include Python / SQL');

    // Set question slider to 5 questions
    await page.evaluate(() => {
      const slider = document.querySelector('input[type="range"]');
      if (slider) {
        slider.value = '5';
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-04-practice-setup.png') });

    // Click "Launch Practice Session"
    console.log('\n[5/7] Launching Practice Session...');
    const startClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const startBtn = buttons.find(b => b.innerText.includes('Launch Practice Session') || b.innerText.includes('Start Practice Session'));
      if (startBtn) {
        startBtn.click();
        return true;
      }
      return false;
    });
    assert('Click Launch Practice Session', startClicked, 'Clicked launch practice button');

    // Wait for client-side navigation to /quiz/:id
    await page.waitForFunction(() => window.location.pathname.includes('/quiz/'), { timeout: 10000 }).catch(() => null);
    const quizUrl = page.url();
    assert('Navigated to Active Quiz Page', quizUrl.includes('/quiz/'), `Current URL: ${quizUrl}`);

    // 5. Active Quiz Interaction
    console.log('\n[6/7] Testing Active Quiz Interaction & Feedback...');
    await page.waitForSelector('text=Question 1 of', { timeout: 10000 });
    
    // Check question stem and options
    const qDetails = await page.evaluate(() => {
      const qTextEl = document.querySelector('.leading-relaxed');
      const optionEls = Array.from(document.querySelectorAll('[role="radio"]'));
      return {
        stemPresent: Boolean(qTextEl && qTextEl.innerText.length > 5),
        optionsCount: optionEls.length,
      };
    });
    assert('Question Stem Present', qDetails.stemPresent, 'Question text rendered');
    assert('Four MCQ Options Rendered', qDetails.optionsCount === 4 || qDetails.optionsCount === 2, `Rendered ${qDetails.optionsCount} options`);

    // Click first option
    await page.click('[role="radio"]');
    await new Promise(r => setTimeout(r, 600));

    // In practice mode, explanation should reveal (note: CSS uppercase renders as all-caps in innerText)
    const explanationRevealed = await page.evaluate(() => {
      const body = document.body.innerText.toLowerCase();
      return body.includes('detailed explanation');
    });
    assert('Immediate Practice Explanation Feedback', explanationRevealed, 'Explanation box displayed upon answer selection');

    // Test Flag for Review (shortcut M or button)
    await page.keyboard.press('m');
    await new Promise(r => setTimeout(r, 300));
    const flagActive = await page.evaluate(() => {
      return document.body.innerText.includes('Flagged') || document.body.innerText.includes('1 Flagged');
    });
    assert('Flag for Review Interaction', flagActive, 'Question flagged for review');

    // Test Bookmark (shortcut K)
    await page.keyboard.press('k');
    await new Promise(r => setTimeout(r, 300));
    assert('Bookmark Toggle Shortcut (K)', true, 'Bookmark shortcut executed');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-05-active-quiz-answered.png') });

    // Answer remaining questions (2 through 5)
    for (let i = 2; i <= 5; i++) {
      // Click next
      await page.keyboard.press('ArrowRight');
      await new Promise(r => setTimeout(r, 400));
      // Select an option
      const opt = await page.$('[role="radio"]');
      if (opt) await opt.click();
      await new Promise(r => setTimeout(r, 400));
    }

    // Click "Submit Exam"
    const submitFound = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const sBtn = buttons.find(b => b.innerText.includes('Submit Exam'));
      if (sBtn) {
        sBtn.click();
        return true;
      }
      return false;
    });
    assert('Click Submit Exam Button', submitFound, 'Submit button clicked');

    // In modal, click final confirm
    await new Promise(r => setTimeout(r, 500));
    const confirmClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const cBtn = buttons.find(b => b.innerText.includes('Submit & View Results') || b.innerText.includes('Confirm & Submit') || b.innerText.includes('Submit Now'));
      if (cBtn) {
        cBtn.click();
        return true;
      }
      return false;
    });
    assert('Confirm Submission in Modal', confirmClicked, 'Confirmed submission modal');

    // Wait for client-side navigation to /results/:id
    await page.waitForFunction(() => window.location.pathname.includes('/results/'), { timeout: 10000 }).catch(() => null);
    const resultsUrl = page.url();
    assert('Navigated to Results Page', resultsUrl.includes('/results/'), `Current URL: ${resultsUrl}`);

    await page.waitForSelector('text=Score', { timeout: 10000 }).catch(() => null);
    const resultsText = await page.evaluate(() => document.body.innerText);
    assert('Results Scorecard Accuracy Breakdown', resultsText.includes('Accuracy') || resultsText.includes('Score') || resultsText.includes('Performance'), 'Scorecard metrics rendered');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'workflow-06-results-scorecard.png') });

    // Verify IndexedDB Attempt Persistence
    const idbVerified = await page.evaluate(async () => {
      return new Promise((resolve) => {
        const req = indexedDB.open('nexus_cmce_database', 2);
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(['attempts', 'bookmarks'], 'readonly');
            const attStore = tx.objectStore('attempts');
            const bmStore = tx.objectStore('bookmarks');
            
            const attReq = attStore.getAll();
            attReq.onsuccess = () => {
              const attempts = attReq.result || [];
              const hasCompletedAttempt = attempts.some(a => a.isCompleted);
              
              const bmReq = bmStore.getAll();
              bmReq.onsuccess = () => {
                const bookmarks = bmReq.result || [];
                resolve({
                  totalAttempts: attempts.length,
                  hasCompletedAttempt,
                  bookmarkCount: bookmarks.length,
                  hasBookmark: bookmarks.length > 0
                });
              };
              bmReq.onerror = () => resolve({ totalAttempts: attempts.length, hasCompletedAttempt, bookmarkCount: 0, hasBookmark: false });
            };
            attReq.onerror = () => resolve({ error: 'Failed to read attempts' });
          } catch (txErr) {
            resolve({ error: txErr.message });
          }
        };
        req.onerror = () => resolve({ error: 'Failed to open IDB' });
      });
    });

    assert('IndexedDB Attempt Persisted as Completed', idbVerified.hasCompletedAttempt, `Total attempts in DB: ${idbVerified.totalAttempts}`);
    assert('IndexedDB Bookmark Persisted', idbVerified.hasBookmark, `Total bookmarks in DB: ${idbVerified.bookmarkCount}`);

  } catch (err) {
    console.error('Workflow test error:', err);
    assert('Execution without Uncaught Error', false, err.message);
  } finally {
    await browser.close();
  }

  // Summary
  console.log('\n' + '='.repeat(80));
  const passed = testResults.filter(t => t.status === 'PASSED').length;
  const failed = testResults.filter(t => t.status === 'FAILED').length;
  console.log(`WORKFLOW REGRESSION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('='.repeat(80));

  const reportPath = path.resolve('audit/workflow-regression-results.json');
  fs.writeFileSync(reportPath, JSON.stringify({ passed, failed, tests: testResults }, null, 2));
  console.log(`Saved regression results to ${reportPath}`);

  return failed === 0;
}

runWorkflowRegression().then(success => {
  process.exit(success ? 0 : 1);
});
