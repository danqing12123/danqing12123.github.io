/**
 * HammerUtils.js — Hammer.js 手势封装
 *
 * 职责：
 * - 快速为 SVG 元素绑定手势（pan/swipe/pinch/press）
 * - 手势事件标准化（统一 touch + mouse）
 * - 常用手势预设（长按环形进度、滑杆拖拽、拖拽拼图）
 *
 * Phase 1 各场景开发时逐步补充
 */

const HammerUtils = (() => {
  /**
   * 为元素创建 Hammer 实例
   * @param {Element} el — DOM/SVG 元素
   * @param {Object} options — Hammer 配置
   * @returns {HammerManager}
   */
  function create(el, options = {}) {
    const defaults = {
      touchAction: 'none',
      recognizers: [],
    };
    return new Hammer.Manager(el, { ...defaults, ...options });
  }

  /**
   * 绑定 pan（拖拽/滑杆）手势
   * @param {Element} el — 元素
   * @param {Function} onPan — pan 回调 (dx, dy, event)
   * @param {Function} onEnd — 结束回调
   */
  function bindPan(el, onPan, onEnd) {
    const mc = create(el);
    const pan = new Hammer.Pan({ direction: Hammer.DIRECTION_ALL, threshold: 5 });
    mc.add(pan);

    mc.on('pan', (ev) => {
      if (onPan) onPan(ev.deltaX, ev.deltaY, ev);
    });

    mc.on('panend', (ev) => {
      if (onEnd) onEnd(ev.deltaX, ev.deltaY, ev);
    });

    return mc;
  }

  /**
   * 绑定 press（长按）手势
   * @param {Element} el
   * @param {number} duration — 长按时长（ms），默认 3000
   * @param {Function} onProgress — 进度回调 (percent: 0-100)
   * @param {Function} onComplete — 完成回调
   */
  function bindPress(el, duration = 3000, onProgress, onComplete) {
    const mc = create(el);
    const press = new Hammer.Press({ time: duration });
    mc.add(press);

    mc.on('press', (ev) => {
      if (onComplete) onComplete(ev);
    });

    // 使用 pressup 监听进度（Hammer 原生不支持进度，需要额外实现）
    // 这里预留接口，Phase 2 SCENE_B2 长按忍耐时实现环形进度条

    return mc;
  }

  /**
   * 绑定 swipe（滑动）
   * @param {Element} el
   * @param {Function} onSwipe — 回调 (direction, velocity, event)
   */
  function bindSwipe(el, onSwipe) {
    const mc = create(el);
    const swipe = new Hammer.Swipe({ direction: Hammer.DIRECTION_HORIZONTAL, velocity: 0.3 });
    mc.add(swipe);

    mc.on('swipe', (ev) => {
      if (onSwipe) onSwipe(ev.offsetDirection, ev.velocity, ev);
    });

    return mc;
  }

  /**
   * 销毁 Hammer 实例
   */
  function destroy(mc) {
    if (mc && mc.destroy) mc.destroy();
  }

  return { create, bindPan, bindPress, bindSwipe, destroy };
})();
