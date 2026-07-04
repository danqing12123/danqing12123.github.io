const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await page.goto('http://127.0.0.1:8765/?scene=D2', { waitUntil: 'domcontentloaded', timeout: 15000 });
  // 等待倒水动画完成 + 输入框出现
  await page.waitForTimeout(12000);
  await page.screenshot({ path: 'D:/桌面/桌面小助手/最近的作业/交互动效/the-last-bet/screenshots/d2_after_water.png', fullPage: false });
  console.log('screenshot saved');
  await browser.close();
})();
