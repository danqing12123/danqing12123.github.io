/**
 * SCENE_A2.js — 1073天横向滑动（v2.0 执行版对齐）
 *
 * Phase 1.2 — 7 个子任务：
 *   1.2.1 SVG 横向长画布（viewBox 横向偏移）
 *   1.2.2 5 个区间内容（按执行版重写：护工翻身→妈妈喂饭→脑机接口新闻→看水渍→眨眼呼叫）
 *   1.2.3 新闻标题点击放大交互（Zone 2 暂停滚动 + Canvas 绘制仿制新闻截图）
 *   1.2.4 Canvas 风险告知书（密密麻麻小字，增强压迫感）
 *   1.2.5 Howler.js 空间音效（环境底噪 + 咀嚼声）
 *   1.2.6 结尾字幕"如果是你，你敢吗？" + 自动转场 SCENE_A3
 *   1.2.7 滑动速度检测（操作质量判定）
 *
 * 技术要点：
 *   - 全部使用 SVG 元素 + Canvas（风险告知书），无 WebGL
 *   - viewBox 横向偏移实现横向滚动
 *   - GSAP 驱动平滑 lerp
 *   - Howler.js 环境音
 *   - Canvas 2D 绘制风险告知书（密集小字，font-size 8~10px）
 */

(function () {
  'use strict';

  // ============================================================
  //  常量
  // ============================================================
  const W = 1920;
  const H = 1080;
  const ZONES = 5;
  const TOTAL_W = W * ZONES;   // 9600
  const MAX_OFFSET = TOTAL_W - W; // 7680
  const ZONE_W = TOTAL_W / ZONES; // 1920

  // ============================================================
  //  运行状态
  // ============================================================
  let offsetX = 0;
  let targetOffsetX = 0;
  let currentZone = 0;
  let scrollPaused = false;
  let newsClicked = false;
  let reachedEnd = false;
  let scrollStartTime = 0;
  let scrollTotalTime = 0;
  let scrollStarted = false;
  let animFrame = null;
  let riskDisclosureVisible = false;
  let touchStartX = 0;
  let touchOffsetAtStart = 0;

  // ============================================================
  //  工具函数
  // ============================================================
  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  /** 当前可视区域中心 x 坐标 */
  function viewCenterX() {
    return offsetX + W / 2;
  }

  // ============================================================
  //  1.2.1 — SVG 横向长画布 + 渐变背景
  // ============================================================
  function createDefs() {
    var defs = SVGUtils.create('defs', { id: 'a2-defs' });

    // 横向渐变背景（从清晨到深夜）
    var grad = SVGUtils.create('linearGradient', {
      id: 'bgGradA2',
      x1: '0', y1: '0', x2: '1', y2: '0',
    });

    var stops = [
      { offset: '0%',   color: '#0a0e18' },  // 清晨暗蓝
      { offset: '25%',  color: '#0e1220' },  // 上午
      { offset: '50%',  color: '#12182a' },  // 下午
      { offset: '75%',  color: '#0c101e' },  // 傍晚
      { offset: '100%', color: '#060810' },  // 深夜
    ];

    stops.forEach(function (s) {
      var stop = SVGUtils.create('stop', { offset: s.offset, 'stop-color': s.color });
      defs.appendChild(stop);
    });

    // 天花板水渍滤镜
    var filter = SVGUtils.create('filter', { id: 'ceiling-stain-filter' });
    var feTurb = SVGUtils.create('feTurbulence', {
      type: 'fractalNoise', baseFrequency: '0.015', numOctaves: '3', result: 'noise'
    });
    var feDisp = SVGUtils.create('feDisplacementMap', {
      'in': 'SourceGraphic', in2: 'noise', scale: '2', xChannelSelector: 'R', yChannelSelector: 'G'
    });
    filter.appendChild(feTurb);
    filter.appendChild(feDisp);
    defs.appendChild(filter);

    SVGUtils.svg().appendChild(defs);
  }

  function createBG() {
    // 5张背景图横向拼接 (bg_16 ~ bg_20)，每张 1920×1080
    for (var i = 0; i < 5; i++) {
      var img = SVGUtils.image(
        'assets/images/backgrounds/bj/bg_' + (16 + i) + '.png',
        i * W, 0, W, H,
        { 'pointer-events': 'none', id: 'a2-bg-' + i }
      );
      SVGUtils.svg().appendChild(img);
    }
  }

  // ============================================================
  //  天花板水渍 SVG（Zone 3 复用）
  // ============================================================
  function createCeilingStain(cx, cy, w, h) {
    var g = SVGUtils.group({ 'pointer-events': 'none', opacity: 0.35 });
    // 不规则水渍形状
    var d = [
      'M', cx - w/2, cy,
      'Q', cx - w/3, cy - h/2, cx - w/6, cy - h * 0.7,
      'Q', cx, cy - h * 0.8, cx + w/6, cy - h * 0.7,
      'Q', cx + w/3, cy - h/2, cx + w/2, cy,
      'Q', cx + w/3, cy + h/4, cx, cy + h/3,
      'Q', cx - w/3, cy + h/4, cx - w/2, cy,
      'Z'
    ].join(' ');

    var stain = SVGUtils.create('path', {
      d: d,
      fill: '#2a2018',
      stroke: 'none',
      opacity: 0.6,
      filter: 'url(#ceiling-stain-filter)',
    });
    g.appendChild(stain);

    // 内层深色斑
    var d2 = [
      'M', cx - w/4, cy - h * 0.1,
      'Q', cx - w/8, cy - h/3, cx, cy - h * 0.35,
      'Q', cx + w/8, cy - h/3, cx + w/4, cy - h * 0.1,
      'Q', cx + w/8, cy + h/8, cx, cy + h/5,
      'Q', cx - w/8, cy + h/8, cx - w/4, cy - h * 0.1,
      'Z'
    ].join(' ');
    var inner = SVGUtils.create('path', {
      d: d2,
      fill: '#1a1008',
      stroke: 'none',
      opacity: 0.5,
    });
    g.appendChild(inner);

    return g;
  }

  // ============================================================
  //  Zone 0（0%-20%）— 清晨7点，护工翻身换尿布
  // ============================================================
  function createZone0() {
    var g = SVGUtils.group({ id: 'a2-zone0', 'pointer-events': 'none' });
    var cx = W * 0.5;

    // 时间标签
    var timeLabel = SVGUtils.text(cx, H * 0.08, '07:00  第 1073 天', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 22,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
    });
    g.appendChild(timeLabel);

    // --- 病床（简化）---
    var bedG = SVGUtils.group({});

    // 病床床板
    var bed = SVGUtils.rect(cx - 220, H * 0.42, 440, 280, {
      rx: 12,
      fill: '#0e1622',
      stroke: '#2a3a50',
      'stroke-width': 2,
    });
    bedG.appendChild(bed);

    // 枕头
    var pillow = SVGUtils.rect(cx - 100, H * 0.44, 200, 60, {
      rx: 10,
      fill: '#141e2e',
      stroke: '#2a3a50',
      'stroke-width': 1,
    });
    bedG.appendChild(pillow);

    // 被子（灰色）
    var blanket = SVGUtils.rect(cx - 200, H * 0.50, 400, 190, {
      rx: 8,
      fill: '#1a2434',
      stroke: '#2a3a50',
      'stroke-width': 1,
    });
    bedG.appendChild(blanket);

    // --- 林辰头部（简化为圆）---
    var head = SVGUtils.create('circle', {
      cx: cx, cy: H * 0.47, r: 32,
      fill: '#1e2a3a',
      stroke: '#334455',
      'stroke-width': 1.5,
      id: 'a2-linchen-head',
    });
    bedG.appendChild(head);

    // 眼睛（空洞望向天花板——两个小椭圆）
    var eyeL = SVGUtils.create('ellipse', {
      cx: cx - 12, cy: H * 0.465, rx: 6, ry: 8,
      fill: '#000000',
      id: 'a2-eye-l',
    });
    bedG.appendChild(eyeL);
    var eyeR = SVGUtils.create('ellipse', {
      cx: cx + 12, cy: H * 0.465, rx: 6, ry: 8,
      fill: '#000000',
      id: 'a2-eye-r',
    });
    bedG.appendChild(eyeR);

    // --- 护工（右侧简化人物）---
    var nurseG = SVGUtils.group({});

    // 身体
    var nurseBody = SVGUtils.rect(cx + 180, H * 0.38, 80, 140, {
      rx: 6,
      fill: '#1e3040',
      stroke: '#335566',
      'stroke-width': 1,
    });
    nurseG.appendChild(nurseBody);

    // 头
    var nurseHead = SVGUtils.create('circle', {
      cx: cx + 220, cy: H * 0.34, r: 24,
      fill: '#223344',
      stroke: '#335566',
      'stroke-width': 1,
    });
    nurseG.appendChild(nurseHead);

    // 手臂（伸向林辰）
    var arm = SVGUtils.line(cx + 180, H * 0.44, cx + 80, H * 0.52, {
      stroke: '#334455',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    });
    nurseG.appendChild(arm);

    bedG.appendChild(nurseG);

    // --- 翻身动作文字 ---
    var actionText = SVGUtils.text(cx + 120, H * 0.30, '翻 身', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 24,
      'font-family': 'Noto Sans SC, sans-serif',
      opacity: 0.7,
    });
    bedG.appendChild(actionText);

    g.appendChild(bedG);

    // --- 天花板示意 ---
    var ceilingG = SVGUtils.group({ opacity: 0.25 });
    var ceilingLine = SVGUtils.line(cx - 280, H * 0.20, cx + 280, H * 0.20, {
      stroke: '#334455',
      'stroke-width': 1,
      'stroke-dasharray': '8,8',
    });
    ceilingG.appendChild(ceilingLine);
    // 天花板水渍（远景）
    var stainSmall = createCeilingStain(cx - 60, H * 0.14, 60, 30);
    ceilingG.appendChild(stainSmall);
    g.appendChild(ceilingG);

    // 旁白文字
    var narr1 = SVGUtils.text(cx, H * 0.78, '护工来翻身的时候，他盯着天花板', {
      'text-anchor': 'middle',
      fill: '#778899',
      'font-size': 24,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr1);

    var narr2 = SVGUtils.text(cx, H * 0.84, '天花板上有一块水渍，他数过了，1073 天，每天都在', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 18,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr2);

    // 滑动提示
    var hint = SVGUtils.text(cx, H * 0.93, '↔ 滑动鼠标滚轮，看他的一天', {
      'text-anchor': 'middle',
      fill: '#3a4a5a',
      'font-size': 16,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(hint);

    SVGUtils.svg().appendChild(g);
  }

  // ============================================================
  //  Zone 1（20%-40%）— 上午，妈妈送饭喂饭
  // ============================================================
  function createZone1() {
    var g = SVGUtils.group({ id: 'a2-zone1', 'pointer-events': 'none' });
    var cx = W * 1.5;

    // 时间标签
    var timeLabel = SVGUtils.text(cx, H * 0.08, '10:30  妈妈来了', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 22,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
    });
    g.appendChild(timeLabel);

    // --- 喂饭场景 ---
    var sceneG = SVGUtils.group({});

    // 病床（简化）
    var bed = SVGUtils.rect(cx - 200, H * 0.38, 400, 220, {
      rx: 12,
      fill: '#0e1622',
      stroke: '#2a3a50',
      'stroke-width': 2,
    });
    sceneG.appendChild(bed);

    // 枕头
    var pillow = SVGUtils.rect(cx - 90, H * 0.40, 180, 55, {
      rx: 8,
      fill: '#141e2e',
      stroke: '#2a3a50',
      'stroke-width': 1,
    });
    sceneG.appendChild(pillow);

    // 被子
    var blanket = SVGUtils.rect(cx - 180, H * 0.46, 360, 140, {
      rx: 6,
      fill: '#1a2434',
      stroke: '#2a3a50',
      'stroke-width': 1,
    });
    sceneG.appendChild(blanket);

    // 林辰头部
    var head = SVGUtils.create('circle', {
      cx: cx, cy: H * 0.43, r: 30,
      fill: '#1e2a3a',
      stroke: '#334455',
      'stroke-width': 1.5,
    });
    sceneG.appendChild(head);

    // 妈妈（左侧）——身体
    var momBody = SVGUtils.rect(cx - 280, H * 0.30, 60, 160, {
      rx: 6,
      fill: '#1a2a38',
      stroke: '#334455',
      'stroke-width': 1,
    });
    sceneG.appendChild(momBody);

    // 妈妈头
    var momHead = SVGUtils.create('circle', {
      cx: cx - 250, cy: H * 0.25, r: 22,
      fill: '#223344',
      stroke: '#334455',
      'stroke-width': 1,
    });
    sceneG.appendChild(momHead);

    // 手臂（拿勺子伸向林辰）
    var arm = SVGUtils.line(cx - 220, H * 0.38, cx - 40, H * 0.44, {
      stroke: '#445566',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    });
    sceneG.appendChild(arm);

    // 勺子
    var spoonHandle = SVGUtils.line(cx - 40, H * 0.44, cx - 10, H * 0.46, {
      stroke: '#889999',
      'stroke-width': 2,
    });
    sceneG.appendChild(spoonHandle);
    var spoonHead = SVGUtils.create('ellipse', {
      cx: cx - 6, cy: H * 0.465, rx: 10, ry: 6,
      fill: 'none',
      stroke: '#889999',
      'stroke-width': 1.5,
    });
    sceneG.appendChild(spoonHead);

    // 保温饭盒
    var box = SVGUtils.rect(cx - 300, H * 0.50, 50, 40, {
      rx: 4,
      fill: '#1a2a3a',
      stroke: '#334455',
      'stroke-width': 1,
    });
    sceneG.appendChild(box);

    g.appendChild(sceneG);

    // 旁白文字
    var narr1 = SVGUtils.text(cx, H * 0.75, '一勺一勺地喂', {
      'text-anchor': 'middle',
      fill: '#8899aa',
      'font-size': 26,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr1);

    var narr2 = SVGUtils.text(cx, H * 0.82, '两个人都不怎么说话，只有咀嚼的声音', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr2);

    var narr3 = SVGUtils.text(cx, H * 0.89, '食物从嘴角流下来，妈妈用手帕擦掉，没说话', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 17,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr3);

    SVGUtils.svg().appendChild(g);
  }

  // ============================================================
  //  Zone 2（40%-60%）— 下午刷手机，脑机接口新闻
  // ============================================================
  function createZone2() {
    var g = SVGUtils.group({ id: 'a2-zone2' });
    var cx = W * 2.5;

    // 时间标签
    var timeLabel = SVGUtils.text(cx, H * 0.08, '15:20  刷手机', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 22,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
      'pointer-events': 'none',
    });
    g.appendChild(timeLabel);

    // --- 手机屏幕模拟 ---
    var phoneG = SVGUtils.group({ 'pointer-events': 'none' });

    // 手机外框
    var phone = SVGUtils.rect(cx - 160, H * 0.18, 320, 520, {
      rx: 16,
      fill: '#0a0e16',
      stroke: '#334455',
      'stroke-width': 2,
    });
    phoneG.appendChild(phone);

    // 新闻卡片（可点击区域）
    var newsCard = SVGUtils.rect(cx - 140, H * 0.28, 280, 180, {
      rx: 8,
      fill: '#0e1420',
      stroke: '#2a3a50',
      'stroke-width': 1,
      id: 'a2-news-card',
      style: 'cursor: pointer;',
    });
    phoneG.appendChild(newsCard);

    // 新闻标题
    var headline = SVGUtils.text(cx, H * 0.34, '脑机接口让瘫痪患者', {
      'text-anchor': 'middle',
      fill: '#ccddee',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
      'font-weight': 'bold',
      id: 'a2-headline',
    });
    phoneG.appendChild(headline);

    var headline2 = SVGUtils.text(cx, H * 0.38, '站起来了', {
      'text-anchor': 'middle',
      fill: '#ccddee',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
      'font-weight': 'bold',
    });
    phoneG.appendChild(headline2);

    // 来源
    var source = SVGUtils.text(cx, H * 0.43, '—— 华山医院临床案例', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 14,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    phoneG.appendChild(source);

    // 点击提示
    var hint = SVGUtils.text(cx, H * 0.50, '▸ 点击查看详情 ◂', {
      'text-anchor': 'middle',
      fill: '#445566',
      'font-size': 15,
      'font-family': 'Noto Sans SC, sans-serif',
      id: 'a2-click-hint',
    });
    phoneG.appendChild(hint);

    g.appendChild(phoneG);

    // --- 旁白 ---
    var narrG = SVGUtils.group({ 'pointer-events': 'none' });
    var narr1 = SVGUtils.text(cx, H * 0.72, '他的手指动不了，但眼球还能转', {
      'text-anchor': 'middle',
      fill: '#8899aa',
      'font-size': 24,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    narrG.appendChild(narr1);

    var narr2 = SVGUtils.text(cx, H * 0.78, '刷到这条新闻的时候，眼球停住了', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    narrG.appendChild(narr2);

    var narr3 = SVGUtils.text(cx, H * 0.85, '停了很久', {
      'text-anchor': 'middle',
      fill: '#aa8866',
      'font-size': 28,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    narrG.appendChild(narr3);

    g.appendChild(narrG);

    // ========== 新闻卡片点击事件 ==========
    newsCard.addEventListener('click', function () {
      if (newsClicked || scrollPaused || riskDisclosureVisible) return;

      scrollPaused = true;
      newsClicked = true;

      // 卡片缩放反馈
      gsap.to(newsCard, {
        scale: 1.06,
        duration: 0.3,
        transformOrigin: cx + 'px ' + (H * 0.37) + 'px',
      });

      gsap.to(hint, {
        opacity: 0,
        duration: 0.3,
      });

      // 延迟展示风险告知书
      sleep(600).then(function () {
        showRiskDisclosure();
      });
    });

    // 悬停效果
    newsCard.addEventListener('pointerenter', function () {
      if (newsClicked) return;
      gsap.to(newsCard, { stroke: '#5588aa', duration: 0.2 });
    });
    newsCard.addEventListener('pointerleave', function () {
      if (newsClicked) return;
      gsap.to(newsCard, { stroke: '#2a3a50', duration: 0.2 });
    });

    SVGUtils.svg().appendChild(g);
  }

  // ============================================================
  //  1.2.4 — Canvas 风险告知书（密密麻麻小字，增强压迫感）
  // ============================================================
  function showRiskDisclosure() {
    if (riskDisclosureVisible) return;
    riskDisclosureVisible = true;

    var cx = viewCenterX();
    var container = SVGUtils.group({ id: 'a2-risk-container' });

    // 全屏暗色遮罩
    var overlay = SVGUtils.rect(offsetX, 0, W, H, {
      fill: '#000000',
      opacity: 0,
      id: 'a2-risk-overlay',
      'pointer-events': 'none',
    });
    container.appendChild(overlay);

    // ========== Canvas 绘制风险告知书 ==========
    var canvas = document.createElement('canvas');
    canvas.id = 'a2-risk-canvas';
    canvas.width = 800;
    canvas.height = 900;
    canvas.style.position = 'absolute';
    canvas.style.left = (cx - 400) + 'px';  // 在 viewBox 坐标中
    canvas.style.top = (H * 0.08) + 'px';

    var ctx = canvas.getContext('2d');

    // 背景
    ctx.fillStyle = '#0a0f16';
    ctx.fillRect(0, 0, 800, 900);
    ctx.strokeStyle = '#334455';
    ctx.lineWidth = 1;
    ctx.strokeRect(1, 1, 798, 898);

    // 标题
    ctx.fillStyle = '#cc4444';
    ctx.font = 'bold 22px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('手术风险告知书', 400, 50);

    // 分隔线
    ctx.strokeStyle = '#443333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(120, 65);
    ctx.lineTo(680, 65);
    ctx.stroke();

    // 密集正文
    ctx.textAlign = 'left';
    ctx.font = '9px "Noto Sans SC", monospace';
    ctx.fillStyle = '#667777';

    var lines = [
      '患者姓名：________　　性别：男　　年龄：32　　病案号：ICU-2021-1073',
      '',
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
      '',
      '一、麻醉意外：可能导致呼吸心跳骤停、脑缺氧、植物状态等',
      '　　严重并发症，发生率约 0.01%-0.1%。',
      '',
      '二、术中出血：开颅手术可能损伤颅内血管，导致大出血，',
      '　　必要时需输血治疗，输血可能导致感染、过敏等并发症。',
      '',
      '三、神经损伤：术中可能损伤大脑皮层功能区或传导通路，',
      '　　导致原有瘫痪加重、语言障碍、认知功能障碍等永久性损伤，',
      '　　发生率约 1%-3%。',
      '',
      '四、感染风险：术后颅内感染、切口感染、脑膜炎等，',
      '　　严重者可能危及生命，发生率约 2%-5%。',
      '',
      '五、电极移位/失效：植入电极可能出现移位、断裂、',
      '　　信号衰减等，需二次手术调整或取出，发生率约 10%-15%。',
      '',
      '六、术后并发症：脑脊液漏、颅内血肿、癫痫发作、',
      '　　下肢深静脉血栓、肺栓塞（死亡率约 15%）。',
      '',
      '七、脑机接口效果不确定：即使手术成功，信号获取质量、',
      '　　解码精度、运动恢复程度均无法保证。部分患者仅能',
      '　　控制光标，无法实现肢体运动。',
      '',
      '八、极端情况：术中或术后死亡。发生率约 0.5%-1%。',
      '',
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
      '',
      '以上风险已向患者及家属充分告知。',
      '患者理解并自愿承担上述风险，同意接受手术治疗。',
      '',
      '患者/家属签字确认：__________________',
      '',
      '主治医师签字：__________________',
      '',
      '日期：2021 年 8 月 17 日',
    ];

    var y = 90;
    lines.forEach(function (line) {
      var isRedTitle = line.match(/^[一二三四五六七八]、/);
      if (isRedTitle) {
        ctx.fillStyle = '#bb9977';
        ctx.font = 'bold 10px "Noto Sans SC", monospace';
      } else {
        ctx.fillStyle = '#667777';
        ctx.font = '9px "Noto Sans SC", monospace';
      }
      ctx.fillText(line, 60, y);
      y += 15;
    });

    // 将 Canvas 转为 image，嵌入 SVG
    var imgData = canvas.toDataURL('image/png');
    var img = SVGUtils.create('image', {
      href: imgData,
      x: cx - 400,
      y: H * 0.06,
      width: 800,
      height: 900,
      opacity: 0,
      id: 'a2-risk-img',
      'pointer-events': 'none',
    });
    container.appendChild(img);

    // --- "我签了"按钮 ---
    var btnG = SVGUtils.group({
      id: 'a2-risk-continue',
      style: 'cursor: pointer;',
      opacity: 0,
    });

    var btnBg = SVGUtils.rect(cx - 90, H * 0.935, 180, 42, {
      rx: 6,
      fill: '#1a2a3a',
      stroke: '#334455',
      'stroke-width': 1.5,
    });
    btnG.appendChild(btnBg);

    var btnT = SVGUtils.text(cx, H * 0.935 + 28, '我签了', {
      'text-anchor': 'middle',
      fill: '#889999',
      'font-size': 18,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    btnG.appendChild(btnT);

    // 按钮悬停
    btnG.addEventListener('pointerenter', function () {
      gsap.to(btnBg, { fill: '#223344', duration: 0.2 });
    });
    btnG.addEventListener('pointerleave', function () {
      gsap.to(btnBg, { fill: '#1a2a3a', duration: 0.2 });
    });

    // 按钮点击——收起告知书
    btnG.addEventListener('click', function () {
      var tl = gsap.timeline({
        onComplete: function () {
          container.remove();
          riskDisclosureVisible = false;
          scrollPaused = false;
        },
      });

      tl.to(overlay, { opacity: 0, duration: 0.35 });
      tl.to(img, { opacity: 0, duration: 0.3 }, '-=0.3');
      tl.to(btnG, { opacity: 0, duration: 0.3 }, '-=0.3');
    });

    container.appendChild(btnG);
    SVGUtils.svg().appendChild(container);

    // ========== 入场动画序列 ==========
    var tl = gsap.timeline();

    // 遮罩渐暗
    tl.to(overlay, { opacity: 0.90, duration: 0.45 });

    // Canvas 图片渐显
    tl.to(img, { opacity: 0.96, duration: 0.5 }, '-=0.2');

    // 按钮最后出现
    tl.to(btnG, { opacity: 1, duration: 0.4 }, '+=0.5');
  }

  // ============================================================
  //  Zone 3（60%-80%）— 晚上护工下班，看天花板水渍
  // ============================================================
  function createZone3() {
    var g = SVGUtils.group({ id: 'a2-zone3', 'pointer-events': 'none' });
    var cx = W * 3.5;

    // 时间标签
    var timeLabel = SVGUtils.text(cx, H * 0.08, '20:00  护工下班了', {
      'text-anchor': 'middle',
      fill: '#556677',
      'font-size': 22,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
    });
    g.appendChild(timeLabel);

    // --- 天花板水渍（大面积）---
    var stainG = createCeilingStain(cx, H * 0.22, 180, 90);
    g.appendChild(stainG);

    // --- 病床（远景）---
    var bedG = SVGUtils.group({});

    // 床
    var bed = SVGUtils.rect(cx - 180, H * 0.55, 360, 200, {
      rx: 10,
      fill: '#0a1220',
      stroke: '#1e2e3e',
      'stroke-width': 1.5,
    });
    bedG.appendChild(bed);

    // 林辰头部（远景）
    var head = SVGUtils.create('circle', {
      cx: cx, cy: H * 0.60, r: 26,
      fill: '#162030',
      stroke: '#2a3a50',
      'stroke-width': 1,
    });
    bedG.appendChild(head);

    // 被子
    var blanket = SVGUtils.rect(cx - 160, H * 0.63, 320, 100, {
      rx: 4,
      fill: '#121e2e',
      stroke: '#1e2e3e',
      'stroke-width': 1,
    });
    bedG.appendChild(blanket);

    g.appendChild(bedG);

    // 旁白文字
    var narr1 = SVGUtils.text(cx, H * 0.42, '他一个人，天花板上的水渍', {
      'text-anchor': 'middle',
      fill: '#8899aa',
      'font-size': 26,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr1);

    var narr2 = SVGUtils.text(cx, H * 0.49, '他看了 1073 遍', {
      'text-anchor': 'middle',
      fill: '#aa8866',
      'font-size': 36,
      'font-family': 'Noto Sans SC, sans-serif',
      'font-weight': 'bold',
    });
    g.appendChild(narr2);

    var narr3 = SVGUtils.text(cx, H * 0.56, '每一遍都一样，每一遍都不甘心', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr3);

    SVGUtils.svg().appendChild(g);
  }

  // ============================================================
  //  Zone 4（80%-100%）— 深夜，眨眼呼叫护工
  // ============================================================
  function createZone4() {
    var g = SVGUtils.group({ id: 'a2-zone4', 'pointer-events': 'none' });
    var cx = W * 4.5;

    // 时间标签
    var timeLabel = SVGUtils.text(cx, H * 0.08, '02:13  深夜', {
      'text-anchor': 'middle',
      fill: '#445566',
      'font-size': 22,
      'font-family': 'Noto Sans SC, sans-serif',
      'letter-spacing': 4,
    });
    g.appendChild(timeLabel);

    // --- 病床（深夜暗调）---
    var bedG = SVGUtils.group({});

    var bed = SVGUtils.rect(cx - 200, H * 0.35, 400, 240, {
      rx: 12,
      fill: '#060c16',
      stroke: '#1a2a38',
      'stroke-width': 2,
    });
    bedG.appendChild(bed);

    // 枕头
    var pillow = SVGUtils.rect(cx - 90, H * 0.37, 180, 55, {
      rx: 8,
      fill: '#0c1624',
      stroke: '#1a2a38',
      'stroke-width': 1,
    });
    bedG.appendChild(pillow);

    // 被子
    var blanket = SVGUtils.rect(cx - 180, H * 0.43, 360, 130, {
      rx: 6,
      fill: '#0e1a28',
      stroke: '#1a2a38',
      'stroke-width': 1,
    });
    bedG.appendChild(blanket);

    // 林辰头部
    var head = SVGUtils.create('circle', {
      cx: cx, cy: H * 0.40, r: 30,
      fill: '#142030',
      stroke: '#2a3a50',
      'stroke-width': 1.5,
    });
    bedG.appendChild(head);

    // 眼睛（睁开，有高光——他还没睡）
    var eyeL = SVGUtils.create('ellipse', {
      cx: cx - 10, cy: H * 0.395, rx: 5, ry: 6,
      fill: '#000000',
    });
    bedG.appendChild(eyeL);
    var eyeR = SVGUtils.create('ellipse', {
      cx: cx + 10, cy: H * 0.395, rx: 5, ry: 6,
      fill: '#000000',
    });
    bedG.appendChild(eyeR);
    // 高光
    var glintL = SVGUtils.create('circle', {
      cx: cx - 8, cy: H * 0.392, r: 1.5,
      fill: '#334455',
    });
    bedG.appendChild(glintL);
    var glintR = SVGUtils.create('circle', {
      cx: cx + 12, cy: H * 0.392, r: 1.5,
      fill: '#334455',
    });
    bedG.appendChild(glintR);

    g.appendChild(bedG);

    // --- 呼叫护工设备（床头小屏幕）---
    var callG = SVGUtils.group({});
    var screen = SVGUtils.rect(cx + 140, H * 0.50, 100, 60, {
      rx: 4,
      fill: '#0a1220',
      stroke: '#223344',
      'stroke-width': 1,
    });
    callG.appendChild(screen);

    // "呼叫中"文字
    var callText = SVGUtils.text(cx + 190, H * 0.535, '呼叫中', {
      'text-anchor': 'middle',
      fill: '#889999',
      'font-size': 14,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    callG.appendChild(callText);

    // 闪烁指示灯
    var led = SVGUtils.create('circle', {
      cx: cx + 190, cy: H * 0.555, r: 4,
      fill: '#5588aa',
      id: 'a2-call-led',
    });
    callG.appendChild(led);

    g.appendChild(callG);

    // 旁白文字
    var narr1 = SVGUtils.text(cx, H * 0.74, '他眨了两下眼', {
      'text-anchor': 'middle',
      fill: '#8899aa',
      'font-size': 28,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr1);

    var narr2 = SVGUtils.text(cx, H * 0.81, '——那是他和外界唯一的交流方式', {
      'text-anchor': 'middle',
      fill: '#667788',
      'font-size': 20,
      'font-family': 'Noto Sans SC, sans-serif',
    });
    g.appendChild(narr2);

    var narr3 = SVGUtils.text(cx, H * 0.89, '"帮我查一下那个脑机接口。"', {
      'text-anchor': 'middle',
      fill: '#ccddee',
      'font-size': 24,
      'font-family': 'Noto Sans SC, sans-serif',
      'font-style': 'italic',
    });
    g.appendChild(narr3);

    SVGUtils.svg().appendChild(g);
  }

  // ============================================================
  //  1.2.2 — 区间检测
  // ============================================================
  function detectZone() {
    var pct = offsetX / MAX_OFFSET;
    var zone;

    if (pct < 0.2)      zone = 0;
    else if (pct < 0.4) zone = 1;
    else if (pct < 0.6) zone = 2;
    else if (pct < 0.8) zone = 3;
    else                zone = 4;

    if (zone !== currentZone) {
      var prev = currentZone;
      currentZone = zone;
      onZoneChange(prev, zone);
    }
  }

  function onZoneChange(from, to) {
    console.log('[SCENE_A2] 区间切换:', from, '→', to);

    // 1.2.5 — 空间音效
    // 进入 Zone 1（妈妈喂饭）→ 咀嚼声
    if (to === 1) {
      try { audioManager.play('chewing', { loop: true, volume: 0.2, pos: [1, 0, 0] }); } catch(e) {}
    }
    if (from === 1) {
      try { audioManager.stop('chewing'); } catch(e) {}
    }

    // 进入 Zone 2（脑机接口新闻）→ 暂停滚动提示
    if (to === 2 && !newsClicked) {
      // 新闻区进入时暂停 1.5s 让用户看到
      scrollPaused = true;
      setTimeout(function () {
        if (currentZone === 2 && !newsClicked) {
          scrollPaused = false;
        }
      }, 1500);
    }
  }

  // ============================================================
  //  滚动输入处理
  // ============================================================
  function onWheel(e) {
    if (scrollPaused) {
      e.preventDefault();
      return;
    }

    e.preventDefault();

    if (!scrollStarted) {
      scrollStarted = true;
      scrollStartTime = Date.now();
    }

    targetOffsetX += e.deltaY * 2;
    targetOffsetX = Math.max(0, Math.min(MAX_OFFSET, targetOffsetX));

    scheduleScrollUpdate();
  }

  function onTouchStart(e) {
    if (scrollPaused) return;
    touchStartX = e.touches[0].clientX;
    touchOffsetAtStart = targetOffsetX;
  }

  function onTouchMove(e) {
    if (scrollPaused) {
      e.preventDefault();
      return;
    }

    e.preventDefault();

    if (!scrollStarted) {
      scrollStarted = true;
      scrollStartTime = Date.now();
    }

    var dx = touchStartX - e.touches[0].clientX;
    targetOffsetX = touchOffsetAtStart + dx * 2;
    targetOffsetX = Math.max(0, Math.min(MAX_OFFSET, targetOffsetX));

    scheduleScrollUpdate();
  }

  function scheduleScrollUpdate() {
    if (animFrame) return;

    animFrame = requestAnimationFrame(function () {
      animFrame = null;

      // GSAP 风格平滑 lerp
      var dx = targetOffsetX - offsetX;
      if (Math.abs(dx) < 0.3) {
        offsetX = targetOffsetX;
      } else {
        offsetX += dx * 0.12;
      }

      // 更新 viewBox
      var svg = SVGUtils.svg();
      svg.setAttribute('viewBox', offsetX + ' 0 ' + W + ' ' + H);

      // 检测当前区间
      detectZone();

      // 检查是否到达终点
      if (offsetX >= MAX_OFFSET - 5 && !reachedEnd) {
        onReachEnd();
        return;
      }

      // 如果还没对齐，继续循环
      if (Math.abs(targetOffsetX - offsetX) > 0.3) {
        scheduleScrollUpdate();
      }
    });
  }

  // ============================================================
  //  1.2.6 — 到达终点：结尾字幕 + 操作质量判定 + 转场 A3
  // ============================================================
  async function onReachEnd() {
    reachedEnd = true;
    scrollPaused = true;

    // 计算滑动总时长
    scrollTotalTime = (Date.now() - scrollStartTime) / 1000;
    console.log('[SCENE_A2] 滑动完成，总时长:', scrollTotalTime.toFixed(1), '秒');

    // 操作质量判定（1.2.7）
    if (scrollTotalTime < 5) {
      State.adjustQuality(-5);
      console.log('[SCENE_A2] 快速滑过 → -5 操作质量');
    } else if (scrollTotalTime > 15) {
      State.adjustQuality(5);
      console.log('[SCENE_A2] 仔细阅读 → +5 操作质量');
    }

    State.addTime(scrollTotalTime);
    State.setFlag('A2', 'completed', true);
    State.setFlag('A2', 'elapsed', scrollTotalTime);
    State.setFlag('A2', 'newsClicked', newsClicked);

    // GSAP 平滑对齐到终点
    gsap.to(
      { val: offsetX },
      {
        val: MAX_OFFSET,
        duration: 0.6,
        ease: 'power2.out',
        onUpdate: function () {
          var svg = SVGUtils.svg();
          svg.setAttribute('viewBox', this.targets()[0].val + ' 0 ' + W + ' ' + H);
        },
        onComplete: async function () {
          // 短暂停顿
          await sleep(1200);

          // ========== 结尾字幕 "如果是你，你敢吗？" ==========
          var subtitleG = SVGUtils.group({ id: 'a2-ending-subtitle', 'pointer-events': 'none' });

          // 暗色遮罩
          var subOverlay = SVGUtils.rect(offsetX, 0, W, H, {
            fill: '#000000',
            opacity: 0,
          });
          subtitleG.appendChild(subOverlay);

          // 字幕文字
          var subText = SVGUtils.text(offsetX + W / 2, H * 0.45, '如果是你，', {
            'text-anchor': 'middle',
            fill: '#ccddee',
            'font-size': 52,
            'font-family': 'Noto Sans SC, sans-serif',
            'font-weight': 'bold',
            opacity: 0,
            id: 'a2-sub-line1',
          });
          subtitleG.appendChild(subText);

          var subText2 = SVGUtils.text(offsetX + W / 2, H * 0.55, '你敢吗？', {
            'text-anchor': 'middle',
            fill: '#cc4444',
            'font-size': 64,
            'font-family': 'Noto Sans SC, sans-serif',
            'font-weight': 'bold',
            opacity: 0,
            id: 'a2-sub-line2',
          });
          subtitleG.appendChild(subText2);

          SVGUtils.svg().appendChild(subtitleG);

          // 动画序列
          var tl = gsap.timeline({
            onComplete: async function () {
              await sleep(2200);

              // 白闪转场
              await transitions.flashWhite(0.15);

              await sleep(1800);
              SceneManager.goToScene('A3');
            },
          });

          tl.to(subOverlay, { opacity: 0.92, duration: 0.6 });
          tl.to(subText, { opacity: 1, duration: 0.8, ease: 'power2.out' }, '-=0.3');
          tl.to(subText2, { opacity: 1, duration: 0.8, ease: 'power2.out' }, '+=0.4');
        },
      }
    );
  }

  // ============================================================
  //  入场动画
  // ============================================================
  function playEnterAnimation() {
    // 黑幕渐隐
    var overlay = SVGUtils.rect(0, 0, W, H, {
      fill: '#000000',
      'pointer-events': 'none',
      id: 'a2-enter-overlay',
    });
    SVGUtils.svg().appendChild(overlay);

    gsap.to(overlay, {
      opacity: 0,
      duration: 0.8,
      ease: 'power2.in',
      onComplete: function () {
        overlay.remove();
      },
    });

    // Zone 0 文字渐显
    var zone0 = document.getElementById('a2-zone0');
    if (zone0) {
      gsap.fromTo(
        zone0.querySelectorAll('text'),
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, delay: 0.3, ease: 'power2.out' }
      );
    }
  }

  // ============================================================
  //  enter / exit
  // ============================================================
  async function enter() {
    // 重置状态
    offsetX = 0;
    targetOffsetX = 0;
    currentZone = 0;
    scrollPaused = false;
    newsClicked = false;
    reachedEnd = false;
    scrollStartTime = 0;
    scrollTotalTime = 0;
    scrollStarted = false;
    animFrame = null;
    riskDisclosureVisible = false;
    touchStartX = 0;
    touchOffsetAtStart = 0;

    // 重置 viewBox
    var svg = SVGUtils.svg();
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    // 环境音
    try { audioManager.play('or_ambient', { loop: true, volume: 0.18 }); } catch(e) {}

    // 创建 SVG 元素（1.2.1）
    createDefs();
    createBG();
    createZone0();
    createZone1();
    createZone2();
    createZone3();
    createZone4();

    // 绑定滚动事件
    window.addEventListener('wheel',       onWheel,      { passive: false });
    window.addEventListener('touchstart',  onTouchStart, { passive: false });
    window.addEventListener('touchmove',   onTouchMove,  { passive: false });

    // 入场动画
    playEnterAnimation();

    console.log('[SCENE_A2 v2.0] 已进入 — 1073天横向滑动（执行版对齐）');
  }

  async function exit() {
    // 清理
    try { audioManager.stop('or_ambient'); } catch(e) {}
    try { audioManager.stop('chewing'); } catch(e) {}
    window.removeEventListener('wheel',       onWheel);
    window.removeEventListener('touchstart',  onTouchStart);
    window.removeEventListener('touchmove',   onTouchMove);

    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }

    console.log('[SCENE_A2 v2.0] 退出场景');
  }

  // ============================================================
  //  注册
  // ============================================================
  SceneManager.register('A2', { enter: enter, exit: exit });
  console.log('[SCENE_A2 v2.0] 已注册 — 1073天横向滑动（执行版对齐）');
})();
