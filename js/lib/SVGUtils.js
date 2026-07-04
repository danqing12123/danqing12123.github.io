/**
 * SVGUtils.js — SVG 工具函数库
 *
 * 职责：
 * - 快速创建 SVG 元素（circle, rect, path, text, line, image）
 * - GSAP 动画封装（简化常见动画任务）
 * - 坐标计算工具
 *
 * Phase 1 各场景开发时逐步补充具体工具函数
 */

const SVGUtils = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * 获取 #app SVG 根元素
   */
  function svg() {
    return document.getElementById('app');
  }

  /**
   * 创建 SVG 元素
   * @param {string} tag — SVG 标签名
   * @param {Object} attrs — 属性键值对
   * @returns {SVGElement}
   */
  function create(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, value);
    }
    return el;
  }

  /**
   * 创建并挂载到 SVG
   */
  function append(tag, attrs = {}) {
    const el = create(tag, attrs);
    svg().appendChild(el);
    return el;
  }

  // 快捷方法
  function circle(cx, cy, r, attrs = {}) {
    return create('circle', { cx, cy, r, ...attrs });
  }

  function rect(x, y, width, height, attrs = {}) {
    return create('rect', { x, y, width, height, ...attrs });
  }

  function path(d, attrs = {}) {
    return create('path', { d, ...attrs });
  }

  function text(x, y, content, attrs = {}) {
    const el = create('text', { x, y, ...attrs });
    el.textContent = content;
    return el;
  }

  function line(x1, y1, x2, y2, attrs = {}) {
    return create('line', { x1, y1, x2, y2, ...attrs });
  }

  function image(href, x, y, width, height, attrs = {}) {
    var el = create('image', { x, y, width, height, ...attrs });
    // SVG <image> 需要 xlink:href 才能在所有浏览器中可靠渲染
    // 单纯 setAttribute('href') 在 Edge/Chromium 中可能导致第 2+ 个同源 image 不渲染
    el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', href);
    return el;
  }

  /**
   * 创建分组元素
   */
  function group(attrs = {}, children = []) {
    const g = create('g', attrs);
    for (const child of children) {
      if (typeof child === 'string') {
        g.appendChild(create('text', { x: 0, y: 0, 'font-size': 14,
          'fill': '#fff', 'font-family': 'Noto Sans SC' }));
      } else {
        g.appendChild(child);
      }
    }
    return g;
  }

  /**
   * 清除某个 group 的所有子元素
   */
  function clearGroup(groupEl) {
    while (groupEl.firstChild) {
      groupEl.firstChild.remove();
    }
  }

  // 公开 API
  return {
    svg, create, append,
    circle, rect, path, text, line, image, group,
    clearGroup,
    SVG_NS,
  };
})();
