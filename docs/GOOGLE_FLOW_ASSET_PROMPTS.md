# 暗夜狼人杀推理局 —— Google Flow 图片素材制作指南与提示词库（V2 角色牌风格统一版）

本文档为抖音兴趣卡项目 **「暗夜狼人杀推理局」** 定制的全套视觉素材清单与 **Google Flow（Imagen）** 生成提示词。

---

## 一、首版素材验收结论与 V2 重点调整规划

### 1. 已通过验收、可直接保留的 4 张基础素材（无需重做）
从首版生成截图核对，以下 **4 张基础素材** 构图、色调与合规性均非常出色，请直接按对应文件名放入 `.tmp\flow-assets\` 目录：
- ✅ `01-card-bg-16x9.png`（右下：月夜古堡全屏背景横图，构图开阔，底部暗调石阶非常适合拼接 9:16 宿主底色）
- ✅ `02-app-icon-1x1.png`（中下：鎏金狼首弯月纹章方形图标，高对比、无文字、缩略极清晰）
- ✅ `03-entry-cover-16x9.png`（左下：圆桌三张发光牌+沙漏+烛台，桌面下方深蓝留空非常适合承接「开始游戏」入口）
- ✅ `04-card-back-3x4.png`（右上：深蓝鎏金星盘月相塔罗牌背，与角色牌完美配套）

---

### 2. 为什么首版 5 张角色正面风格不统一？V2 如何对齐「女巫卡」样式？

对比首版顶排 5 张角色图，差异根源在于原提示词中的环境词触发了不同画框结构（平民/猎人是无框写实外景、预言家/狼人被“拱廊/石栏”触发了厚重石雕拱门，只有女巫命中了**纤细鎏金塔罗内花框**）：

| 统一维度 | V2 锁定标准（完全对标首版「女巫卡」样式） |
| :--- | :--- |
| **1. 统一内嵌小金框** | 距画布边缘约 3%～4% 处，统一绘制**纤细双线古铜鎏金塔罗内边框（Thin Inset Antique-Gold Filigree Border）**：四角带精致对称镂空金色卷草角花与顶部细金拱线，顶边正中嵌一枚极小巧的金色弯月徽记；**不设底部文字铭牌框**，最外缘为深暗板岩蓝满铺底（无白边）。 |
| **2. 去重石柱、统一景别** | **删掉预言家和狼人提示词中抢戏的前景粗重石拱门**（所有环境退后为低对比度暗蓝灰远景）；5 人统一为**腰部以上微侧三分之四半身像（Waist-up 3/4 portrait）**，人物占画面高度约 70%，稳居细金拱框内部中央。 |
| **3. 统一笔触与单点微光** | 锁定 **新艺术塔罗精细勾线 + 柔滑半厚涂（Art Nouveau & Gothic Arcana semi-painterly tarot）** 笔触；背景统一压暗为冷调灰蓝/暗靛夜色，每人只保留 **1 处标志性器物微光**提亮面部与手部。 |
| **4. 严格模版同构** | 下方 `05`～`09` 五段英文提示词采用**「完全相同的首段画框风格锚点 + 中段角色描述 + 完全相同的尾段光影合规约束」**三段锁死结构，最大程度消除模型随机漂移。 |

> 💡 **Google Flow 实操小技巧**：如果在 Google Flow 中支持添加 **Style Reference（风格参考图）**，可以直接把首版那张满意的**女巫单图**裁出来作为参考图垫入，再粘贴下方 `05`～`09` 的新版英文提示词，5 张卡牌的金框粗细与笔触会高度一致！

---

## 二、素材存放目录与全量文件名速查表

请将保留的 `01`～`04` 以及重新生成的 `05`～`09`（共 9 张图片）按以下文件名放入：

```text
C:\Users\Gryph\Documents\Files\Project\werewolf-interest-card\.tmp\flow-assets\
```

| 序号 | 保存文件名 | 画幅比例 | 状态 | 核心用途 |
| :---: | :--- | :---: | :---: | :--- |
| 01 | `01-card-bg-16x9.jpg` | **16:9 横图** | ✅ 已验收重命名 | 兴趣卡全屏宿主背景原图（`2720×1530`，由 CLI 自动取色拼接为 9:16） |
| 02 | `02-app-icon-1x1.jpg` | **1:1 方图** | ✅ 已验收重命名 | 作品方形图标（`2048×2048`，上传前自动缩至 `< 2 MiB`） |
| 03 | `03-entry-cover-16x9.jpg` | **16:9 横图** | ✅ 已验收重命名 | 外层兴趣卡「开始游戏」封面主视觉 & 落地页头图（`2720×1530`） |
| 04 | `04-card-back-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 未翻开身份底牌的统一塔罗牌背（`1752×2336`） |
| 05 | `05-role-werewolf-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 身份牌面：狼人（`1752×2336`，统一鎏金塔罗内花框） |
| 06 | `06-role-seer-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 身份牌面：预言家（`1752×2336`，统一鎏金塔罗内花框） |
| 07 | `07-role-witch-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 身份牌面：女巫（`1752×2336`，统一鎏金塔罗内花框） |
| 08 | `08-role-hunter-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 身份牌面：猎人（`1752×2336`，统一鎏金塔罗内花框） |
| 09 | `09-role-villager-3x4.jpg` | **3:4 竖图** | ✅ 已验收重命名 | 身份牌面：平民（`1752×2336`，统一鎏金塔罗内花框） |

---

## 三、V2 统一内花框版：五张角色正面卡牌提示词（`05`～`09`）

> 每一张均设为 **`3:4` 竖图**，推荐直接复制 **English Prompt** 到 Google Flow 生成。前端代码届时只会做干净圆角裁切，不会叠加多余粗框，让您图里的精致金色小内框完整呈现。

---

### 05. 身份牌面：狼人（`05-role-werewolf-3x4.png`）— V2 统一金框版
- **画幅设置**：`3:4` 竖版
- **画面微调**：去掉首版抢戏的粗大石柱拱门，改为与女巫完全同款的**纤细双线古铜金镂空卷草内花框 + 顶部细金拱线与小弯月徽记**，人物微侧三分之四半身立于暗蓝月夜古堡窗景前。
- **English Prompt（推荐直接复制）**：
  ```text
  3:4 vertical Art Nouveau Gothic tarot card illustration framed by a delicate thin double-line antique brass-gold filigree inner border inset slightly from the dark slate canvas edges, featuring symmetrical fine golden botanical scroll spandrels in the four corners and a tiny crescent moon motif centered at the top of a slim golden arch line (no heavy stone frame, no text plaque). Inside the golden filigree frame, waist-up three-quarter portrait of an aristocratic anthropomorphic silver-gray werewolf nobleman wearing a tailored midnight-navy velvet cloak with subtle gold clasp details. Calm piercing amber eyes, closed mouth, noble mysterious composure. Softly recessed misty moonlit Gothic turret window and silver full moon in a muted slate-blue background. Delicate crisp linework with smooth semi-painterly shading, balanced cool moonlight and warm candle accent. Full-bleed dark slate edge-to-edge canvas without white outer margins. NO text, NO letters, NO Roman numerals, NO title banner, NO blood, NO snarling fangs, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版新艺术哥特塔罗卡牌插画，距深暗板岩蓝画布边缘微内缩处绘有纤细双线古铜鎏金镂空内边框，四角点缀对称纤巧金色卷草角花，顶部为细金拱线并在顶端正中嵌极小金色弯月纹饰（无厚重石框、无底部文字铭牌）。金框内为腰部以上微侧三分之四半身像：身披剪裁考究的午夜蓝丝绒暗金搭扣斗篷的拟人化银灰贵族狼绅士，琥珀色眼眸冷静深邃，闭口不露獠牙，气质优雅神秘。背景为低对比度暗蓝灰色的月夜古堡高窗与柔和银月远景。精细勾线结合柔滑半厚涂质感，画布满铺无外白边，无任何文字、无罗马数字、无血腥恐怖、无水印。
  ```

---

### 06. 身份牌面：预言家（`06-role-seer-3x4.png`）— V2 统一金框版
- **画幅设置**：`3:4` 竖版
- **画面微调**：去掉首版厚重的浅色石雕教堂拱门，统一换上与女巫完全同款的**纤细古铜鎏金镂空内花框**；视角从死板纯正面改为与女巫协调的**优雅微侧三分之四半身像**，手托星云水晶球。
- **English Prompt（推荐直接复制）**：
  ```text
  3:4 vertical Art Nouveau Gothic tarot card illustration framed by a delicate thin double-line antique brass-gold filigree inner border inset slightly from the dark slate canvas edges, featuring symmetrical fine golden botanical scroll spandrels in the four corners and a tiny crescent moon motif centered at the top of a slim golden arch line (no heavy stone archway, no text plaque). Inside the golden filigree frame, waist-up three-quarter portrait of a serene mystic astrologer seer wearing a star-embroidered deep royal-indigo hooded cloak with fine gold trim, gently holding a glowing crystal orb filled with swirling violet nebula mist and warm golden starlight. Softly recessed shadowy observatory interior with faint astrolabe shelves and starry night window in a muted slate-blue palette. Delicate crisp linework with smooth semi-painterly shading, luminous orb glow illuminating face and hands. Full-bleed dark slate edge-to-edge canvas without white outer margins. NO text, NO letters, NO Roman numerals, NO title banner, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版新艺术哥特塔罗卡牌插画，距深暗板岩蓝画布边缘微内缩处绘有纤细双线古铜鎏金镂空内边框，四角点缀对称纤巧金色卷草角花，顶部为细金拱线并在顶端正中嵌极小金色弯月纹饰（不要厚重石雕拱门、无底部文字铭牌）。金框内为腰部以上微侧三分之四半身像：身披深紫靛蓝星纹连帽斗篷的神秘占星预言家，双手轻托一颗流转着紫罗兰星云与暖金星光的水晶球，微光柔和照亮沉静面庞。背景为压暗的暗蓝灰色观星书阁与星空窗景。精细勾线结合柔滑半厚涂质感，画布满铺无外白边，无任何文字、无罗马数字、无水印。
  ```

---

### 07. 身份牌面：女巫（`07-role-witch-3x4.png`）— V2 母版基准（可保留首版或同批重刷微调一致性）
- **画幅设置**：`3:4` 竖版
- **说明**：您首版生成的女巫本身就是这套风格的标杆！您可以**直接保留首版女巫图**，也可以用下面这段完全同构的母版提示词和其他四张同批次一起生成对比挑选。
- **English Prompt（推荐直接复制）**：
  ```text
  3:4 vertical Art Nouveau Gothic tarot card illustration framed by a delicate thin double-line antique brass-gold filigree inner border inset slightly from the dark slate canvas edges, featuring symmetrical fine golden botanical scroll spandrels in the four corners and a tiny crescent moon motif centered at the top of a slim golden arch line (no heavy stone frame, no text plaque). Inside the golden filigree frame, waist-up three-quarter portrait of an elegant medieval fantasy alchemist witch wearing a dark pointed witch hat with a subtle brass moon ornament and a midnight-navy cloak. She holds a small crystal vial glowing with soft emerald green light in one hand and a faceted glass vial glowing with mystic amethyst purple light in the other. Softly recessed dimly lit alchemy study with arched window, shelves of glass bottles, and a warm candle in a muted slate-blue palette. Delicate crisp linework with smooth semi-painterly shading. Full-bleed dark slate edge-to-edge canvas without white outer margins. NO text, NO letters, NO bottle labels, NO skulls, NO title banner, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版新艺术哥特塔罗卡牌插画，距深暗板岩蓝画布边缘微内缩处绘有纤细双线古铜鎏金镂空内边框，四角点缀对称纤巧金色卷草角花，顶部为细金拱线并在顶端正中嵌极小金色弯月纹饰（无底部文字铭牌）。金框内为腰部以上微侧三分之四半身像：头戴点缀黄铜弯月巫师帽、身披午夜蓝斗篷的优雅奇幻炼金女巫，一手轻托散发柔和翡翠绿光的水晶药瓶，一手持散发幽紫光芒的棱面魔药瓶（瓶身无标签文字）。背景为压暗的暗蓝灰炼金书房高窗、药瓶木架与一点暖色烛光。精细勾线结合柔滑半厚涂质感，画布满铺无外白边，无任何文字、无骷髅恐怖元素、无水印。
  ```

---

### 08. 身份牌面：猎人（`08-role-hunter-3x4.png`）— V2 统一金框版
- **画幅设置**：`3:4` 竖版
- **画面微调**：为猎人补齐**完全同款的纤细双线古铜鎏金塔罗内花框**；把首版偏美漫写实的粗犷质感统一收敛为**新艺术塔罗精细勾线半厚涂**，同时缩小十字猎弩尺度使其优雅收纳在金框内部、不戳破金色边线。
- **English Prompt（推荐直接复制）**：
  ```text
  3:4 vertical Art Nouveau Gothic tarot card illustration framed by a delicate thin double-line antique brass-gold filigree inner border inset slightly from the dark slate canvas edges, featuring symmetrical fine golden botanical scroll spandrels in the four corners and a tiny crescent moon motif centered at the top of a slim golden arch line (no heavy stone frame, no text plaque). Inside the golden filigree frame, waist-up three-quarter portrait of a poised medieval night-watch ranger hunter wearing a dark slate-brown leather coat with subtle brass shoulder clasps and a muted crimson scarf, holding a compact ornate brass-and-walnut fantasy crossbow angled neatly across his chest well within the inner frame. Vigilant calm expression, softly recessed misty twilight pine forest and faint warm lantern ember glow in a muted slate-blue night background. Delicate crisp linework with smooth semi-painterly shading matching the tarot series. Full-bleed dark slate edge-to-edge canvas without white outer margins. NO modern firearms, NO blood, NO text, NO letters, NO Roman numerals, NO title banner, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版新艺术哥特塔罗卡牌插画，距深暗板岩蓝画布边缘微内缩处绘有纤细双线古铜鎏金镂空内边框，四角点缀对称纤巧金色卷草角花，顶部为细金拱线并在顶端正中嵌极小金色弯月纹饰（无底部文字铭牌）。金框内为腰部以上微侧三分之四半身像：沉稳冷峻的古堡守夜游侠猎人，身着暗棕皮革风衣、精致黄铜肩扣与暗绯红围巾，双手将一把小巧华丽的古典黄铜胡桃木猎弩斜抱于胸前（完整收纳在金色内框之内、不超出边框）。背景为低对比度暗蓝灰色的薄雾松林与微弱暖色灯火余晖。精细勾线结合柔滑半厚涂塔罗质感，画布满铺无外白边，无现代枪械、无血腥、无任何文字、无水印。
  ```

---

### 09. 身份牌面：平民（`09-role-villager-3x4.png`）— V2 统一金框版
- **画幅设置**：`3:4` 竖版
- **画面微调**：为平民补齐**完全同款的纤细双线古铜鎏金塔罗内花框**；提灯动作调整至胸前内侧（避免灯笼贴死画布左边缘切破金框），笔触与冷蓝暗夜+暖黄烛光色调与女巫卡完全看齐。
- **English Prompt（推荐直接复制）**：
  ```text
  3:4 vertical Art Nouveau Gothic tarot card illustration framed by a delicate thin double-line antique brass-gold filigree inner border inset slightly from the dark slate canvas edges, featuring symmetrical fine golden botanical scroll spandrels in the four corners and a tiny crescent moon motif centered at the top of a slim golden arch line (no heavy stone frame, no text plaque). Inside the golden filigree frame, waist-up three-quarter portrait of a perceptive young medieval townsfolk watchman wearing a dark slate-blue hooded cloak over muted linen attire, holding an antique brass-and-glass oil lantern glowing with soft warm amber light near his chest well inside the golden frame. Attentive composed expression, softly recessed misty Gothic town timber-stone buildings at night in a muted slate-blue palette. Delicate crisp linework with smooth semi-painterly shading matching the tarot series. Full-bleed dark slate edge-to-edge canvas without white outer margins. NO text, NO letters, NO Roman numerals, NO title banner, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版新艺术哥特塔罗卡牌插画，距深暗板岩蓝画布边缘微内缩处绘有纤细双线古铜鎏金镂空内边框，四角点缀对称纤巧金色卷草角花，顶部为细金拱线并在顶端正中嵌极小金色弯月纹饰（无底部文字铭牌）。金框内为腰部以上微侧三分之四半身像：机警沉静的古典小镇青年守夜居民，身披暗蓝灰连帽斗篷与素色亚麻衣衫，在胸前内侧提着一盏散发柔和琥珀暖光的黄铜玻璃煤油灯（完整位于金色内框之内）。背景为低对比度暗蓝灰色的薄雾古镇夜巷建筑远景。精细勾线结合柔滑半厚涂塔罗质感，画布满铺无外白边，无任何文字、无罗马数字、无水印。
  ```

---

## 四、保留不动的基础素材原提示词归档（`01`～`04` 备查）

<details>
<summary>点击展开查看已通过的首版 01~04 提示词备份</summary>

- **`01-card-bg-16x9.png`（16:9 横图）**：
  `16:9 horizontal landscape fantasy illustration. A mysterious medieval Gothic castle perched on a misty cliff under a glowing silver full moon in a deep midnight navy sky (#0B1020). Warm amber candlelight glowing faintly from tall castle windows, dark pine forest silhouettes wrapped in soft blue twilight fog, dark slate stone terrace in the lower foreground with subtle low-contrast texture. Rich tabletop board game art style, refined painterly brushwork, cohesive midnight blue and antique gold color palette. Full-bleed edge-to-edge composition, sharp rectangular corners. NO text, NO letters, NO logos, NO watermarks, NO UI elements, NO borders, NO horror or gore.`
- **`02-app-icon-1x1.png`（1:1 方图）**：
  `1:1 square app icon illustration. A bold, symmetrical antique gold brass emblem of a noble stylized wolf profile silhouette intertwined with a crescent moon, centered on a rich deep midnight sapphire enamel background (#0D152B) with subtle gold celestial ring accents. Clean vector-painterly tabletop game crest design, high contrast, instantly recognizable even at 200x200 small icon size. Full-bleed square background to all four edges. NO text, NO letters, NO numbers, NO watermarks, NO mockup frame.`
- **`03-entry-cover-16x9.png`（16:9 横图）**：
  `16:9 horizontal fantasy tabletop game key visual. High-angle close-up view of a round dark oak tavern table draped in midnight blue velvet embroidered with faint golden astrolabe lines. In the upper-center of the table, three face-down ornate gold-filigree tarot cards emit a soft mysterious amber-gold glow beside a vintage brass hourglass and flickering warm wax candles. The lower third of the frame transitions naturally into deep moody shadow on the dark tabletop for clean visual hierarchy. Gothic arcana board game illustration style, rich midnight blue, warm brass gold, and candlelight palette. Full-bleed composition. NO text, NO letters, NO numbers, NO UI buttons, NO watermarks.`
- **`04-card-back-3x4.png`（3:4 竖图）**：
  `3:4 vertical tarot card back design. Intricate symmetrical celestial astrolabe, lunar phases, and delicate golden baroque filigree pattern embossed on a deep midnight indigo velvet background (#0E1730). Subtle metallic antique brass gold (#E8C170) linework with a glowing silver full-moon medallion in the exact center. Seamless edge-to-edge full-bleed pattern without white margins or outer drop-shadow mockup. NO text, NO Roman numerals, NO letters, NO watermarks.`

</details>
