// -*- coding: utf-8 -*-
/**
 * SCENE_C1.js — 第一次"动"（假胜利）
 *
 * 子任务：
 *  3.1.1 长按进度环（SVG circle stroke-dashoffset）
 *  3.1.2 成功判定（概率机制：首次30%，每失败+15%，第5次=90%）
 *  3.1.3 林辰眼眶红动画（SVG eyes GSAP fill）
 *  3.1.4 用户输入第一句话（HTML input 覆盖在 SVG 上）
 *  3.1.5 失败3次后难度降低（信号增益调高，成功概率+20%）
 *  3.1.6 转场 SCENE_C2（字幕"第1次，距离他能自己吃饭，还有83天"）
 */
(function () {
  'use strict';

  // ── 常量 ────────────────────────────────────────────────────────────────
  const W = 1920, H = 1080;
  const PROGRESS_SPEED = 2;      // %/frame，比手术忍耐快
  const BASE_SUCCESS_CHANCE = 0.30;
  const CHANCE_INCREMENT = 0.15;
  const MAX_ATTEMPTS_FOR_GUARANTEE = 5;
  const FAIL_COUNT_FOR_EASING = 3;
  const EASING_BONUS = 0.20;

  // ── 场景内部状态 ──────────────────────────────────────────────────────
  let svg = null;
  let cleaned = false;
  let pressing = false;
  let progress = 0;          // 0-100
  let failCount = 0;
  let attempts = 0;
  let difficultyReduced = false;
  let successDone = false;
  let progressInterval = null;

  // SVG 元素引用
  let progressArc = null;
  let progressText = null;
  let handGroup = null;
  let fingerPath = null;
  let leftEye = null, rightEye = null;
  let doctorText = null;
  let hintText = null;
  let inputOverlay = null;
  let titleText = null;

  // ── 辅助：创建 SVG 元素 ───────────────────────────────────────────────
  function _svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  // ── 概率计算 ──────────────────────────────────────────────────────────
  function _getSuccessChance() {
    let chance = BASE_SUCCESS_CHANCE + (failCount * CHANCE_INCREMENT);
    if (difficultyReduced) chance += EASING_BONUS;
    if (attempts >= MAX_ATTEMPTS_FOR_GUARANTEE - 1) chance = 0.90;
    return Math.min(1, chance);
  }

  // ── 进度环更新 ────────────────────────────────────────────────────────
  function _updateProgress() {
    if (!progressArc || !progressText) return;
    const circ = 2 * Math.PI * 140;
    const offset = circ * (1 - progress / 100);
    progressArc.setAttribute('stroke-dashoffset', offset);
    progressText.textContent = `${Math.round(progress)}%`;

    // 颜色：绿→黄→金
    if (progress < 40) {
      progressArc.setAttribute('stroke', '#5a8a5a');
    } else if (progress < 70) {
      progressArc.setAttribute('stroke', '#c8b84a');
    } else {
      progressArc.setAttribute('stroke', '#e8d060');
    }
  }

  // ── 开始长按 ──────────────────────────────────────────────────────────
  function _startPress(e) {
    if (cleaned || successDone) return;
    e.preventDefault();
    pressing = true;
    progress = 0;
    _updateProgress();

    if (hintText) hintText.textContent = '集中注意力，想"动右手食指"...';

    progressInterval = setInterval(() => {
      if (!pressing || cleaned || successDone) return;
      progress += PROGRESS_SPEED;
      if (progress >= 100) {
        progress = 100;
        _updateProgress();
        _releaseAttempt();
      }
      _updateProgress();
    }, 16); // ~60fps
  }

  // ── 松手释放 ──────────────────────────────────────────────────────────
  function _releaseAttempt() {
    clearInterval(progressInterval);
    if (!pressing || cleaned || successDone) return;
    pressing = false;

    attempts++;
    State.set('C1_attempts', attempts);

    const chance = _getSuccessChance();
    const roll = Math.random();

    console.log(`[SCENE_C1] 第${attempts}次尝试，进度${Math.round(progress)}%，成功率${Math.round(chance*100)}%，随机值${Math.round(roll*100)}%`);

    if (roll < chance) {
      _onSuccess();
    } else {
      _onFail();
    }
  }

  // ── 成功 ──────────────────────────────────────────────────────────────
  function _onSuccess() {
    successDone = true;
    progress = 100;
    _updateProgress();

    if (progressArc) {
      gsap.to(progressArc, { attr: { stroke: '#44ee88' }, duration: 0.5 });
    }
    if (progressText) progressText.textContent = '✓';

    if (doctorText) {
      doctorText.textContent = '医生："动了！他动了！"';
      gsap.fromTo(doctorText, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });
    }

    // 3.1.3 机械手指弯曲
    if (fingerPath) {
      gsap.to(fingerPath, {
        attr: { d: 'M 960,480 Q 970,440 980,420 Q 990,400 985,390' },
        duration: 1.5,
        ease: 'power2.out',
        delay: 0.5,
      });
    }

    // 3.1.3 眼眶红
    if (leftEye && rightEye) {
      gsap.to(leftEye, { attr: { fill: '#e8a87a' }, duration: 2, delay: 1 });
      gsap.to(rightEye, { attr: { fill: '#e8a87a' }, duration: 2, delay: 1 });
    }

    // 3.1.4 弹出输入框（2.5秒后）
    setTimeout(() => {
      if (cleaned) return;
      _showInputOverlay();
    }, 2500);
  }

  // ── 失败 ──────────────────────────────────────────────────────────────
  function _onFail() {
    failCount++;
    progress = 0;
    _updateProgress();

    if (progressArc) {
      gsap.fromTo(progressArc, { attr: { stroke: '#e84444' } }, { attr: { stroke: '#5a8a5a' }, duration: 0.8 });
    }

    // 3.1.5 失败3次后降难度
    if (failCount >= FAIL_COUNT_FOR_EASING && !difficultyReduced) {
      difficultyReduced = true;
      if (doctorText) {
        doctorText.textContent = '医生："别急，信号还在调试，需要适应。"';
        gsap.fromTo(doctorText, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });
      }
      if (hintText) {
        hintText.textContent = '信号增益已调高，再试一次';
      }
    } else if (failCount < FAIL_COUNT_FOR_EASING) {
      if (doctorText) {
        doctorText.textContent = '医生："别急，再试试。"';
        gsap.fromTo(doctorText, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });
      }
      if (hintText) {
        hintText.textContent = `第${failCount}次失败，长按屏幕再试`;
      }
    }
  }

  // ── 输入框覆盖层 ──────────────────────────────────────────────────────
  function _showInputOverlay() {
    if (hintText) hintText.textContent = '';
    if (doctorText) doctorText.textContent = '';

    // 创建 HTML 覆盖层
    inputOverlay = document.createElement('div');
    inputOverlay.id = 'c1-input-overlay';
    inputOverlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; z-index: 100;
      background: rgba(0,0,0,0.7);
      font-family: 'Noto Sans SC', Georgia, serif;
    `;

    const label = document.createElement('div');
    label.textContent = '林辰想说什么？';
    label.style.cssText = 'color:#c8b89a;font-size:24px;margin-bottom:16px;';

    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'c1-input';
    input.maxLength = 30;
    input.placeholder = '输入他想说的第一句话...';
    input.style.cssText = `
      width: 400px; padding: 12px 16px; font-size: 18px;
      background: #1a1a2a; color: #e8e0d0; border: 1px solid #5a5040;
      border-radius: 6px; outline: none; text-align: center;
      font-family: 'Noto Sans SC', Georgia, serif;
    `;

    const btn = document.createElement('button');
    btn.textContent = '确认';
    btn.style.cssText = `
      margin-top: 16px; padding: 10px 32px; font-size: 18px;
      background: #3a5a3a; color: #e8e0d0; border: none;
      border-radius: 6px; cursor: pointer;
      font-family: 'Noto Sans SC', Georgia, serif;
    `;
    btn.addEventListener('click', () => _submitWords(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') _submitWords(input.value);
    });

    inputOverlay.appendChild(label);
    inputOverlay.appendChild(input);
    inputOverlay.appendChild(btn);
    document.body.appendChild(inputOverlay);

    setTimeout(() => input.focus(), 100);
  }

  function _submitWords(words) {
    const trimmed = words.trim();
    if (!trimmed) return;

    State.set('firstSuccessWords', trimmed);
    console.log(`[SCENE_C1] 第一句话: "${trimmed}"`);

    // 移除覆盖层
    if (inputOverlay) {
      inputOverlay.remove();
      inputOverlay = null;
    }

    // 显示字幕 + 转场
    _showEndingSubtitle();
  }

  // ── 结尾字幕 ──────────────────────────────────────────────────────────
  function _showEndingSubtitle() {
    const subtitle = _svgEl('text', {
      x: 960, y: 540,
      fill: '#c8b89a', 'font-size': 28,
      'text-anchor': 'middle',
      opacity: 0,
    });
    subtitle.textContent = '第1次，距离他能自己吃饭，还有83天。';
    svg.appendChild(subtitle);

    gsap.to(subtitle, { attr: { opacity: 1 }, duration: 1.5 });
    gsap.to(subtitle, { attr: { opacity: 0 }, duration: 1.5, delay: 3 });

    // 4.5秒后转场 C2
    setTimeout(() => {
      if (!cleaned && typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('C2');
      }
    }, 4500);
  }

  // ── 场景进入 ──────────────────────────────────────────────────────────
  function enter() {
    cleaned = false;
    pressing = false;
    progress = 0;
    failCount = 0;
    attempts = 0;
    difficultyReduced = false;
    successDone = false;

    svg = document.getElementById('app');
    if (!svg) { console.error('[SCENE_C1] 找不到 #app SVG'); return; }
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    // ★ 背景图
    (function(){
      var bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_10.png');
      bgImg.setAttribute('x', '0');
      bgImg.setAttribute('y', '0');
      bgImg.setAttribute('width', '1920');
      bgImg.setAttribute('height', '1080');
      bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.appendChild(bgImg);
    })();


    // ── 背景（深色rect已移除，背景图在上方）

    // ── 场景标题 ──
    titleText = _svgEl('text', {
      x: 100, y: 80,
      fill: '#6878a8', 'font-size': 28,
      'font-style': 'italic',
    });
    titleText.textContent = '术后第7天 — 康复室';
    svg.appendChild(titleText);

    // ── 文字提示 ──
    const intro = _svgEl('text', {
      x: 960, y: 130,
      fill: 'rgba(200,216,232,0.8)', 'font-size': 22,
      'text-anchor': 'middle',
    });
    intro.textContent = '手术完第7天，电极已经稳定。现在试试能不能用"想"来动手指。集中注意力想"动右手食指"。';
    svg.appendChild(intro);

    // ── 机械手 SVG（简化：手掌 + 食指） ──
    handGroup = _svgEl('g', { id: 'c1-hand' });

    // 手掌（椭圆）
    const palm = _svgEl('ellipse', {
      cx: 960, cy: 520, rx: 60, ry: 80,
      fill: 'none', stroke: '#8898b8', 'stroke-width': 3,
    });
    handGroup.appendChild(palm);

    // 食指（path）
    fingerPath = _svgEl('path', {
      id: 'c1-finger',
      d: 'M 960,480 Q 960,440 960,420 Q 960,400 960,390',
      fill: 'none', stroke: '#a0b8e8', 'stroke-width': 6,
      'stroke-linecap': 'round',
    });
    handGroup.appendChild(fingerPath);

    // 指尖（circle）
    const fingertip = _svgEl('circle', {
      cx: 960, cy: 390, r: 8,
      fill: '#c8d8f8',
    });
    handGroup.appendChild(fingertip);

    svg.appendChild(handGroup);

    // ── 林辰的眼睛（SVG circles） ──
    leftEye = _svgEl('circle', {
      id: 'c1-left-eye',
      cx: 880, cy: 300, r: 16,
      fill: '#1a2a4a', stroke: '#3a4a6a', 'stroke-width': 2,
    });
    rightEye = _svgEl('circle', {
      id: 'c1-right-eye',
      cx: 1040, cy: 300, r: 16,
      fill: '#1a2a4a', stroke: '#3a4a6a', 'stroke-width': 2,
    });
    // 瞳孔
    const leftPupil = _svgEl('circle', { cx: 880, cy: 300, r: 6, fill: '#0a0a1a' });
    const rightPupil = _svgEl('circle', { cx: 1040, cy: 300, r: 6, fill: '#0a0a1a' });
    svg.appendChild(leftEye); svg.appendChild(leftPupil);
    svg.appendChild(rightEye); svg.appendChild(rightPupil);

    // ── 进度环（Canvas 大圆，位于机械手下方） ──
    const ringGroup = _svgEl('g', { id: 'c1-progress-group' });
    const ringBg = _svgEl('circle', {
      cx: 960, cy: 700, r: 140,
      fill: 'none', stroke: '#1a2a3a', 'stroke-width': 20,
    });
    const circ = 2 * Math.PI * 140;
    progressArc = _svgEl('circle', {
      id: 'c1-progress-arc',
      cx: 960, cy: 700, r: 140,
      fill: 'none', stroke: '#5a8a5a', 'stroke-width': 20,
      'stroke-dasharray': circ,
      'stroke-dashoffset': circ,
      'stroke-linecap': 'round',
      transform: 'rotate(-90 960 700)',
    });
    progressText = _svgEl('text', {
      id: 'c1-progress-text',
      x: 960, y: 708,
      fill: '#c8d8e8', 'font-size': 32,
      'text-anchor': 'middle',
    });
    progressText.textContent = '0%';
    ringGroup.appendChild(ringBg);
    ringGroup.appendChild(progressArc);
    ringGroup.appendChild(progressText);
    svg.appendChild(ringGroup);

    // ── 医生画外音 ──
    doctorText = _svgEl('text', {
      id: 'c1-doctor-text',
      x: 960, y: 880,
      fill: '#c8d8e8', 'font-size': 26,
      'text-anchor': 'middle',
      'font-style': 'italic',
      opacity: 0,
    });
    svg.appendChild(doctorText);

    // ── 操作提示 ──
    hintText = _svgEl('text', {
      id: 'c1-hint',
      x: 960, y: 940,
      fill: '#f5f5e0', 'font-size': 22,
      'text-anchor': 'middle',
    });
    hintText.textContent = '长按屏幕释放意念';
    svg.appendChild(hintText);

    // ── 事件绑定 ──
    svg.addEventListener('mousedown', _startPress);
    svg.addEventListener('mouseup', () => { if (pressing) _releaseAttempt(); });
    svg.addEventListener('mouseleave', () => { if (pressing) _releaseAttempt(); });
    svg.addEventListener('touchstart', _startPress, { passive: false });
    svg.addEventListener('touchend', () => { if (pressing) _releaseAttempt(); });
    svg.addEventListener('touchcancel', () => { if (pressing) _releaseAttempt(); });

    console.log('[SCENE_C1] enter — 第一次"动"场景已加载');
  }

  // ── 场景退出 ──────────────────────────────────────────────────────────
  function exit() {
    cleaned = true;
    clearInterval(progressInterval);
    if (inputOverlay) {
      inputOverlay.remove();
      inputOverlay = null;
    }
    console.log('[SCENE_C1] exit');
  }

  // ── 注册 ──────────────────────────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('C1', { enter, exit });
    console.log('[SCENE_C1] 已注册 — 第一次"动"');
  }

  // ── 测试钩子 ──────────────────────────────────────────────────────────
  window.__C1_TEST__ = {
    getState: () => ({
      progress, failCount, attempts, difficultyReduced, successDone, pressing,
      chance: _getSuccessChance(),
    }),
    forceSuccess: () => { progress = 100; _onSuccess(); },
    forceFail: () => { _onFail(); },
    simulatePress: (ms) => {
      progress = 0;
      pressing = true;
      const startTime = Date.now();
      return new Promise(resolve => {
        const iv = setInterval(() => {
          progress += PROGRESS_SPEED;
          if (progress >= 100) { progress = 100; clearInterval(iv); _releaseAttempt(); resolve(); }
        }, 16);
        setTimeout(() => {
          clearInterval(iv);
          if (pressing) { _releaseAttempt(); resolve(); }
        }, ms);
      });
    },
    submitWords: (words) => _submitWords(words),
    skipToEnding: () => _showEndingSubtitle(),
  };
})();
