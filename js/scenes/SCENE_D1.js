/**
 * SCENE_D1.js — 二次手术（心理战）
 * Phase 4 / 结局章节
 *
 * 依赖：State.js (psychologicalPressure, secondSurgerySuccess, finalChoice)
 * 入口：C2 选 A（finalChoice === "A"）→ 进入 D1
 * 出口：
 *   - 强行点击通过 → secondSurgerySuccess=true → D2（结局A）
 *   - 点击"放弃" → secondSurgerySuccess=false → D3（结局B，"他放弃了第二次机会"）
 */
(function () {
  'use strict';

  // 测试钩子
  window.__SCENE_D1_TEST__ = {
    getState: () => ({ pressure, phase, giveUpVisible }),
    forcePhase: (p) => { phase = p; },
    forcePressure: (v) => { pressure = Math.max(0, Math.min(100, v)); },
  };

  const VW = 1920, VH = 1080;
  let app, bg, overlay, btnGroup, btnRect, btnText, giveUpGroup, giveUpRect, giveUpText;
  let promptText, pressureText;
  let pressure = 0;
  let phase = 'idle'; // idle | pressing | simplified | done
  let btnAnim, overlayAnim;
  let hammerInstance;
  let giveUpVisible = false;

  // 按钮位置随机范围（留边距 100px）
  function randomBtnPos() {
    return {
      x: 100 + Math.random() * (VW - 400),
      y: 200 + Math.random() * (VH - 400),
    };
  }

  function updatePressure(val) {
    pressure = Math.min(100, val);
    State.set('psychologicalPressure', pressure);

    // 覆盖层：边缘向内扩散
    const radius = pressure * 8; // 0→800px
    overlay.setAttribute('x', radius);
    overlay.setAttribute('y', radius);
    overlay.setAttribute('width', VW - radius * 2);
    overlay.setAttribute('height', VH - radius * 2);
    overlay.setAttribute('fill', `rgba(0,0,0,${Math.min(0.85, pressure / 100 * 0.85)})`);

    // 压力值显示
    if (pressureText) {
      pressureText.textContent = `心理压力: ${pressure}%`;
    }

    // 按钮文字
    if (pressure >= 80) {
      btnText.textContent = '放弃吧';
    } else if (pressure >= 50) {
      btnText.textContent = '你真的还要继续吗？';
    } else {
      btnText.textContent = '继续';
    }

    // "放弃"按钮：pressure >= 50 出现
    if (pressure >= 50 && !giveUpVisible) {
      giveUpGroup.setAttribute('opacity', '1');
      giveUpGroup.setAttribute('pointer-events', 'all');
      giveUpVisible = true;
    }

    // 按钮移动：pressure >= 20 开始
    if (pressure >= 20 && phase !== 'simplified' && phase !== 'done') {
      moveButton();
    }

    // 提示文字
    if (pressure >= 50 && pressure < 80) {
      promptText.textContent = '每次点击，你都更接近那个手术台';
    } else if (pressure >= 80) {
      promptText.textContent = '你知道会发生什么。你还要来吗？';
    } else if (pressure >= 20) {
      promptText.textContent = '第一次手术前，你不知道会怎样。现在你知道了。';
    }
  }

  function moveButton() {
    if (btnAnim) btnAnim.kill();
    const pos = randomBtnPos();
    const duration = pressure >= 50 ? 0.3 : 0.6;

    // GSAP x/y 在 SVG <g> 上生成 translate(x, y)，按钮尺寸 200×50
    // 限制按钮始终在可视区域内（留 60px 边距）
    const BTN_W = 200, BTN_H = 50, PAD = 60;
    const rawX = pos.x - 960;
    const rawY = pos.y - 540;
    const clampedX = Math.max(PAD, Math.min(VW - BTN_W - PAD, rawX));
    const clampedY = Math.max(PAD, Math.min(VH - BTN_H - PAD, rawY));

    btnAnim = gsap.to(btnGroup, {
      x: clampedX,
      y: clampedY,
      duration,
      ease: 'power2.out',
    });
  }

  function onContinueClick() {
    if (phase === 'simplified' || phase === 'done') return;

    if (pressure >= 80) {
      // 强行点击通过 → 简化手术
      startSimplifiedSurgery();
      return;
    }

    pressure += 10;
    updatePressure(pressure);

    if (pressure >= 80) {
      // 到达 80，自动触发提示
      promptText.textContent = '你知道会发生什么。你还要来吗？';
    }
  }

  function onGiveUpClick() {
    if (phase === 'done') return;
    phase = 'done';
    State.set('secondSurgerySuccess', false);
    State.set('psychologicalPressure', pressure);

    // 黑屏过渡文字
    fadeToBlack('他放弃了第二次机会', () => {
      if (typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('D3');
      }
    });
  }

  function startSimplifiedSurgery() {
    phase = 'simplified';

    // 隐藏"继续"和"放弃"按钮
    gsap.to(btnGroup, { opacity: 0, duration: 0.5 });
    gsap.to(giveUpGroup, { opacity: 0, duration: 0.5 });

    // 显示简化版手术画面
    promptText.textContent = '二次手术执行中…';
    pressureText.textContent = '';

    // 简化版电极微调：只显示一个"确认"按钮
    const confirmGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    confirmGroup.setAttribute('id', 'd1-confirm');

    const confirmRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    confirmRect.setAttribute('x', VW / 2 - 100);
    confirmRect.setAttribute('y', VH / 2 + 100);
    confirmRect.setAttribute('width', 200);
    confirmRect.setAttribute('height', 50);
    confirmRect.setAttribute('rx', 8);
    confirmRect.setAttribute('fill', '#e8a87a');
    confirmRect.setAttribute('cursor', 'pointer');

    const confirmText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    confirmText.setAttribute('x', VW / 2);
    confirmText.setAttribute('y', VH / 2 + 133);
    confirmText.setAttribute('text-anchor', 'middle');
    confirmText.setAttribute('fill', '#1a2a4a');
    confirmText.setAttribute('font-size', '22');
    confirmText.setAttribute('font-weight', 'bold');
    confirmText.textContent = '确认手术';

    confirmGroup.appendChild(confirmRect);
    confirmGroup.appendChild(confirmText);
    app.appendChild(confirmGroup);

    // 电极示意线
    const electrodeLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    electrodeLine.setAttribute('id', 'd1-electrode');
    electrodeLine.setAttribute('x1', VW / 2 - 60);
    electrodeLine.setAttribute('y1', VH / 2);
    electrodeLine.setAttribute('x2', VW / 2 + 60);
    electrodeLine.setAttribute('y2', VH / 2);
    electrodeLine.setAttribute('stroke', '#e8a87a');
    electrodeLine.setAttribute('stroke-width', 1.5);
    electrodeLine.setAttribute('stroke-dasharray', '4,4');
    app.appendChild(electrodeLine);

    // 确认点击
    confirmRect.addEventListener('click', () => {
      if (phase === 'done') return;
      phase = 'done';
      State.set('secondSurgerySuccess', true);
      State.set('psychologicalPressure', pressure);

      // 移除确认按钮
      confirmGroup.remove();
      if (electrodeLine.parentNode) electrodeLine.remove();

      fadeToBlack('手术完成', () => {
        if (typeof SceneManager !== 'undefined') {
          SceneManager.goToScene('D2');
        }
      });
    });
  }

  function fadeToBlack(subtitle, callback) {
    const fadeRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    fadeRect.setAttribute('x', 0);
    fadeRect.setAttribute('y', 0);
    fadeRect.setAttribute('width', VW);
    fadeRect.setAttribute('height', VH);
    fadeRect.setAttribute('fill', '#0a0e14');
    fadeRect.setAttribute('opacity', '0');
    app.appendChild(fadeRect);

    const subText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    subText.setAttribute('x', VW / 2);
    subText.setAttribute('y', VH / 2);
    subText.setAttribute('text-anchor', 'middle');
    subText.setAttribute('fill', '#e8a87a');
    subText.setAttribute('font-size', '32');
    subText.setAttribute('font-weight', 'bold');
    subText.setAttribute('opacity', '0');
    subText.textContent = subtitle;
    app.appendChild(subText);

    const tl = gsap.timeline({ onComplete: callback });
    tl.to(fadeRect, { opacity: 1, duration: 1.5 });
    tl.to(subText, { opacity: 1, duration: 1 }, '-=0.5');
    tl.to({}, { duration: 2 }); // 停留 2 秒
  }

  function enter() {
    app = document.getElementById('app');
    if (!app) return;
    while (app.firstChild) app.removeChild(app.firstChild);

    // 背景
    bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', 0);
    bg.setAttribute('y', 0);
    bg.setAttribute('width', VW);
    bg.setAttribute('height', VH);
    bg.setAttribute('fill', '#0a0e14');
    app.appendChild(bg);

    // 初始文字提示
    promptText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    promptText.setAttribute('x', VW / 2);
    promptText.setAttribute('y', 200);
    promptText.setAttribute('text-anchor', 'middle');
    promptText.setAttribute('fill', '#6878a8');
    promptText.setAttribute('font-size', '26');
    promptText.setAttribute('font-style', 'italic');
    promptText.textContent = '第一次手术前，你不知道会怎样。现在你知道了。你还要来一次吗？';
    app.appendChild(promptText);

    // 心理压力值显示
    pressureText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    pressureText.setAttribute('x', VW - 40);
    pressureText.setAttribute('y', 50);
    pressureText.setAttribute('text-anchor', 'end');
    pressureText.setAttribute('fill', '#e8a87a');
    pressureText.setAttribute('font-size', '20');
    pressureText.setAttribute('font-weight', 'bold');
    pressureText.textContent = '心理压力: 0%';
    app.appendChild(pressureText);

    // 覆盖层（初始不可见）
    overlay = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    overlay.setAttribute('x', VW);
    overlay.setAttribute('y', VH);
    overlay.setAttribute('width', 0);
    overlay.setAttribute('height', 0);
    overlay.setAttribute('fill', 'rgba(0,0,0,0)');
    overlay.setAttribute('pointer-events', 'none');
    app.appendChild(overlay);

    // "继续"按钮组
    btnGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    btnGroup.setAttribute('id', 'd1-continue-btn');
    // 初始位置在屏幕中央
    btnGroup.setAttribute('transform', `translate(${VW / 2 - 100}, ${VH / 2 - 25})`);

    btnRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    btnRect.setAttribute('x', 0);
    btnRect.setAttribute('y', 0);
    btnRect.setAttribute('width', 200);
    btnRect.setAttribute('height', 50);
    btnRect.setAttribute('rx', 8);
    btnRect.setAttribute('fill', '#1a2a4a');
    btnRect.setAttribute('stroke', '#6878a8');
    btnRect.setAttribute('stroke-width', 2);
    btnRect.setAttribute('cursor', 'pointer');

    btnText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    btnText.setAttribute('x', 100);
    btnText.setAttribute('y', 33);
    btnText.setAttribute('text-anchor', 'middle');
    btnText.setAttribute('fill', '#e8a87a');
    btnText.setAttribute('font-size', '22');
    btnText.setAttribute('font-weight', 'bold');
    btnText.textContent = '继续';

    btnGroup.appendChild(btnRect);
    btnGroup.appendChild(btnText);
    app.appendChild(btnGroup);

    // "放弃"按钮组（初始隐藏）
    giveUpGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    giveUpGroup.setAttribute('id', 'd1-giveup-btn');
    giveUpGroup.setAttribute('transform', `translate(${VW / 2 - 100}, ${VH / 2 + 80})`);
    giveUpGroup.setAttribute('opacity', '0');
    giveUpGroup.setAttribute('pointer-events', 'none');

    giveUpRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    giveUpRect.setAttribute('x', 0);
    giveUpRect.setAttribute('y', 0);
    giveUpRect.setAttribute('width', 200);
    giveUpRect.setAttribute('height', 40);
    giveUpRect.setAttribute('rx', 6);
    giveUpRect.setAttribute('fill', 'rgba(232, 168, 122, 0.15)');
    giveUpRect.setAttribute('stroke', '#e8a87a');
    giveUpRect.setAttribute('stroke-width', 1);
    giveUpRect.setAttribute('cursor', 'pointer');

    giveUpText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    giveUpText.setAttribute('x', 100);
    giveUpText.setAttribute('y', 27);
    giveUpText.setAttribute('text-anchor', 'middle');
    giveUpText.setAttribute('fill', '#e8a87a');
    giveUpText.setAttribute('font-size', '18');
    giveUpText.textContent = '放弃';

    giveUpGroup.appendChild(giveUpRect);
    giveUpGroup.appendChild(giveUpText);
    app.appendChild(giveUpGroup);

    // 事件绑定
    btnRect.addEventListener('click', onContinueClick);
    giveUpRect.addEventListener('click', onGiveUpClick);

    // Hammer.js 长按备用
    if (typeof Hammer !== 'undefined') {
      const appEl = document.querySelector('#app');
      if (appEl) {
        hammerInstance = new Hammer(appEl);
        hammerInstance.get('press').set({ time: 500 });
        hammerInstance.on('press', (e) => {
          // 长按也能触发继续
          if (phase !== 'simplified' && phase !== 'done') {
            onContinueClick();
          }
        });
      }
    }

    // 重置压力值
    pressure = 0;
    phase = 'idle';
    giveUpVisible = false;
    State.set('psychologicalPressure', 0);

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_12.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    app.appendChild(bgImg);

  console.log('[SCENE_D1] 已进入');
  }

  function exit() {
    if (btnRect) btnRect.removeEventListener('click', onContinueClick);
    if (giveUpRect) giveUpRect.removeEventListener('click', onGiveUpClick);
    if (btnAnim) btnAnim.kill();
    if (overlayAnim) overlayAnim.kill();
    if (hammerInstance) hammerInstance.destroy();
    console.log('[SCENE_D1] 已退出');
  }

  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('D1', { enter, exit });
    console.log('[SCENE_D1] 已注册');
  }
})();
