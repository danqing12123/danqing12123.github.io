/**
 * SCENE_A3b.js — 家里饭桌（选择回应）
 *
 * Phase 1.5 — 4 个子任务：
 *   1.5.1 三个选项卡片（SVG <rect> + <text>）
 *   1.5.2 点击选项 → 触发对应角色动画（妈妈哭 / 妹妹握拳）
 *   1.5.3 超时5秒自动选"沉默" + 妹妹打破沉默
 *   1.5.4 返回按钮（记录 state.chosenWords → 返回 SCENE_A3）
 *
 * 技术要点：
 *   - 全部 SVG 元素，无 Canvas/WebGL
 *   - GSAP 动画：妈妈眼泪下落 / 妹妹拳头缩放
 *   - setTimeout 5秒超时
 *   - State.js 读写（chosenWords + markSceneVisited）
 */
(function () {
  'use strict';

  // ═══════════════════════════════════════════
  //  常量
  // ═══════════════════════════════════════════
  const W = 1920;
  const H = 1080;

  // 三个选项配置
  const OPTIONS = [
    {
      id: 'burden',
      label: '我不想连累你们。',
      words: '不想连累',
      x: 240, y: 800, w: 440, h: 140,
      color: '#c47450', hoverColor: '#d4896a',
    },
    {
      id: 'help',
      label: '如果我能动一点，你们就不用24小时守着了。',
      words: '不想麻烦你们',
      x: 740, y: 800, w: 440, h: 140,
      color: '#7a9eb1', hoverColor: '#8db8cc',
    },
    {
      id: 'silence',
      label: '（沉默）',
      words: '沉默',
      x: 1240, y: 800, w: 440, h: 140,
      color: '#6b6b6b', hoverColor: '#808080',
    },
  ];

  const TIMEOUT_MS = 5000; // 5秒超时

  // ═══════════════════════════════════════════
  //  模块私有变量
  // ═══════════════════════════════════════════
  let timeoutHandle = null;
  let choiceMade = false;        // 防止重复选择
  let ui = {};                   // SVG 子元素引用

  SceneManager.register('A3b', {

    enter: async function () {
      var svg = SVGUtils.svg();
      svg.setAttribute('viewBox', '0 0 1920 1080');
      while (svg.firstChild) svg.firstChild.remove();

      choiceMade = false;
      ui = {};

      // ─── 构建 UI ───────────────────────────
      buildBackground(svg);
      buildDiningTable(svg);
      buildCharacters(svg);
      buildDialogText(svg);
      buildOptionCards(svg);
      buildReturnButton(svg);

      // ─── GSAP 入场动画 ──────────────────────
      animateEntrance();

      // ─── 5秒超时 ───────────────────────────
      startTimeout();
    },

    exit: async function () {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }
      ui = {};
    },
  });

  // ═══════════════════════════════════════════
  //  构建函数
  // ═══════════════════════════════════════════

  /**
   * 背景层
   */
  function buildBackground(svg) {
    // 饭桌背景图
    var bg = SVGUtils.image('assets/images/backgrounds/BG_DINING.png', 0, 0, W, H, {
      'preserveAspectRatio': 'xMidYMid slice',
    });
    bg.setAttribute('opacity', '0.85');
    svg.appendChild(bg);

    // 暗色遮罩
    var overlay = SVGUtils.rect(0, 0, W, H, {
      fill: 'rgba(10,14,20,0.45)',
    });
    svg.appendChild(overlay);
  }

  /**
   * 饭桌装饰元素
   */
  function buildDiningTable(svg) {
    // 桌面（简化几何线条）
    var table = SVGUtils.rect(160, 480, 1600, 12, {
      fill: '#3d3226', rx: 4,
    });
    svg.appendChild(table);

    // 桌上的碗碟装饰（几个圆）
    var bowlColors = ['#f5f0e8', '#e8dcc8', '#f0ead6', '#d4c4a8'];
    var bowlXs = [520, 700, 1220, 1400];
    for (var i = 0; i < bowlColors.length; i++) {
      var bowl = SVGUtils.circle(bowlXs[i], 480, 24, {
        fill: bowlColors[i], 'fill-opacity': '0.6',
      });
      svg.appendChild(bowl);
    }
  }

  /**
   * 角色层：妈妈/林辰轮椅/妹妹(SVG绘制)
   */
  function buildCharacters(svg) {
    // ── 妈妈（左）────────────────────────
    var momG = SVGUtils.create('g', { id: 'mom-group' });
    // PNG 头像
    var momImg = SVGUtils.image('assets/images/characters/CHAR_MOTHER_transparent.png',
      80, 240, 300, 480, {
        'preserveAspectRatio': 'xMidYMid contain',
      });
    momG.appendChild(momImg);

    // 妈妈眼泪容器（初始隐藏）
    ui.momTears = SVGUtils.create('g', { id: 'mom-tears', opacity: '0' });
    // 左眼泪滴
    var tearL = SVGUtils.circle(200, 340, 6, { fill: '#a0d8ef', opacity: '0.9' });
    tearL.setAttribute('data-tear', 'left');
    ui.momTears.appendChild(tearL);
    // 右眼泪滴
    var tearR = SVGUtils.circle(230, 340, 6, { fill: '#a0d8ef', opacity: '0.9' });
    tearR.setAttribute('data-tear', 'right');
    ui.momTears.appendChild(tearR);

    momG.appendChild(ui.momTears);
    svg.appendChild(momG);

    // ── 林辰轮椅（中）────────────────────
    var lcG = SVGUtils.create('g', { id: 'lc-group' });
    var lcImg = SVGUtils.image('assets/images/characters/CHAR_LC_WHEELCHAIR_transparent.png',
      760, 280, 400, 560, {
        'preserveAspectRatio': 'xMidYMid contain',
      });
    lcG.appendChild(lcImg);
    svg.appendChild(lcG);

    // ── 妹妹（右，SVG 绘制）────────────────
    buildSisterSVG(svg);
  }

  /**
   * 妹妹 SVG 绘制（无 PNG 资源，纯代码绘制）
   * 简约风格：头部 + 身体 + 手
   */
  function buildSisterSVG(svg) {
    var sisterG = SVGUtils.create('g', { id: 'sister-group' });
    var baseX = 1440;
    var baseY = 280;

    // 头发（深棕色半圆）
    var hair = SVGUtils.create('ellipse', {
      cx: baseX + 80, cy: baseY + 75, rx: 65, ry: 75,
      fill: '#4a3728',
    });
    sisterG.appendChild(hair);

    // 脸部
    var face = SVGUtils.create('ellipse', {
      cx: baseX + 80, cy: baseY + 85, rx: 50, ry: 55,
      fill: '#f5d5b8',
    });
    sisterG.appendChild(face);

    // 眼睛
    var eyeL = SVGUtils.circle(baseX + 60, baseY + 78, 5, { fill: '#2c1810' });
    var eyeR = SVGUtils.circle(baseX + 100, baseY + 78, 5, { fill: '#2c1810' });
    sisterG.appendChild(eyeL);
    sisterG.appendChild(eyeR);

    // 眉毛（担心状）
    var browL = SVGUtils.line(baseX + 49, baseY + 63, baseX + 69, baseY + 67, {
      stroke: '#4a3728', 'stroke-width': 2.5, 'stroke-linecap': 'round',
    });
    var browR = SVGUtils.line(baseX + 91, baseY + 67, baseX + 111, baseY + 63, {
      stroke: '#4a3728', 'stroke-width': 2.5, 'stroke-linecap': 'round',
    });
    sisterG.appendChild(browL);
    sisterG.appendChild(browR);

    // 嘴（微抿）
    var mouth = SVGUtils.line(baseX + 70, baseY + 108, baseX + 90, baseY + 107, {
      stroke: '#c47a5a', 'stroke-width': 2, 'stroke-linecap': 'round',
    });
    sisterG.appendChild(mouth);

    // 身体（毛衣）
    var body = SVGUtils.create('ellipse', {
      cx: baseX + 80, cy: baseY + 200, rx: 90, ry: 120,
      fill: '#8b5e3c',
    });
    sisterG.appendChild(body);

    // 左手
    ui.sisterLeftHand = SVGUtils.create('g', { id: 'sister-left-hand' });
    var armL = SVGUtils.path('M ' + (baseX + 30) + ' ' + (baseY + 160) +
      ' Q ' + (baseX - 20) + ' ' + (baseY + 180) + ' ' + (baseX - 10) + ' ' + (baseY + 220), {
        stroke: '#f5d5b8', 'stroke-width': 12, 'stroke-linecap': 'round', fill: 'none',
      });
    ui.sisterLeftHand.appendChild(armL);
    sisterG.appendChild(ui.sisterLeftHand);

    // 右手（握拳态，初始隐藏激活状态）
    ui.sisterRightHand = SVGUtils.create('g', { id: 'sister-right-hand' });
    var armR = SVGUtils.path('M ' + (baseX + 130) + ' ' + (baseY + 160) +
      ' Q ' + (baseX + 180) + ' ' + (baseY + 180) + ' ' + (baseX + 170) + ' ' + (baseY + 220), {
        stroke: '#f5d5b8', 'stroke-width': 12, 'stroke-linecap': 'round', fill: 'none',
      });
    ui.sisterRightHand.appendChild(armR);
    // 拳头（初始小）
    ui.sisterFist = SVGUtils.rect(baseX + 155, baseY + 212, 30, 30, {
      fill: '#f5d5b8', rx: 6, transformOrigin: (baseX + 170) + ' ' + (baseY + 227),
    });
    ui.sisterRightHand.appendChild(ui.sisterFist);
    sisterG.appendChild(ui.sisterRightHand);

    svg.appendChild(sisterG);
  }

  /**
   * 对话文字层
   */
  function buildDialogText(svg) {
    // 妈妈对话气泡（左上）
    var momTextG = SVGUtils.create('g', { id: 'mom-text', opacity: '0' });
    var momBubble = SVGUtils.rect(140, 100, 520, 90, {
      fill: 'rgba(20,20,30,0.85)', rx: 10, stroke: 'rgba(255,255,255,0.15)', 'stroke-width': 1,
    });
    momTextG.appendChild(momBubble);
    var momTxt = SVGUtils.text(160, 135,
      '「你现在已经这样了，为什么还要去冒险？」', {
        fill: '#e8c8b0', 'font-size': 18,
        'font-family': 'Noto Sans SC, sans-serif',
      });
    momTextG.appendChild(momTxt);
    var momSpeaker = SVGUtils.text(160, 165, '— 妈妈', {
      fill: 'rgba(200,160,130,0.7)', 'font-size': 13,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    momTextG.appendChild(momSpeaker);
    svg.appendChild(momTextG);
    ui.momText = momTextG;

    // 妹妹对话气泡（右上）
    var sisTextG = SVGUtils.create('g', { id: 'sis-text', opacity: '0' });
    var sisBubble = SVGUtils.rect(1260, 100, 520, 90, {
      fill: 'rgba(20,20,30,0.85)', rx: 10, stroke: 'rgba(255,255,255,0.15)', 'stroke-width': 1,
    });
    sisTextG.appendChild(sisBubble);
    var sisTxt = SVGUtils.text(1280, 135,
      '「妈，他连翻身都做不到。现在有个机会……」', {
        fill: '#b0d0e0', 'font-size': 18,
        'font-family': 'Noto Sans SC, sans-serif',
      });
    sisTextG.appendChild(sisTxt);
    var sisSpeaker = SVGUtils.text(1280, 165, '— 妹妹', {
      fill: 'rgba(160,200,220,0.7)', 'font-size': 13,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    sisTextG.appendChild(sisSpeaker);
    svg.appendChild(sisTextG);
    ui.sisText = sisTextG;

    // 妹妹打破沉默文字（初始隐藏，超时时显示）
    ui.sisBreakText = SVGUtils.create('g', { id: 'sis-break-text', opacity: '0' });
    var breakBubble = SVGUtils.rect(1060, 570, 720, 60, {
      fill: 'rgba(20,20,30,0.9)', rx: 8, stroke: 'rgba(150,200,220,0.3)', 'stroke-width': 1,
    });
    ui.sisBreakText.appendChild(breakBubble);
    var breakTxt = SVGUtils.text(1080, 608,
      '「哥，你自己想清楚。」', {
        fill: '#c0d8e8', 'font-size': 20,
        'font-family': 'Noto Sans SC, sans-serif',
        'font-style': 'italic',
      });
    ui.sisBreakText.appendChild(breakTxt);
    svg.appendChild(ui.sisBreakText);
  }

  /**
   * 三个选项卡片
   */
  function buildOptionCards(svg) {
    ui.cards = SVGUtils.create('g', { id: 'option-cards', opacity: '0' });

    for (var i = 0; i < OPTIONS.length; i++) {
      var opt = OPTIONS[i];
      var cardG = SVGUtils.create('g', { class: 'option-card', 'data-option': opt.id });

      // 卡片背景
      var cardRect = SVGUtils.rect(opt.x, opt.y, opt.w, opt.h, {
        fill: 'rgba(20,22,30,0.9)', rx: 12,
        stroke: opt.color, 'stroke-width': 1.5, 'stroke-opacity': '0.5',
      });
      cardG.appendChild(cardRect);

      // 卡片 hover 层（透明 → 悬停时亮起）
      var hoverLayer = SVGUtils.rect(opt.x, opt.y, opt.w, opt.h, {
        fill: opt.color, rx: 12, opacity: '0',
      });
      hoverLayer.setAttribute('data-hover', 'true');
      cardG.appendChild(hoverLayer);

      // 文字（单行换短行处理）
      var textLines = wrapText(opt.label, 28);
      for (var j = 0; j < textLines.length; j++) {
        var lineY = opt.y + 55 - (textLines.length - 1) * 16 + j * 32;
        var txt = SVGUtils.text(opt.x + opt.w / 2, lineY, textLines[j], {
          'text-anchor': 'middle',
          'font-size': 20,
          'fill': '#e0e0e0',
          'font-family': 'Noto Sans SC, sans-serif',
        });
        cardG.appendChild(txt);
      }

      // 点击事件
      (function (o) {
        cardG.style.cursor = 'pointer';
        cardG.addEventListener('click', function () {
          if (choiceMade) return;
          handleChoice(o.id);
        });
        cardG.addEventListener('mouseenter', function () {
          if (choiceMade) return;
          var hl = cardG.querySelector('[data-hover="true"]');
          if (hl) hl.setAttribute('opacity', '0.12');
          cardRect.setAttribute('stroke-opacity', '0.9');
        });
        cardG.addEventListener('mouseleave', function () {
          var hl = cardG.querySelector('[data-hover="true"]');
          if (hl) hl.setAttribute('opacity', '0');
          cardRect.setAttribute('stroke-opacity', '0.5');
        });
      })(OPTIONS[i]);

      ui.cards.appendChild(cardG);
    }

    svg.appendChild(ui.cards);
  }

  /**
   * 返回按钮（右上角）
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
      if (timeoutHandle) clearTimeout(timeoutHandle);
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
  //  动画
  // ═══════════════════════════════════════════

  /**
   * 入场动画序列
   */
  function animateEntrance() {
    // 对话淡入
    gsap.to(ui.momText, { opacity: 1, duration: 0.6, delay: 0.3, ease: 'power2.out' });
    gsap.to(ui.sisText, { opacity: 1, duration: 0.6, delay: 1.2, ease: 'power2.out' });
    // 选项卡片上浮出现
    gsap.to(ui.cards, {
      opacity: 1, y: -10, duration: 0.7, delay: 2.0, ease: 'power3.out',
      onStart: function () {
        ui.cards.setAttribute('transform', 'translate(0, 20)');
      },
    });
    // 返回按钮淡入
    gsap.to(ui.returnBtn, { opacity: 1, duration: 0.5, delay: 2.5 });
  }

  /**
   * 妈妈哭泣动画（眼泪下落）
   */
  function animateMomCrying() {
    if (!ui.momTears) return;

    // 显示眼泪容器
    gsap.set(ui.momTears, { opacity: 1 });

    // 眼泪下落
    var tears = ui.momTears.querySelectorAll('[data-tear]');
    for (var i = 0; i < tears.length; i++) {
      gsap.fromTo(tears[i],
        { y: 0, opacity: 0.9 },
        {
          y: 60, opacity: 0.3, duration: 1.5,
          delay: i * 0.3,
          ease: 'power2.in',
          repeat: 2,
          yoyo: true,
        }
      );
    }

    // 妈妈轻微抖动
    var momG = document.getElementById('mom-group');
    if (momG) {
      gsap.to(momG, {
        y: -5, duration: 0.15,
        repeat: 5,
        yoyo: true,
        ease: 'power1.inOut',
      });
    }
  }

  /**
   * 妹妹拳头握紧动画
   */
  function animateSisterFist() {
    if (!ui.sisterFist) return;

    // 拳头缩放 → 握紧
    gsap.to(ui.sisterFist, {
      scaleX: 1.3, scaleY: 1.3,
      duration: 0.3,
      ease: 'power2.out',
    });

    // 右上臂轻微上移（支持姿态）
    if (ui.sisterRightHand) {
      gsap.to(ui.sisterRightHand, {
        y: -8, duration: 0.3,
        ease: 'power2.out',
      });
    }
  }

  /**
   * 妹妹打破沉默动画
   */
  function animateSisterBreaksSilence() {
    // 显示打破沉默文字
    gsap.to(ui.sisBreakText, {
      opacity: 1, duration: 0.5, ease: 'power2.out',
    });

    // 妹妹头部微倾
    var sisG = document.getElementById('sister-group');
    if (sisG) {
      gsap.to(sisG, {
        rotation: 3, duration: 0.4, ease: 'power2.out',
      });
    }
  }

  // ═══════════════════════════════════════════
  //  交互逻辑
  // ═══════════════════════════════════════════

  /**
   * 启动5秒超时
   */
  function startTimeout() {
    timeoutHandle = setTimeout(function () {
      if (choiceMade) return;
      handleChoice('silence', true);
    }, TIMEOUT_MS);
  }

  /**
   * 用户选择了某个选项
   */
  function handleChoice(optionId, fromTimeout) {
    if (choiceMade) return;
    choiceMade = true;

    // 清除超时
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
      timeoutHandle = null;
    }

    // ─── 操作质量判定（与 A3a/A3c 一致）───
    if (fromTimeout) {
      State.adjustQuality(0);  // 超时自动选择 = 未参与
    } else {
      State.adjustQuality(5);  // 手动选择 = 积极参与
    }

    // 高亮选中卡片，隐藏其他
    highlightChosenCard(optionId);

    // 设置 state
    var opt = OPTIONS.find(function (o) { return o.id === optionId; });
    var words = opt ? opt.words : '沉默';
    State.set('chosenWords', words);

    // 触发对应动画
    if (optionId === 'burden') {
      // "不想连累你们" → 妈妈哭
      animateMomCrying();
      // 妹妹沉默提示
      showSisterSilent();
    } else if (optionId === 'help') {
      // "不想麻烦你们" → 妹妹握拳支持
      animateSisterFist();
      // 妈妈沉默提示
      showMomSilent();
    } else if (optionId === 'silence') {
      // 沉默 → 妹妹打破沉默
      animateSisterBreaksSilence();
    }

    // 2秒后显示返回提示 + 自动返回 A3
    setTimeout(function () {
      showReturnHint();
    }, 2000);

    // 6秒后自动返回 A3（给用户留足够时间看动画+思考）
    setTimeout(function () {
      finishAndReturn();
    }, 6000);
  }

  /**
   * 高亮选中卡片
   */
  function highlightChosenCard(optionId) {
    var cards = ui.cards.querySelectorAll('.option-card');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var isChosen = card.getAttribute('data-option') === optionId;
      var rect = card.querySelector('rect');
      var hoverLayer = card.querySelector('[data-hover="true"]');

      if (isChosen) {
        // 高亮选中
        if (rect) {
          gsap.to(rect, {
            'stroke-opacity': 1, 'stroke-width': 3,
            fill: 'rgba(40,44,55,0.95)', duration: 0.3,
          });
        }
        if (hoverLayer) {
          gsap.to(hoverLayer, { opacity: 0.15, duration: 0.3 });
        }
      } else {
        // 淡出未选中
        gsap.to(card, { opacity: 0.25, duration: 0.5 });
      }
    }
  }

  /**
   * 妹妹沉默提示
   */
  function showSisterSilent() {
    // 妹妹低头
    var sisG = document.getElementById('sister-group');
    if (sisG) {
      gsap.to(sisG, { rotation: -2, duration: 0.5, ease: 'power2.out' });
    }
  }

  /**
   * 妈妈沉默提示
   */
  function showMomSilent() {
    // 妈妈低头
    var momG = document.getElementById('mom-group');
    if (momG) {
      gsap.to(momG, { rotation: -1.5, duration: 0.5, ease: 'power2.out' });
    }
  }

  /**
   * 显示"点击返回"提示
   */
  function showReturnHint() {
    // 高亮返回按钮
    if (ui.returnBtn) {
      var btnRect = ui.returnBtn.querySelector('rect');
      if (btnRect) {
        gsap.to(btnRect, {
          stroke: 'rgba(255,255,255,0.6)',
          duration: 0.4,
        });
      }
      // 脉冲动画
      gsap.to(ui.returnBtn, {
        scale: 1.05, duration: 0.4,
        yoyo: true, repeat: 3,
        ease: 'power1.inOut',
      });
    }
  }

  /**
   * 结束场景，记录 state 并返回 A3
   */
  function finishAndReturn() {
    // 标记子场景已访问
    State.markSceneVisited('b');
    State.pushVisitOrder('b');

    // 返回 SCENE_A3
    SceneManager.goToScene('A3', { from: 'A3b' });
  }

  // ═══════════════════════════════════════════
  //  工具函数
  // ═══════════════════════════════════════════

  /**
   * 简单中文文本换行（按最大字符数）
   */
  function wrapText(text, maxChars) {
    if (text.length <= maxChars) return [text];
    // 找到中间的分隔点
    var mid = Math.floor(text.length / 2);
    // 向后找到最近的标点或空格
    for (var i = mid; i < text.length; i++) {
      if (text[i] === '，' || text[i] === '、' || text[i] === '。' || text[i] === ' ') {
        return [text.substring(0, i + 1), text.substring(i + 1).trim()];
      }
    }
    // 找不到就硬切
    return [text.substring(0, maxChars), text.substring(maxChars)];
  }

})();
