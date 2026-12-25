# 暗夜狼人杀推理局 —— Google Flow 图片素材制作指南与提示词库

本文档为抖音兴趣卡项目 **「暗夜狼人杀推理局」** 定制的全套视觉素材清单与 **Google Flow（Imagen）** 生成提示词。

---

## 一、整体视觉方向与合规生成红线（生成前必读）

- **统一美术风格**：`Gothic Arcana Tabletop Illustration`（暗夜古典奇幻塔罗桌游插画风）—— 半厚涂古典奇幻插画质感，统一采用 **午夜藏蓝（`#0B1020` ~ `#16203A`）+ 鎏金黄铜（`#E8C170`）+ 月华冷银（`#DCE6F7`）+ 火漆绯红点缀（`#C93B4B`）**。
- **抖音平台过审 4 条红线**（已全部写入下方每条提示词中）：
  1. **严禁出现任何文字或水印**：画面内不要生成中文、英文、罗马数字、Logo 或签名（贴图伪文字易被判“文字乱码”驳回，所有角色名和按钮文字均由前端代码清晰渲染）。
  2. **严禁血腥、恐怖与现代武器**：狼人保持“神秘威严的暗夜贵族银狼”形象（不露血牙、无血迹）；女巫保持“奇幻炼金药剂师”形象（无骷髅恐怖元素）；猎人采用“古典雕花黄铜猎弩/猎弓”（规避现代枪械图片审核拦截）。
  3. **严禁留白边、圆角外框或手机样机**：画面必须 **100% 满铺至四边直角**（圆角与金色卡牌框统一由前端 CSS 绘制，避免出现双层边框）。
  4. **无需抠透明底**：本清单全部按满铺图设计，直接导出标准 **PNG 或 JPG**（单张文件 `< 10 MiB`，图标 `< 2 MiB`）即可。

---

## 二、素材存放方式（生成后放哪里？）

请将 Google Flow 生成好的 **9 张图片** 按下方表格中的 **标准文件名** 保存到本项目的本地临时素材目录：

```text
C:\Users\Gryph\Documents\Files\Project\werewolf-interest-card\.tmp\flow-assets\
```

> 说明：`.tmp\` 目录已被配置为不直接同步源码包、不推送大体积二进制到 Git；放好后告诉我一声，我会自动为您完成视觉质检、宿主 9:16 背景拼接取色、平台合规审核转存（`transfer-file`）以及回填至代码配置。

### 素材总览速查表

| 序号 | 保存文件名 | 画幅比例 | 建议分辨率 | 核心用途 |
| :---: | :--- | :---: | :---: | :--- |
| 01 | `01-card-bg-16x9.png` | **16:9 横图** | `2560×1440`（或 `1920×1080`） | 兴趣卡全屏宿主背景原图（**勿生竖图**，由 CLI 自动取色拼接为 9:16） |
| 02 | `02-app-icon-1x1.png` | **1:1 方图** | `1024×1024`（`< 2 MiB`） | 抖音创作者中心作品方形图标（无文字） |
| 03 | `03-entry-cover-16x9.png` | **16:9 横图** | `1920×1080` | 兴趣卡外层首屏「开始游戏」封面主视觉 & 落地页牌桌头图 |
| 04 | `04-card-back-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 未翻开身份底牌的统一塔罗牌背 |
| 05 | `05-role-werewolf-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 身份牌面：狼人（3 人狼阵营） |
| 06 | `06-role-seer-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 身份牌面：预言家（神职·查验） |
| 07 | `07-role-witch-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 身份牌面：女巫（神职·解药与毒药） |
| 08 | `08-role-hunter-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 身份牌面：猎人（神职·出局反击） |
| 09 | `09-role-villager-3x4.png` | **3:4 竖图** | `900×1200`（或 `1200×1600`） | 身份牌面：平民（3 人村民阵营） |

---

## 三、逐张 Google Flow 生成提示词（中英双版，推荐优先复制英文版）

### 01. 兴趣卡全屏宿主背景原图（`01-card-bg-16x9.png`）
- **画幅设置**：`16:9` 横版（⚠️ **请务必保持 16:9 横图**，CLI 会自动提取主色并延展为合规 9:16 宿主底图）
- **English Prompt（推荐直接复制到 Google Flow）**：
  ```text
  16:9 horizontal landscape fantasy illustration. A mysterious medieval Gothic castle perched on a misty cliff under a glowing silver full moon in a deep midnight navy sky (#0B1020). Warm amber candlelight glowing faintly from tall castle windows, dark pine forest silhouettes wrapped in soft blue twilight fog, dark slate stone terrace in the lower foreground with subtle low-contrast texture. Rich tabletop board game art style, refined painterly brushwork, cohesive midnight blue and antique gold color palette. Full-bleed edge-to-edge composition, sharp rectangular corners. NO text, NO letters, NO logos, NO watermarks, NO UI elements, NO borders, NO horror or gore.
  ```
- **中文参考提示词**：
  ```text
  16:9 横版奇幻桌游插画。深邃午夜藏蓝夜空（#0B1020）下高悬清冷银月，薄雾笼罩的山崖上伫立欧式古典哥特古堡，高窗透出微弱温暖的琥珀烛光，远景为幽蓝迷雾松林剪影，前景下方为低纹理深蓝暗影石阶。精致厚涂桌游美术风格，午夜蓝与古典暗金配色。画面100%满铺至四边直角，无任何文字、无水印、无边框、无血腥恐怖元素。
  ```

---

### 02. 作品方形图标（`02-app-icon-1x1.png`）
- **画幅设置**：`1:1` 正方形（文件大小控制在 `2 MiB` 以内）
- **English Prompt**：
  ```text
  1:1 square app icon illustration. A bold, symmetrical antique gold brass emblem of a noble stylized wolf profile silhouette intertwined with a crescent moon, centered on a rich deep midnight sapphire enamel background (#0D152B) with subtle gold celestial ring accents. Clean vector-painterly tabletop game crest design, high contrast, instantly recognizable even at 200x200 small icon size. Full-bleed square background to all four edges. NO text, NO letters, NO numbers, NO watermarks, NO mockup frame.
  ```
- **中文参考提示词**：
  ```text
  1:1 正方形游戏图标插画。深邃午夜蓝宝石珐琅底色（#0D152B）中央，一枚高度对称、线条简洁醒目的鎏金黄铜狼首侧影与弯月结合的古典纹章徽记，外围点缀极简金色星环暗纹。高对比度奇幻桌游徽章设计，缩至200x200小尺寸依然清晰可辨。背景满铺至正方形四边，严禁包含任何文字、字母、水印或图标圆角外框。
  ```

---

### 03. 外层兴趣卡「开始游戏」封面主视觉 & 落地页头图（`03-entry-cover-16x9.png`）
- **画幅设置**：`16:9` 横版
- **构图要点**：核心视觉（发光卡牌与沙漏）居中略偏上，画面底部约 30% 为较深暗调桌面阴影，方便叠放「开始抽牌入局」主按钮且文字清晰。
- **English Prompt**：
  ```text
  16:9 horizontal fantasy tabletop game key visual. High-angle close-up view of a round dark oak tavern table draped in midnight blue velvet embroidered with faint golden astrolabe lines. In the upper-center of the table, three face-down ornate gold-filigree tarot cards emit a soft mysterious amber-gold glow beside a vintage brass hourglass and flickering warm wax candles. The lower third of the frame transitions naturally into deep moody shadow on the dark tabletop for clean visual hierarchy. Gothic arcana board game illustration style, rich midnight blue, warm brass gold, and candlelight palette. Full-bleed composition. NO text, NO letters, NO numbers, NO UI buttons, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  16:9 横版奇幻桌游主视觉插画。俯视斜角近景：铺着深蓝丝绒与暗金星轨刺绣的古典橡木圆桌，画面中上方摆放着三张背面散发柔和琥珀金光的精致鎏金暗纹身份牌，旁边立着一枚古典黄铜沙漏与摇曳的暖光蜡烛；画面下方三分之一自然过渡为深沉的暗色桌面阴影。暗夜古典塔罗桌游插画风，画面满铺无边框，无任何文字、无数字、无按钮UI、无水印。
  ```

---

### 04. 未翻开身份底牌统一牌背（`04-card-back-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **English Prompt**：
  ```text
  3:4 vertical tarot card back design. Intricate symmetrical celestial astrolabe, lunar phases, and delicate golden baroque filigree pattern embossed on a deep midnight indigo velvet background (#0E1730). Subtle metallic antique brass gold (#E8C170) linework with a glowing silver full-moon medallion in the exact center. Seamless edge-to-edge full-bleed pattern without white margins or outer drop-shadow mockup. NO text, NO Roman numerals, NO letters, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版古典塔罗桌游牌背纹样。深邃午夜靛蓝底色（#0E1730）上，印有完全对称的精密鎏金星盘、月相环与古典雕花藤蔓几何暗纹，正中央镶嵌一枚微光银月圆章。金属古铜金线条质感，图案完整延伸满铺至四边直角，不要留白边或卡片投影样机效果，无任何文字、无罗马数字、无水印。
  ```

---

### 05. 身份牌面：狼人（`05-role-werewolf-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **合规要点**：塑造**冷静、神秘、贵族感**的拟人化银狼骑士暗影形象，**不张嘴滴血、不走恐怖惊悚怪物风**。
- **English Prompt**：
  ```text
  3:4 vertical fantasy tarot character portrait illustration. An aristocratic anthropomorphic silver-furred werewolf nobleman wearing a high-collared midnight blue and antique gold brocade cloak, standing poised on a moonlit Gothic stone balcony. Calm, piercing amber-gold eyes, mysterious and regal demeanor, mouth closed, bathed in cool silver moonlight and subtle warm rim light from a distant castle lantern. Ornate Gothic arcana tabletop card art style, rich painterly texture, full-bleed edge-to-edge composition. NO blood, NO gore, NO snarling fangs, NO horror, NO text, NO letters, NO outer white border, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版奇幻塔罗角色半身插画。身披高领午夜蓝与暗金织锦斗篷的拟人化银灰贵族狼骑士，沉稳伫立于月夜古堡石栏前，背后银月高悬。琥珀金色眼眸冷静锐利，闭口不露獠牙，气质威严神秘。清冷月光与远处暖色灯火交织，暗夜古典桌游卡牌厚涂画风，画面满铺至四边，无血腥、无恐怖惊悚、无任何文字、无外留白边框、无水印。
  ```

---

### 06. 身份牌面：预言家（`06-role-seer-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **English Prompt**：
  ```text
  3:4 vertical fantasy tarot character portrait illustration. A serene mystic astrologer seer wearing a star-embroidered deep royal indigo hooded cloak with antique gold trim, gently cradling a levitating crystal orb filled with swirling golden starlight and violet nebula mist. Soft ethereal glow illuminating their calm, wise face against a starry night observatory archway. Gothic arcana tabletop card art style, refined painterly details, full-bleed edge-to-edge composition. NO text, NO letters, NO Roman numerals, NO outer border mockup, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版奇幻塔罗角色半身插画。身披绣有金色星纹的深紫靛蓝连帽斗篷的神秘占星预言家，立于星空观星拱廊下，双手轻托一颗悬浮半空、内有璀璨金色星云流转的水晶球，柔和微光照亮沉静智慧的面庞。暗夜古典桌游卡牌厚涂画风，画面满铺至四边直角，无任何文字、无罗马数字、无外框留白、无水印。
  ```

---

### 07. 身份牌面：女巫（`07-role-witch-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **画面细节**：清晰呈现女巫标志性的**双药（绿光解药 + 紫光毒药）**，与对局技能一一对应。
- **English Prompt**：
  ```text
  3:4 vertical fantasy tarot character portrait illustration. An elegant medieval fantasy alchemist witch wearing a dark velvet pointed hat with delicate brass moon ornaments and a midnight-blue cloak, standing in a dimly lit alchemy study. In her left hand she holds a crystal vial glowing with soft emerald healing light, and in her right hand a faceted glass vial glowing with deep amethyst mystic light. Graceful, mysterious expression, warm candlelight and cool moonlight balance. Gothic arcana tabletop card art style, full-bleed edge-to-edge composition. NO skulls, NO horror, NO text, NO letters, NO labels on bottles, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版奇幻塔罗角色半身插画。优雅神秘的古典奇幻炼金女巫，头戴点缀黄铜弯月饰品的深色丝绒巫师帽与午夜蓝披风，身处微光炼金书房中；左手托着散发柔和翡翠绿光的晶莹解药水晶瓶，右手持散发幽邃紫晶光芒的魔药瓶（瓶身无贴纸文字）。冷暖光影细腻，暗夜古典桌游卡牌厚涂画风，画面满铺至四边，无骷髅恐怖元素、无任何文字、无水印。
  ```

---

### 08. 身份牌面：猎人（`08-role-hunter-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **合规要点**：使用**古典雕花黄铜猎弩/猎弓**替代现代火器枪支，既契合中世纪奇幻古堡世界观，又确保 100% 顺畅通过平台图片安全审核。
- **English Prompt**：
  ```text
  3:4 vertical fantasy tarot character portrait illustration. A steadfast medieval night-watch ranger hunter wearing a dark weathered leather coat, brass shoulder guards, and a deep crimson scarf, resting an ornate antique brass-and-walnut fantasy crossbow over one shoulder. Determined, vigilant gaze, standing at the edge of a moonlit pine forest with warm campfire embers glowing softly in the background. Gothic arcana tabletop card art style, rich painterly brushwork, full-bleed edge-to-edge composition. NO modern firearms, NO blood, NO gore, NO text, NO letters, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版奇幻塔罗角色半身插画。坚毅沉稳的古堡守夜游侠猎人，身着深棕皮革风衣、黄铜护肩与暗绯红围巾，单手将一把古典华丽的胡桃木雕花黄铜十字猎弩斜靠在肩头。目光果敢机警，身后是月夜松林与微弱温暖的篝火星光。暗夜古典桌游卡牌厚涂画风，画面满铺至四边，无现代枪械、无血腥暴力、无任何文字、无水印。
  ```

---

### 09. 身份牌面：平民（`09-role-villager-3x4.png`）
- **画幅设置**：`3:4` 竖版
- **English Prompt**：
  ```text
  3:4 vertical fantasy tarot character portrait illustration. A perceptive young medieval townsfolk night-watchman wearing a warm wool cloak over linen attire, holding up a glowing antique brass oil lantern that casts a warm golden halo against the misty midnight-blue cobblestone street behind them. Honest, attentive expression, atmospheric contrast between warm lantern light and cool moonlit night. Gothic arcana tabletop card art style, refined painterly details, full-bleed edge-to-edge composition. NO text, NO letters, NO outer borders, NO watermarks.
  ```
- **中文参考提示词**：
  ```text
  3:4 竖版奇幻塔罗角色半身插画。机警敏锐的欧式古典小镇青年守夜居民，身穿亚麻衬衣与厚实羊毛披肩，手提一盏散发温暖琥珀金光的古典黄铜玻璃煤油灯，站在幽蓝薄雾笼罩的古镇石板夜巷中回望。暖黄灯光与深蓝月夜形成细腻冷暖对比，暗夜古典桌游卡牌厚涂画风，画面满铺至四边，无任何文字、无外边框、无水印。
  ```

---

## 四、关于「个人页作品竖版封面（1080×1920）」的说明

发布为抖音个人页作品时，还需要一张 `1080×1920`（9:16）的带标题与底部行动胶囊按钮的作品封面：
- **无需您额外手动排版制作**：等上述 9 张核心素材到位、代码验收通过后，我可以直接使用 `interest-card-cli cover` 内置封面管线，基于您的主视觉自动合成符合抖音安全区红线（`y=240..1680`）的正式封面并完成审核保存。
- 如果您后续想自定义封面基底插画，也可以随时告诉我替换。
