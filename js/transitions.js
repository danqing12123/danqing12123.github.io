/**
 * transitions.js — 场景转场动画
 *
 * 职责：
 * 1. fadeToBlack(duration)  — 黑屏 overlay 淡入
 * 2. fadeFromBlack(duration) — 黑屏 overlay 淡出
 * 3. 使用 GSAP 动画，返回 Promise 用于 await
 *
 * 依赖：GSAP（已在 index.html CDN 引入）
 */

const transitions = (() => {
  let overlay = null;

  /**
   * 获取或创建黑屏 overlay（SVG rect，全屏黑色）
   */
  function getOverlay() {
    if (overlay) return overlay;

    const svg = document.getElementById('app');
    if (!svg) {
      console.error('[transitions] 找不到 #app SVG');
      return null;
    }

    overlay = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    overlay.setAttribute('id', 'transition-overlay');
    overlay.setAttribute('x', '0');
    overlay.setAttribute('y', '0');
    overlay.setAttribute('width', '1920');
    overlay.setAttribute('height', '1080');
    overlay.setAttribute('fill', '#000000');
    overlay.setAttribute('opacity', '0');
    overlay.setAttribute('pointer-events', 'none'); // 不阻挡交互
    svg.appendChild(overlay);

    return overlay;
  }

  /**
   * 黑屏淡入（显示黑屏）
   * @param {number} duration — 持续时间（秒），默认 0.5
   * @returns {Promise<void>}
   */
  function fadeToBlack(duration = 0.5) {
    return new Promise((resolve) => {
      const el = getOverlay();
      if (!el) { resolve(); return; }

      if (typeof gsap !== 'undefined') {
        gsap.to(el, {
          opacity: 1,
          duration,
          ease: 'power2.inOut',
          onComplete: resolve,
        });
      } else {
        // 降级：直接设置
        el.setAttribute('opacity', '1');
        setTimeout(resolve, duration * 1000);
      }
    });
  }

  /**
   * 黑屏淡出（隐藏黑屏）
   * @param {number} duration — 持续时间（秒），默认 0.3
   * @returns {Promise<void>}
   */
  function fadeFromBlack(duration = 0.3) {
    return new Promise((resolve) => {
      const el = getOverlay();
      if (!el) { resolve(); return; }

      if (typeof gsap !== 'undefined') {
        gsap.to(el, {
          opacity: 0,
          duration,
          ease: 'power2.out',
          onComplete: resolve,
        });
      } else {
        el.setAttribute('opacity', '0');
        setTimeout(resolve, duration * 1000);
      }
    });
  }

  /**
   * 闪白转场（用于关键节点：手术开始、决定确认等）
   * @param {number} duration — 持续时间（秒）
   */
  function flashWhite(duration = 0.15) {
    return new Promise((resolve) => {
      const el = getOverlay();
      if (!el) { resolve(); return; }

      el.setAttribute('fill', '#ffffff');

      if (typeof gsap !== 'undefined') {
        gsap.fromTo(el,
          { opacity: 0 },
          {
            opacity: 1,
            duration,
            ease: 'power2.in',
            onComplete: () => {
              gsap.to(el, {
                opacity: 0,
                duration,
                ease: 'power2.out',
                onComplete: () => {
                  el.setAttribute('fill', '#000000');
                  resolve();
                },
              });
            },
          }
        );
      } else {
        el.setAttribute('opacity', '1');
        setTimeout(() => {
          el.setAttribute('opacity', '0');
          el.setAttribute('fill', '#000000');
          resolve();
        }, duration * 2 * 1000);
      }
    });
  }

  /**
   * 清理 overlay（场景退出时调用）
   */
  function cleanup() {
    if (overlay) {
      overlay.remove();
      overlay = null;
    }
  }

  return { fadeToBlack, fadeFromBlack, flashWhite, cleanup };
})();
