/**
 * SceneManager.js — 场景路由与生命周期管理
 *
 * 职责：
 * 1. 注册场景：register(sceneId, { enter, exit })
 * 2. 路由切换：goToScene(sceneId) → 转场 → 新场景 enter
 * 3. 转场 overlay：黑屏淡入淡出（调用 transitions.js）
 * 4. 场景生命周期：enter() 时挂载 SVG 子元素，exit() 时清理
 */

const SceneManager = (() => {
  // 已注册的场景
  const scenes = {};
  // 当前场景 ID
  let currentSceneId = null;
  // 转场锁：防止连续快速切换
  let inTransition = false;

  /**
   * 注册场景
   * @param {string} sceneId — 场景 ID，如 "A1"
   * @param {Object} handlers — { enter: Function, exit: Function }
   */
  function register(sceneId, handlers) {
    if (!handlers || typeof handlers.enter !== 'function') {
      console.error(`[SceneManager] register("${sceneId}") 失败：缺少 enter() 函数`);
      return;
    }
    scenes[sceneId] = {
      enter: handlers.enter,
      exit: handlers.exit || (() => { /* 默认空 exit */ }),
    };
    console.log(`[SceneManager] 已注册场景: ${sceneId}`);
  }

  /**
   * 跳转到指定场景
   * @param {string} sceneId — 目标场景 ID
   * @param {Object} data — 传递给目标场景的数据（可选）
   * @returns {Promise<void>}
   */
  async function goToScene(sceneId, data) {
    // 防止连续快速切换
    if (inTransition) {
      console.warn(`[SceneManager] 转场进行中，忽略 goToScene("${sceneId}")`);
      return;
    }

    const target = scenes[sceneId];
    if (!target) {
      console.error(`[SceneManager] 场景 "${sceneId}" 未注册！`);
      return;
    }

    inTransition = true;

    try {
      // 1. 转出当前场景
      if (currentSceneId && scenes[currentSceneId]) {
        console.log(`[SceneManager] 退出场景: ${currentSceneId}`);
        await scenes[currentSceneId].exit();
      }

      // 2. 黑屏淡入（使用 transitions.js 如果可用）
      if (typeof transitions !== 'undefined' && transitions.fadeToBlack) {
        await transitions.fadeToBlack(0.5);
      } else {
        await sleep(500);
      }

      // 3. 清理上一个场景的 SVG 内容（保留背景 rect）
      clearSceneContent();

      // 4. 释放转场锁（在 enter 之前），允许 enter() 内部发起新的转场
      //    例如 A3 从子场景返回时 visitOrder 满 3 自动跳 B1
      inTransition = false;

      // 5. 进入新场景
      currentSceneId = sceneId;
      console.log(`[SceneManager] 进入场景: ${sceneId}`, data || '');
      await target.enter(data);

      // 6. 黑屏淡出（如果 enter 内部没有跳转的话）
      if (currentSceneId === sceneId) {
        if (typeof transitions !== 'undefined' && transitions.fadeFromBlack) {
          await transitions.fadeFromBlack(0.3);
        }
      }

      console.log(`[SceneManager] 场景切换完成: ${sceneId}`);
    } catch (err) {
      console.error(`[SceneManager] 场景切换出错:`, err);
      // 保底：在页面上显示错误提示，不让用户面对空白屏幕
      showErrorFallback(sceneId, err.message || String(err));
    } finally {
      inTransition = false;
    }
  }

  /**
   * 清理当前场景的全部 SVG 子元素（保留背景 rect）
   */
  function clearSceneContent() {
    const svg = document.getElementById('app');
    if (!svg) return;
    const children = Array.from(svg.children);
    for (const child of children) {
      const tag = child.tagName.toLowerCase();
      // 保留背景矩形
      if (tag === 'rect' && child.getAttribute('width') === '1920') continue;
      child.remove();
    }
  }

  /**
   * 获取当前场景 ID
   */
  function getCurrentScene() {
    return currentSceneId;
  }

  /**
   * 获取所有已注册场景列表
   */
  function getRegisteredScenes() {
    return Object.keys(scenes);
  }

  /**
   * Promise 版 sleep
   */
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 场景切换失败保底：在 #app 内插入错误提示文案
   */
  function showErrorFallback(sceneId, errMsg) {
    const app = document.getElementById('app');
    if (!app) return;

    // 如果是 SVG，插入文本元素
    if (app.tagName.toLowerCase() === 'svg') {
      try {
        const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bg.setAttribute('width', '1920');
        bg.setAttribute('height', '1080');
        bg.setAttribute('fill', '#0d1018');
        app.appendChild(bg);

        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', '960');
        text.setAttribute('y', '540');
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('fill', '#c87060');
        text.setAttribute('font-family', 'Georgia, serif');
        text.setAttribute('font-size', '22');
        text.textContent = '场景加载失败，请刷新页面重试';
        app.appendChild(text);

        const sub = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        sub.setAttribute('x', '960');
        sub.setAttribute('y', '580');
        sub.setAttribute('text-anchor', 'middle');
        sub.setAttribute('fill', '#7a7060');
        sub.setAttribute('font-size', '13');
        sub.textContent = '场景：' + sceneId;
        app.appendChild(sub);
      } catch (e) {
        console.error('[SceneManager] 无法插入保底提示:', e);
      }
    } else {
      // HTML 元素
      app.innerHTML = '';
      app.style.cssText = 'display:flex;align-items:center;justify-content:center;background:#0d1018;';
      const msg = document.createElement('div');
      msg.style.cssText = 'text-align:center;color:#c87060;font-family:Georgia,serif;';
      msg.innerHTML =
        '<div style="font-size:22px;margin-bottom:10px;">场景加载失败，请刷新页面重试</div>' +
        '<div style="font-size:13px;color:#7a7060;">场景：' + sceneId + '</div>';
      app.appendChild(msg);
    }
  }

  /**
   * 初始化：检查环境
   */
  function init() {
    const svg = document.getElementById('app');
    if (!svg) {
      console.error('[SceneManager] 初始化失败：找不到 #app SVG 元素');
      return false;
    }
    console.log('[SceneManager] 初始化完成，已就绪');
    console.log('[SceneManager] GSAP:', typeof gsap !== 'undefined' ? '✓' : '✗');
    console.log('[SceneManager] Howler:', typeof Howler !== 'undefined' ? '✓' : '✗');
    console.log('[SceneManager] Hammer:', typeof Hammer !== 'undefined' ? '✓' : '✗');
    return true;
  }

  // 公开 API
  return { init, register, goToScene, getCurrentScene, getRegisteredScenes };
})();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  SceneManager.init();
});
