/**
 * main.js — 项目入口
 *
 * 职责：
 * 1. 等待 DOM 就绪
 * 2. 初始化 SceneManager + State + audioManager
 * 3. 注册所有场景
 * 4. 启动第一个场景
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    console.log('══════════════════════════════════');
    console.log('  🎯 《最后的赌注》');
    console.log('  the-last-bet v0.1.0');
    console.log('  技术栈: SVG + GSAP + Howler.js + Hammer.js');
    console.log('══════════════════════════════════');

    // 1. 环境检查
    const checks = {
      GSAP: typeof gsap !== 'undefined',
      Howler: typeof Howler !== 'undefined',
      Hammer: typeof Hammer !== 'undefined',
      SceneManager: typeof SceneManager !== 'undefined',
      State: typeof State !== 'undefined',
      transitions: typeof transitions !== 'undefined',
      audioManager: typeof audioManager !== 'undefined',
    };

    console.log('环境检查:', checks);

    const missing = Object.entries(checks)
      .filter(([, ok]) => !ok)
      .map(([name]) => name);

    if (missing.length > 0) {
      console.error('❌ 缺少依赖:', missing.join(', '));
      return;
    }

    console.log('✅ 全部依赖就绪');

    // 2. 预加载音频（异步，不阻塞）
    audioManager.loadAll();

    // 3. 已注册场景（由各场景文件的 IIFE 自动注册）
    const sceneIds = SceneManager.getRegisteredScenes();
    console.log('[main] 已注册场景:', sceneIds.join(', '));

    // 4. URL 参数 ?reset — 强制清除 localStorage 状态
    if (window.location.search.includes('reset')) {
      console.log('[main] ?reset 参数检测到，清除 localStorage');
      State.resetState();
    }

    // 5. 读取 URL ?scene= 参数（测试用）
    var urlParams = new URLSearchParams(window.location.search);
    var startScene = urlParams.get('scene') || 'A1';

    // 6. 启动指定场景
    if (sceneIds.includes(startScene)) {
      console.log('[main] 启动场景:', startScene);
      SceneManager.goToScene(startScene);
    } else {
      console.error('[main] 场景 "' + startScene + '" 未注册，已注册:', sceneIds.join(', '));
      // fallback to A1
      if (sceneIds.includes('A1')) {
        SceneManager.goToScene('A1');
      }
    }
  });
})();
