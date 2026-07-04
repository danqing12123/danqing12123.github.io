/**
 * SCENE_D3.js — 结局B：和解
 * Phase 4 / 结局章节
 *
 * 依赖：State.js (finalChoice, secondSurgerySuccess)
 * 入口：
 *   - C2 选 B（finalChoice === "B"）→ 直接进入 D3
 *   - D1 点击"放弃"（secondSurgerySuccess === false）→ 进入 D3（字幕"他放弃了第二次机会"）
 * 出口：🔴 故事终点 → "重新开始"按钮 → resetState → A1
 */
(function () {
  'use strict';

  // 测试钩子
  window.__SCENE_D3_TEST__ = {
    getState: () => ({ phase }),
    forcePhase: (p) => { phase = p; },
  };

  const VW = 1920, VH = 1080;
  let app, phase = 'idle';
  let hammerInstance;

  function createParkScene() {
    // 天空渐变（SVG linearGradient）
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const skyGrad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    skyGrad.setAttribute('id', 'd3-sky');
    skyGrad.setAttribute('x1', '0');
    skyGrad.setAttribute('y1', '0');
    skyGrad.setAttribute('x2', '0');
    skyGrad.setAttribute('y2', '1');
    const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', '#4a6a8a');
    const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop2.setAttribute('offset', '60%');
    stop2.setAttribute('stop-color', '#8ab4d8');
    const stop3 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop3.setAttribute('offset', '100%');
    stop3.setAttribute('stop-color', '#c8d8a0');
    skyGrad.appendChild(stop1);
    skyGrad.appendChild(stop2);
    skyGrad.appendChild(stop3);
    defs.appendChild(skyGrad);
    app.appendChild(defs);

    // 天空
    const sky = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    sky.setAttribute('x', 0);
    sky.setAttribute('y', 0);
    sky.setAttribute('width', VW);
    sky.setAttribute('height', VH);
    sky.setAttribute('fill', 'url(#d3-sky)');
    app.appendChild(sky);

    // 地面
    const ground = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    ground.setAttribute('d', `M 0,${VH * 0.55} Q ${VW * 0.25},${VH * 0.5} ${VW * 0.5},${VH * 0.52} Q ${VW * 0.75},${VH * 0.48} ${VW},${VH * 0.55} L ${VW},${VH} L 0,${VH} Z`);
    ground.setAttribute('fill', '#6a8a50');
    app.appendChild(ground);

    // 树（左侧）
    const tree1 = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const trunk1 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    trunk1.setAttribute('x', 200);
    trunk1.setAttribute('y', VH * 0.3);
    trunk1.setAttribute('width', 20);
    trunk1.setAttribute('height', VH * 0.25);
    trunk1.setAttribute('fill', '#5a4a3a');
    const crown1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    crown1.setAttribute('cx', 210);
    crown1.setAttribute('cy', VH * 0.28);
    crown1.setAttribute('r', 50);
    crown1.setAttribute('fill', '#4a7a3a');
    tree1.appendChild(trunk1);
    tree1.appendChild(crown1);
    app.appendChild(tree1);

    // 树（右侧）
    const tree2 = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const trunk2 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    trunk2.setAttribute('x', 1600);
    trunk2.setAttribute('y', VH * 0.35);
    trunk2.setAttribute('width', 16);
    trunk2.setAttribute('height', VH * 0.2);
    trunk2.setAttribute('fill', '#5a4a3a');
    const crown2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    crown2.setAttribute('cx', 1608);
    crown2.setAttribute('cy', VH * 0.33);
    crown2.setAttribute('r', 40);
    crown2.setAttribute('fill', '#4a7a3a');
    tree2.appendChild(trunk2);
    tree2.appendChild(crown2);
    app.appendChild(tree2);

    // 公园长椅
    const bench = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    // 椅面
    const seat = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    seat.setAttribute('x', VW / 2 - 80);
    seat.setAttribute('y', VH * 0.58);
    seat.setAttribute('width', 160);
    seat.setAttribute('height', 10);
    seat.setAttribute('rx', 3);
    seat.setAttribute('fill', '#6a5a4a');
    // 椅背
    const back = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    back.setAttribute('x', VW / 2 - 80);
    back.setAttribute('y', VH * 0.52);
    back.setAttribute('width', 10);
    back.setAttribute('height', 70);
    back.setAttribute('rx', 3);
    back.setAttribute('fill', '#6a5a4a');
    // 椅腿
    const leg1 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    leg1.setAttribute('x', VW / 2 - 70);
    leg1.setAttribute('y', VH * 0.59);
    leg1.setAttribute('width', 8);
    leg1.setAttribute('height', 30);
    leg1.setAttribute('fill', '#5a4a3a');
    const leg2 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    leg2.setAttribute('x', VW / 2 + 60);
    leg2.setAttribute('y', VH * 0.59);
    leg2.setAttribute('width', 8);
    leg2.setAttribute('height', 30);
    leg2.setAttribute('fill', '#5a4a3a');
    bench.appendChild(seat);
    bench.appendChild(back);
    bench.appendChild(leg1);
    bench.appendChild(leg2);
    app.appendChild(bench);

    // 林辰轮椅（SVG 简化）
    const wheelchair = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    wheelchair.setAttribute('id', 'd3-wheelchair');

    // 轮椅轮子
    const wheel1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    wheel1.setAttribute('cx', VW / 2 - 40);
    wheel1.setAttribute('cy', VH * 0.68);
    wheel1.setAttribute('r', 18);
    wheel1.setAttribute('fill', 'none');
    wheel1.setAttribute('stroke', '#4a4a5a');
    wheel1.setAttribute('stroke-width', 4);
    const wheel2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    wheel2.setAttribute('cx', VW / 2 + 40);
    wheel2.setAttribute('cy', VH * 0.68);
    wheel2.setAttribute('r', 18);
    wheel2.setAttribute('fill', 'none');
    wheel2.setAttribute('stroke', '#4a4a5a');
    wheel2.setAttribute('stroke-width', 4);

    // 轮椅座
    const wseat = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    wseat.setAttribute('x', VW / 2 - 30);
    wseat.setAttribute('y', VH * 0.56);
    wseat.setAttribute('width', 60);
    wseat.setAttribute('height', 8);
    wseat.setAttribute('fill', '#3a4a5a');

    // 林辰身体（几何人形，坐在轮椅上）
    const body = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    body.setAttribute('x', VW / 2 - 12);
    body.setAttribute('y', VH * 0.43);
    body.setAttribute('width', 24);
    body.setAttribute('height', 60);
    body.setAttribute('rx', 5);
    body.setAttribute('fill', '#1a2a4a');

    // 头部
    const head = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    head.setAttribute('cx', VW / 2);
    head.setAttribute('cy', VH * 0.38);
    head.setAttribute('r', 18);
    head.setAttribute('fill', '#d4a574');

    wheelchair.appendChild(wheel1);
    wheelchair.appendChild(wheel2);
    wheelchair.appendChild(wseat);
    wheelchair.appendChild(body);
    wheelchair.appendChild(head);
    app.appendChild(wheelchair);
  }

  function createSunlightEffect() {
    // 阳光光晕
    const sun = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    sun.setAttribute('id', 'd3-sun');
    sun.setAttribute('cx', VW * 0.7);
    sun.setAttribute('cy', VH * 0.15);
    sun.setAttribute('r', 60);
    sun.setAttribute('fill', '#ffe8a0');
    sun.setAttribute('filter', 'url(#d3-glow)');
    app.appendChild(sun);

    // 光晕滤镜
    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
    filter.setAttribute('id', 'd3-glow');
    filter.setAttribute('x', '-50%');
    filter.setAttribute('y', '-50%');
    filter.setAttribute('width', '200%');
    filter.setAttribute('height', '200%');
    const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '15');
    blur.setAttribute('result', 'blur');
    filter.appendChild(blur);
    const merge = document.createElementNS('http://www.w3.org/2000/svg', 'feMerge');
    const mn1 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
    mn1.setAttribute('in', 'blur');
    const mn2 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
    mn2.setAttribute('in', 'SourceGraphic');
    merge.appendChild(mn1);
    merge.appendChild(mn2);
    filter.appendChild(merge);
    app.appendChild(filter);

    // 光晕呼吸动画
    gsap.to(sun, {
      attr: { r: 75 },
      opacity: 0.5,
      duration: 3,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }

  function showSubtitle() {
    const secondSurgerySuccess = State.get('secondSurgerySuccess');
    const finalChoice = State.get('finalChoice');

    let subtitleText;
    if (secondSurgerySuccess === false) {
      // 来自 D1 放弃
      subtitleText = '他放弃了第二次机会';
    } else {
      // 来自 C2 选 B
      subtitleText = '不是所有的进步都看得见。有些进步，是终于和自己和解了。';
    }

    const subLine1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    subLine1.setAttribute('x', VW / 2);
    subLine1.setAttribute('y', VH - 220);
    subLine1.setAttribute('text-anchor', 'middle');
    subLine1.setAttribute('fill', '#e8a87a');
    subLine1.setAttribute('font-size', '24');
    subLine1.setAttribute('font-weight', 'bold');
    subLine1.setAttribute('opacity', '0');
    subLine1.textContent = subtitleText;
    app.appendChild(subLine1);

    const subLine2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    subLine2.setAttribute('x', VW / 2);
    subLine2.setAttribute('y', VH - 180);
    subLine2.setAttribute('text-anchor', 'middle');
    subLine2.setAttribute('fill', '#6878a8');
    subLine2.setAttribute('font-size', '18');
    subLine2.setAttribute('font-style', 'italic');
    subLine2.setAttribute('opacity', '0');
    subLine2.textContent = '—— 他没有再手术，但他重新学会了"活着"。';
    app.appendChild(subLine2);

    // GSAP 渐显
    const tl = gsap.timeline();
    tl.to(subLine1, { opacity: 1, duration: 2 });
    tl.to(subLine2, { opacity: 1, duration: 1.5 }, '-=0.5');
    tl.to({}, { duration: 4 });
    tl.call(showRestartButton);
  }

  function showRestartButton() {
    phase = 'done';

    const btnGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    btnGroup.setAttribute('id', 'd3-restart');

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', VW / 2 - 100);
    rect.setAttribute('y', VH - 100);
    rect.setAttribute('width', 200);
    rect.setAttribute('height', 50);
    rect.setAttribute('rx', 8);
    rect.setAttribute('fill', '#e8a87a');
    rect.setAttribute('cursor', 'pointer');
    rect.setAttribute('opacity', '0');

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', VW / 2);
    text.setAttribute('y', VH - 67);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#1a2a4a');
    text.setAttribute('font-size', '20');
    text.setAttribute('font-weight', 'bold');
    text.setAttribute('opacity', '0');
    text.textContent = '重新开始';

    btnGroup.appendChild(rect);
    btnGroup.appendChild(text);
    app.appendChild(btnGroup);

    gsap.to([rect, text], { opacity: 1, duration: 0.8 });

    rect.addEventListener('click', () => {
      State.resetState();
      if (typeof SceneManager !== 'undefined') {
        SceneManager.goToScene('A1');
      }
    });
  }

  function setupScreenshot() {
    // 长按3秒截图
    const appEl = document.querySelector('#app');
    if (!appEl || typeof Hammer === 'undefined') return;

    hammerInstance = new Hammer(appEl);
    hammerInstance.get('press').set({ time: 3000 });

    hammerInstance.on('press', () => {
      try {
        // SVG 转 Canvas
        const svgEl = document.getElementById('app');
        const svgData = new XMLSerializer().serializeToString(svgEl);
        const canvas = document.createElement('canvas');
        canvas.width = VW;
        canvas.height = VH;
        const ctx = canvas.getContext('2d');

        // 简单截图：用 Image 加载 SVG data URL
        const img = new Image();
        const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        img.onload = () => {
          ctx.fillStyle = '#1a2a4a';
          ctx.fillRect(0, 0, VW, VH);
          ctx.drawImage(img, 0, 0, VW, VH);
          URL.revokeObjectURL(url);

          // 下载
          const link = document.createElement('a');
          link.download = '最后的赌注_结局B.png';
          link.href = canvas.toDataURL('image/png');
          link.click();
          console.log('[SCENE_D3] 截图已保存');
        };

        img.src = url;
      } catch (err) {
        console.error('[SCENE_D3] 截图失败:', err);
      }
    });
  }

  function enter() {
    app = document.getElementById('app');
    if (!app) return;
    while (app.firstChild) app.removeChild(app.firstChild);

    phase = 'park';

    createParkScene();
    createSunlightEffect();

    // 延迟显示字幕（先让公园画面停留一会）
    setTimeout(showSubtitle, 2000);

    // 设置长按截图
    setupScreenshot();

    
    // ★ 背景图
    const bgImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    bgImg.setAttribute('href', 'assets/images/backgrounds/bj/bg_14.png');
    bgImg.setAttribute('x', 0);
    bgImg.setAttribute('y', 0);
    bgImg.setAttribute('width', 1920);
    bgImg.setAttribute('height', 1080);
    bgImg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    app.appendChild(bgImg);

  console.log('[SCENE_D3] 已进入');
  }

  function exit() {
    if (hammerInstance) hammerInstance.destroy();
    console.log('[SCENE_D3] 已退出');
  }

  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('D3', { enter, exit });
    console.log('[SCENE_D3] 已注册');
  }
})();
