# 《最后的赌注》— AI 背景图生成提示词（全量版 v2）

> 生成时间：2026-07-04
> 用途：为项目 `the-last-bet` 全部 20 个场景（含 A2 拆分为 5 张）生成 AI 背景图素材
> 输出目录：`assets/images/backgrounds/`
> 画幅：1280×720（16:9 横构图）
> 画风：日式动漫风格（新海诚/京阿尼风格），画面干净通透，光影层次清晰
> 人物规范：背景图**不包含人物**，所有人物由前端 PNG 角色素材叠加

---

## 质量标准（六项）

1. **基础属性**：适配交互场景的动漫画风背景素材
2. **风格统一**：整体画面风格统一干净，视觉质感协调一致
3. **交互适配**：画面可明确标注交互点位，背景区域仅覆盖无交互内容；交互位置可精准对齐
4. **场景连贯性**：覆盖全部所需场景，前后逻辑关联紧密，视觉元素一脉相承，场景切换自然承接
5. **光影控制**：光影随场景氛围自适应，明亮场景通透、昏暗场景沉郁，明暗过渡自然
6. **人物规范**：画面中不出现人物——人物由前端 PNG 叠加

---

## 场景总览

| 编号 | 场景 | 用途 | 需要背景图 | 说明 |
|------|------|------|-----------|------|
| 1 | SCENE_A1 | 坠落·拼图 | ✅ | ICU 病房全景（拼图底图） |
| 2 | SCENE_A2 | 1073天·横向滑动 | ✅ | 医院天花板长卷（拆为5张独立图，横向拼接） |
| 3 | SCENE_A3 | 犹豫·入口选择 | ✅ | 三张子场景缩略背景（已有 PNG） |
| 4 | SCENE_A3a | 医生办公室 | ✅ | 医生办公室背景 |
| 5 | SCENE_A3b | 家里饭桌 | ✅ | 饭桌背景 |
| 6 | SCENE_A3c | 独自查资料 | ✅ | 深夜卧室背景 |
| 7 | SCENE_B1 | 进手术室 | ✅ | 手术室走廊（走廊灯+门动画底层） |
| 8 | SCENE_B2 | 头架固定 | ✅ | 手术室俯视（深色医疗环境底图） |
| 9 | SCENE_B3 | 开颅 | ✅ | 头顶视图底图（头皮/骨骼/骨窗区域） |
| 10 | SCENE_B4 | 电极植入 | ✅ | 大脑表面视图底图（粉色脑组织+血管） |
| 11 | SCENE_B5 | 骨瓣复位 | ✅ | 手术台微距视图（骨窗+碎骨片区域） |
| 12 | SCENE_C1 | 第一次"动" | ✅ | 康复室背景 |
| 13 | SCENE_C2 | 康复蒙太奇 | ✅ | 康复室时间轴底图（柔和渐变背景） |
| 14 | SCENE_D1 | 二次手术 | ✅ | 暗色手术室（心理压力覆盖层底图） |
| 15 | SCENE_D2 | 结局A | ✅ | 温暖室内背景（倒水场景） |
| 16 | SCENE_D3 | 结局B | ✅ | 公园场景（天空+草地+长椅） |

---

## 全部 20 张 AI 背景图提示词（含 A2 拆分为 5 张）

---

### 背景图 1：ICU 病房全景（SCENE_A1 拼图底图）

**用途**：作为 A1 场景拼图的底图，被 4 块 clipPath 碎片切分后拼回。画面是林辰躺在 ICU 病床上的全景。

**画面描述**：
- ICU 病房，冷色调（蓝灰+白），医疗设备环绕
- 中央一张病床，床上有人形轮廓（但不需要精细人物——人物由前端 PNG 叠加）
- 左侧：心电监护仪屏幕（绿色波形线）
- 右侧：输液架、呼吸机管道
- 天花板：荧光灯管，冷白光
- 窗外：阴天/雨天，灰蓝色调
- 整体氛围：冰冷、安静、压抑

**交互元素坐标**（拼图碎片目标位置）：
- 碎片0（左上）：x=0, y=0, w=427, h=240
- 碎片1（右上）：x=427, y=0, w=427, h=240
- 碎片2（左下）：x=0, y=240, w=427, h=240
- 碎片3（右下）：x=427, y=240, w=427, h=240
- 拼图引导框：4个虚线框，位置同上

**英文提示词**：
```
Anime style, ICU hospital room interior, cold blue-gray tones, medical monitors with green waveform lines, IV drip stand, ventilator tubes, fluorescent ceiling lights, rainy day visible through window, clean and sterile atmosphere, empty hospital bed in center, no people, 1280×720, Makoto Shinkai style, cinematic lighting, high detail background art
```

---

### 背景图 2：医院天花板长卷（SCENE_A2 横向滑动底图）—— 拆分为 5 张

> A2 天花板长卷拆为 5 张独立 1280×720 图，前端横向拼接为 6400×720 长卷。
> 5 张图之间色调渐变需自然衔接（暗蓝→微亮→灰白→暖灰→暗黑），天花板透视保持一致。

---

### 背景图 2-1：天花板·清晨（Zone 0 · 护工翻身）

**用途**：A2 长卷第 1 帧，Zone 0（offsetX=0）。前端叠加水渍纹理和文字内容。

**画面描述**：
- 医院天花板仰视视角，清晨暗蓝色调
- 窗帘缝隙透入微弱晨光，在天花板角落形成细长光斑
- 天花板角落有蛛网或灰尘痕迹
- 荧光灯管全部熄灭，仅靠窗外微光照亮
- 整体氛围：昏暗、安静、一天的开始

**交互元素坐标**（前端叠加位置，viewBox 内）：
- Zone 0 中心：x=427, y=240
- 水渍纹理叠加区域：全帧
- 文字内容区域：中央偏下

**英文提示词**：
`
Anime style, hospital ceiling viewed from bed looking up, early morning dim blue light seeping through curtain gap, thin light streak on ceiling corner, spider web or dust in corner, fluorescent lights all off, quiet and dark dawn atmosphere, no people, 1280×720, Makoto Shinkai style, low-key morning lighting, high detail background art
`

---

### 背景图 2-2：天花板·上午（Zone 1 · 妈妈喂饭）

**用途**：A2 长卷第 2 帧，Zone 1（offsetX=1280）。前端叠加水渍纹理和文字内容。

**画面描述**：
- 医院天花板仰视视角，上午微亮色调
- 天花板荧光灯管亮起一两根，冷白光照亮局部
- 天花板表面干净，可见空调出风口或消防喷淋头
- 光线比 Zone 0 稍亮，但仍偏冷
- 整体氛围：日常、重复、时间缓慢流逝

**交互元素坐标**（前端叠加位置，viewBox 内）：
- Zone 1 中心：x=427, y=240
- 水渍纹理叠加区域：全帧
- 文字内容区域：中央偏下

**英文提示词**：
`
Anime style, hospital ceiling viewed from bed looking up, morning slightly brighter light, one or two fluorescent tubes turned on casting cool white glow, ceiling panels with air vent and fire sprinkler visible, clean ceiling surface, quiet daily routine atmosphere, no people, 1280×720, Makoto Shinkai style, soft morning lighting, high detail background art
`

---

### 背景图 2-3：天花板·下午（Zone 2 · 脑机接口新闻）

**用途**：A2 长卷第 3 帧，Zone 2（offsetX=2560）。前端 Canvas 叠加新闻截图，背景留白。

**画面描述**：
- 医院天花板仰视视角，下午灰白色调
- 天花板中央大面积留白（前端叠加新闻截图 Canvas）
- 荧光灯管全部亮起，均匀冷白光
- 天花板表面平整干净，无明显痕迹
- 整体氛围：平淡、信息冲击前的平静

**交互元素坐标**（前端叠加位置，viewBox 内）：
- Zone 2 中心：x=427, y=240
- 新闻截图 Canvas 区域：中央，约 x=213~640, y=120~360
- 文字内容区域：中央偏下

**英文提示词**：
`
Anime style, hospital ceiling viewed from bed looking up, afternoon gray-white tone, all fluorescent tubes on with even cool white light, large blank area in center of ceiling for overlay content, clean and plain ceiling surface, calm before information atmosphere, no people, 1280×720, Makoto Shinkai style, even clinical lighting, high detail background art
`

---

### 背景图 2-4：天花板·傍晚（Zone 3 · 看水渍）

**用途**：A2 长卷第 4 帧，Zone 3（offsetX=3840）。前端 SVG 叠加不规则水渍形状。

**画面描述**：
- 医院天花板仰视视角，傍晚暖灰色调
- 天花板有明显水渍痕迹——黄褐色不规则斑块（前端 SVG 叠加精确水渍形状，背景只需画隐约的水渍基底）
- 窗外光线变暗变暖，灯管部分熄灭
- 天花板角落有细微裂纹
- 整体氛围：疲惫、凝视、漫长的一天将尽

**交互元素坐标**（前端叠加位置，viewBox 内）：
- Zone 3 中心：x=427, y=240
- 水渍 SVG 叠加区域：中央偏左，约 x=160~533, y=107~373
- 文字内容区域：中央偏下

**英文提示词**：
`
Anime style, hospital ceiling viewed from bed looking up, evening warm gray tone, faint water stain marks on ceiling surface, some fluorescent tubes turned off, window light dimming and warming, subtle cracks in ceiling corner, tired and contemplative atmosphere, no people, 1280×720, Makoto Shinkai style, warm evening dim lighting, high detail background art
`

---

### 背景图 2-5：天花板·深夜（Zone 4 · 眨眼呼叫）

**用途**：A2 长卷第 5 帧，Zone 4（offsetX=5120）。前端叠加文字内容和风险告知书 Canvas。

**画面描述**：
- 医院天花板仰视视角，深夜暗黑色调
- 仅微弱夜灯（护士站方向）照亮天花板一角
- 荧光灯管全部熄灭，天花板几乎全黑
- 隐约可见天花板边缘轮廓和墙角线
- 整体氛围：绝望、孤独、1073 天的尽头

**交互元素坐标**（前端叠加位置，viewBox 内）：
- Zone 4 中心：x=427, y=240
- 风险告知书 Canvas：全屏覆盖
- 文字内容区域：中央偏下

**英文提示词**：
`
Anime style, hospital ceiling viewed from bed looking up, late night almost black, only faint night light from nurse station illuminating one corner of ceiling, all fluorescent tubes off, barely visible ceiling edge and corner moldings in darkness, desperate and lonely atmosphere, end of 1073 days, no people, 1280×720, Makoto Shinkai style, extremely low-key night lighting, high detail background art
`

---

### 背景图 2 拼接说明

| 子图 | Zone | 时间段 | 色调 | 核心画面 |
|------|------|--------|------|----------|
| 2-1 | Zone 0 | 清晨 | 暗蓝 | 窗帘缝隙透光，天花板角落蛛网 |
| 2-2 | Zone 1 | 上午 | 微亮 | 灯管亮起一两根，空调出风口 |
| 2-3 | Zone 2 | 下午 | 灰白 | 中央留白（叠加新闻截图） |
| 2-4 | Zone 3 | 傍晚 | 暖灰 | 水渍痕迹隐约可见 |
| 2-5 | Zone 4 | 深夜 | 暗黑 | 仅微弱夜灯照亮一角 |

5 张独立生成，前端横向拼接为 6400×720 长卷。色调渐变：暗蓝→微亮→灰白→暖灰→暗黑。天花板透视保持一致。

### 背景图 3：医生办公室（SCENE_A3a 背景）

**用途**：SCENE_A3a 医生办公室场景的背景。医生头像和 MRI 灯箱由前端 SVG 绘制叠加。

**画面描述**：
- 医生办公室，暖色调（台灯暖光+深木色家具）
- 左侧：办公桌，桌上散落病历夹、笔
- 右侧墙面：书架，医学书籍
- 中央偏右：MRI 阅片灯箱位置（前端 SVG 绘制灯箱框，背景只需留出空白墙面区域）
- 窗外：傍晚暖光
- 整体氛围：专业、沉稳、略带温暖

**交互元素坐标**（前端 SVG 叠加位置）：
- 医生头像：cx=427, cy=125, rx=29, ry=35
- MRI 灯箱：x=622, y=71, w=142, h=107
- 期望值滑杆：x1=307, x2=973, y=320
- 医生台词框：x=160, y=222, w=533, h=35
- 确认按钮：x=382, y=405, w=89, h=21

**英文提示词**：
```
Anime style, doctor's office interior, warm desk lamp lighting, dark wood furniture, medical books on shelf, MRI light box area on wall (leave blank space for overlay), evening warm light through window, professional and calm atmosphere, no people, 1280×720, Makoto Shinkai style, soft cinematic lighting, high detail background art
```

---

### 背景图 4：家里饭桌（SCENE_A3b 背景）

**用途**：SCENE_A3b 饭桌场景的背景。妈妈、林辰轮椅、妹妹由前端 PNG 叠加。

**画面描述**：
- 中国家庭饭厅，暖橙色灯光（吊灯）
- 中央：长方形饭桌，深木色
- 桌上：几碟家常菜（碗碟由前端 SVG 绘制，背景只需画桌面纹理）
- 左侧：妈妈座位区域（空椅子）
- 中央偏右：林辰轮椅位置（空轮椅区域）
- 右侧：妹妹座位区域
- 背景墙：家庭照片、日历
- 窗外：傍晚/夜间
- 整体氛围：温暖但压抑，家常但沉重

**交互元素坐标**（前端叠加位置）：
- 妈妈 PNG：x=35, y=107, w=133, h=213
- 林辰轮椅 PNG：x=338, y=125, w=178, h=249
- 妹妹 SVG：baseX=960, baseY=187
- 选项卡片：x=107/740/1240, y=355, w=195, h=62
- 妈妈对话气泡：x=62, y=45, w=231, h=40
- 妹妹对话气泡：x=560, y=45, w=231, h=40

**英文提示词**：
```
Anime style, Chinese family dining room interior, warm orange pendant lamp lighting, dark wood rectangular dining table, home-cooked dishes on table, family photos and calendar on wall, evening/night outside window, warm but heavy atmosphere, empty chairs around table, no people, 1280×720, Makoto Shinkai style, soft warm lighting, high detail background art
```

---

### 背景图 5：深夜卧室（SCENE_A3c 背景）

**用途**：SCENE_A3c 独自查资料场景的背景。平板屏幕光晕和卡片由前端绘制。

**画面描述**：
- 深夜卧室，极暗色调（仅平板屏幕冷白光照亮）
- 中央偏下：书桌，桌面有平板电脑位置（前端 SVG 绘制屏幕光晕）
- 右侧：床的轮廓（暗影中）
- 左侧：窗户，窗帘半拉，外面是深夜/凌晨的暗蓝色
- 桌面散落纸张（前端 SVG 绘制卷角纸）
- 整体氛围：孤独、专注、深夜的安静

**交互元素坐标**（前端叠加位置）：
- 平板屏幕光晕区域：x=178, y=27, w=498, h=355
- 拖放区：x=249, y=142, w=355, h=200
- 左侧卡片列：x=35, w=187
- 右侧卡片列：x=631, w=187
- 场景标题：x=427, y=25
- 桌面线：y=311

**英文提示词**：
```
Anime style, dark bedroom at late night, only cold white tablet screen glow illuminating the room, wooden desk in center, bed silhouette in shadow on right, half-drawn curtains on left window showing dark blue night sky, scattered papers on desk, lonely and focused atmosphere, no people, 1280×720, Makoto Shinkai style, low-key cinematic lighting, high detail background art
```

---

### 背景图 6：手术室走廊（SCENE_B1 底图）

**用途**：SCENE_B1 进手术室场景的底层背景。走廊灯掠过动画和门开启动画由前端 SVG 绘制叠加，此图作为静态底图。

**画面描述**：
- 医院手术室走廊，冷白/蓝绿色调
- 天花板：一排荧光灯管（前端 SVG 绘制动态灯光掠过效果，背景只需画静态灯管排列）
- 走廊尽头：手术室双开门（前端 SVG 绘制门开启动画，背景画关闭状态的门）
- 两侧墙壁：浅绿色/蓝灰色，医院标准配色
- 地面：反光地砖，走廊纵深透视
- 整体氛围：紧张、冰冷、即将进入未知

**交互元素坐标**（前端叠加位置）：
- 走廊灯 circle：7个，初始在右侧外，向左掠过
- 手术门：左门 x=0,w=427，右门 x=427,w=427
- 无影灯：cx=427, cy=133, r=133
- 过曝覆盖层：全屏白色 rect
- 文字"手术准备中"：x=427, y=240

**英文提示词**：
```
Anime style, hospital operating room corridor with deep perspective, cold blue-green tones, row of fluorescent ceiling lights receding into distance, closed double doors at far end of corridor, light green walls, reflective floor tiles with perspective, tense and cold atmosphere, no people, 1280×720, Makoto Shinkai style, clinical cinematic lighting, high detail background art
```

---

### 背景图 7：手术室俯视（SCENE_B2 底图）

**用途**：SCENE_B2 头架固定场景的底层背景。头架虚影、环形进度条、红色脉冲波纹由前端 SVG 绘制叠加。

**画面描述**：
- 手术室俯视角度（从无影灯位置向下看）
- 深色背景（#0d1017），手术台区域在画面中央
- 中央偏上：手术台面，深蓝绿色无菌布
- 四周：手术室设备轮廓（麻醉机、监护仪指示灯微光）
- 无影灯环形光晕从上方打下（前端 SVG 叠加头架虚影的位置）
- 整体氛围：压迫、紧张、即将被固定

**交互元素坐标**（前端叠加位置）：
- 头架虚影环：cx=427, cy=-300→520（GSAP 下降动画）
- 头架固定钉（4个）：前 cx=427,cy=-120 / 后 cx=427,cy=-480 / 左 cx=302,cy=-300 / 右 cx=551,cy=-300
- 环形进度条：cx=427, cy=355, r=53
- 红色脉冲波纹：cx=427, cy=231
- 医生提示文字：x=427, y=409
- 操作提示文字：x=427, y=427

**英文提示词**：
```
Anime style, top-down view of operating room from surgical light position, dark deep blue-green sterile drapes on operating table in center, faint indicator lights from anesthesia machine and monitors in surrounding darkness, circular surgical light glow from above, oppressive and tense atmosphere, no people, 1280×720, Makoto Shinkai style, dramatic overhead lighting, high detail background art
```

---

### 背景图 8：头顶视图（SCENE_B3 底图）

**用途**：SCENE_B3 开颅场景的底层背景。头皮椭圆、骨骼层、骨窗 Canvas、钻头标记、骨瓣拖拽、止血点均由前端 SVG/Canvas 绘制叠加。

**画面描述**：
- 头顶视图——俯视患者头顶的医疗视角
- 深灰医疗环境背景（#0d1017）
- 中央区域：头皮/头发纹理区域（前端 SVG 叠加米色头皮椭圆和白色骨骼层）
- 周围：手术区域外的深色无菌布
- 顶部：手术灯环形光
- 整体氛围：高度紧张、精密、手术中的专注

**交互元素坐标**（前端叠加位置）：
- 骨窗圆心：cx=427, cy=213
- 骨窗半径：r=80（钻头挖空目标）
- 头皮椭圆：cx=427, cy=213, rx=125, ry=151
- 骨骼层椭圆：cx=427, cy=213, rx=107, ry=133
- 钻头标记圆：cx=427, cy=213, r=80
- 骨瓣 SVG：cx=427, cy=213, r=80（拖拽移除目标）
- 止血点（3个）：随机分布在骨窗周围
- 生命体征曲线：底部区域

**英文提示词**：
```
Anime style, top-down medical view of patient scalp area, dark surgical environment, circular surgical light from above, dark sterile drapes surrounding central operating field, scalp and hair texture area in center (leave blank for SVG overlay), precise and tense neurosurgery atmosphere, no people, 1280×720, Makoto Shinkai style, focused surgical lighting, high detail background art
```

---

### 背景图 9：大脑表面视图（SCENE_B4 底图）

**用途**：SCENE_B4 电极植入场景的底层背景。粉色大脑椭圆、血管纹路、电极 SVG、滑杆、波形图 Canvas 均由前端绘制叠加。

**画面描述**：
- 大脑表面显微视图——手术显微镜下的视角
- 深色背景，中央为脑组织区域
- 粉色/肉色脑组织基底（前端 SVG 叠加粉色椭圆和血管 path）
- 周围：暗色手术区域，显微镜环形光
- 右侧：波形图显示区域（前端 Canvas 绘制信号波形）
- 整体氛围：精密、高科技、生命与机械的交界

**交互元素坐标**（前端叠加位置）：
- 大脑椭圆：cx=427, cy=213, rx=89, ry=115
- 电极滑杆：x1=200, y1=133, x2=200, y2=533
- 波形图 Canvas：x=578, y=89, w=142, h=71
- 呼吸圆：cx=427, cy=311, r=40
- 校准进度圆：cx=427, cy=311, r=40
- 医生文字：x=427, y=400

**英文提示词**：
```
Anime style, microscopic view of brain surface through surgical microscope, pinkish brain tissue texture in center, dark surgical field surrounding, circular microscope light ring, delicate blood vessel patterns visible, high-tech neurosurgery atmosphere, no people, 1280×720, Makoto Shinkai style, precise medical lighting, high detail background art
```

---

### 背景图 10：手术台微距视图（SCENE_B5 底图）

**用途**：SCENE_B5 骨瓣复位场景的底层背景。骨窗、镊子、碎骨片、收集杯均由前端 Canvas 绘制叠加。背景图提供手术台微距纹理。

**画面描述**：
- 手术台微距视图——骨窗区域的近距离视角
- 深色背景（#0a0a0f），中央为骨窗开口区域
- 骨窗边缘：骨骼断面纹理（前端 Canvas 叠加圆形骨窗和碎骨片）
- 周围：手术区域外的深色无菌布纹理
- 整体氛围：精细操作、紧张、成败在此一举

**交互元素坐标**（前端叠加位置，Canvas 800×600 逻辑坐标）：
- 骨窗中心：Canvas 中心区域
- 碎骨片（3块）：(300,255)/(390,285)/(345,325)
- 收集杯：cx=289, cy=205, r=24
- 镊子尖端：初始 (400,300)
- 放大按钮：UI 层

**英文提示词**：
```
Anime style, extreme close-up macro view of surgical bone window area, dark surgical field, bone edge texture around circular opening, dark sterile drape texture surrounding, delicate microsurgery atmosphere, no people, 1280×720, Makoto Shinkai style, focused macro lighting, high detail background art
```

---

### 背景图 11：康复室（SCENE_C1 背景）

**用途**：SCENE_C1 第一次"动"场景的背景。机械手、进度环、林辰眼睛由前端 SVG 绘制叠加。

**画面描述**：
- 康复室/训练室，明亮通透的日间光线
- 中央：训练台/桌面区域（前端绘制机械手的位置）
- 左侧：窗户，阳光透过百叶窗形成条纹光影
- 右侧：康复设备（平行杠、训练器材轮廓）
- 墙面：浅色（米白/淡蓝），干净整洁
- 整体氛围：希望、新生、明亮但克制

**交互元素坐标**（前端叠加位置）：
- 机械手：cx=427, cy=231（手掌椭圆）+ 食指 path
- 林辰眼睛：左眼 cx=391, cy=133, 右眼 cx=462, cy=133
- 进度环：cx=427, cy=311, r=93
- 医生画外音：x=427, y=391
- 操作提示：x=427, y=418
- 场景标题：x=45, y=35

**英文提示词**：
```
Anime style, rehabilitation training room interior, bright daytime sunlight through venetian blinds creating stripe shadows, clean beige walls, training table in center, parallel bars and rehab equipment on right side, hopeful and fresh atmosphere, no people, 1280×720, Makoto Shinkai style, bright natural lighting, high detail background art
```

---

### 背景图 12：康复室时间轴底图（SCENE_C2 背景）

**用途**：SCENE_C2 康复蒙太奇场景的底层背景。时间轴线、节点圆、滑杆 thumb、Day 21/45/60/90 交互面板均由前端 SVG 绘制叠加。

**画面描述**：
- 康复室/训练室的柔和变体——作为时间轴底图
- 柔和渐变背景：从左上暖白到右下淡蓝灰
- 左侧：窗户柔光（与 C1 康复室呼应，但更柔和）
- 右侧：康复设备剪影（模糊化处理，不抢交互元素）
- 中央偏上：时间轴横线区域（前端 SVG 绘制时间轴线和节点）
- 整体氛围：时间流逝感、平静、回顾与展望

**交互元素坐标**（前端叠加位置）：
- 时间轴线：y=45, x1=133, x2=1147
- 节点 Day 7：x=89
- 节点 Day 21：x=258（校准滑杆交互区域）
- 节点 Day 45：x=427（握力滑杆交互区域）
- 节点 Day 60：x=595（黑屏遮罩覆盖区域）
- 节点 Day 90：x=765（选择卡片 A/B 区域）
- 滑杆 thumb：沿时间轴移动

**英文提示词**：
```
Anime style, soft rehabilitation room interior with gentle gradient from warm white to pale blue-gray, soft window light on left side, blurred rehab equipment silhouettes on right, calm and reflective atmosphere suggesting passage of time, clean and minimal composition leaving center area for timeline overlay, no people, 1280×720, Makoto Shinkai style, soft diffused lighting, high detail background art
```

---

### 背景图 13：暗色手术室（SCENE_D1 底图）

**用途**：SCENE_D1 二次手术心理战场景的底层背景。黑色覆盖层（边缘向内扩散）、按钮、压力文字均由前端 SVG 绘制叠加。

**画面描述**：
- 手术室，但比 B1 更暗、更压抑
- 暗色调（深蓝黑），手术台在中央
- 无影灯未亮（或仅微弱光晕）
- 四周：医疗设备暗影轮廓
- 画面边缘有暗角效果（前端叠加黑色覆盖层从边缘向内扩散）
- 整体氛围：恐惧、压迫、心理战——"你知道会发生什么"

**交互元素坐标**（前端叠加位置）：
- 黑色覆盖层：从边缘向内扩散（pressure 0→100 对应 radius 0→800）
- 继续按钮：随机位置（x: 67~1520, y: 133~680），随 pressure 升高而移动
- 放弃按钮：pressure≥50 时出现，固定底部
- 压力值文字：顶部
- 提示文字：中央偏上

**英文提示词**：
```
Anime style, dark operating room interior, deep blue-black tones, operating table in center barely visible, surgical light dim or off, medical equipment silhouettes in shadows, vignette effect on edges, oppressive and fearful atmosphere, psychological dread, no people, 1280×720, Makoto Shinkai style, extremely low-key lighting, high detail background art
```

---

### 背景图 14：温暖室内·倒水场景（SCENE_D2 结局A 背景）

**用途**：SCENE_D2 结局A 倒水场景的背景。水壶、杯子、手部由前端 SVG 绘制叠加。

**画面描述**：
- 温暖的家庭室内，午后阳光（金色暖光）
- 中央偏下：桌面（前端绘制水壶和杯子的位置）
- 左侧：窗户，阳光洒入，窗外可见绿树/花园
- 右侧：书架或柜子，家居温馨感
- 墙面：暖色调（米黄/淡奶油色）
- 整体氛围：温暖、治愈、胜利后的平静

**交互元素坐标**（前端叠加位置）：
- 桌面：x=VW/2-133, y=VH/2+100, w=178, h=7
- 水壶初始位置：translate(VW/2-27, VH/2+33)
- 杯子位置：translate(VW/2+67, VH/2+110)
- 手部位置：translate(VW/2-53, VH/2+53)
- 标题"第180天"：x=VW/2, y=67
- 输入框区域：x=VW/2-133, y=160, w=178, h=27
- 重新开始按钮：x=VW/2-67, y=VH-150, w=89, h=22

**英文提示词**：
```
Anime style, warm cozy home interior, golden afternoon sunlight streaming through window, green garden visible outside, wooden table surface in foreground, bookshelf on right side, cream-colored walls, peaceful and healing atmosphere, victory and tranquility, no people, 1280×720, Makoto Shinkai style, warm golden hour lighting, high detail background art
```

---

### 背景图 15：公园场景（SCENE_D3 结局B 背景）

**用途**：SCENE_D3 结局B 公园场景的底层背景。天空渐变、地面、树、长椅、阳光粒子均由前端 SVG 绘制叠加。背景图提供更丰富的公园环境。

**画面描述**：
- 城市公园，晴朗午后
- 天空：淡蓝到地平线浅绿（前端 SVG 叠加渐变天空和阳光粒子）
- 地面：起伏草地，绿色调
- 左侧：大树（前端 SVG 叠加树干和树冠）
- 右侧：另一棵树
- 中央偏下：公园长椅位置（前端 SVG 绘制长椅）
- 远处：模糊的城市天际线或更多树木
- 整体氛围：平静、和解、释然——"他选择了接受"

**交互元素坐标**（前端叠加位置）：
- 天空渐变：全屏 rect
- 地面 path：y≈VH*0.37
- 树1：x=89, y=VH*0.20
- 树2：x=711, y=VH*0.23
- 长椅：x=VW/2-53, y=VH*0.35~0.59
- 阳光粒子：散布在画面中
- 字幕文字：中央偏下
- 重新开始按钮：底部

**英文提示词**：
```
Anime style, peaceful city park on a clear afternoon, pale blue sky gradient to soft green horizon, gentle rolling grass field, large trees on left and right sides, park bench area in center foreground, distant blurred city skyline or more trees, calm and accepting atmosphere, healing and reconciliation, no people, 1280×720, Makoto Shinkai style, soft natural afternoon lighting, high detail background art
```

---

### 背景图 16：A3 入口选择·三场景缩略（已有 PNG，可选重绘）

**用途**：SCENE_A3 入口选择场景的三张缩略卡片背景。已有 BG_OFFICE.png / BG_DINING.png / BG_BEDROOM.png，如需统一风格可重新生成。

**画面描述**：
- 三张缩略图并排：医生办公室 / 家里饭桌 / 深夜卧室
- 每张缩略约 440×280，在 1280×720 画布上并排排列
- 风格与对应的全尺寸背景图一致，但构图更紧凑
- 整体氛围：选择前的犹豫——三条路摆在面前

**交互元素坐标**（前端叠加位置）：
- 办公室缩略卡片：x=107, y=155, w=195, h=125
- 饭桌缩略卡片：x=329, y=155, w=195, h=125
- 卧室缩略卡片：x=551, y=155, w=195, h=125
- 场景标题"你选择……"：x=427, y=89

**英文提示词**：
```
Anime style, triptych composition of three thumbnail scenes side by side on dark background: left thumbnail doctor's office warm interior, center thumbnail family dining room warm orange light, right thumbnail dark bedroom with tablet glow, each thumbnail 440x280 composition, hesitant atmosphere before a choice, no people, 1280×720, Makoto Shinkai style, consistent lighting across all three panels, high detail background art
```

---

## 已有角色 PNG 素材（前端叠加，背景图不需要包含）

| 文件名 | 用途 | 出现场景 |
|--------|------|---------|
| CHAR_MOTHER_transparent.png | 妈妈 | A3b |
| CHAR_LC_WHEELCHAIR_transparent.png | 林辰轮椅 | A3b |
| BG_ICU.png | ICU 病房（拼图底图） | A1 |
| BG_OFFICE.png | 医生办公室缩略 | A3 入口卡片 |
| BG_DINING.png | 饭桌缩略 | A3 入口卡片 |
| BG_BEDROOM.png | 卧室缩略 | A3 入口卡片 |

---

## 生成优先级

按场景在故事中的出现顺序和视觉重要性排列：

1. **P0（必须有）**：ICU 病房全景（A1 拼图底图，场景入口）
2. **P0（必须有）**：医院天花板长卷（A2 横向滑动，拆为 5 张独立图：2-1 清晨 / 2-2 上午 / 2-3 下午 / 2-4 傍晚 / 2-5 深夜）
3. **P0（必须有）**：医生办公室（A3a，核心决策场景）
4. **P0（必须有）**：家里饭桌（A3b，情感核心场景）
5. **P1（重要）**：深夜卧室（A3c，氛围场景）
6. **P1（重要）**：手术室走廊（B1 底图）
7. **P1（重要）**：手术室俯视（B2 底图）
8. **P1（重要）**：头顶视图（B3 底图）
9. **P1（重要）**：大脑表面视图（B4 底图）
10. **P1（重要）**：手术台微距视图（B5 底图）
11. **P1（重要）**：康复室（C1，转折场景）
12. **P1（重要）**：康复室时间轴底图（C2 底图）
13. **P2（锦上添花）**：暗色手术室（D1 底图）
14. **P2（锦上添花）**：温暖室内（D2 结局A）
15. **P2（锦上添花）**：公园场景（D3 结局B）
16. **P2（锦上添花）**：A3 三场景缩略（已有 PNG，可选重绘）

---

## 风格参考

- **画风**：新海诚（《你的名字》《天气之子》）或京阿尼（《紫罗兰永恒花园》）风格
- **光影**：电影级布光，明确的主光源方向，柔和的阴影
- **色彩**：统一的色调方案，每个场景有明确的主色调
- **细节**：背景细节丰富但不杂乱，留出交互元素叠加空间
- **人物**：**绝对不出现人物**——所有人物由前端 PNG 叠加
- **连贯性**：A3a/A3b/A3c 三场景色调从暖到冷过渡；B1-B5 五场景从走廊到显微逐步收紧视角；C1→C2 康复室色调延续；D1→D2/D3 从暗到明的情感弧线
