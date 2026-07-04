/**
 * SCENE_D2.js — 结局A：真的赢了
 * Phase 4 / 结局章节
 *
 * 依赖：State.js (firstSuccessWords, finalWords, operationQuality, secondSurgerySuccess)
 * 入口：D1 强行点击通过 → secondSurgerySuccess=true → 进入 D2
 * 出口：🔴 故事终点 → "重新开始"按钮 → resetState → A1
 */
(function () {
  'use strict';

  // 测试钩子
  window.__SCENE_D2_TEST__ = {
    getState: () => ({ phase, finalWords }),
    forceFinalWords: (w) => { finalWords = w; },
  };

  const VW = 1920, VH = 1080;
  let app, phase = 'water'; // water | input | subtitle | done
  let finalWords = '';

  /**
   * 手部倒水动画（手动 path 插值，不用 morphSVG）
   * 从垂直到倾斜45度，模拟倒水
   */
  function createWaterAnimation(callback) {
    // 桌面
    const table = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    table.setAttribute('x', VW / 2 - 200);
    table.setAttribute('y', VH / 2 + 150);
    table.setAttribute('width', 400);
    table.setAttribute('height', 15);
    table.setAttribute('rx', 3);
    table.setAttribute('fill', '#3a3a4a');
    app.appendChild(table);

    // 水壶（简单矩形+三角嘴）
    const kettle = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    kettle.setAttribute('id', 'd2-kettle');
    // 壶身
    const kettleBody = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    kettleBody.setAttribute('x', 0);
    kettleBody.setAttribute('y', 0);
    kettleBody.setAttribute('width', 80);
    kettleBody.setAttribute('height', 60);
    kettleBody.setAttribute('rx', 5);
    kettleBody.setAttribute('fill', '#6878a8');
    kettle.appendChild(kettleBody);
    // 壶嘴
    const spout = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    spout.setAttribute('d', 'M 80,15 Q 110,10 115,30 L 105,35 Q 95,25 80,25 Z');
    spout.setAttribute('fill', '#6878a8');
    kettle.appendChild(spout);
    // 把手
    const handle = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    handle.setAttribute('d', 'M 0,10 Q -30,10 -30,30 Q -30,50 0,50');
    handle.setAttribute('fill', 'none');
    handle.setAttribute('stroke', '#6878a8');
    handle.setAttribute('stroke-width', 4);
    kettle.appendChild(handle);

    // 初始位置：壶身水平
    kettle.setAttribute('transform', `translate(${VW / 2 - 40}, ${VH / 2 + 50}) rotate(0)`);
    app.appendChild(kettle);

    // 杯子
    const cup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    cup.setAttribute('id', 'd2-cup');
    const cupBody = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    cupBody.setAttribute('d', 'M 0,0 L 10,-50 L 40,-50 L 50,0 Z');
    cupBody.setAttribute('fill', 'rgba(232, 168, 122, 0.3)');
    cupBody.setAttribute('stroke', '#e8a87a');
    cupBody.setAttribute('stroke-width', 1.5);
    cup.appendChild(cupBody);
    cup.setAttribute('transform', `translate(${VW / 2 + 100}, ${VH / 2 + 165})`);
    app.appendChild(cup);

    // 水滴效果（GSAP 动画）
    const drop = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    drop.setAttribute('id', 'd2-drop');
    drop.setAttribute('cx', VW / 2 + 125);
    drop.setAttribute('cy', VH / 2 + 130);
    drop.setAttribute('r', 3);
    drop.setAttribute('fill', '#6878a8');
    drop.setAttribute('opacity', '0');
    app.appendChild(drop);

    // 手部（林辰的手 — SVG path 简化）
    const hand = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    hand.setAttribute('id', 'd2-hand');
    // 手臂
    const arm = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arm.setAttribute('d', 'M 0,0 Q 30,-20 60,-10 L 55,5 Q 30,-5 5,10 Z');
    arm.setAttribute('fill', '#d4a574');
    hand.appendChild(arm);
    // 手指
    for (let i = 0; i < 4; i++) {
      const finger = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const offset = i * 8;
      finger.setAttribute('d', `M ${50 + offset},-10 Q ${55 + offset},-30 ${58 + offset},-25 Q ${60 + offset},-12 ${55 + offset},-5 Z`);
      finger.setAttribute('fill', '#d4a574');
      hand.appendChild(finger);
    }
    hand.setAttribute('transform', `translate(${VW / 2 - 80}, ${VH / 2 + 80})`);
    app.appendChild(hand);

    // 标题文字
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    title.setAttribute('x', VW / 2);
    title.setAttribute('y', 150);
    title.setAttribute('text-anchor', 'middle');
    title.setAttribute('fill', '#e8a87a');
    title.setAttribute('font-size', '28');
    title.setAttribute('font-weight', 'bold');
    title.setAttribute('opacity', '0');
    title.textContent = '第 180 天';
    app.appendChild(title);

    // GSAP 动画序列
    const tl = gsap.timeline({ onComplete: callback });

    tl.to(title, { opacity: 1, duration: 1.5 });
    tl.to({}, { duration: 0.5 });

    // 壶倾斜
    tl.to(kettle, {
      attr: { transform: `translate(${VW / 2 - 40}, ${VH / 2 + 50}) rotate(45)` },
      transformOrigin: '40 60',
      duration: 2,
      ease: 'power2.inOut',
    });

    // 水滴落下
    tl.to(drop, {
      opacity: 0.8,
      duration: 0.3,
      repeat: 3,
      yoyo: true,
    }, '-=1.5');

    // 手部微动（模拟握壶的手）
    tl.to(hand, {
      attr: { transform: `translate(${VW / 2 - 85}, ${VH / 2 + 78})` },
      duration: 0.8,
    }, '-=1.5');
    tl.to(hand, {
      attr: { transform: `translate(${VW / 2 - 80}, ${VH / 2 + 80})` },
      duration: 0.8,
    });

    // 倒完水，壶回正
    tl.to(kettle, {
      attr: { transform: `translate(${VW / 2 - 40}, ${VH / 2 + 50}) rotate(0)` },
      duration: 1.5,
      ease: 'power2.out',
    });
  }

  let inputPromptCalled = false;
  function createInputPrompt() {
    if (inputPromptCalled) return; // 防止重复调用
    inputPromptCalled = true;
    phase = 'input';

    // 清屏
    while (app && app.firstChild) app.removeChild(app.firstChild);

    // 背景
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', 0);
    bg.setAttribute('y', 0);
    bg.setAttribute('width', VW);
    bg.setAttribute('height', VH);
    bg.setAttribute('fill', '#1a2a4a');
    app.appendChild(bg);

    // 提示
    const prompt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    prompt.setAttribute('x', VW / 2);
    prompt.setAttribute('y', 300);
    prompt.setAttribute('text-anchor', 'middle');
    prompt.setAttribute('fill', '#e8a87a');
    prompt.setAttribute('font-size', '24');
    prompt.textContent = '他看着自己的手。你想让他说什么？';
    app.appendChild(prompt);

    // 用 foreignObject 嵌入 HTML input
    const fo = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject');
    fo.setAttribute('x', VW / 2 - 200);
    fo.setAttribute('y', 360);
    fo.setAttribute('width', 400);
    fo.setAttribute('height', 60);
    fo.setAttribute('id', 'd2-input-fo');

    const div = document.createElement('div');
    div.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;';

    const input = document.createElement('input');
    input.setAttribute('type', 'text');
    input.setAttribute('id', 'd2-input');
    input.setAttribute('placeholder', '输入最后一句话…');
    input.setAttribute('maxlength', '60');
    input.style.cssText = 'width:100%;padding:12px 16px;font-size:18px;border:2px solid #e8a87a;border-radius:8px;background:#0a0e14;color:#e8a87a;font-family:Noto Sans SC,sans-serif;outline:none;text-align:center;';

    const btn = document.createElement('button');
    btn.setAttribute('id', 'd2-submit');
    btn.textContent = '确认';
    btn.style.cssText = 'padding:8px 32px;font-size:16px;background:#e8a87a;color:#1a2a4a;border:none;border-radius:6px;cursor:pointer;font-weight:bold;font-family:Noto Sans SC,sans-serif;';

    div.appendChild(input);
    div.appendChild(btn);
    fo.appendChild(div);
    app.appendChild(fo);

    // 事件绑定
    const inp = document.getElementById('d2-input');
    const btnEl = document.getElementById('d2-submit');
    if (inp) inp.focus();

    const submit = () => {
      const val = inp ? inp.value.trim() : '';
      finalWords = val || '谢谢';
      State.set('finalWords', finalWords);
      console.log('[SCENE_D2] submit called, finalWords:', finalWords);
      showSubtitle();
    };

    if (btnEl) btnEl.addEventListener('click', submit);
    if (inp) inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });

    // 移动端：全屏点击层 — 输入文字后点屏幕任意位置提交
    const tapLayer = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    tapLayer.setAttribute('x', 0);
    tapLayer.setAttribute('y', 0);
    tapLayer.setAttribute('width', VW);
    tapLayer.setAttribute('height', VH);
    tapLayer.setAttribute('fill', 'transparent');
    tapLayer.setAttribute('id', 'd2-tap-layer');
    tapLayer.style.cursor = 'pointer';
    app.appendChild(tapLayer);

    // 提示文字
    const tapHint = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    tapHint.setAttribute('x', VW / 2);
    tapHint.setAttribute('y', 500);
    tapHint.setAttribute('text-anchor', 'middle');
    tapHint.setAttribute('fill', '#4a5a7a');
    tapHint.setAttribute('font-size', '16');
    tapHint.textContent = '输入后点击屏幕任意位置确认';
    app.appendChild(tapHint);

    const handleTap = (e) => {
      if (e.target === inp || e.target === btnEl) return;
      e.preventDefault();
      e.stopPropagation();
      submit();
    };
    tapLayer.addEventListener('click', handleTap);
    tapLayer.addEventListener('touchend', handleTap);
  }

  function showSubtitle() {
    console.log('[SCENE_D2] showSubtitle called');
    phase = 'subtitle';

    // 清屏（清除输入框 + 背景）
    while (app && app.firstChild) app.removeChild(app.firstChild);

    // 背景
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', 0);
    bg.setAttribute('y', 0);
    bg.setAttribute('width', VW);
    bg.setAttribute('height', VH);
    bg.setAttribute('fill', '#0a0e14');
    app.appendChild(bg);

    // 林辰的最后一句话
    const finalLine = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    finalLine.setAttribute('x', VW / 2);
    finalLine.setAttribute('y', 250);
    finalLine.setAttribute('text-anchor', 'middle');
    finalLine.setAttribute('fill', '#e8a87a');
    finalLine.setAttribute('font-size', '30');
    finalLine.setAttribute('font-weight', 'bold');
    finalLine.textContent = `"${finalWords}"`;
    app.appendChild(finalLine);

    // 第一句引用
    const firstWords = State.get('firstSuccessWords') || '我动了';
    const opQuality = State.get('operationQuality') || 50;

    // 根据操作质量调整语气
    let qualityLine;
    if (opQuality >= 80) {
      qualityLine = '每一个选择，都带着决断。';
    } else if (opQuality >= 60) {
      qualityLine = '每一次尝试，都在推着自己向前。';
    } else if (opQuality >= 40) {
      qualityLine = '走得不完美，但每一步都是真的。';
    } else {
      qualityLine = '即便跌跌撞撞，也没有停在原地。';
    }

    const mainSub = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    mainSub.setAttribute('x', VW / 2);
    mainSub.setAttribute('y', 420);
    mainSub.setAttribute('text-anchor', 'middle');
    mainSub.setAttribute('fill', '#6878a8');
    mainSub.setAttribute('font-size', '22');
    mainSub.textContent = '脑机接口不是治愈，是重建。科学有边界，但人的意志没有。';
    app.appendChild(mainSub);

    const citeLine = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    citeLine.setAttribute('x', VW / 2);
    citeLine.setAttribute('y', 470);
    citeLine.setAttribute('text-anchor', 'middle');
    citeLine.setAttribute('fill', '#4a5a7a');
    citeLine.setAttribute('font-size', '16');
    citeLine.setAttribute('font-style', 'italic');
    citeLine.textContent = `—— 林辰，第一次动手指时说："${firstWords}"`;
    app.appendChild(citeLine);

    const qualityText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    qualityText.setAttribute('x', VW / 2);
    qualityText.setAttribute('y', 530);
    qualityText.setAttribute('text-anchor', 'middle');
    qualityText.setAttribute('fill', '#4a5a7a');
    qualityText.setAttribute('font-size', '16');
    qualityText.textContent = qualityLine;
    app.appendChild(qualityText);

    // GSAP 逐行渐显（用 gsap.set 初始化 opacity:0，再动画到 1）
    gsap.set([finalLine, mainSub, citeLine, qualityText], { opacity: 0 });
    const tl = gsap.timeline();
    tl.to(finalLine, { opacity: 1, duration: 1.5 });
    tl.to(mainSub, { opacity: 1, duration: 1.5 }, '-=0.5');
    tl.to(citeLine, { opacity: 1, duration: 1 }, '-=0.5');
    tl.to(qualityText, { opacity: 1, duration: 1 }, '-=0.5');

    // 5秒后显示重新开始按钮
    tl.to({}, { duration: 5 });
    tl.call(showRestartButton);
  }

  function showRestartButton() {
    phase = 'done';

    const btnGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    btnGroup.setAttribute('id', 'd2-restart');

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', VW / 2 - 100);
    rect.setAttribute('y', VH - 150);
    rect.setAttribute('width', 200);
    rect.setAttribute('height', 50);
    rect.setAttribute('rx', 8);
    rect.setAttribute('fill', '#e8a87a');
    rect.setAttribute('cursor', 'pointer');
    rect.setAttribute('opacity', '0');

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', VW / 2);
    text.setAttribute('y', VH - 117);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#1a2a4a');
    text.setAttribute('font-size', '20');
    text.setAttribute('font-weight', 'bold');
    text.setAttribute('opacity', '0');
    text.textContent = '重新开始';

    btnGroup.appendChild(rect);
    btnGroup.appendChild(text);
    app.appendChild(btnGroup);

    // 渐显按钮
    gsap.to([rect, text], { opacity: 1, duration: 0.8 });

    rect.addEventListener('click', () => {
      State.resetState();
      if (typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('A1');
      }
    });
  }

  function enter() {
    app = document.getElementById('app');
    if (!app) return;
    while (app.firstChild) app.removeChild(app.firstChild);

    phase = 'water';
    finalWords = '';

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_13.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    app.appendChild(bgImg);

  console.log('[SCENE_D2] 已进入 — 开始倒水动画');
    createWaterAnimation(() => {
      console.log('[SCENE_D2] 倒水动画完成 — 弹出输入框');
      setTimeout(createInputPrompt, 500);
    });
  }

  function exit() {
    console.log('[SCENE_D2] 已退出');
  }

  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('D2', { enter, exit });
    console.log('[SCENE_D2] 已注册');
  }
})();
