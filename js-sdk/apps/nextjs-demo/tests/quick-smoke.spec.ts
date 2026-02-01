import { test, expect } from '@playwright/test';

test.describe('KBio Fraud Detection - Quick Smoke Tests', () => {

  test('Live Simulation Page - Loads and displays scenarios', async ({ page }) => {
    console.log('Testing: Live Simulation Page Load...');

    await page.goto('/live-simulation');

    // Check page loads
    await expect(page.locator('h1')).toContainText('Live Fraud Detection Simulation', { timeout: 10000 });

    // Check description
    await expect(page.locator('p').first()).toContainText('Real-time monitoring');

    // Wait for scenarios to load
    await page.waitForTimeout(2000);

    // Check scenario cards are displayed
    const scenarioCards = await page.locator('.glass-panel').count();
    expect(scenarioCards).toBeGreaterThan(5); // At least some cards

    // Check specific scenarios
    await expect(page.locator('text=Bot Detection Challenge')).toBeVisible();
    await expect(page.locator('text=Account Takeover Prevention')).toBeVisible();
    await expect(page.locator('text=Payment Fraud Detection')).toBeVisible();

    console.log('✓ Live Simulation Page loads correctly');
  });

  test('Live Simulation - Start simulation and verify it runs', async ({ page }) => {
    console.log('Testing: Start Simulation...');

    await page.goto('/live-simulation');
    await page.waitForTimeout(2000);

    // Click first scenario
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(1000);

    // Check simulation started
    await expect(page.locator('text=RUNNING').or(page.locator('text=Bot Detection Challenge'))).toBeVisible();

    // Check progress bar
    await expect(page.locator('.bg-gradient-to-r')).toBeVisible();

    // Check statistics cards appear
    await expect(page.locator('text=Ingested')).toBeVisible();
    await expect(page.locator('text=Analyzed')).toBeVisible();
    await expect(page.locator('text=Accuracy')).toBeVisible();

    // Wait for first session result
    await page.waitForTimeout(3000);

    // Check results stream
    await expect(page.locator('text=Live Results Stream')).toBeVisible();

    // Check that statistics are updating (not zero)
    const ingestedText = await page.locator('text=Ingested').locator('..').locator('.text-3xl').textContent();
    expect(ingestedText).not.toBe('0');

    console.log('✓ Simulation starts and runs correctly');
  });

  test('Fraud Detection Page - Loads and displays sessions', async ({ page }) => {
    console.log('Testing: Fraud Detection Page Load...');

    await page.goto('/fraud-detection');

    // Check page loads
    await expect(page.locator('h1')).toContainText('Fraud Detection Simulation', { timeout: 10000 });

    // Wait for data to load
    await page.waitForTimeout(2000);

    // Check stats cards
    await expect(page.locator('text=Trusted Sessions')).toBeVisible();
    await expect(page.locator('text=Anomalies Detected')).toBeVisible();
    await expect(page.locator('text=High Risk').first()).toBeVisible();

    // Check session grid
    const sessionCards = await page.locator('.glass-panel.rounded-xl.p-4.cursor-pointer').count();
    expect(sessionCards).toBeGreaterThan(5); // At least some sessions

    console.log('✓ Fraud Detection Page loads correctly');
  });

  test('Fraud Detection - Session modal opens and closes', async ({ page }) => {
    console.log('Testing: Session Modal...');

    await page.goto('/fraud-detection');
    await page.waitForTimeout(2000);

    // Click first session card
    await page.locator('.glass-panel.rounded-xl.p-4.cursor-pointer').first().click();
    await page.waitForTimeout(500);

    // Check modal opened
    await expect(page.locator('.fixed.inset-0')).toBeVisible();

    // Check modal content
    const modalContent = page.locator('.glass-panel.rounded-2xl.max-w-4xl');
    await expect(modalContent).toBeVisible();

    // Click close button
    await page.locator('button:has-text("×")').click();
    await page.waitForTimeout(500);

    // Check modal closed
    await expect(page.locator('.fixed.inset-0')).not.toBeVisible();

    console.log('✓ Session modal works correctly');
  });

  test('Navigation - Links work correctly', async ({ page }) => {
    console.log('Testing: Navigation...');

    // Start at live simulation
    await page.goto('/live-simulation');
    await expect(page.locator('h1')).toContainText('Live Fraud Detection Simulation');

    // Navigate to fraud detection (if link exists in navbar)
    const fraudDetectionLink = page.locator('a[href="/fraud-detection"]');
    if (await fraudDetectionLink.count() > 0) {
      await fraudDetectionLink.click();
      await expect(page.locator('h1')).toContainText('Fraud Detection Simulation');
    }

    console.log('✓ Navigation works correctly');
  });

  test('Responsive Design - Mobile viewport', async ({ page }) => {
    console.log('Testing: Mobile Responsive Design...');

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/live-simulation');

    // Check page renders
    await expect(page.locator('h1')).toBeVisible();

    // Check scenarios are visible (might be stacked)
    await page.waitForTimeout(2000);
    await expect(page.locator('text=Bot Detection Challenge')).toBeVisible();

    console.log('✓ Mobile responsive design works');
  });

  test('Responsive Design - Tablet viewport', async ({ page }) => {
    console.log('Testing: Tablet Responsive Design...');

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/fraud-detection');

    // Check page renders
    await expect(page.locator('h1')).toBeVisible();

    // Check session cards visible
    await page.waitForTimeout(2000);
    const cards = await page.locator('.glass-panel').count();
    expect(cards).toBeGreaterThan(0);

    console.log('✓ Tablet responsive design works');
  });

  test('Performance - Page load time', async ({ page }) => {
    console.log('Testing: Performance...');

    const startTime = Date.now();
    await page.goto('/live-simulation');
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;

    console.log(`Page load time: ${loadTime}ms`);
    expect(loadTime).toBeLessThan(5000); // 5 second threshold

    console.log('✓ Performance is acceptable');
  });

  test('Visual Elements - Verdict colors and emojis', async ({ page }) => {
    console.log('Testing: Visual Elements...');

    await page.goto('/fraud-detection');
    await page.waitForTimeout(2000);

    // Check for colored elements (green, yellow, red borders/backgrounds)
    const greenElements = await page.locator('.bg-green-500, .border-green-500, .text-green-400').count();
    const yellowElements = await page.locator('.bg-yellow-500, .border-yellow-500, .text-yellow-400').count();
    const redElements = await page.locator('.bg-red-500, .border-red-500, .text-red-400').count();

    // At least some colored elements should exist
    expect(greenElements + yellowElements + redElements).toBeGreaterThan(0);

    console.log('✓ Visual elements render correctly');
  });

  test('Simulation Progress - Verify session counting', async ({ page }) => {
    console.log('Testing: Simulation Progress...');

    await page.goto('/live-simulation');
    await page.waitForTimeout(2000);

    // Start simulation
    await page.locator('text=Bot Detection Challenge').click();
    await page.waitForTimeout(1000);

    // Get initial count
    const initialProgress = await page.locator('text=/\\d+ \\/ \\d+ sessions/').first().textContent();
    console.log(`Initial progress: ${initialProgress}`);

    // Wait for progress
    await page.waitForTimeout(5000);

    // Get updated count
    const updatedProgress = await page.locator('text=/\\d+ \\/ \\d+ sessions/').first().textContent();
    console.log(`Updated progress: ${updatedProgress}`);

    // Progress should have changed
    expect(updatedProgress).not.toBe(initialProgress);

    console.log('✓ Simulation progress updates correctly');
  });
});
