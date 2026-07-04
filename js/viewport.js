/**
 * viewport.js — 移动端视口适配
 *
 * 策略：动态调整 SVG viewBox，让内容始终填满屏幕。
 * 桌面端（宽高比 >= 16:9）：保持 1920×1080
 * 移动端（宽高比 < 16:9）：viewBox 高度按比例扩展，保持宽度 1920
 */

(function () {
  'use strict';

  function adaptViewBox() {
    var svg = document.getElementById('app');
    if (!svg) return;

    var w = window.innerWidth;
    var h = window.innerHeight;
    var ratio = w / h;
    var DESKTOP_RATIO = 1920 / 1080; // 16:9 ≈ 1.778

    if (ratio >= DESKTOP_RATIO) {
      // 桌面端 / 宽屏：保持原始 viewBox
      svg.setAttribute('viewBox', '0 0 1920 1080');
    } else {
      // 移动端 / 竖屏：扩展 viewBox 高度以填满屏幕
      var newH = Math.round(1920 / ratio);
      svg.setAttribute('viewBox', '0 0 1920 ' + newH);
    }

    // 始终保持 meet，让内容等比缩放并居中
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    console.log('[viewport] 适配: ' + w + '×' + h +
      ' (ratio=' + ratio.toFixed(2) + ') → viewBox=' + svg.getAttribute('viewBox'));
  }

  // 初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', adaptViewBox);
  } else {
    adaptViewBox();
  }

  // 监听 resize（横竖屏切换）
  window.addEventListener('resize', function () {
    // debounce
    clearTimeout(window._viewportResizeTimer);
    window._viewportResizeTimer = setTimeout(adaptViewBox, 200);
  });

  // 监听 orientationchange（移动端）
  window.addEventListener('orientationchange', function () {
    setTimeout(adaptViewBox, 300);
  });
})();
