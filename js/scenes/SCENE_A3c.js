/**
 * SCENE_A3c.js — 深夜独自查资料（拖拽卡片匹配）
 *
 * Phase 1.6 — 5 个子任务：
 *   1.6.1 左右卡片堆（SVG <rect>，红色/绿色边框）
 *   1.6.2 SVG native Drag & Drop（mousedown → mousemove → mouseup）
 *   1.6.3 关键词匹配判定（"截瘫" / "C4" / "高位截瘫"）
 *   1.6.4 概率显示（SVG <text> 逐字打印）
 *   1.6.5 操作质量判定（<30秒 +5，拖错多次 -5）
 *
 * 条件难度：
 *   - choseWords === "不想麻烦你们" → 降低难度
 *     （提前显示提示文字，放宽时间至45秒）
 *
 * 技术要点：
 *   - 全部 SVG 元素，无 Canvas/WebGL
 *   - SVG 原生 mousedown/mousemove/mouseup 拖拽（不用 HTML5 Drag & Drop）
 *   - GSAP 逐字打印动画
 *   - State.js 读写（cardsMatched / successProbability / operationQuality）
 */
(function () {
  'use strict';

  // ═══════════════════════════════════════════
  //  常量
  // ═══════════════════════════════════════════
  const W = 1920;
  const H = 1080;

  // 卡片数据：6 张卡片，4 张可匹配，2 张不相关
  const CARDS = [
    // 左侧 — 失败案例（红色边框 #e25a4a）
    { id: 0, side: 'left',  text: 'C4截瘫患者A\n术后三月无改善',     keywords: ['截瘫', 'C4'],       match: true },
    { id: 1, side: 'left',  text: '帕金森患者\n脑机接口无效',        keywords: [],                   match: false },
    { id: 2, side: 'left',  text: '高位截瘫患者B\n神经信号衰减',      keywords: ['高位截瘫'],          match: true },
    // 右侧 — 成功案例（绿色边框 #5a9e6e）
    { id: 3, side: 'right', text: 'C4截瘫患者D\n恢复部分手指功能',    keywords: ['截瘫', 'C4'],       match: true },
    { id: 4, side: 'right', text: '脑卒中患者\n康复训练无效',         keywords: [],                   match: false },
    { id: 5, side: 'right', text: '高位截瘫患者E\n两年后可行走',      keywords: ['高位截瘫'],          match: true },
  ];

  // 匹配关键词
  const MATCH_KEYWORDS = ['截瘫', 'C4', '高位截瘫'];

  // 拖放区
  const DROP_ZONE = { x: 560, y: 320, w: 800, h: 450 };
  const LEFT_COL = { x: 80, w: 420 };
  const RIGHT_COL = { x: 1420, w: 420 };
  const CARD_W = 360;
  const CARD_H = 110;

  // 颜色
  const COLOR_FAIL = '#e25a4a';    // 失败案例红色
  const COLOR_WIN  = '#5a9e6e';    // 成功案例绿色
  const COLOR_DROP = 'rgba(180,200,220,0.4)';

  // 时间阈值
  const EASY_TIME_LIMIT = 45;  // 降低难度时
  const NORMAL_TIME_LIMIT = 30;

  // ═══════════════════════════════════════════
  //  模块私有变量
  // ═══════════════════════════════════════════
  let ui = {};                // SVG 子元素引用
  let dragState = null;       // 当前拖拽状态
  let matchedCount = 0;       // 已匹配卡片数
  let wrongAttempts = 0;      // 拖错次数
  let sceneStartTime = 0;     // 场景开始时间戳
  let finished = false;       // 场景是否已完成
  let isEasyMode = false;     // 降低难度模式
  let matchSlots = {};        // { cardId: slotIndex } 已入住卡片
  let nextSlot = 0;           // 下一个空位索引

  SceneManager.register('A3c', {

    enter: async function () {
      var svg = SVGUtils.svg();
      svg.setAttribute('viewBox', '0 0 1920 1080');
      while (svg.firstChild) svg.firstChild.remove();

      // 重置状态
      ui = {};
      dragState = null;
      matchedCount = 0;
      wrongAttempts = 0;
      finished = false;
      matchSlots = {};
      nextSlot = 0;

      // 检查是否降低难度
      var words = State.get('chosenWords');
      isEasyMode = (words === '不想麻烦你们');
      console.log('[A3c] chosenWords:', words, '| easyMode:', isEasyMode);

      // ─── 构建 UI ───────────────────────────
      buildBackground(svg);
      buildRoomAtmosphere(svg);
      buildSceneText(svg);
      buildColumnHeaders(svg);
      buildCardPiles(svg);
      buildDropZone(svg);
      buildSubmitButton(svg);
      buildReturnButton(svg);
      if (isEasyMode) buildHintText(svg);

      // ─── 入场动画 ──────────────────────────
      await animateEntrance();

      // ─── 开始计时 ──────────────────────────
      sceneStartTime = Date.now();
      console.log('[A3c] 场景就绪，开始计时');
    },

    exit: async function () {
      dragState = null;
      ui = {};
      matchSlots = {};
    },
  });

  // ═══════════════════════════════════════════
  //  构建函数
  // ═══════════════════════════════════════════

  /**
   * 背景层：深夜房间
   */
  function buildBackground(svg) {
    // 暗色房间背景
    var bg = SVGUtils.rect(0, 0, W, H, {
      fill: '#0a0e14',
    });
    svg.appendChild(bg);

    // 平板屏幕光晕（冷白光）
    var glow = SVGUtils.rect(400, 60, 1120, 800, {
      fill: 'url(#tabletGlow)', rx: 30,
    });
    // 创建渐变
    buildTabletGlowDef(svg);
    glow.setAttribute('opacity', '0.15');
    svg.appendChild(glow);
  }

  /**
   * 平板屏幕径向渐变定义
   */
  function buildTabletGlowDef(svg) {
    var defs = SVGUtils.create('defs', {});
    var rad = SVGUtils.create('radialGradient', {
      id: 'tabletGlow', cx: '50%', cy: '40%', r: '60%',
    });
    // 中心亮白 → 边缘暗
    for (var i = 0; i < 4; i++) {
      var stopColors = [
        { offset: '0%',   color: '#c8ddf0', opacity: 0.4 },
        { offset: '40%',  color: '#6a8daa', opacity: 0.15 },
        { offset: '75%',  color: '#1a2a3a', opacity: 0.05 },
        { offset: '100%', color: '#0a0e14', opacity: 0 },
      ];
      var stop = SVGUtils.create('stop', {
        offset: stopColors[i].offset,
        'stop-color': stopColors[i].color,
        'stop-opacity': stopColors[i].opacity,
      });
      rad.appendChild(stop);
    }
    defs.appendChild(rad);
    svg.appendChild(defs);
  }

  /**
   * 房间氛围：台灯光线、书桌线条
   */
  function buildRoomAtmosphere(svg) {
    // 桌面线条
    var desk = SVGUtils.line(0, 700, W, 700, {
      stroke: 'rgba(40,50,60,0.3)', 'stroke-width': 1,
    });
    svg.appendChild(desk);

    // 卷起的纸张角落（右下角装饰）
    var paper = SVGUtils.rect(1650, 750, 200, 140, {
      fill: 'rgba(30,35,40,0.5)', rx: 3,
      stroke: 'rgba(60,70,80,0.2)', 'stroke-width': 1,
    });
    svg.appendChild(paper);
  }

  /**
   * 场景主文字：顶部叙事
   */
  function buildSceneText(svg) {
    ui.sceneTextG = SVGUtils.create('g', { id: 'scene-text', opacity: '0' });

    var title = SVGUtils.text(W / 2, 55, '深夜 · 独自研究', {
      'text-anchor': 'middle', 'font-size': 22,
      fill: 'rgba(180,200,220,0.7)',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': '4',
    });
    ui.sceneTextG.appendChild(title);

    var subtitle = SVGUtils.text(W / 2, 90,
      '你把能查到的脑机接口案例都翻了一遍。', {
        'text-anchor': 'middle', 'font-size': 16,
        fill: 'rgba(160,180,200,0.5)',
        'font-family': 'Noto Sans SC, sans-serif',
      });
    ui.sceneTextG.appendChild(subtitle);

    svg.appendChild(ui.sceneTextG);
  }

  /**
   * 左右列标题
   */
  function buildColumnHeaders(svg) {
    // 左侧 — 失败案例
    var leftHeader = SVGUtils.create('g', { id: 'left-header', opacity: '0' });
    var leftBadge = SVGUtils.rect(LEFT_COL.x + (LEFT_COL.w - CARD_W) / 2, 210, CARD_W, 38, {
      fill: 'rgba(226,90,74,0.08)', rx: 6,
      stroke: 'rgba(226,90,74,0.3)', 'stroke-width': 1,
    });
    leftHeader.appendChild(leftBadge);
    var leftLabel = SVGUtils.text(LEFT_COL.x + LEFT_COL.w / 2, 236, '✕ 失败案例', {
      'text-anchor': 'middle', 'font-size': 16,
      fill: 'rgba(226,90,74,0.7)',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': '2',
    });
    leftHeader.appendChild(leftLabel);
    svg.appendChild(leftHeader);
    ui.leftHeader = leftHeader;

    // 右侧 — 成功案例
    var rightHeader = SVGUtils.create('g', { id: 'right-header', opacity: '0' });
    var rightBadge = SVGUtils.rect(RIGHT_COL.x + (RIGHT_COL.w - CARD_W) / 2, 210, CARD_W, 38, {
      fill: 'rgba(90,158,110,0.08)', rx: 6,
      stroke: 'rgba(90,158,110,0.3)', 'stroke-width': 1,
    });
    rightHeader.appendChild(rightBadge);
    var rightLabel = SVGUtils.text(RIGHT_COL.x + RIGHT_COL.w / 2, 236, '✓ 成功案例', {
      'text-anchor': 'middle', 'font-size': 16,
      fill: 'rgba(90,158,110,0.7)',
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': '2',
    });
    rightHeader.appendChild(rightLabel);
    svg.appendChild(rightHeader);
    ui.rightHeader = rightHeader;
  }

  /**
   * 左右卡片堆
   */
  function buildCardPiles(svg) {
    ui.cardsContainer = SVGUtils.create('g', { id: 'cards-container', opacity: '0' });

    for (var i = 0; i < CARDS.length; i++) {
      var card = CARDS[i];
      var col = card.side === 'left' ? LEFT_COL : RIGHT_COL;
      // 计算 Y（3张卡片均布）
      var idxInCol = CARDS.filter(function (c) { return c.side === card.side; })
        .indexOf(card);
      var cardY = 275 + idxInCol * (CARD_H + 20);
      var cardX = col.x + (col.w - CARD_W) / 2;
      var borderColor = card.side === 'left' ? COLOR_FAIL : COLOR_WIN;

      var cardG = buildSingleCard(card, cardX, cardY, borderColor);
      ui.cardsContainer.appendChild(cardG);
    }

    svg.appendChild(ui.cardsContainer);
  }

  /**
   * 创建单张卡片
   */
  function buildSingleCard(card, x, y, borderColor) {
    var g = SVGUtils.create('g', {
      'data-card-id': card.id,
      'data-match': card.match ? 'true' : 'false',
      'class': 'draggable-card',
    });

    // 卡片背景
    var bgRect = SVGUtils.rect(x, y, CARD_W, CARD_H, {
      fill: '#151a20', rx: 8,
      stroke: borderColor, 'stroke-width': 1.5, 'stroke-opacity': '0.5',
    });
    g.appendChild(bgRect);

    // 顶部颜色条
    var colorBar = SVGUtils.rect(x + 4, y + 4, CARD_W - 8, 3, {
      fill: borderColor, rx: 2, opacity: '0.6',
    });
    g.appendChild(colorBar);

    // 文字（可能有两行）
    var lines = card.text.split('\n');
    for (var j = 0; j < lines.length; j++) {
      var lineY = y + 38 + j * 28;
      var fontSize = j === 0 ? 15 : 13;
      var opacity = j === 0 ? '0.9' : '0.55';
      var txt = SVGUtils.text(x + CARD_W / 2, lineY, lines[j], {
        'text-anchor': 'middle',
        'font-size': fontSize,
        fill: '#d0d8e0',
        'fill-opacity': opacity,
        'font-family': 'Noto Sans SC, sans-serif',
      });
      g.appendChild(txt);
    }

    // 原始位置（用于回弹）
    g.setAttribute('data-orig-x', x);
    g.setAttribute('data-orig-y', y);

    g.style.cursor = 'grab';

    // ─── 拖拽事件 ───────────────────────────
    g.addEventListener('mousedown', function (e) {
      if (finished) return;
      if (matchSlots[card.id] !== undefined) return; // 已匹配不可拖
      startDrag(e, card, g);
    });

    return g;
  }

  /**
   * 中央拖放区
   */
  function buildDropZone(svg) {
    ui.dropZone = SVGUtils.create('g', { id: 'drop-zone', opacity: '0' });

    // 虚线边框矩形
    var dzRect = SVGUtils.rect(DROP_ZONE.x, DROP_ZONE.y, DROP_ZONE.w, DROP_ZONE.h, {
      fill: 'rgba(30,40,50,0.3)', rx: 16,
      stroke: 'rgba(150,180,200,0.35)', 'stroke-width': 2,
      'stroke-dasharray': '10,6',
    });
    ui.dropZone.appendChild(dzRect);

    // 标题文字
    var dzTitle = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + 50, '我的情况', {
        'text-anchor': 'middle', 'font-size': 24,
        fill: 'rgba(200,215,230,0.6)',
        'font-family': 'Noto Sans SC, sans-serif',
        'letter-spacing': '4',
      });
    ui.dropZone.appendChild(dzTitle);

    // 提示文字
    var dzHint = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + 90, '将与「截瘫 / C4损伤 / 高位截瘫」相关的案例拖到这里', {
        'text-anchor': 'middle', 'font-size': 14,
        fill: 'rgba(140,160,180,0.4)',
        'font-family': 'Noto Sans SC, sans-serif',
      });
    ui.dropZone.appendChild(dzHint);

    // 4 个匹配槽位（初始不可见）
    ui.matchSlots = SVGUtils.create('g', { id: 'match-slots' });
    var slotW = 320;
    var slotH = 80;
    var startX = DROP_ZONE.x + (DROP_ZONE.w - slotW * 2 - 40) / 2;
    for (var s = 0; s < 4; s++) {
      var sx = startX + (s % 2) * (slotW + 40);
      var sy = DROP_ZONE.y + 140 + Math.floor(s / 2) * (slotH + 30);
      var slot = SVGUtils.rect(sx, sy, slotW, slotH, {
        fill: 'rgba(40,50,60,0.25)', rx: 8,
        stroke: 'rgba(100,130,150,0.2)', 'stroke-width': 1,
        'stroke-dasharray': '6,4',
      });
      slot.setAttribute('data-slot', s);
      ui.matchSlots.appendChild(slot);
    }
    ui.dropZone.appendChild(ui.matchSlots);

    svg.appendChild(ui.dropZone);
  }

  /**
   * 提交按钮（完成匹配后显示）
   */
  function buildSubmitButton(svg) {
    ui.submitBtn = SVGUtils.create('g', { id: 'submit-btn', opacity: '0' });
    ui.submitBtn.style.cursor = 'pointer';

    var btnRect = SVGUtils.rect(DROP_ZONE.x + DROP_ZONE.w / 2 - 70,
      DROP_ZONE.y + DROP_ZONE.h - 70, 140, 44, {
        fill: 'rgba(90,158,110,0.25)', rx: 22,
        stroke: 'rgba(90,158,110,0.5)', 'stroke-width': 1.5,
      });
    ui.submitBtn.appendChild(btnRect);

    var btnTxt = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + DROP_ZONE.h - 43, '查看结论', {
        'text-anchor': 'middle', 'font-size': 16,
        fill: 'rgba(160,210,180,0.8)',
        'font-family': 'Noto Sans SC, sans-serif',
      });
    ui.submitBtn.appendChild(btnTxt);

    ui.submitBtn.addEventListener('click', function () {
      if (!finished && matchedCount >= 4) {
        showConclusion();
      }
    });
    ui.submitBtn.addEventListener('mouseenter', function () {
      if (finished) return;
      btnRect.setAttribute('stroke-opacity', '0.9');
      btnRect.setAttribute('fill', 'rgba(90,158,110,0.35)');
    });
    ui.submitBtn.addEventListener('mouseleave', function () {
      btnRect.setAttribute('stroke-opacity', '0.5');
      btnRect.setAttribute('fill', 'rgba(90,158,110,0.25)');
    });

    svg.appendChild(ui.submitBtn);
  }

  /**
   * 降低难度提示文字
   */
  function buildHintText(svg) {
    ui.hintText = SVGUtils.create('g', { id: 'hint-text', opacity: '0' });

    var hintBg = SVGUtils.rect(640, 125, 640, 36, {
      fill: 'rgba(90,158,110,0.08)', rx: 8,
    });
    ui.hintText.appendChild(hintBg);

    var hintTxt = SVGUtils.text(W / 2, 148,
      '💡 提示：寻找与「C4脊髓损伤 / 高位截瘫」关键词匹配的案例', {
        'text-anchor': 'middle', 'font-size': 14,
        fill: 'rgba(140,200,160,0.7)',
        'font-family': 'Noto Sans SC, sans-serif',
      });
    ui.hintText.appendChild(hintTxt);

    svg.appendChild(ui.hintText);
  }

  /**
   * 返回按钮
   */
  function buildReturnButton(svg) {
    ui.returnBtn = SVGUtils.create('g', { id: 'return-btn', opacity: '0' });
    ui.returnBtn.style.cursor = 'pointer';

    var btnRect = SVGUtils.rect(W - 200, 30, 160, 48, {
      fill: 'rgba(20,22,30,0.85)', rx: 24,
      stroke: 'rgba(255,255,255,0.2)', 'stroke-width': 1,
    });
    ui.returnBtn.appendChild(btnRect);

    var btnIcon = SVGUtils.text(W - 120, 48, '←', {
      'text-anchor': 'middle', 'font-size': 14,
      fill: 'rgba(255,255,255,0.5)',
      'font-family': 'Noto Sans SC, sans-serif',
    });
    ui.returnBtn.appendChild(btnIcon);

    var btnTxt = SVGUtils.text(W - 80, 60, '返回', {
      'text-anchor': 'middle', 'font-size': 16,
      fill: 'rgba(255,255,255,0.6)',
      'font-family': 'Noto Sans SC, sans-serif',
    });
    ui.returnBtn.appendChild(btnTxt);

    ui.returnBtn.addEventListener('click', function () {
      finishAndReturn();
    });
    ui.returnBtn.addEventListener('mouseenter', function () {
      btnRect.setAttribute('stroke', 'rgba(255,255,255,0.5)');
    });
    ui.returnBtn.addEventListener('mouseleave', function () {
      btnRect.setAttribute('stroke', 'rgba(255,255,255,0.2)');
    });

    svg.appendChild(ui.returnBtn);
  }

  // ═══════════════════════════════════════════
  //  拖拽系统
  // ═══════════════════════════════════════════

  /**
   * 开始拖拽
   */
  function startDrag(e, card, originalG) {
    e.preventDefault();

    var svg = SVGUtils.svg();
    var svgRect = svg.getBoundingClientRect();
    var scaleX = W / svgRect.width;
    var scaleY = H / svgRect.height;

    // 原始卡片位置
    var origX = parseFloat(originalG.getAttribute('data-orig-x'));
    var origY = parseFloat(originalG.getAttribute('data-orig-y'));

    // 创建拖拽幽灵元素
    var ghost = SVGUtils.create('g', { id: 'drag-ghost' });

    // 幽灵卡片（半透明、放大、阴影效果）
    var ghostBg = SVGUtils.rect(0, 0, CARD_W, CARD_H, {
      fill: '#1a2028', rx: 8,
      stroke: card.side === 'left' ? COLOR_FAIL : COLOR_WIN,
      'stroke-width': 2, 'stroke-opacity': '0.8',
      filter: 'url(#cardShadow)',
    });
    ghost.appendChild(ghostBg);

    // 文字（复制）
    var lines = card.text.split('\n');
    for (var j = 0; j < lines.length; j++) {
      var fontSize = j === 0 ? 15 : 13;
      var opacity = j === 0 ? '0.95' : '0.6';
      var txt = SVGUtils.text(CARD_W / 2, 38 + j * 28, lines[j], {
        'text-anchor': 'middle', 'font-size': fontSize,
        fill: '#e0e8f0', 'fill-opacity': opacity,
        'font-family': 'Noto Sans SC, sans-serif',
      });
      ghost.appendChild(txt);
    }

    svg.appendChild(ghost);

    // 阴影滤镜
    if (!document.getElementById('cardShadow')) {
      var defs = SVGUtils.create('defs', {});
      var filter = SVGUtils.create('filter', {
        id: 'cardShadow', x: '-20%', y: '-20%', width: '140%', height: '140%',
      });
      var blur = SVGUtils.create('feGaussianBlur', {
        in: 'SourceAlpha', stdDeviation: '6', result: 'blur',
      });
      var offset = SVGUtils.create('feOffset', { dx: '0', dy: '4', result: 'offsetBlur' });
      var merge = SVGUtils.create('feMerge', {});
      var mn1 = SVGUtils.create('feMergeNode', { in: 'offsetBlur' });
      var mn2 = SVGUtils.create('feMergeNode', { in: 'SourceGraphic' });
      merge.appendChild(mn1);
      merge.appendChild(mn2);
      filter.appendChild(blur);
      filter.appendChild(offset);
      filter.appendChild(merge);
      defs.appendChild(filter);
      svg.appendChild(defs);
    }

    // 原始卡片变暗
    originalG.setAttribute('opacity', '0.3');

    // 初始化拖拽状态
    var startMouseX = e.clientX;
    var startMouseY = e.clientY;

    dragState = {
      card: card,
      originalG: originalG,
      ghost: ghost,
      origX: origX,
      origY: origY,
      scaleX: scaleX,
      scaleY: scaleY,
      startMouseX: startMouseX,
      startMouseY: startMouseY,
      ghostX: (startMouseX - svgRect.left) * scaleX - CARD_W / 2,
      ghostY: (startMouseY - svgRect.top) * scaleY - CARD_H / 2,
    };

    // 初始定位幽灵
    updateGhostPosition(startMouseX, startMouseY, svgRect);

    // 全局监听移动和释放
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);

    // 游标样式
    document.body.style.cursor = 'grabbing';
    // 禁止选择文字
    document.body.style.userSelect = 'none';
  }

  /**
   * 拖拽移动
   */
  function onDragMove(e) {
    if (!dragState) return;

    var svg = SVGUtils.svg();
    var svgRect = svg.getBoundingClientRect();
    updateGhostPosition(e.clientX, e.clientY, svgRect);
  }

  /**
   * 更新幽灵元素位置
   */
  function updateGhostPosition(clientX, clientY, svgRect) {
    var scaleX = W / svgRect.width;
    var scaleY = H / svgRect.height;
    var gx = (clientX - svgRect.left) * scaleX - CARD_W / 2;
    var gy = (clientY - svgRect.top) * scaleY - CARD_H / 2;

    dragState.ghost.setAttribute('transform',
      'translate(' + gx + ',' + gy + ')');
    dragState.ghostX = gx;
    dragState.ghostY = gy;
  }

  /**
   * 拖拽结束
   */
  function onDragEnd(e) {
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';

    if (!dragState) return;

    var ghost = dragState.ghost;
    var originalG = dragState.originalG;
    var card = dragState.card;

    // 移除幽灵
    if (ghost && ghost.parentNode) {
      ghost.parentNode.removeChild(ghost);
    }

    // 检查是否落在拖放区
    var cx = dragState.ghostX + CARD_W / 2;
    var cy = dragState.ghostY + CARD_H / 2;

    if (isInsideDropZone(cx, cy)) {
      // 在拖放区内 → 尝试匹配
      if (card.match) {
        handleMatch(card, originalG);
      } else {
        handleMismatch(card, originalG);
      }
    } else {
      // 不在拖放区 → 弹回原位
      snapBack(originalG);
    }

    dragState = null;
  }

  /**
   * 判断坐标是否在拖放区内
   */
  function isInsideDropZone(x, y) {
    return x >= DROP_ZONE.x && x <= DROP_ZONE.x + DROP_ZONE.w &&
           y >= DROP_ZONE.y && y <= DROP_ZONE.y + DROP_ZONE.h;
  }

  /**
   * 弹回原位
   */
  function snapBack(g) {
    var ox = parseFloat(g.getAttribute('data-orig-x'));
    var oy = parseFloat(g.getAttribute('data-orig-y'));
    g.setAttribute('opacity', '1');
    gsap.to(g, {
      x: 0, y: 0, duration: 0.3, ease: 'power2.out',
    });
  }

  // ═══════════════════════════════════════════
  //  匹配逻辑
  // ═══════════════════════════════════════════

  /**
   * 匹配成功
   */
  function handleMatch(card, originalG) {
    matchedCount++;
    matchSlots[card.id] = nextSlot;
    console.log('[A3c] 匹配成功！card:', card.id, '总计:', matchedCount, '/4');

    // 移入对应的匹配槽位
    var slotW = 320;
    var slotH = 80;
    var startX = DROP_ZONE.x + (DROP_ZONE.w - slotW * 2 - 40) / 2;
    var sx = startX + (nextSlot % 2) * (slotW + 40);
    var sy = DROP_ZONE.y + 140 + Math.floor(nextSlot / 2) * (slotH + 30);

    // 缩放并移动到槽位
    originalG.setAttribute('opacity', '1');
    gsap.to(originalG, {
      x: sx - parseFloat(originalG.getAttribute('data-orig-x')),
      y: sy - parseFloat(originalG.getAttribute('data-orig-y')),
      scaleX: slotW / CARD_W,
      scaleY: slotH / CARD_H,
      duration: 0.5,
      ease: 'power3.out',
    });

    // 槽位高亮
    var slots = ui.matchSlots.querySelectorAll('rect');
    if (slots[nextSlot]) {
      gsap.to(slots[nextSlot], {
        fill: 'rgba(90,158,110,0.15)',
        stroke: 'rgba(90,158,110,0.5)',
        duration: 0.4,
      });
    }

    nextSlot++;

    // 反馈闪屏
    flashMatchFeedback(true);

    // 如果 4 张全部匹配，显示提交按钮
    if (matchedCount >= 4) {
      showSubmitButton();
      // 记录时间质量
      var elapsed = (Date.now() - sceneStartTime) / 1000;
      var timeLimit = isEasyMode ? EASY_TIME_LIMIT : NORMAL_TIME_LIMIT;
      if (elapsed < timeLimit) {
        State.adjustQuality(5);
        console.log('[A3c] 时间奖励 +5 (用时:', elapsed.toFixed(1), '秒)');
      }
    }
  }

  /**
   * 匹配失败（拖了不相关的卡片）
   */
  function handleMismatch(card, originalG) {
    wrongAttempts++;
    console.log('[A3c] 不相关！card:', card.id, '错误次数:', wrongAttempts);

    // 红色闪屏反馈
    flashMatchFeedback(false);

    // 弹回原位 + 短暂抖动
    originalG.setAttribute('opacity', '1');
    gsap.to(originalG, {
      x: 0, y: 0, duration: 0.35, ease: 'power2.out',
    });
    // 抖动
    gsap.to(originalG, {
      x: 6, duration: 0.06, repeat: 3, yoyo: true,
      ease: 'power1.inOut',
      onComplete: function () {
        originalG.setAttribute('transform', '');
      },
    });

    // 扣质量分
    State.adjustQuality(-5);
  }

  /**
   * 匹配反馈闪屏
   */
  function flashMatchFeedback(isMatch) {
    var flash = SVGUtils.rect(DROP_ZONE.x, DROP_ZONE.y, DROP_ZONE.w, DROP_ZONE.h, {
      fill: isMatch ? 'rgba(90,158,110,0.25)' : 'rgba(226,90,74,0.2)',
      rx: 16, opacity: '0',
    });
    flash.setAttribute('id', 'match-flash');
    SVGUtils.svg().appendChild(flash);

    gsap.fromTo(flash,
      { opacity: 0.6 },
      { opacity: 0, duration: 0.6, ease: 'power2.out',
        onComplete: function () {
          if (flash.parentNode) flash.parentNode.removeChild(flash);
        },
      });
  }

  /**
   * 显示提交按钮
   */
  function showSubmitButton() {
    gsap.to(ui.submitBtn, {
      opacity: 1, duration: 0.5, ease: 'power2.out',
    });
    // 按钮脉冲动画
    gsap.to(ui.submitBtn, {
      scale: 1.04, duration: 0.6, repeat: -1, yoyo: true,
      ease: 'power1.inOut', delay: 0.6,
    });
  }

  // ═══════════════════════════════════════════
  //  结论展示
  // ═══════════════════════════════════════════

  /**
   * 显示结论：逐字打印概率文字
   */
  function showConclusion() {
    if (finished) return;
    finished = true;

    // 停止按钮脉冲
    gsap.killTweensOf(ui.submitBtn);
    gsap.to(ui.submitBtn, { opacity: 0.3, duration: 0.3 });

    // 记录 state
    State.set('cardsMatched', matchedCount);
    State.set('successProbability', 55);

    // 更新操作质量（拖错扣分已实时扣过）
    if (wrongAttempts > 0) {
      console.log('[A3c] 拖错 ' + wrongAttempts + ' 次，已扣 ' + (wrongAttempts * 5) + ' 分');
    }

    // 创建结论面板
    var conclusionG = SVGUtils.create('g', { id: 'conclusion-panel', opacity: '0' });

    // 半透明背景
    var panelBg = SVGUtils.rect(DROP_ZONE.x + 20, DROP_ZONE.y + 60,
      DROP_ZONE.w - 40, DROP_ZONE.h - 130, {
        fill: 'rgba(10,14,20,0.92)', rx: 12,
        stroke: 'rgba(150,180,200,0.2)', 'stroke-width': 1,
      });
    conclusionG.appendChild(panelBg);

    // 标题行
    var conclTitle = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + 110, '资料分析结论', {
        'text-anchor': 'middle', 'font-size': 20,
        fill: 'rgba(180,200,220,0.7)',
        'font-family': 'Noto Sans SC, sans-serif',
        'letter-spacing': '3',
      });
    conclusionG.appendChild(conclTitle);

    // 分隔线
    var divider = SVGUtils.line(DROP_ZONE.x + 80, DROP_ZONE.y + 130,
      DROP_ZONE.x + DROP_ZONE.w - 80, DROP_ZONE.y + 130, {
        stroke: 'rgba(150,180,200,0.15)', 'stroke-width': 1,
      });
    conclusionG.appendChild(divider);

    // 逐字打印文字（初始空）
    ui.typewriterText = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + 175, '', {
        'text-anchor': 'middle', 'font-size': 22,
        fill: '#e0e8f0',
        'font-family': 'Noto Sans SC, sans-serif',
        'font-weight': '400',
      });
    conclusionG.appendChild(ui.typewriterText);

    // 概率数字（大号，将在打印完成后显示）
    ui.probabilityText = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + 240, '', {
        'text-anchor': 'middle', 'font-size': 48,
        fill: '#c8d8e8',
        'font-family': 'Noto Sans SC, sans-serif',
        'font-weight': '700',
      });
    conclusionG.appendChild(ui.probabilityText);

    SVGUtils.svg().appendChild(conclusionG);

    // 入场
    gsap.to(conclusionG, {
      opacity: 1, duration: 0.5, ease: 'power2.out',
      onComplete: function () {
        // 开始逐字打印
        typewriterEffect();
      },
    });

    ui.conclusionPanel = conclusionG;
  }

  /**
   * 逐字打印效果
   */
  function typewriterEffect() {
    var fullText = '像你这种情况，有效概率约';
    var probability = '55%';

    // GSAP tween：逐字显示
    var obj = { index: 0 };
    gsap.to(obj, {
      index: fullText.length,
      duration: fullText.length * 0.08,  // 每个字约80ms
      ease: 'none',
      onUpdate: function () {
        var idx = Math.floor(obj.index);
        ui.typewriterText.textContent = fullText.substring(0, idx) + '▌';
      },
      onComplete: function () {
        // 移除光标，显示完整文字
        ui.typewriterText.textContent = fullText;
        // 打印概率数字（放大入场）
        ui.probabilityText.textContent = probability;
        gsap.fromTo(ui.probabilityText,
          { scale: 0.3, opacity: 0 },
          {
            scale: 1, opacity: 1,
            duration: 0.8, ease: 'elastic.out(1, 0.7)',
            onComplete: function () {
              // 1.5 秒后显示返回提示
              setTimeout(showReturnPrompt, 1500);
            },
          });
      },
    });
  }

  /**
   * 结论后的返回提示
   */
  function showReturnPrompt() {
    // 底部提示文字
    var promptG = SVGUtils.create('g', { id: 'return-prompt', opacity: '0' });

    var promptTxt = SVGUtils.text(DROP_ZONE.x + DROP_ZONE.w / 2,
      DROP_ZONE.y + DROP_ZONE.h - 30,
      '你盯着屏幕上的数字，沉默了很久。', {
        'text-anchor': 'middle', 'font-size': 15,
        fill: 'rgba(160,180,200,0.5)',
        'font-family': 'Noto Sans SC, sans-serif',
        'font-style': 'italic',
      });
    promptG.appendChild(promptTxt);

    SVGUtils.svg().appendChild(promptG);

    gsap.to(promptG, { opacity: 1, duration: 0.6 });

    // 高亮返回按钮
    if (ui.returnBtn) {
      gsap.to(ui.returnBtn, { opacity: 1, duration: 0.5 });
      var btnRect = ui.returnBtn.querySelector('rect');
      if (btnRect) {
        gsap.to(btnRect, {
          stroke: 'rgba(255,255,255,0.6)', duration: 0.4,
        });
      }
      gsap.to(ui.returnBtn, {
        scale: 1.05, duration: 0.4, yoyo: true, repeat: 3,
        ease: 'power1.inOut',
      });
    }

    // 6秒后自动返回 A3（给用户留足够时间思考+感受）
    setTimeout(function () {
      finishAndReturn();
    }, 6000);
  }

  // ═══════════════════════════════════════════
  //  动画
  // ═══════════════════════════════════════════

  /**
   * 入场动画序列
   */
  async function animateEntrance() {
    return new Promise(function (resolve) {
      // 场景文字淡入
      gsap.to(ui.sceneTextG, {
        opacity: 1, duration: 0.8, delay: 0.2, ease: 'power2.out',
      });

      // 列标题从上方滑入
      gsap.fromTo(ui.leftHeader,
        { y: -20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, delay: 0.6, ease: 'power2.out' },
      );
      gsap.fromTo(ui.rightHeader,
        { y: -20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, delay: 0.6, ease: 'power2.out' },
      );

      // 卡片推入
      gsap.fromTo(ui.cardsContainer,
        { scale: 0.9, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.8, delay: 0.9, ease: 'power3.out' },
      );

      // 拖放区淡入
      gsap.to(ui.dropZone, {
        opacity: 1, duration: 0.6, delay: 1.2, ease: 'power2.out',
      });

      // 降低难度提示
      if (isEasyMode && ui.hintText) {
        gsap.to(ui.hintText, {
          opacity: 1, duration: 0.5, delay: 1.5, ease: 'power2.out',
        });
      }

      // 返回按钮淡入
      gsap.to(ui.returnBtn, {
        opacity: 1, duration: 0.5, delay: 1.5,
      });

      // 动画全部完成后 resolve
      gsap.to({}, {
        duration: 0.01, delay: 1.7,
        onComplete: resolve,
      });
    });
  }

  // ═══════════════════════════════════════════
  //  结束流程
  // ═══════════════════════════════════════════

  /**
   * 返回 A3 场景
   */
  function finishAndReturn() {
    // 防止重复返回（自动返回 + 手动点返回按钮可能同时触发）
    if (finished && State.get('scenesVisited').c) return;
    
    // 标记子场景已访问
    State.markSceneVisited('c');
    State.pushVisitOrder('c');

    // 返回 SCENE_A3
    SceneManager.goToScene('A3', { from: 'A3c' });
  }

})();
