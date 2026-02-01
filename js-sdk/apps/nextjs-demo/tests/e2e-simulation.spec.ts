import { test, expect } from '@playwright/test';

test.describe('KBio Fraud Detection - Live Simulation E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to live simulation page
    await page.goto('http://localhost:3000/live-simulation');
  });

  test('should load live simulation page', async ({ page }) => {
    // Check page title
    await expect(page.locator('h1')).toContainText('Live Fraud Detection Simulation');

    // Check description
    await expect(page.locator('p')).toContainText('Real-time monitoring of fraud detection');
  });

  test('should display 10 scenario cards', async ({ page }) => {
    // Wait for scenarios to load
    await page.waitForTimeout(1000);

    // Check for scenario cards
    const scenarioCards = page.locator('.glass-panel').filter({ hasText: 'sessions' });
    await expect(scenarioCards).toHaveCount(10);
  });

  test('should display scenario details', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Check first scenario
    await expect(page.locator('text=Bot Detection Challenge')).toBeVisible();
    await expect(page.locator('text=15 sessions')).toBeVisible();

    // Check second scenario
    await expect(page.locator('text=Account Takeover Prevention')).toBeVisible();
    await expect(page.locator('text=18 sessions')).toBeVisible();
  });

  test('should start simulation when clicking scenario', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Click first scenario
    await page.locator('text=Bot Detection Challenge').click();

    // Wait for simulation to start
    await page.waitForTimeout(500);

    // Check simulation header appears
    await expect(page.locator('text=RUNNING').or(page.locator('text=Bot Detection Challenge'))).toBeVisible();

    // Check progress bar exists
    await expect(page.locator('.bg-gradient-to-r')).toBeVisible();
  });

  test('should show live statistics during simulation', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(2500); // Wait for first session

    // Check statistics cards
    await expect(page.locator('text=Ingested')).toBeVisible();
    await expect(page.locator('text=Analyzed')).toBeVisible();
    await expect(page.locator('text=Correct')).toBeVisible();
    await expect(page.locator('text=Accuracy')).toBeVisible();
  });

  test('should display session results stream', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(3000); // Wait for first session result

    // Check for results
    await expect(page.locator('text=Live Results Stream')).toBeVisible();
    await expect(page.locator('text=Session').first()).toBeVisible();
  });

  test('should show verdict emojis and colors', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(3000);

    // Check for verdict indicators (emojis should be present)
    const sessionCards = page.locator('.rounded-xl').filter({ hasText: 'Session' });
    await expect(sessionCards.first()).toBeVisible();
  });

  test('should complete simulation and show summary', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();

    // Wait for completion (15 sessions * 2 seconds = 30 seconds + buffer)
    await page.waitForTimeout(32000);

    // Check completion status
    await expect(page.locator('text=COMPLETED')).toBeVisible();

    // Check verdict distribution
    await expect(page.locator('text=Verdict Distribution')).toBeVisible();

    // Check for "Run Another Scenario" button
    await expect(page.locator('button:has-text("Run Another Scenario")')).toBeVisible();
  });

  test('should allow running another scenario after completion', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start and complete first simulation
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(32000);

    // Click "Run Another Scenario"
    await page.locator('button:has-text("Run Another Scenario")').click();

    // Check we're back to scenario selection
    await expect(page.locator('text=Select a Scenario')).toBeVisible();
    await expect(page.locator('text=Bot Detection Challenge')).toBeVisible();
  });

  test('should show progress bar updates', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();

    // Check initial progress
    let progressText = await page.locator('text=/\\d+ \\/ \\d+ sessions/').first().textContent();
    expect(progressText).toMatch(/0 \/ 15/);

    // Wait and check progress updated
    await page.waitForTimeout(3000);
    progressText = await page.locator('text=/\\d+ \\/ \\d+ sessions/').first().textContent();
    expect(progressText).not.toMatch(/0 \/ 15/);
  });
});

test.describe('KBio Fraud Detection - Static View E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3000/fraud-detection');
  });

  test('should load fraud detection page', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Fraud Detection Simulation');
  });

  test('should display stats cards', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Check for stats cards
    await expect(page.locator('text=Trusted Sessions')).toBeVisible();
    await expect(page.locator('text=Anomalies Detected')).toBeVisible();
    await expect(page.locator('text=High Risk / Bots')).toBeVisible();
  });

  test('should display session grid', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Check for session cards
    const sessionCards = page.locator('.glass-panel.rounded-xl.p-4');
    await expect(sessionCards.first()).toBeVisible();
  });

  test('should open session detail modal on click', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Click first session card
    await page.locator('.glass-panel.rounded-xl.p-4').first().click();

    // Check modal opened
    await expect(page.locator('text=Session Details').or(page.locator('.fixed.inset-0'))).toBeVisible();
  });

  test('should close modal when clicking close button', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Open modal
    await page.locator('.glass-panel.rounded-xl.p-4').first().click();
    await page.waitForTimeout(500);

    // Click close button (×)
    await page.locator('button:has-text("×")').click();

    // Check modal closed
    await expect(page.locator('.fixed.inset-0')).not.toBeVisible();
  });

  test('should show session analysis details in modal', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Open modal
    await page.locator('.glass-panel.rounded-xl.p-4').first().click();
    await page.waitForTimeout(500);

    // Check for analysis sections
    await expect(page.locator('text=Bot Detection').or(page.locator('text=BEHAVIORAL DNA'))).toBeVisible();
  });
});

test.describe('KBio Navigation Tests', () => {
  test('should navigate between pages', async ({ page }) => {
    await page.goto('http://localhost:3000');

    // Check navbar links exist (if authenticated view is accessible)
    const navLinks = page.locator('nav a');
    await expect(navLinks).toHaveCount.greaterThan(0);
  });

  test('should have live simulation link in navbar', async ({ page }) => {
    await page.goto('http://localhost:3000/live-simulation');

    // Check Live Simulation link exists
    await expect(page.locator('text=Live Simulation')).toBeVisible();
  });

  test('should have fraud detection link in navbar', async ({ page }) => {
    await page.goto('http://localhost:3000/fraud-detection');

    // Check Fraud Detection link exists
    await expect(page.locator('text=Fraud Detection')).toBeVisible();
  });
});

test.describe('KBio Performance Tests', () => {
  test('live simulation page should load within 3 seconds', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('http://localhost:3000/live-simulation');
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;

    expect(loadTime).toBeLessThan(3000);
  });

  test('fraud detection page should load within 3 seconds', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('http://localhost:3000/fraud-detection');
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;

    expect(loadTime).toBeLessThan(3000);
  });
});

test.describe('KBio Responsive Design Tests', () => {
  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('http://localhost:3000/live-simulation');

    // Check page still renders
    await expect(page.locator('h1')).toBeVisible();
  });

  test('should be responsive on tablet', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('http://localhost:3000/live-simulation');

    // Check page still renders
    await expect(page.locator('h1')).toBeVisible();
  });

  test('should be responsive on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('http://localhost:3000/live-simulation');

    // Check page still renders
    await expect(page.locator('h1')).toBeVisible();
  });
});
