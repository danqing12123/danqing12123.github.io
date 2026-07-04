/**
 * SCENE_A1.js — 坠落（拼图）
 *
 * Phase 1.1 — 6 个子任务（2026-06-05 重写，对齐执行版剧本）：
 *   1.1.1 SVG 碎片生成（4 块拼图，clipPath 切分 BG_ICU.png）
 *   1.1.2 碎片拖拽交互（原生 pointer events，支持触摸+鼠标）
 *   1.1.3 拼图吸附判定（距离 < 80px → GSAP snap 动画）
 *   1.1.4 闪回动画（每拼对1块触发，共4段，Canvas + CSS filter sepia）
 *        拼对第1块 → 雨中工地
 *        拼对第2块 → 手机响了
 *        拼对第3块 → 脚手架松动
 *        拼对第4块 → "砰"画面震 + 碎片飞散
 *   1.1.5 全部拼完 → 定格 ICU 画面 → 内心独白 → 黑屏字幕"第1天" → 自动转场 A2
 *   1.1.6 操作质量判定（< 45 秒 → +10; > 90 秒 → -5）
 *
 * 技术要点：
 *   - 拼图交互：SVG pointer events（保留现有）
 *   - 闪回：Canvas 2D 叠加在 SVG 上层，CSS filter: sepia(0.8)
 *   - GSAP 驱动动画（入场/吸附/闪回/转场）
 *   - Howler.js 心跳音效（进入场景播放，拼完停止）
 *   - 4 块碎片 = 4 个 <clipPath> 各切 BG_ICU.png 一个象限
 */

(function () {
  'use strict';

  // ============================================================
  //  常量
  // ============================================================
  const W = 1920;
  const H = 1080;
  const PW = 960;   // 碎片宽
  const PH = 540;   // 碎片高
  const SNAP = 80;  // 吸附距离（像素）

  // 4 块碎片的目标位置（在 1920×1080 画布上的坐标）
  const TARGETS = [
    { x: 0,   y: 0   },  // 0 — 左上
    { x: 960, y: 0   },  // 1 — 右上
    { x: 0,   y: 540 },  // 2 — 左下
    { x: 960, y: 540 },  // 3 — 右下
  ];

  // clipPath 裁剪区域（图片坐标空间）
  const CLIPS = [
    { x: 0,   y: 0,   w: 960, h: 540 },
    { x: 960, y: 0,   w: 960, h: 540 },
    { x: 0,   y: 540, w: 960, h: 540 },
    { x: 960, y: 540, w: 960, h: 540 },
  ];

  // 碎片初始散落位置
  const STARTS = [
    { x: -440, y: -240 },
    { x: 1500, y: -280 },
    { x: -400, y: 640  },
    { x: 1440, y: 700  },
  ];

  // ============================================================
  //  运行状态
  // ============================================================
  let placed      = [false, false, false, false]; // 各碎片是否已拼对
  let placedCount = 0;
  let startedAt   = 0;
  let dragInfo    = null;  // { el, index, ox, oy }
  let ghosts      = [];    // 虚线引导框引用
  let flashbackBusy = false; // 闪回动画进行中时忽略其他操作

  // Canvas 层引用
  let flashCanvas = null;
  let flashCtx = null;

  // ============================================================
  //  工具函数
  // ============================================================
  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  /** 将屏幕坐标转为 SVG viewBox 坐标 */
  function toSvgPoint(e) {
    var svg = SVGUtils.svg();
    var pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  /** 从 transform 属性中解析 translate(x, y) */
  function getTranslate(el) {
    var t = el.getAttribute('transform') || '';
    var m = t.match(/translate\(([^,\s]+)[,\s]+([^)]+)\)/);
    return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : { x: 0, y: 0 };
  }

  // ============================================================
  //  Canvas 闪回层管理
  // ============================================================
  function getFlashCanvas() {
    if (flashCanvas) return flashCanvas;

    // 创建 Canvas 叠加在 SVG 上方
    var container = document.getElementById('app').parentElement || document.body;
    flashCanvas = document.createElement('canvas');
    flashCanvas.id = 'a1-flash-canvas';
    flashCanvas.width = 1920;
    flashCanvas.height = 1080;
    flashCanvas.style.position = 'absolute';
    flashCanvas.style.top = '0';
    flashCanvas.style.left = '0';
    flashCanvas.style.width = '100%';
    flashCanvas.style.height = '100%';
    flashCanvas.style.pointerEvents = 'none';
    flashCanvas.style.zIndex = '10';
    // sepia 滤镜 — 全局应用，闪回时可见，平时透明
    flashCanvas.style.filter = 'sepia(0.8)';
    flashCanvas.style.opacity = '0';
    flashCanvas.style.transition = 'opacity 0.3s ease';

    container.style.position = 'relative';
    container.appendChild(flashCanvas);
    flashCtx = flashCanvas.getContext('2d');
    return flashCanvas;
  }

  function showFlashOverlay(duration) {
    return new Promise(async function (resolve) {
      var canvas = getFlashCanvas();
      canvas.style.opacity = '1';
      await sleep(duration);
      canvas.style.opacity = '0';
      await sleep(300);
      resolve();
    });
  }

  function clearFlashCanvas() {
    if (!flashCtx) return;
    flashCtx.clearRect(0, 0, 1920, 1080);
  }

  function removeFlashCanvas() {
    if (flashCanvas && flashCanvas.parentNode) {
      flashCanvas.parentNode.removeChild(flashCanvas);
    }
    flashCanvas = null;
    flashCtx = null;
  }

  // ============================================================
  //  创建 SVG 元素（1.1.1 SVG 碎片生成）
  // ============================================================
  function createDefs() {
    var defs = SVGUtils.create('defs', { id: 'a1-defs' });
    for (var i = 0; i < 4; i++) {
      var cp = SVGUtils.create('clipPath', { id: 'a1-cp-' + i });
      cp.appendChild(SVGUtils.rect(0, 0, PW, PH));
      defs.appendChild(cp);
    }
    SVGUtils.svg().appendChild(defs);
  }

  function createGhosts() {
    ghosts = TARGETS.map(function (t, i) {
      var g = SVGUtils.rect(t.x, t.y, PW, PH, {
        fill: 'none',
        stroke: '#8899bb',
        'stroke-width': 2,
        'stroke-dasharray': '10, 8',
        opacity: 0.35,
        'pointer-events': 'none',
        id: 'a1-ghost-' + i,
      });
      SVGUtils.svg().appendChild(g);
      return g;
    });
  }

  function createPieces() {
    for (var i = 0; i < 4; i++) {
      var g = SVGUtils.group({
        id: 'a1-piece-' + i,
        transform: 'translate(' + STARTS[i].x + ', ' + STARTS[i].y + ')',
      });
      // 注意：不在 <g> 上设 pointer-events 和 cursor，交给子元素处理

      var img = SVGUtils.image(
        'assets/images/backgrounds/bj/bg_01.png',
        -CLIPS[i].x, -CLIPS[i].y, 1920, 1080,
        {
          'clip-path': 'url(#a1-cp-' + i + ')',
          'pointer-events': 'none',
        }
      );

      var border = SVGUtils.rect(0, 0, PW, PH, {
        fill: 'none',
        stroke: '#5588aa',
        'stroke-width': 2,
        'pointer-events': 'none',
        id: 'a1-border-' + i,
      });

      // 透明 hitArea：占据 960×540，接收所有 pointer events
      var hitArea = SVGUtils.rect(0, 0, PW, PH, {
        fill: 'transparent',
        'pointer-events': 'all',
        style: 'cursor: grab;',
        id: 'a1-hit-' + i,
      });

      // 事件绑在 hitArea 上（闭合闭包捕获 i 和 g）
      (function (pieceIdx, pieceGroup, hitEl) {
        hitEl.addEventListener('pointerdown', function (e) { onPointerDown(e, pieceIdx, pieceGroup); });
        hitEl.addEventListener('pointermove', function (e) { onPointerMove(e, pieceIdx, pieceGroup); });
        hitEl.addEventListener('pointerup',   function (e) { onPointerUp(e, pieceIdx, pieceGroup); });
        hitEl.addEventListener('pointercancel', function (e) { onPointerUp(e, pieceIdx, pieceGroup); });
        hitEl.addEventListener('touchstart', function (e) { if (placed[pieceIdx]) return; e.preventDefault(); }, { passive: false });
      })(i, g, hitArea);

      g.appendChild(img);
      g.appendChild(border);
      g.appendChild(hitArea);

      SVGUtils.svg().appendChild(g);
    }
  }

  // ============================================================
  //  拖拽交互（1.1.2 碎片拖拽 + 1.1.3 吸附判定）
  // ============================================================
  function onPointerDown(e, i, el) {
    if (placed[i] || flashbackBusy) return;
    e.preventDefault();

    try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* */ }

    var svgPt = toSvgPoint(e);
    var pos = getTranslate(el);

    dragInfo = {
      el: el,
      index: i,
      ox: svgPt.x - pos.x,
      oy: svgPt.y - pos.y,
    };

    el.style.cursor = 'grabbing';
    e.target.style.cursor = 'grabbing';

    SVGUtils.svg().appendChild(el);
  }

  function onPointerMove(e, i, el) {
    if (!dragInfo || dragInfo.index !== i) return;

    var svgPt = toSvgPoint(e);
    var nx = svgPt.x - dragInfo.ox;
    var ny = svgPt.y - dragInfo.oy;

    el.setAttribute('transform', 'translate(' + nx + ', ' + ny + ')');
  }

  function onPointerUp(e, i, el) {
    if (!dragInfo || dragInfo.index !== i) return;

    try { e.target.releasePointerCapture(e.pointerId); } catch (_) { /* */ }
    el.style.cursor = 'grab';
    e.target.style.cursor = 'grab';

    var pos = getTranslate(el);

    // 找最近的目标位置
    var bestIdx = -1;
    var bestDist = Infinity;
    for (var j = 0; j < 4; j++) {
      if (placed[j]) continue;
      var d = Math.hypot(pos.x - TARGETS[j].x, pos.y - TARGETS[j].y);
      if (d < bestDist) { bestDist = d; bestIdx = j; }
    }

    if (bestDist < SNAP && bestIdx >= 0) {
      var snapTarget = TARGETS[bestIdx];
      gsap.to(el, {
        duration: 0.35,
        attr: { transform: 'translate(' + snapTarget.x + ', ' + snapTarget.y + ')' },
        ease: 'back.out(1.7)',
        onComplete: function () { onSnapped(bestIdx, el); },
      });
    }

    dragInfo = null;
  }

  // ============================================================
  //  吸附完成处理
  // ============================================================
  function onSnapped(i, el) {
    if (placed[i]) return;

    placed[i] = true;
    placedCount++;

    // 边框变色
    var border = el.querySelector('rect');
    if (border) border.setAttribute('stroke', '#44ee88');

    // 引导框消失
    if (ghosts[i]) {
      gsap.to(ghosts[i], { opacity: 0, duration: 0.3 });
    }

    // 音效反馈
    audioManager.play('metal_clink', { volume: 0.3 });

    // 1.1.4 闪回动画（4段，按 placedCount 触发对应编号）
    flashbackBusy = true;
    var fbPromise;
    switch (placedCount) {
      case 1: fbPromise = showFlashback1(); break;   // 雨中工地
      case 2: fbPromise = showFlashback2(); break;   // 手机响了
      case 3: fbPromise = showFlashback3(); break;   // 脚手架松动
      case 4: fbPromise = showFlashback4(); break;   // "砰"画面震 + 碎片飞散
      default: fbPromise = Promise.resolve();
    }

    fbPromise.then(function () {
      flashbackBusy = false;

      // 1.1.5 全部拼完
      if (placedCount >= 4) {
        onAllPlaced();
      }
    });
  }

  // ============================================================
  //  闪回动画（1.1.4）— Canvas + CSS filter sepia
  // ============================================================

  /**
   * 闪回 1 — 雨中工地
   * Canvas 绘制：深灰天空 + 蓝色斜线雨 + 工地脚手架轮廓
   */
  function showFlashback1() {
    return new Promise(async function (resolve) {
      var ctx = flashCtx;
      clearFlashCanvas();

      // 背景：深灰天空
      ctx.fillStyle = '#1a1a1f';
      ctx.fillRect(0, 0, 1920, 1080);

      // 脚手架轮廓（几何线条）
      ctx.strokeStyle = '#444';
      ctx.lineWidth = 4;
      // 竖杆
      for (var x = 200; x <= 1700; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x, 200);
        ctx.lineTo(x, 900);
        ctx.stroke();
      }
      // 横杆
      for (var y = 300; y <= 800; y += 120) {
        ctx.beginPath();
        ctx.moveTo(200, y);
        ctx.lineTo(1700, y);
        ctx.stroke();
      }

      // 蓝色斜线雨
      ctx.strokeStyle = '#5588cc';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.6;
      for (var n = 0; n < 60; n++) {
        var rx = Math.random() * 1920;
        var ry = Math.random() * 1080;
        var rl = 40 + Math.random() * 80;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 30, ry + rl);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 文字
      ctx.fillStyle = '#ffffff';
      ctx.font = '56px "Noto Sans SC"';
      ctx.textAlign = 'center';
      ctx.fillText('工地上', 960, 540);

      await showFlashOverlay(1500);
      resolve();
    });
  }

  /**
   * 闪回 2 — 手机响了
   * Canvas 绘制：手机图标 + 震动效果 + 文字
   */
  function showFlashback2() {
    return new Promise(async function (resolve) {
      var ctx = flashCtx;
      clearFlashCanvas();

      // 背景：暗色
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, 1920, 1080);

      // 手机图标
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(920, 380, 80, 160);
      // 屏幕
      ctx.strokeStyle = '#aaccff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(930, 400, 60, 80);

      // 文字
      ctx.fillStyle = '#ffffff';
      ctx.font = '48px "Noto Sans SC"';
      ctx.textAlign = 'center';
      ctx.fillText('手机响了', 960, 620);

      // 震动模拟：Canvas 内容整体偏移
      var canvas = getFlashCanvas();
      canvas.style.opacity = '1';

      // GSAP 震动
      var tl = gsap.timeline();
      for (var v = 0; v < 8; v++) {
        tl.to(canvas, { x: '+=6', duration: 0.05, ease: 'power1.inOut' });
        tl.to(canvas, { x: '-=6', duration: 0.05, ease: 'power1.inOut' });
      }
      tl.set(canvas, { x: 0 });

      await tl;
      await sleep(600);
      canvas.style.opacity = '0';
      await sleep(300);
      resolve();
    });
  }

  /**
   * 闪回 3 — 脚手架松动
   * Canvas 绘制：脚手架线条扭曲 + 红色警告 + 抖动
   */
  function showFlashback3() {
    return new Promise(async function (resolve) {
      var ctx = flashCtx;
      clearFlashCanvas();

      // 背景
      ctx.fillStyle = '#1a1a1f';
      ctx.fillRect(0, 0, 1920, 1080);

      // 脚手架（稍扭曲的线条，暗示不稳）
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 4;
      for (var x = 200; x <= 1700; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x, 200);
        // 添加微小随机偏移
        ctx.lineTo(x + (Math.random() - 0.5) * 20, 900);
        ctx.stroke();
      }
      for (var y = 300; y <= 800; y += 120) {
        ctx.beginPath();
        ctx.moveTo(200 + (Math.random() - 0.5) * 15, y);
        ctx.lineTo(1700 + (Math.random() - 0.5) * 15, y);
        ctx.stroke();
      }

      // 红色警告三角
      ctx.fillStyle = '#cc3333';
      ctx.beginPath();
      ctx.moveTo(960, 350);
      ctx.lineTo(920, 450);
      ctx.lineTo(1000, 450);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px "Noto Sans SC"';
      ctx.fillText('!', 960, 430);

      // 文字
      ctx.fillStyle = '#cc4444';
      ctx.font = '48px "Noto Sans SC"';
      ctx.textAlign = 'center';
      ctx.fillText('脚手架松动', 960, 550);

      var canvas = getFlashCanvas();
      canvas.style.opacity = '1';

      // GSAP 抖动
      var tl = gsap.timeline();
      tl.to(canvas, { x: '+=4', y: '+=2', duration: 0.08, ease: 'power1.inOut' });
      tl.to(canvas, { x: '-=8', y: '-=4', duration: 0.08, ease: 'power1.inOut' });
      tl.to(canvas, { x: '+=8', y: '+=3', duration: 0.08, ease: 'power1.inOut' });
      tl.to(canvas, { x: '-=4', y: '-=1', duration: 0.08, ease: 'power1.inOut' });
      tl.set(canvas, { x: 0, y: 0 });

      await tl;
      await sleep(800);
      canvas.style.opacity = '0';
      await sleep(300);
      resolve();
    });
  }

  /**
   * 闪回 4 — "砰"画面震 + 碎片飞散
   * Canvas 绘制：白色冲击波 + 碎片粒子飞出 + 画面剧烈震动
   */
  function showFlashback4() {
    return new Promise(async function (resolve) {
      var ctx = flashCtx;
      clearFlashCanvas();

      // 背景：工地
      ctx.fillStyle = '#1a1a1f';
      ctx.fillRect(0, 0, 1920, 1080);

      // 碎片粒子（随机散开）
      ctx.fillStyle = '#8899bb';
      for (var n = 0; n < 40; n++) {
        var px = 960 + (Math.random() - 0.5) * 600;
        var py = 540 + (Math.random() - 0.5) * 400;
        var ps = 3 + Math.random() * 15;
        ctx.fillRect(px, py, ps, ps * (0.5 + Math.random()));
      }

      // 中央白色冲击波圆
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(960, 540, 80, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.9;
      ctx.font = 'bold 64px "Noto Sans SC"';
      ctx.textAlign = 'center';
      ctx.fillText('砰', 960, 580);
      ctx.globalAlpha = 1;

      var canvas = getFlashCanvas();
      canvas.style.opacity = '1';

      // 剧烈震动
      var tl = gsap.timeline();
      for (var v = 0; v < 6; v++) {
        tl.to(canvas, { x: '+=10', y: '+=5', duration: 0.04, ease: 'power1.inOut' });
        tl.to(canvas, { x: '-=20', y: '-=10', duration: 0.04, ease: 'power1.inOut' });
        tl.to(canvas, { x: '+=10', y: '+=5', duration: 0.04, ease: 'power1.inOut' });
      }
      tl.set(canvas, { x: 0, y: 0 });

      await tl;
      await sleep(500);
      canvas.style.opacity = '0';
      await sleep(300);
      resolve();
    });
  }

  // ============================================================
  //  全部拼完 → 定格 ICU + 内心独白 + 黑屏字幕 → 转场 A2
  // ============================================================
  async function onAllPlaced() {
    // 1.1.6 操作质量评分
    var elapsed = (Date.now() - startedAt) / 1000;
    console.log('[SCENE_A1] 拼图完成，用时:', elapsed.toFixed(1), '秒');

    if (elapsed < 45) {
      State.adjustQuality(10);
      console.log('[SCENE_A1] 快速完成 → +10 操作质量');
    } else if (elapsed > 90) {
      State.adjustQuality(-5);
      console.log('[SCENE_A1] 较慢完成 → -5 操作质量');
    }

    State.addTime(elapsed);
    State.setFlag('A1', 'completed', true);
    State.setFlag('A1', 'elapsed', elapsed);

    // 停止心跳音效
    audioManager.stop('heartbeat');

    // 白闪
    await sleep(500);
    await transitions.flashWhite(0.15);
    audioManager.play('fail_buzz', { volume: 0.5 });

    // 定格 ICU 画面 2.5s（碎片已拼好，ICU 全景可见）
    await sleep(2500);

    // 内心独白文字渐显
    var monologue = SVGUtils.text(960, 540,
      '他们说我以后脖子以下都动不了了。\n我说没事，我本来就不爱动。\n他们哭了。',
      {
        'text-anchor': 'middle',
        'dominant-baseline': 'middle',
        fill: '#ffffff',
        'font-size': 32,
        'font-family': 'Noto Sans SC',
        opacity: 0,
        'pointer-events': 'none',
        id: 'a1-monologue',
      }
    );
    // 多行文字用 tspans
    monologue.innerHTML = '';
    var lines = [
      '他们说我以后脖子以下都动不了了。',
      '我说没事，我本来就不爱动。',
      '他们哭了。'
    ];
    for (var li = 0; li < lines.length; li++) {
      var tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      tspan.setAttribute('x', '960');
      tspan.setAttribute('dy', li === 0 ? '0' : '44');
      tspan.textContent = lines[li];
      monologue.appendChild(tspan);
    }

    SVGUtils.svg().appendChild(monologue);

    // 半透明黑色背景让文字可读
    var textBg = SVGUtils.rect(0, 0, W, H, {
      fill: '#000000',
      opacity: 0,
      'pointer-events': 'none',
      id: 'a1-text-bg',
    });
    SVGUtils.svg().insertBefore(textBg, monologue);

    // 动画：背景 + 文字渐显
    await gsap.to(textBg, { opacity: 0.6, duration: 0.8 });
    await gsap.to(monologue, { opacity: 1, duration: 1.2 });
    await sleep(3500);

    // 淡出独白
    await gsap.to([textBg, monologue], { opacity: 0, duration: 0.8 });

    // 黑屏 + 字幕"第1天"
    var dayText = SVGUtils.text(960, 540, '第1天', {
      'text-anchor': 'middle',
      'dominant-baseline': 'middle',
      fill: '#ffffff',
      'font-size': 64,
      'font-family': 'Noto Sans SC',
      'font-weight': '700',
      opacity: 0,
      'pointer-events': 'none',
      id: 'a1-day-text',
    });
    SVGUtils.svg().appendChild(dayText);

    var fullBlack = SVGUtils.rect(0, 0, W, H, {
      fill: '#000000',
      opacity: 0,
      'pointer-events': 'none',
      id: 'a1-full-black',
    });
    SVGUtils.svg().insertBefore(fullBlack, dayText);

    await gsap.to(fullBlack, { opacity: 1, duration: 0.5 });
    await gsap.to(dayText, { opacity: 1, duration: 1.0 });
    await sleep(2000);

    // 自动转场
    SceneManager.goToScene('A2');
  }

  // ============================================================
  //  场景进场动画
  // ============================================================
  function playEnterAnimation() {
    // 引导框渐显
    gsap.fromTo(ghosts,
      { opacity: 0 },
      { opacity: 0.35, duration: 0.6, stagger: 0.1 }
    );

    // 碎片飞入
    for (var i = 0; i < 4; i++) {
      var el = document.getElementById('a1-piece-' + i);
      if (!el) continue;

      var sx = STARTS[i].x + (STARTS[i].x > 0 ? 200 : -200);
      var sy = STARTS[i].y + (STARTS[i].y > 0 ? 150 : -150);

      gsap.fromTo(el,
        {
          attr: { transform: 'translate(' + sx + ', ' + sy + ')' },
          scale: 0.4,
          opacity: 0,
        },
        {
          attr: { transform: 'translate(' + STARTS[i].x + ', ' + STARTS[i].y + ')' },
          scale: 1,
          opacity: 1,
          duration: 0.7,
          delay: 0.2 + i * 0.15,
          ease: 'back.out(1.5)',
        }
      );
    }
  }

  // ============================================================
  //  enter / exit
  // ============================================================
  async function enter() {
    // 重置全局游戏状态（visitOrder、scenesVisited 等全部归零）
    State.resetState();
    console.log('[SCENE_A1] 全局状态已重置');

    // 重置本场景状态
    placed = [false, false, false, false];
    placedCount = 0;
    startedAt = Date.now();
    dragInfo = null;
    flashbackBusy = false;
    ghosts = [];

    // 确保 Canvas 层存在
    getFlashCanvas();

    // 心跳音效
    audioManager.play('heartbeat', { loop: true, volume: 0.35 });

    // 创建 SVG 元素
    createDefs();
    createGhosts();
    createPieces();

    // 入场动画
    playEnterAnimation();
  }

  async function exit() {
    // 停止音频
    audioManager.stop('heartbeat');

    // 清除拖拽状态
    dragInfo = null;
    flashbackBusy = false;

    // 清除 Canvas 层
    removeFlashCanvas();

    console.log('[SCENE_A1] 退出场景');
  }

  // ============================================================
  //  注册
  // ============================================================
  SceneManager.register('A1', { enter: enter, exit: exit });

  console.log('[SCENE_A1] 已注册 — 坠落（拼图）v2.0（Canvas sepia 闪回）');
})();
