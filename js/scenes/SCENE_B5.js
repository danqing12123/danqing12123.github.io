// -*- coding: utf-8 -*-
/**
 * SCENE_B5.js — 手术·骨瓣复位（镊子拖拽）
 *
 * 子任务：
 *  2.5.1 放大视图（Canvas scale x2 按钮 + 双指 pinch）
 *  2.5.2 Canvas 镊子绘制 + 拖拽控制（两段直线，鼠标/触摸）
 *  2.5.3 碎骨片吸附逻辑（距离 < 10px 吸附到镊子尖端）
 *  2.5.4 拖拽到收集杯 hitTest + 加速度掉落判定（speed > threshold → 失败+1）
 *  2.5.5 失败3次 → 医生放弃（state.boneFragmentRemoved = false）+ 伏笔字幕
 *  2.5.6 成功 → 骨瓣复位动画 + 缝合 SVG stroke-dashoffset → 转场 C1
 */
(function () {
  'use strict';

  // ── 内部状态 ──────────────────────────────────────────────────────────────
  let canvas = null, ctx = null;
  let svgLayer = null, container = null;
  let animFrame = null, hammerInst = null;
  let appSvg = null;        // 原始 SVG #app（B5 进入时会隐藏）
  let appSvgParent = null;  // SVG 的父节点
  let b5Root = null;        // B5 自己的容器 div
  let _resizeHandler = null; // ★ 闭包引用，exit() 可访问

  // 视图
  let zoom = 1;
  const panX = { val: 0 }, panY = { val: 0 };

  // 镊子尖端（canvas 逻辑坐标）
  const tweezers = { x: 400, y: 300 };
  let isDragging = false;
  let prevX = 0, prevY = 0, prevTime = 0;

  // 碎骨片
  let fragments = [];
  let heldFrag = null;

  // 收集杯（固定位置，逻辑坐标）
  const CUP = { x: 650, y: 460, r: 36 };

  // 进度
  let collectedCount = 0;
  const TOTAL_FRAGS = 3;

  // 阶段：'playing' | 'doctor_gives_up' | 'success' | 'suturing'
  let phase = 'playing';

  // ── 辅助：坐标换算（canvas 屏幕坐标 → 逻辑坐标）─────────────────────────
  function toLogic(cx, cy) {
    return { x: (cx - panX.val) / zoom, y: (cy - panY.val) / zoom };
  }

  // ★ 放大时增大吸附范围，让操作更容易
  function getAttachRange() {
    return (10 + (zoom > 1 ? 12 : 0));  // zoom=1: 10px, zoom=2: 22px
  }

  function getSpeedThreshold() {
    return (zoom > 1 ? 2.8 : 1.5);       // zoom=1: 1.5px/ms, zoom=2: 2.8px/ms（放大后更宽容）
  }

  // ── 碎骨片初始化 ─────────────────────────────────────────────────────────
  function initFragments() {
    fragments = [
      { id: 0, x: 300, y: 255, r: 5, collected: false, attached: false, color: '#d4c8b0' },
      { id: 1, x: 390, y: 285, r: 4, collected: false, attached: false, color: '#c8bca8' },
      { id: 2, x: 345, y: 325, r: 5, collected: false, attached: false, color: '#dcd0b8' },
    ];
    heldFrag = null;
    collectedCount = 0;
  }

  // ── enter ────────────────────────────────────────────────────────────────
  function enter() {
    // 重置状态
    zoom = 1;
    panX.val = 0;
    panY.val = 0;
    phase = 'playing';
    State.set('boneFailCount', 0);
    State.set('boneFragmentRemoved', false);
    initFragments();

    // ★ B5 是 Canvas+HTML 场景，不能往 SVG #app 里塞 div。
    //    策略：隐藏原始 SVG，在同一父节点下新建 div 容器。
    appSvg = document.getElementById('app');
    if (!appSvg) {
      console.error('[SCENE_B5] 找不到 #app 元素');
      return;
    }
    appSvgParent = appSvg.parentNode;

    // 隐藏原始 SVG（保留状态，exit 时恢复）
    appSvg.style.display = 'none';

    // 创建 B5 独立容器 — 全屏 fixed 铺满视口
    b5Root = document.createElement('div');
    b5Root.id = 'b5-root';
    b5Root.style.cssText =
      'position:fixed;top:0;left:0;width:100vw;height:100vh;' +
      'background:#1a2a4a;z-index:9999;' +
      'display:flex;align-items:center;justify-content:center;overflow:hidden;';
    appSvgParent.appendChild(b5Root);

    // 游戏容器（800×600 居中，transform 缩放）
    container = document.createElement('div');
    container.id = 'b5-container';
    container.style.cssText =
      'position:relative;width:800px;height:600px;' +
      'background:#0a0a0f url(assets/images/backgrounds/bj/bg_09.png) center/cover no-repeat;overflow:hidden;border-radius:4px;' +
      'transform-origin:center center;';
    b5Root.appendChild(container);

    // ★ 响应式缩放 — 等比缩放 800×600 填满视口
    _resizeHandler = function resize() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scaleX = vw / 800;
      const scaleY = vh / 600;
      const s = Math.min(scaleX, scaleY);
      container.style.transform = 'scale(' + s + ')';
      container._scale = s;
    };
    window.addEventListener('resize', _resizeHandler);
    _resizeHandler();

    // HUD
    buildHUD(container);

    // Canvas
    canvas = document.createElement('canvas');
    canvas.id = 'b5-canvas';
    canvas.width = 800;
    canvas.height = 600;
    canvas.style.cssText = 'position:absolute;top:0;left:0;cursor:crosshair;';
    container.appendChild(canvas);
    ctx = canvas.getContext('2d');

    // SVG 缝合层（隐藏）
    svgLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgLayer.setAttribute('viewBox', '0 0 800 600');
    svgLayer.style.cssText =
      'position:absolute;top:0;left:0;width:800px;height:600px;pointer-events:none;opacity:0;';
    container.appendChild(svgLayer);

    // 放大按钮
    buildZoomBtn(container);

    // 绑定事件
    bindEvents();

    // 启动绘制
    loop();

    // 测试钩子
    exposeHooks();
  }

  // ── HUD ──────────────────────────────────────────────────────────────────
  function buildHUD(c) {
    const hud = document.createElement('div');
    hud.style.cssText =
      'position:absolute;top:10px;left:50%;transform:translateX(-50%);' +
      'color:#c8b89a;font-family:Georgia,serif;font-size:13px;' +
      'text-align:center;z-index:10;pointer-events:none;';
    hud.innerHTML =
      '<div style="font-size:15px;letter-spacing:2px;color:#e8d5b8;margin-bottom:4px;">手术·骨瓣复位</div>' +
      '<div style="color:#7a7060;font-size:11px;">上午 9:30</div>' +
      '<div id="b5-hint" style="margin-top:6px;color:#9a8a70;font-size:12px;">' +
        '用镊子夹出碎骨片，拖入右下角收集杯</div>';
    c.appendChild(hud);

    const prog = document.createElement('div');
    prog.id = 'b5-progress';
    prog.style.cssText =
      'position:absolute;top:10px;right:14px;color:#c8b89a;' +
      'font-family:Georgia,serif;font-size:12px;z-index:10;pointer-events:none;';
    prog.textContent = '碎骨片：0 / ' + TOTAL_FRAGS;
    c.appendChild(prog);

    const failEl = document.createElement('div');
    failEl.id = 'b5-fail';
    failEl.style.cssText =
      'position:absolute;top:30px;right:14px;color:#c87060;' +
      'font-family:Georgia,serif;font-size:11px;z-index:10;pointer-events:none;';
    c.appendChild(failEl);

    const zoomTip = document.createElement('div');
    zoomTip.id = 'b5-zoom-tip';
    zoomTip.style.cssText =
      'position:absolute;bottom:52px;left:50%;transform:translateX(-50%);' +
      'color:#7a6850;font-size:11px;z-index:10;pointer-events:none;';
    zoomTip.textContent = '提示：点击"放大"按钮，碎骨片更好夹取';
    c.appendChild(zoomTip);
  }

  // ── 放大按钮 ──────────────────────────────────────────────────────────────
  function buildZoomBtn(c) {
    const btn = document.createElement('button');
    btn.id = 'b5-zoom-btn';
    btn.textContent = '放大';
    btn.style.cssText =
      'position:absolute;bottom:16px;left:16px;z-index:20;' +
      'background:#2a2a3a;color:#c8b89a;border:1px solid #5a5040;' +
      'padding:6px 16px;border-radius:3px;font-size:12px;cursor:pointer;' +
      'font-family:Georgia,serif;letter-spacing:1px;';
    btn.onclick = toggleZoom;
    c.appendChild(btn);
  }

  // ── 放大切换 ──────────────────────────────────────────────────────────────
  function toggleZoom() {
    if (zoom === 1) {
      zoom = 2;
      panX.val = -200;
      panY.val = -150;
      const btn = document.getElementById('b5-zoom-btn');
      if (btn) btn.textContent = '缩小';
      const tip = document.getElementById('b5-zoom-tip');
      if (tip) { tip.textContent = '已放大：镊子更容易夹取碎骨片'; tip.style.opacity = '1'; tip.style.color = '#95c590'; }
    } else {
      zoom = 1;
      panX.val = 0;
      panY.val = 0;
      const btn = document.getElementById('b5-zoom-btn');
      if (btn) btn.textContent = '放大';
      const tip = document.getElementById('b5-zoom-tip');
      if (tip) tip.style.color = '#7a6850';
    }
  }

  // ── 事件绑定 ──────────────────────────────────────────────────────────────
  function bindEvents() {
    canvas.addEventListener('mousedown',  onStart_m);
    canvas.addEventListener('mousemove',  onMove_m);
    canvas.addEventListener('mouseup',    onEnd);
    canvas.addEventListener('mouseleave', onEnd);
    canvas.addEventListener('touchstart',  onStart_t, { passive: false });
    canvas.addEventListener('touchmove',   onMove_t,  { passive: false });
    canvas.addEventListener('touchend',    onEnd,     { passive: false });

    if (typeof Hammer !== 'undefined') {
      hammerInst = new Hammer(canvas, { recognizers: [[Hammer.Pinch]] });
      hammerInst.get('pinch').set({ enable: true });
      hammerInst.on('pinch', function (ev) {
        if (ev.scale > 1.4 && zoom === 1) {
          zoom = 2; panX.val = -200; panY.val = -150;
          const btn = document.getElementById('b5-zoom-btn');
          if (btn) btn.textContent = '缩小';
        } else if (ev.scale < 0.7 && zoom === 2) {
          zoom = 1; panX.val = 0; panY.val = 0;
          const btn = document.getElementById('b5-zoom-btn');
          if (btn) btn.textContent = '放大';
        }
      });
    }
  }

  function onStart_m(e) { onPointerStart(e.offsetX, e.offsetY); }
  function onMove_m(e)  { onPointerMove(e.offsetX, e.offsetY); }
  function onStart_t(e) {
    e.preventDefault();
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const s = container._scale || 1;
    const cx = (t.clientX - rect.left) / s;
    const cy = (t.clientY - rect.top) / s;
    onPointerStart(cx, cy);
  }
  function onMove_t(e) {
    e.preventDefault();
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const s = container._scale || 1;
    const cx = (t.clientX - rect.left) / s;
    const cy = (t.clientY - rect.top) / s;
    onPointerMove(cx, cy);
  }

  function onPointerStart(cx, cy) {
    if (phase !== 'playing') return;
    isDragging = true;
    prevX = cx; prevY = cy; prevTime = Date.now();
    const w = toLogic(cx, cy);
    tweezers.x = w.x; tweezers.y = w.y;
    tryAttach();
  }

  function onPointerMove(cx, cy) {
    if (!isDragging || phase !== 'playing') return;
    const now = Date.now();
    const dt = Math.max(now - prevTime, 1);
    const speed = Math.sqrt((cx - prevX) ** 2 + (cy - prevY) ** 2) / dt;
    prevX = cx; prevY = cy; prevTime = now;

    const w = toLogic(cx, cy);
    tweezers.x = w.x; tweezers.y = w.y;

    if (heldFrag) {
      if (speed > getSpeedThreshold()) { dropFragment(); return; }
      heldFrag.x = tweezers.x;
      heldFrag.y = tweezers.y;
    } else {
      tryAttach();
    }
  }

  function onEnd() {
    if (!isDragging) return;
    isDragging = false;
    if (heldFrag && phase === 'playing') {
      const f = heldFrag;
      const d = Math.sqrt((f.x - CUP.x) ** 2 + (f.y - CUP.y) ** 2);
      if (d < CUP.r + f.r + 10) {
        collectFragment();
      } else {
        heldFrag.attached = false;
        heldFrag = null;
      }
    }
  }

  function tryAttach() {
    if (heldFrag) return;
    for (let i = 0; i < fragments.length; i++) {
      const f = fragments[i];
      if (f.collected) continue;
      const d = Math.sqrt((f.x - tweezers.x) ** 2 + (f.y - tweezers.y) ** 2);
      if (d < getAttachRange() + f.r) {
        f.attached = true;
        heldFrag = f;
        break;
      }
    }
  }

  function dropFragment() {
    if (!heldFrag) return;
    heldFrag.attached = false;
    heldFrag = null;
    State.boneFailCount += 1;
    updateFailLabel();
    if (State.boneFailCount >= 3) triggerDoctorGivesUp();
  }

  function collectFragment() {
    heldFrag.collected = true;
    heldFrag.attached = false;
    heldFrag = null;
    collectedCount += 1;
    const el = document.getElementById('b5-progress');
    if (el) el.textContent = '碎骨片：' + collectedCount + ' / ' + TOTAL_FRAGS;
    if (collectedCount >= TOTAL_FRAGS) triggerSuccess();
  }

  function updateFailLabel() {
    const el = document.getElementById('b5-fail');
    if (el) el.textContent = State.boneFailCount > 0
      ? ('掉落 ' + State.boneFailCount + '/3 次') : '';
  }

  // ── 失败3次：医生放弃 ─────────────────────────────────────────────────────
  function triggerDoctorGivesUp() {
    phase = 'doctor_gives_up';
    State.set('boneFragmentRemoved', false);
    cancelAnimationFrame(animFrame);

    const box = document.createElement('div');
    box.style.cssText =
      'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);' +
      'text-align:center;z-index:30;';
    box.innerHTML =
      '<div style="color:#c8b89a;font-family:Georgia,serif;font-size:16px;' +
        'line-height:2;letter-spacing:1px;">' +
        '<span style="color:#7a7060;font-size:12px;">医生（叹气）</span><br>' +
        '"算了，不影响，装回去。"' +
      '</div>' +
      '<div id="b5-foreshadow" style="margin-top:20px;color:#c87060;font-size:13px;' +
        'letter-spacing:1px;opacity:0;transition:opacity 1.2s;">' +
        '⚠️ 这可能影响长期稳定性' +
      '</div>';
    container.appendChild(box);

    setTimeout(function () {
      const fs = document.getElementById('b5-foreshadow');
      if (fs) fs.style.opacity = '1';
    }, 1200);

    setTimeout(playClosingAndTransition, 4000);
  }

  // ── 成功：全部碎骨片清理 ──────────────────────────────────────────────────
  function triggerSuccess() {
    phase = 'success';
    State.set('boneFragmentRemoved', true);
    cancelAnimationFrame(animFrame);

    const msg = document.createElement('div');
    msg.style.cssText =
      'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);' +
      'text-align:center;z-index:30;';
    msg.innerHTML =
      '<div style="color:#95c590;font-family:Georgia,serif;font-size:15px;' +
        'letter-spacing:2px;">碎骨片清理完毕</div>' +
      '<div style="color:#9a9080;font-size:12px;margin-top:10px;">正在复位骨瓣…</div>';
    container.appendChild(msg);

    setTimeout(playClosingAndTransition, 1500);
  }

  // ── 缝合动画 + 转场 C1 ────────────────────────────────────────────────────
  function playClosingAndTransition() {
    phase = 'suturing';
    ctx.clearRect(0, 0, 800, 600);
    drawBackground(ctx);
    drawBoneWindow(ctx);

    // SVG 缝合线
    svgLayer.style.opacity = '1';
    svgLayer.innerHTML = '';

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d',
      'M 270 260 C 310 200, 430 200, 480 260 ' +
      'C 490 280, 490 300, 470 310 ' +
      'C 450 320, 380 330, 330 320 ' +
      'C 280 310, 265 290, 270 260');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#c8a87a');
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('stroke-linecap', 'round');
    svgLayer.appendChild(path);

    const totalLen = path.getTotalLength ? path.getTotalLength() : 420;
    path.style.strokeDasharray = totalLen + '';
    path.style.strokeDashoffset = totalLen + '';

    const progressEl = document.getElementById('b5-progress');

    if (typeof gsap !== 'undefined') {
      gsap.to(path, {
        strokeDashoffset: 0,
        duration: 3,
        ease: 'none',
        onUpdate: function () {
          const pct = Math.round((1 - parseFloat(path.style.strokeDashoffset) / totalLen) * 100);
          if (progressEl) progressEl.textContent = '缝合中… ' + pct + '%';
        },
        onComplete: onSutureComplete,
      });
    } else {
      requestAnimationFrame(function () {
        path.style.transition = 'stroke-dashoffset 3s linear';
        path.style.strokeDashoffset = '0';
      });
      setTimeout(onSutureComplete, 3200);
    }

    playHeartbeat();
  }

  function onSutureComplete() {
    const el = document.getElementById('b5-progress');
    if (el) el.textContent = '缝合完成';

    const endMsg = document.createElement('div');
    endMsg.style.cssText =
      'position:absolute;bottom:60px;left:50%;transform:translateX(-50%);' +
      'color:#c8b89a;font-family:Georgia,serif;font-size:14px;' +
      'text-align:center;letter-spacing:1px;z-index:30;';
    endMsg.textContent = '手术完成。现在等待。';
    container.appendChild(endMsg);

    setTimeout(function () {
      SceneManager.goToScene('C1');
    }, 2500);
  }

  // ── 心跳音 ────────────────────────────────────────────────────────────────
  function playHeartbeat() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      function beat(t) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.connect(g); g.connect(ac.destination);
        o.type = 'sine'; o.frequency.value = 60;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.15, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.start(t); o.stop(t + 0.35);
      }
      for (let i = 0; i < 12; i++) beat(ac.currentTime + i * 0.85);
    } catch (e) {}
  }

  // ── rAF 主循环 ────────────────────────────────────────────────────────────
  function loop() {
    if (phase !== 'playing') return;
    ctx.clearRect(0, 0, 800, 600);
    ctx.save();
    ctx.translate(panX.val, panY.val);
    ctx.scale(zoom, zoom);
    drawBackground(ctx);
    drawBoneWindow(ctx);
    drawCup(ctx);
    drawFragments(ctx);
    drawTweezers(ctx);
    ctx.restore();
    if (zoom === 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200,184,154,0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(2, 2, 796, 596);
      ctx.restore();
    }
    animFrame = requestAnimationFrame(loop);
  }

  // ── 绘制函数 ──────────────────────────────────────────────────────────────
  function drawBackground(c) {
    c.fillStyle = '#0d1810';
    c.fillRect(0, 0, 800, 600);
    const grd = c.createRadialGradient(400, 0, 0, 400, 0, 350);
    grd.addColorStop(0, 'rgba(255,255,240,0.06)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grd;
    c.fillRect(0, 0, 800, 600);
    c.fillStyle = '#1a2820';
    c.beginPath();
    c.roundRect ? c.roundRect(180, 160, 440, 320, 8) : c.rect(180, 160, 440, 320);
    c.fill();
  }

  function drawBoneWindow(c) {
    c.fillStyle = '#d4c8a8';
    c.beginPath();
    c.ellipse(370, 290, 140, 110, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1a1010';
    c.beginPath();
    c.ellipse(375, 288, 85, 70, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c8bca0';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(375, 288, 85, 70, 0, 0, Math.PI * 2);
    c.stroke();
  }

  function drawCup(c) {
    c.fillStyle = 'rgba(80,120,100,0.3)';
    c.beginPath();
    c.arc(CUP.x, CUP.y, CUP.r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#4a8060';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#9aaf9a';
    c.font = '11px Georgia';
    c.textAlign = 'center';
    c.fillText('收集杯', CUP.x, CUP.y + CUP.r + 14);
    if (collectedCount > 0) {
      c.fillStyle = '#95c590';
      c.font = 'bold 14px Georgia';
      c.fillText(collectedCount + '', CUP.x, CUP.y + 5);
    }
  }

  function drawFragments(c) {
    for (let i = 0; i < fragments.length; i++) {
      const f = fragments[i];
      if (f.collected) continue;
      c.fillStyle = f.attached ? '#ffeecc' : f.color;
      c.shadowColor = f.attached ? 'rgba(255,220,100,0.6)' : 'rgba(200,184,154,0.4)';
      c.shadowBlur = f.attached ? 8 : 4;
      c.beginPath();
      c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }
  }

  function drawTweezers(c) {
    const tx = tweezers.x, ty = tweezers.y;
    const armLen = 40;
    const spread = heldFrag ? 2 : 6;
    c.strokeStyle = '#c8c8d8';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(tx - spread, ty);
    c.lineTo(tx - spread / 2, ty - armLen * 0.4);
    c.lineTo(tx - spread * 0.8, ty - armLen);
    c.stroke();
    c.beginPath();
    c.moveTo(tx + spread, ty);
    c.lineTo(tx + spread / 2, ty - armLen * 0.4);
    c.lineTo(tx + spread * 0.8, ty - armLen);
    c.stroke();
    c.fillStyle = heldFrag ? '#ffeecc' : '#e0e0f0';
    c.beginPath();
    c.arc(tx, ty, 3, 0, Math.PI * 2);
    c.fill();
  }

  // ── 测试钩子 ──────────────────────────────────────────────────────────────
  function exposeHooks() {
    window.__B5_TEST__ = {
      simulateSuccess: function () {
        if (phase !== 'playing') return;
        for (let i = 0; i < fragments.length; i++) {
          fragments[i].x = CUP.x;
          fragments[i].y = CUP.y;
          fragments[i].collected = true;
        }
        collectedCount = TOTAL_FRAGS;
        cancelAnimationFrame(animFrame);
        triggerSuccess();
      },
      simulateDoctorGivesUp: function () {
        if (phase !== 'playing') return;
        cancelAnimationFrame(animFrame);
        State.set('boneFailCount', 3);
        triggerDoctorGivesUp();
      },
      skipToSuture: function () {
        if (phase === 'playing') {
          cancelAnimationFrame(animFrame);
          State.set('boneFragmentRemoved', true);
          phase = 'success';
        }
        playClosingAndTransition();
      },
      getState: function () {
        return {
          phase: phase,
          collected: collectedCount,
          failCount: State.get('boneFailCount'),
          boneFragmentRemoved: State.get('boneFragmentRemoved'),
          zoom: zoom,
        };
      },
    };
  }

  // ── exit ─────────────────────────────────────────────────────────────────
  function exit() {
    cancelAnimationFrame(animFrame);
    animFrame = null;
    if (hammerInst) { hammerInst.destroy(); hammerInst = null; }
    if (canvas) {
      canvas.removeEventListener('mousedown',  onStart_m);
      canvas.removeEventListener('mousemove',  onMove_m);
      canvas.removeEventListener('mouseup',    onEnd);
      canvas.removeEventListener('mouseleave', onEnd);
      canvas.removeEventListener('touchstart',  onStart_t);
      canvas.removeEventListener('touchmove',   onMove_t);
      canvas.removeEventListener('touchend',    onEnd);
    }
    window.__B5_TEST__ = null;

    // 清理 resize 监听
    if (_resizeHandler) {
      window.removeEventListener('resize', _resizeHandler);
      _resizeHandler = null;
    }

    // 恢复原始 SVG #app
    if (appSvg) {
      appSvg.style.display = '';
    }
    // 移除 B5 容器
    if (b5Root && b5Root.parentNode) {
      b5Root.parentNode.removeChild(b5Root);
    }
    b5Root = null;
    container = null;
    canvas = null;
    ctx = null;
    svgLayer = null;
    appSvg = null;
    appSvgParent = null;

    console.log('[SCENE_B5] exit');
  }

  // ── 注册 ─────────────────────────────────────────────────────────────────
  if (typeof SceneManager !== 'undefined') {
    SceneManager.register('B5', { enter: enter, exit: exit });
    console.log('[SCENE_B5] 已注册 — 手术·骨瓣复位');
  }

})();
