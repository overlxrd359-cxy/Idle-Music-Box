(() => {
  const I18N = {
    zh: {
      pageTitle: "Idle Music Box — 为游戏与专注而生的超轻量极光音乐盒",
      "nav.showcase": "界面展台",
      "nav.benchmarks": "潜行性能",
      "nav.features": "核心特性",
      "nav.changelog": "更新日志",
      "nav.guide": "安装指南",
      "nav.download": "立即下载",
      "nav.xmas": "圣诞版",
      "hero.badge": "最新正式版 · {tag} · MIT 开源免费",
      "hero.title": "打游戏不断歌，<br />后台仅占 12 MB 的极光音乐盒",
      "hero.subtitle":
        "纯 Rust 原生直连网易云音乐与 QQ 音乐，支持本地无损音频同队混排。打开界面是流动的北极极光、多彩流星雨与 5 套主题工坊；切入游戏自动销毁 WebView 进入潜行模式，仅保留 <strong>~10–15 MB 内存与 0% GPU</strong>，同时持续无损播放与同步听歌时长。",
      "hero.winBtn": "下载 Windows 版 (.exe)",
      "hero.macBtn": "下载 macOS 通用版 (.dmg)",
      "hero.meta":
        '全球边缘加速直链 · 支持 Windows 10/11 与 macOS (Apple Silicon / Intel) · <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases" target="_blank" rel="noopener">查看全部 Releases</a>',
      "stats.ram": "潜行模式常驻内存",
      "stats.gpu": "游戏潜行显卡占用",
      "stats.audio": "64 KB 流式无损解码",
      "stats.rust": "纯 Rust 协议与零静默外联",
      "stage.tabHome": "极光主界面",
      "stage.tabLyrics": "全屏双语歌词",
      "stage.tabWorkshop": "5 套主题工坊体验",
      "themes.aurora": "极光夜空",
      "themes.obsidian": "绯樱暮色",
      "themes.glow": "流体唱片",
      "themes.slate": "晨雾晴空 (浅色)",
      "themes.wallpaper": "壁纸工坊 DIY",
      "workshop.artist": "Idle Music Box · 主题工坊实时预览",
      "workshop.dim": "暗幕压暗度（可读性保护）",
      "workshop.blur": "背景高斯模糊",
      "workshop.descDefault": "点击上方切换全部 5 套内置主题，拖动滑块体验自定义壁纸压暗与模糊效果。",
      "workshop.privacy": "纯 Rust 压缩 ≤1920px · 自动清除 EXIF 隐私信息",
      "bench.title": "打破「高颜值」与「不卡游戏」的二选一",
      "bench.subtitle": "点击切换下方运行状态，直观查看销毁 WebView 后系统资源的断崖式释放。",
      "bench.btnStealth": "👻 潜行 / 游戏模式",
      "bench.btnInteractive": "🖥️ 亮窗交互模式",
      "bench.legacyLabel": "主流官方 / Electron 音乐客户端",
      "bench.idleStealthLabel": "Idle Music Box（潜行模式）",
      "bench.idleInteractiveLabel": "Idle Music Box（亮窗交互）",
      "bench.footnote":
        "* 典型实测区间基于潜行销毁 WebView 后播放本地/缓存音频的常驻内存；可用仓库自带的 <code>scripts/bench-stealth.ps1</code> 与 <code>scripts/bench-stealth.sh</code> 在本机复现 60 秒采样。",
      "bench.telemetryTitle": "实时进程与内核状态",
      "bench.rowWebview": "WebView 渲染进程",
      "bench.valWebviewStealth": "已彻底销毁（0 进程）",
      "bench.valWebviewInteractive": "单窗渲染（失焦自动 0fps 冻结）",
      "bench.rowAudio": "Rust 双轨音频核心",
      "bench.valAudio": "48kHz 无缝连播中",
      "bench.rowSmtc": "SMTC / Now Playing & 热键",
      "bench.valSmtc": "常驻响应（不依赖窗体）",
      "bench.rowSync": "网易云时长同步 & 一起听",
      "bench.valSync": "后台精准同步不断线",
      "bench.rowNode": "Node.js 额外子进程",
      "bench.valNode": "零依赖（纯 Rust 原生）",
      "feat.title": "小而强悍的每一个核心细节",
      "feat.subtitle": "没有广告、没有直播、没有臃肿信息流，只保留真正高频打磨过的听歌体验。",
      "feat.c1Title": "纯 Rust 双轨音频引擎 · 无损 FLAC & 设备热切",
      "feat.c1Desc":
        "自研 Symphonia + CPAL + 无锁环形缓冲双轨架构，支持 0ms Gapless 无缝衔接与等功率 Crossfade 过渡。64 KB 流式分块 LRU 缓存消除无损大文件内存尖峰；支持运行中热切换耳机/声卡与拔插断连自动重连，并原生解析本地 MP3/FLAC/M4A 标签与内嵌封面。",
      "feat.c2Title": "Windows 游戏自动感知潜行",
      "feat.c2Desc":
        "自动识别全屏 Direct3D 游戏与自定义进程名单进游戏即潜行；游戏期间主动唤出窗口切歌享有「本局豁免」不再强行踢回，再次点击桌面快捷方式单实例秒级拉回前台。",
      "feat.c3Title": "Windows SMTC & macOS 正在播放",
      "feat.c3Desc":
        "原生融合系统任务栏、锁屏与 Xbox Game Bar 媒体卡片，展示高清封面并响应系统切歌与拖拽进度。Windows 采用零 UI 常驻消息窗口，潜行期间依然有效，且提供独立隐私开关。",
      "feat.c4Title": "纯 Rust 双平台生态：网易云 + QQ 音乐（零 Node.js）",
      "feat.c4Desc":
        "零新增依赖原生直连网易云音乐与 QQ 音乐，顶栏一键切换平台视角，本地 + 网易云 + QQ 曲目可自由混排在同一队列无缝 Crossfade。独立加密保存双平台会话（Windows 静默 DPAPI / macOS 0600 AES-256-CBC-EtM，零钥匙串弹窗），完整覆盖歌单、我喜欢、收藏专辑、双语歌词、网易云每日推荐/私人 FM/一起听与潜行打卡。",
      "feat.c5Title": "五大 WebGL2 活体主题（含浅色）& 壁纸 DIY",
      "feat.c5Desc":
        "极光夜空、绯樱暮色、流体唱片、晨雾晴空（瓷白浅色模式）与壁纸工坊 DIY，配备主题专属玻璃材质、三档画质、低频律动与失焦 0fps 冻结。",
      "feat.c6Title": "自定义热键 & 睡眠定时",
      "feat.c6Desc":
        "可视化录制全局快捷键（冲突自动拦截），搭配潜行级睡眠定时器（定时 3 秒渐弱停播或播完本曲自动暂停）。",
      "feat.c7Title": "严格隐私与 MIT 开源",
      "feat.c7Desc":
        "零遥测、零静默外联、严格 CSP、零 unsafe 音频核心与潜行零唤醒守护，配备 141 项前后端自动化单测与双平台 CI 门禁。",
      "cl.title": "持续打磨的版本演进",
      "cl.subtitle": "每个版本都保持克制、透明与可验证的工程质量。",
      "cl.latest": "最新",
      "cl.allReleases": "全部 Release 详情 →",
      "cl.v171c1Title": "🎨 电影级实景主题 & 缩略图",
      "cl.v171c1i1": "「海盐晴空」「流体唱片」「极光夜空」接入轻量 WebP 实景原画（三张共 172 KB），叠加 WebGL2 阳光碎浪、封面取色丝绸与极光流星。",
      "cl.v171c1i2": "设置页 4 张活体主题缩略图同步升级为真实画面预览，省电与潜行模式零额外开销。",
      "cl.v171c2Title": "🪟 可调通透毛玻璃（三处联动）",
      "cl.v171c2i1": "顶栏、悬浮播放岛与右侧播放队列抽屉全线升级穿层通透毛玻璃，滚动歌单柔和穿行其后。",
      "cl.v171c2i2": "设置新增「毛玻璃透明度」（15%–95%）含微型三件套实时预览与四档磁吸刻度，Rust 落盘重启不复位。",
      "cl.v171c3Title": "✨ Pointer Capture 磁吸滑块",
      "cl.v171c3i1": "重写 PrecisionSlider 为原生指针捕获 + 轨道缓存，靠近刻度轻柔磁吸并浮出实时读数气泡。",
      "cl.v171c3i2": "零新增依赖，全仓 156 项自动化单测全绿，潜行仍维持 ~10–15 MB 与 0% GPU。",
      "cl.v170c1Title": "🌧️ 霓虹雨窗 & 海盐晴空重做",
      "cl.v170c1i1": "重做「霓虹雨窗」（东京塔雨夜实景 + Mipmap 物理球冠折射雨滴与完整重力滑落）与「海盐晴空」（新海诚立体积云 + 碎金海面）。",
      "cl.v170c1i2": "设置页 5 张主题统一升级为微型实景插画预览卡；音乐律动只呼吸夜景灯光，雨滴绝不上下抖动。",
      "cl.v170c2Title": "✨ 全站去 AI 味交互 & 丝滑播控",
      "cl.v170c2i1": "全站自研开关、磁吸滑块、滑动胶囊与声波进度条，升级 2 栏 5 Tab 设置工作台并收紧悬浮岛比例。",
      "cl.v170c2i2": "竖向音量改为 Pointer Capture 指针直追并消除 30Hz 无效全局重渲染，连播过渡（含 0s 无缝）重启不复位。",
      "cl.v170c3Title": "🎨 封面真取色 & 防串台 (156 单测)",
      "cl.v170c3i1": "Rust 白名单缩略图直取绕开 QQ 跨域与缓存投毒，精准识别纯白/黑白极简专辑封面并输出珍珠银白丝绸。",
      "cl.v170c3i2": "引入播放代际校验与随机下一首锁定，杜绝显示曲目与音频不一致；全仓单测增至 156 项，潜行仍 ~10–15 MB。",
      "cl.v160c1Title": "🎨 五大 WebGL2 活体主题 & 浅色模式",
      "cl.v160c1i1": "重塑「绯樱暮色」晚霞樱瓣、「流体唱片」封面液态丝绸与「晨雾晴空」瓷白浅色模式，全站玻璃材质随主题换肤。",
      "cl.v160c1i2": "4 大活体主题统一接入三档画质与音乐低频律动，浅色模式同步适配全屏歌词与浅银黑胶唱机，失焦 0fps 冻结。",
      "cl.v160c2Title": "💿 多样式底栏 & 4 套全屏舞台",
      "cl.v160c2i1": "底部播放栏支持「经典全宽 / 悬浮灵动岛 / 黑胶紧凑条」自由切换并持久保存。",
      "cl.v160c2i2": "全屏舞台提供流体画报、拟真黑胶唱机（播放落针/暂停抬针）、大字专注（静置自动隐控件）与 3D 队列。",
      "cl.v160c3Title": "⌨️ Cmd/Ctrl+K & 队列排序 (141 单测)",
      "cl.v160c3i1": "新增全局快捷指令面板、Rust 驱动队列搜歌/拖拽排序/一键置顶下一首、L/Q/M/↑↓ 快捷键与微光骨架屏。",
      "cl.v160c3i2": "零新增依赖，全仓自动化单测增至 141 项（79 Rust + 62 Vitest），潜行依然 ~10–15 MB 与 0% GPU。",
      "cl.v154c1Title": "🎵 QQ 音乐「每日 30 首」推荐",
      "cl.v154c1i1": "新增纯 Rust 每日推荐解析模块，QQ 首页右侧 Hero 卡片升级为「每日 30 首」，一键畅听今日私享。",
      "cl.v154c1i2": "每日推荐页同步适配 QQ 视角（与网易云平滑共享路由），支持刷新、红心收藏、插播与右键菜单。",
      "cl.v154c2Title": "❤️ 收藏他人 QQ 歌单与专辑",
      "cl.v154c2i1": "打通 PlaylistFavWrite 与 AlbumFavWrite 云端写接口，他人 QQ 歌单页与专辑页新增「收藏 / 已收藏」按钮。",
      "cl.v154c2i2": "具备 0ms 乐观更新、按目标 ID 防并发去重与失败自动回滚，实时同步至 QQ 音乐库与手机端。",
      "cl.v154c3Title": "🧪 135 项单测 · 零新增依赖",
      "cl.v154c3i1": "新增每日 30 首提取、收藏写回校验与 Store 乐观回滚单测，全仓自动化单测增至 135 项（78 Rust + 57 Vitest）。",
      "cl.v154c3i2": "坚持零新增依赖与零静默外联，潜行模式依然保持 ~10–15 MB 内存与 0% GPU。",
      "cl.v153c1Title": "👻 小uu 全年常驻独立开关",
      "cl.v153c1i1": "「小uu」与圣诞限定装扮彻底解耦，设置页新增独立常驻开关（默认开启，1 月 3 日后依然陪伴，随时可关）。",
      "cl.v153c1i2": "自动区分圣诞季与日常暖心台词；潜行销毁 WebView 依然 0 MB / 0% GPU。",
      "cl.v153c2Title": "🔊 滚轮调音量 & 胶囊一键红心",
      "cl.v153c2i1": "鼠标悬停小uu 滚动滚轮即可以 5% 步长微调音量（不误滚页面），并弹出实时音量百分比气泡。",
      "cl.v153c2i2": "双击/右键播控胶囊新增一键红心收藏按钮，无缝支持网易云、QQ 音乐与本地曲目。",
      "cl.v153c3Title": "🗑️ QQ 自建歌单移出 & 129 项单测",
      "cl.v153c3i1": "本人自建 QQ 歌单详情页行操作与右键菜单新增「从当前歌单移出」，即时更新曲目列表并同步「我喜欢」红心状态。",
      "cl.v153c3i2": "增补设置归一化、滚轮音量钳制与 QQ 移出并发防重单测，全仓自动化测试增至 129 项（75 Rust + 54 Vitest）。",
      "cl.v152c1Title": "👻 小uu 气泡智能避让顶栏",
      "cl.v152c1i1": "小uu 拖至窗口偏上位置时，对话气泡与快捷播控胶囊优先自动移至右侧（右上改左侧、窄窗退下方），绝不被顶栏遮挡。",
      "cl.v152c1i2": "修复贴边气泡压成窄条及 7 键播控胶囊限宽溢出问题，窗口缩放时实时重算避让方向。",
      "cl.v152c2Title": "❤️ 双平台「我喜欢」Hero 卡片",
      "cl.v152c2i1": "网易云与 QQ 音乐库顶部卡片统一焕新：模糊封面环境光底纹（极简模式自动降级）搭配 3 层扇形去重封面叠层。",
      "cl.v152c2i2": "按单首懒加载真实红心歌词摘录（自动过滤作词/作曲元信息与纯音乐），支持一键「换一句」切换。",
      "cl.v152c3Title": "🔀 一键随机播放 & 126 项单测",
      "cl.v152c3i1": "「我喜欢的音乐」卡片新增一键「随机播放」按钮，经强类型 setPlayMode(\"shuffle\") 直接从随机曲目开播。",
      "cl.v152c3i2": "新增气泡避让与歌词/封面/随机索引纯函数单测，全仓自动化测试增至 126 项（75 Rust + 51 Vitest）。",
      "cl.v151c1Title": "💎 北欧冰晶钻石垂坠彩灯",
      "cl.v151c1i1": "顶栏焕新为纤细银金微灯丝 + 多面体冰晶钻石棱镜 + 极光青/香槟金微光露珠，通透克制不挡内容。",
      "cl.v151c1i2": "客户端与官方网站顶栏同步换装，窗口失焦、极简省电或减弱动态自动 0fps 冻结。",
      "cl.v151c2Title": "✨ 电影感 Merry Christmas 欢迎语",
      "cl.v151c2i1": "圣诞模式下，网易云与 QQ 双平台首页欢迎语升级为双行鎏金流光艺术字 Merry Christmas。",
      "cl.v151c2i2": "搭配暖心冬夜音乐副标题与星芒微光，非圣诞模式无缝恢复经典简洁欢迎语。",
      "cl.v151c3Title": "👻 可拖动「小uu」界面音乐桌宠",
      "cl.v151c3i1": "移除底栏固定姜饼人，原版动漫圣诞帽小uu 进驻界面，支持自由拖拽、防越界约束与位置记忆。",
      "cl.v151c3i2": "听歌随节拍摇摆飘音符、暂停打盹 Zzz；单击摸头撒星对话，双击/右键一键切歌、暂停或潜行。",
      "cl.v151c3i3": "全仓自动化单测扩充至 118 项（75 Rust + 43 Vitest），潜行销毁 WebView 依然 0 MB / 0% GPU。",
      "cl.v150c1Title": "🎄 3D 北欧极光圣诞装扮",
      "cl.v150c1i1": "顶栏垂挂 1:1 无缝平铺 3D 霜雪松针彩灯花环（含丝绒蝴蝶结、松果与实时呼吸体积灯晕）。",
      "cl.v150c1i2": "底栏覆以 3D 粉末真积雪与透明冰凌，右下角矗立 108px 可点击 3D 发光圣诞树与姜饼人，左下角配 3D 提灯雪人与斜扣绒布圣诞帽。",
      "cl.v150c1i3": "官方网站同步升级同款 3D 圣诞极光特别版，支持一键切换圣诞/经典模式。",
      "cl.v150c2Title": "❄️ 3D 冰晶飘雪 & 物理雪橇",
      "cl.v150c2i1": "4 种真实微距 6 瓣冰晶雪花全屏旋转洒落（支持鼠标微风轻摆），全屏歌词舞台启用慢速柔和雪效。",
      "cl.v150c2i2": "圣诞老人与 3 只奔腾驯鹿（红鼻鲁道夫）拆为 4 段独立物理铰接动画，带动态金色悬链缰绳与极细极光流光尾迹。",
      "cl.v150c2i3": "窗口失焦、系统减弱动态或极简省电模式自动 0fps 冻结，潜行销毁 WebView 零额外开销。",
      "cl.v150c3Title": "⚙️ 离线应季预设 & 自由开关",
      "cl.v150c3i1": "顶栏新增快捷 🎄 按钮，一键切换圣诞装扮并即时持久化至本地 settings.json。",
      "cl.v150c3i2": "设置页支持「自动应季 (12.20–1.3) / 常驻开启 / 关闭」三档模式与独立落雪粒子开关，过节也能随时重温。",
      "cl.v150c3i3": "100% 离线零网络请求，向后兼容旧版配置；全仓自动化单测扩充至 114 项（75 Rust + 39 Vitest）。",
      "cl.v144c1Title": "快照单调序号 & 纯函数收口",
      "cl.v144c1i1": "PlayerSnapshot 增加锁内单调 revision 序号，前端统一门禁丢弃乱序旧包，杜绝异步状态回退。",
      "cl.v144c1i2": "抽离 prev_track 为纯函数 compute_prev_action 并补齐空队列/3 秒重播/首曲回绕单测。",
      "cl.v144c1i3": "移除无消费者的 usePlayerStore.error 死字段，错误统一经 Toast 即时提示。",
      "cl.v144c2Title": "双语 README 工程口径校准",
      "cl.v144c2i1": "精准对齐 64 KB 流式缓冲、5 套主题、Windows WebView2 / macOS WKWebView 与 Scrobble [25, 60]s 阈值说明。",
      "cl.v144c2i2": "完整补齐 QQ 音乐双扫码、5-Tab 搜索、官方巅峰榜、红心同步与 IMB_FK_V2 会话安全描述。",
      "cl.v144c2i3": "近期发版记录补齐至 v1.4.4，全仓自动化单测扩充至 109 项（74 Rust + 35 Vitest）。",
      "cl.v144c3Title": "双平台潜行基准口径对齐",
      "cl.v144c3i1": "macOS bench-stealth.sh 改用累计进程 CPU 时间差值法，消除 ps %cpu 1 分钟衰减滞后。",
      "cl.v144c3i2": "与 Windows bench-stealth.ps1 统一输出总机 CPU %、单核等效 % 与常驻内存统计。",
      "cl.v144c3i3": "完成学长工程化建议全部收口，为 v1.5.0 圣诞极光大版本建立干净可复现基线。",
      "cl.v143c1Title": "一起听具名状态机收口",
      "cl.v143c1i1": "SyncFsmState 升级为具名枚举（Idle / Active），编译期杜绝非法状态组合。",
      "cl.v143c1i2": "进退房与跨代际循环校验全部交由 FSM 驱动，旧房间异步回调不再误伤新房间。",
      "cl.v143c1i3": "补齐关键网络错误日志，并收拢 lib.rs 中重复的一起听本地广播样板。",
      "cl.v143c2Title": "音频与备份式安全替换",
      "cl.v143c2i1": "新增共享 replace_file_safely（Windows 覆盖前先建 .bak 备份，失败自动回滚不丢文件）。",
      "cl.v143c2i2": "移除 StereoResampler::prev_frame 死字段，AudioEngine::send 通道断开记录明确告警。",
      "cl.v143c2i3": "敏感会话与主密钥改用显式目录校验 resolve_app_data_dir，绝不静默落盘至临时目录。",
      "cl.v143c3Title": "标准 HMAC-SHA256 会话加密",
      "cl.v143c3i1": "纯 Rust 零新增依赖实现标准 RFC 2104 HMAC-SHA256，本地加密会话升级至 IMB_FK_V2。",
      "cl.v143c3i2": "读取 100% 向后兼容旧版 IMB_FK_V1 密文，老用户升级零强制重登并自动平滑迁移。",
      "cl.v143c3i3": "通过 RFC 4231 官方测试向量验证，全仓自动化单测扩充至 107 项（73 Rust + 34 Vitest）。",
      "cl.v142c1Title": "QQ 官方巅峰排行榜",
      "cl.v142c1i1": "新增纯 Rust 只读模块 qq/toplists.rs，直连 QQ 音乐官方巅峰榜（飙升榜、热歌榜、新歌榜等）。",
      "cl.v142c1i2": "发现页 QQ 模式顶部新增 6 榜精选专区，支持悬浮一键整榜播放，未登录亦可畅听免费榜曲。",
      "cl.v142c1i3": "新增独立榜单详情页，支持 Top 3 高亮排位、榜内搜索、红心收藏与右键菜单。",
      "cl.v142c2Title": "QQ 红心「我喜欢」云端同步",
      "cl.v142c2i1": "新增纯 Rust 写操作模块 qq/mutations.rs，支持手机 QQ 与微信双登录态真实同步云端「我喜欢」。",
      "cl.v142c2i2": "全站打通底栏、歌词舞台、搜索/歌单/专辑/歌手/榜单页与右键菜单红心按钮。",
      "cl.v142c2i3": "内置 0ms 乐观更新、单曲并发防重入锁、写失败自动回滚与过期鉴权显式引导。",
      "cl.v142c3Title": "双平台收藏歌单弹窗",
      "cl.v142c3i1": "QqPlaylist 补齐 dirId 与 isUserCreated，严格过滤仅向本人自建歌单与我喜欢写入。",
      "cl.v142c3i2": "重构 AddToPlaylistModal 自动按曲目来源切换网易云/QQ 歌单，消除 QQ 曲目误报本地音频的瑕疵。",
      "cl.v142c3i3": "全仓自动化单测扩充至 103 项（69 Rust + 34 Vitest），零新增第三方依赖。",
      "cl.v141c1Title": "QQ 音乐微信扫码登录",
      "cl.v141c1i1": "纯 Rust 零新增依赖接入微信开放平台 OAuth2 扫码，后端直接抓取二维码转 Data URL，零额外 CSP 暴露。",
      "cl.v141c1i2": "账号中心 QQ 音乐 Tab 新增「手机 QQ 扫码 | 微信扫码」切换胶囊，支持 4s 有界长轮询与代际防竞态取消。",
      "cl.v141c1i3": "会话持久化区分 login_type 并 100% 兼容老版 v1.4.0 加密会话无感升级。",
      "cl.v141c2Title": "完整 5-Tab 搜索 & QQ 歌手主页",
      "cl.v141c2i1": "QQ 模式搜索补齐「艺人」与「专辑」标签，全面开放综合/单曲/艺人/专辑/歌单 5-Tab 对称体验。",
      "cl.v141c2i2": "新增三合一批量接口拉取 QQ 歌手详情、热门单曲与全部专辑，全站歌手名（含底栏与歌词页）可点击直达。",
      "cl.v141c2i3": "搜索与歌手解析拆入独立模块 qq/artists.rs，保持全仓 Rust 源文件严格控制在千行以内。",
      "cl.v141c3Title": "右键菜单 & 72h 会话过期护栏",
      "cl.v141c3i1": "TrackContextMenu 全面适配 QQ 曲目，支持右键立即播放、下一首插播、加入队尾及前往歌手/专辑。",
      "cl.v141c3i2": "纯本地零联网检测 musickey 有效期，临期（< 6h）或已过期给出优雅提示与一键重新扫码入口。",
      "cl.v141c3i3": "全仓自动化单测扩充至 98 项（66 Rust + 32 Vitest），并同步加固跨平台 Windows CI。",
      "cl.v140c1Title": "纯 Rust QQ 音乐引擎",
      "cl.v140c1i1": "零新增依赖纯 Rust 实现 zzc 签名与手机 QQ 扫码 OAuth 登录，独立加密落盘至 qq_session.enc。",
      "cl.v140c1i2": "支持单曲/歌单搜索、个人我喜欢、自建与收藏歌单、收藏专辑与专辑详情、双语歌词及合规未加密音频流（FLAC/HQ/STD 回退）。",
      "cl.v140c1i3": "严格遵守用户账号授权边界，绝不集成任何私有 DRM 破解。",
      "cl.v140c2Title": "双平台融合 & 混合队列",
      "cl.v140c2i1": "顶栏新增「网易云 / QQ」全局音乐源切换，首页/发现/音乐库/搜索全面随所选平台自适应，零串台催登提示。",
      "cl.v140c2i2": "双平台账号中心支持独立扫码管理，本地 + 网易云 + QQ 可自由混排同一队列并带来源微标。",
      "cl.v140c2i3": "歌词舞台自动按曲目来源拉取对应平台双语歌词，保持 ~10–15 MB 极轻潜行。",
      "cl.v140c3Title": "底层多源架构解耦",
      "cl.v140c3i1": "抽离共享 storage/{fs,session,audio_cache}，隔离多平台加密会话并共享 500 MB 流式 LRU 缓存。",
      "cl.v140c3i2": "引入强类型 TrackSource 与 state/online.rs 多源编排，100% 无损向后兼容旧版队列。",
      "cl.v140c3i3": "全仓自动化单测扩充至 90 项（61 Rust + 29 Vitest）。",
      "cl.v135c1Title": "壁纸安全校验 & DPAPI 单测",
      "cl.v135c1i1": "本地壁纸导入先执行 fs::canonicalize 规范化与 JPG/PNG/WebP 白名单校验。",
      "cl.v135c1i2": "抽离 Windows DPAPI blob 封装/解包纯函数，双平台 CI 同步覆盖魔数与截断边界。",
      "cl.v135c1i3": "补全 game_guard 两处 Win32 unsafe 的 SAFETY 安全不变量注释。",
      "cl.v135c2Title": "Scrobble 有限重试状态机",
      "cl.v135c2i1": "听歌打卡引入显式 ScrobbleState 状态机，替代单一布尔标记。",
      "cl.v135c2i2": "网络瞬断失败后冷却 10 秒最多自动重试 1 次（防风控硬上限 2 次）。",
      "cl.v135c2i3": "异步回调严格校验曲目 ID，切歌期间绝不污染新曲目打卡状态。",
      "cl.v135c3Title": "Game Guard 潜行零唤醒",
      "cl.v135c3i1": "潜行销毁主窗后守护线程于 Condvar 彻底休眠，后台唤醒降至 0 次/秒。",
      "cl.v135c3i2": "阻塞 sleep 替换为 wait_for，关闭开关与退出应用响应降至 0ms。",
      "cl.v135c3i3": "全仓自动化单测扩充至 74 项（50 Rust + 24 Vitest），v1.3.x 收口完成。",
      "cl.v134c1Title": "彻底消除 macOS 钥匙串弹窗",
      "cl.v134c1i1": "macOS / Unix 停用系统 Login Keychain，改为 0600 独立 OsRng 主密钥 + AES-256-CBC-EtM 加密落盘并内存缓存，实现零密码弹窗。",
      "cl.v134c1i2": "Windows 继续使用原生静默 DPAPI 加密，无感无缝兼容。",
      "cl.v134c1i3": "升级遇到旧版 Keychain 密文时无弹窗自动清理，并给出一次性友好重新扫码提示。",
      "cl.v134c2Title": "音频与缓存错误边界加固",
      "cl.v134c2i1": "音频解码器区分真正 EOF 与读取/解码异常，不再将错误伪装为自然切歌。",
      "cl.v134c2i2": "输出设备重连失败同步复位播放态防假播放；Crossfade 提前 EOF 自动清旧轨防串音。",
      "cl.v134c2i3": "启动自动清扫崩溃残留 .part 临时文件，清空缓存一并彻底回收磁盘空间。",
      "cl.v134c3Title": "设置中心拆分 & 统一水合",
      "cl.v134c3i1": "将超千行 SettingsModal 拆分为主题壁纸、游戏守护、快捷键与更新中心 4 个子组件。",
      "cl.v134c3i2": "抽离共享 settingsHydration 白名单校验模块，App 与设置页共用一套逻辑不漂移。",
      "cl.v134c3i3": "移除重复 formatBytes 工具函数；全仓自动化单测增至 69 项（45 Rust + 24 Vitest）。",
      "cl.v133c1Title": "Store 错误收敛 & 防白屏",
      "cl.v133c1i1": "收敛 useNeteaseStore 9 处静默吞错，登录过期弹出明确提示，局部失败保留已加载区块。",
      "cl.v133c1i2": "歌词拉取失败不再固化为负缓存，网络恢复后重新打开即可正常拉取。",
      "cl.v133c1i3": "顶层接入 ErrorBoundary，渲染异常时提供一键恢复与重载，Rust 音频持续播放。",
      "cl.v133c2Title": "清理死设置 & 对齐口径",
      "cl.v133c2i1": "整链移除从未接入 weapi/eapi 路径的自建备用地址输入框与无效 IPC 命令。",
      "cl.v133c2i2": "旧版会话 JSON 保持完全向上兼容，老用户覆盖升级无感保留登录态。",
      "cl.v133c2i3": "双语 README 架构图补齐潜行内存/CPU 典型口径脚注，与实测脚本一致。",
      "cl.v133c3Title": "真表驱动单测 & 双平台门禁",
      "cl.v133c3i1": "一起听 FSM 测试重写为 15 组用例表驱动矩阵，补齐 404/488/连错熔断/死态不变量。",
      "cl.v133c3i2": "Release 预检 job 矩阵化为 macOS + Windows 双平台，并为 Clippy 统一加 --locked。",
      "cl.v133c3i3": "全仓自动化单测增至 64 项（42 Rust + 22 Vitest），所有高优审计项清零。",
      "cl.v132c1Title": "日志可观测与降级透明",
      "cl.v132c1i1": "接入 tauri-plugin-log 本地滚动日志（2 MB 轮转），让全部后台告警真正可见可排查。",
      "cl.v132c1i2": "区分“无会话”与“凭证损坏/钥匙串拒访”，启动异常与非原生密钥库降级均给出明确提示。",
      "cl.v132c1i3": "settings.json 升级为原子私有写盘并记录写盘失败日志，消除静默丢配置隐患。",
      "cl.v132c2Title": "源头强类型错误与业务码校验",
      "cl.v132c2i1": "移除 AppError 按消息子串猜测分类的逻辑，全部错误在诞生处直接构造精确枚举变体。",
      "cl.v132c2i2": "音频核心新增零内部依赖 AudioError，保持 audio/ 分层纯净的同时打通错误链还原。",
      "cl.v132c2i3": "weapi_post 补齐 HTTP 状态与业务码校验（301 映射登录过期、-460/-462 映射风控）。",
      "cl.v132c3Title": "扫码登录错误展示修复",
      "cl.v132c3i1": "修复扫码登录弹窗在网络异常时展示 [object Object] 的问题，统一接入 parseAppError。",
      "cl.v132c3i2": "parseAppError 补齐 detail 缺失或非字符串时的默认中文兜底文案与单测覆盖。",
      "cl.v132c3i3": "全仓自动化单测增至 61 项（42 Rust + 19 Vitest），Biome / Clippy / Release 门禁全绿。",
      "cl.v131c1Title": "系统媒体控制 & 输出热切",
      "cl.v131c1i1": "原生接入 Windows SMTC 与 macOS 正在播放，潜行销毁窗口后任务栏/锁屏/Game Bar 依然可用，带独立隐私开关。",
      "cl.v131c1i2": "支持自由切换扬声器、蓝牙耳机与外置声卡；拔插设备断连自动平滑重连不中断播放。",
      "cl.v131c1i3": "零新增依赖解析本地 MP3/FLAC/M4A 真实标签（歌名/歌手/专辑）并懒加载内嵌封面。",
      "cl.v131c2Title": "自定义快捷键 & 睡眠定时",
      "cl.v131c2i1": "设置页支持可视化录制全局快捷键，自动校验合法性与按键冲突，可一键恢复默认。",
      "cl.v131c2i2": "底栏与沉浸歌词页新增潜行级睡眠定时器，支持 15/30/45/60/自定义分钟及「播完本曲暂停」。",
      "cl.v131c2i3": "倒计时最后 3 秒自动柔和淡出并恢复用户原音量，关闭主窗体同样准时触发。",
      "cl.v131c3Title": "私人 FM 进阶 & 优雅退出",
      "cl.v131c3i1": "私人 FM 进入专属电台队列，即将播完时后台自动续杯（潜行同样持续续播）。",
      "cl.v131c3i2": "新增「不喜欢 / 垃圾桶」一键上报反馈并顺滑切至下一首。",
      "cl.v131c3i3": "全后台线程统一接入协作式 ShutdownSignal，退出干净回收；自动化单测扩充至 57 项。",
      "cl.v130c1Title": "5 套主题与静态壁纸 DIY",
      "cl.v130c1i1": "新增极光夜空、黑胶黑曜、专辑漫反射、磨砂雾灰与本地静态壁纸 DIY 五套视觉主题。",
      "cl.v130c1i2": "选图后由纯 Rust 自动等比缩放至 ≤1920px 并清除 EXIF 隐私元数据。",
      "cl.v130c1i3": "64×64 色相桶智能提取深色可读主色，支持暗幕压暗、高斯模糊与手动调色。",
      "cl.v130c2Title": "流式缓存 + 无损 FLAC / Hi-Res",
      "cl.v130c2i1": "下载落盘升级为 64 KB 流式分块写入与按音质分键 LRU，彻底消除大文件内存尖峰。",
      "cl.v130c2i2": "设置页自由切换标准 / 极高 / 无损 FLAC / Hi-Res，账号无权限自动平滑降级。",
      "cl.v130c3Title": "更新亮点弹窗 & P2 架构重构",
      "cl.v130c3i1": "新增纯本地「升级后首次启动更新亮点弹窗」，零静默外联，设置页随时重看。",
      "cl.v130c3i2": "彻底砍掉前端残留 Mock 假状态，引入强类型 AppError、超大模块拆分与一起听显式状态机。",
      "cl.v122c1Title": "0ms 音量 & 歌词页体验精修",
      "cl.v122c1i1": "彻底根治 Windows 调音量滑块延迟回弹，采用原子直写 + 0ms 乐观更新。",
      "cl.v122c1i2": "沉浸歌词页补齐音量/过渡/队列入口与顶栏拖拽，移除封面呼吸缩放，极光律动默认关闭可选。",
      "cl.v122c2Title": "潜行单实例 & 3D Coverflow",
      "cl.v122c2i1": "单实例守护：潜行后台时双击桌面快捷方式直接唤回现有窗口不重复多开。",
      "cl.v122c2i2": "游戏守护新增本局主动唤醒豁免；3D Coverflow 自动跟随切歌并完全拦截页面滚轮穿透。",
      "cl.v122c3Title": "P0 安全底盘 & CI 门禁",
      "cl.v122c3i1": "MIT 开源协议，会话凭证升级 Windows DPAPI / macOS Keychain 加密存储。",
      "cl.v122c3i2": "收紧严格 CSP、真 LRU 并发安全缓存、零 unsafe 音频核心，全面接入双平台 CI 门禁。",
      "cl.v120c1Title": "无边框一体化顶栏",
      "cl.v120c1i1": "Windows 去除系统黑框融入极简窗口三键，macOS 原生 Overlay 融合顶栏。",
      "cl.v120c1i2": "新增弹出式竖向音量滑块、VIP 金冠徽章与系统托盘实时曲目提示。",
      "cl.v120c2Title": "网易云「一起听」原生直连",
      "cl.v120c2i1": "纯 Rust 原生 eapi 建房、邀请链接加入与一键接管手机端房间。",
      "cl.v120c2i2": "潜行打游戏期间不断线，未进房间 0 后台轮询且绝不读取私信。",
      "cl.v120c3Title": "队列管理与断点续播",
      "cl.v120c3i1": "高频进度 IPC 减负，支持下一首播放、加入队尾与本地断点续播（可一键隐私清除）。",
      "guide.title": "上手与无损升级指南",
      "guide.subtitle": "覆盖安装保留全部数据，一分钟轻松开听。",
      "guide.g1Title": "🔄 老版本无损升级",
      "guide.g1Desc":
        "先在系统托盘右键退出旧版本，直接运行新版安装包覆盖（macOS 拖入「应用程序」替换）即可。<strong>网易云与 QQ 音乐登录态、歌单缓存、主题壁纸与所有快捷键设置都会完整保留。</strong>",
      "guide.g2Title": "🪟 Windows 首次安装",
      "guide.g2Desc":
        "个人开源项目未购买商业 EV 代码签名，首次双击 <code>.exe</code> 如遇到蓝色 SmartScreen 拦截提示，点击「更多信息 → 仍要运行」即可安心安装（源码与 CI 构建全程公开可查）。",
      "guide.g3Title": "🍎 macOS 首次打开",
      "guide.g3Desc":
        "拖入「应用程序」后若系统提示“无法验证开发者 / 已损坏”，打开终端粘贴运行下方命令移除隔离属性即可正常启动：",
      "guide.copy": "复制",
      "guide.copied": "已复制 ✓",
      "cta.title": "准备好释放你的后台内存了吗？",
      "cta.subtitle": "完全免费、MIT 开源、无广告无捆绑，几秒钟下载即刻开启极光听歌体验。",
      "cta.win": "下载 Windows 版 (.exe)",
      "cta.mac": "下载 macOS 通用版 (.dmg)",
      "footer.tagline": "Idle Music Box · MIT 开源轻量化桌面音乐盒 · 严格遵循用户自身账号权限，零静默遥测",
      "footer.releases": "全部版本",
      "footer.issues": "反馈与建议",
    },
    en: {
      pageTitle: "Idle Music Box — Ultra-Lightweight Aurora Music Player for Gaming",
      "nav.showcase": "Showcase",
      "nav.benchmarks": "Stealth",
      "nav.features": "Features",
      "nav.changelog": "Changelog",
      "nav.guide": "Install",
      "nav.download": "Download",
      "nav.xmas": "Holiday",
      "hero.badge": "Latest Release · {tag} · MIT Open Source",
      "hero.title": "Zero-Lag Gaming Music.<br />~12 MB in Stealth Mode.",
      "hero.subtitle":
        "A pure-Rust desktop player for NetEase Cloud Music, QQ Music, and local lossless audio. Enjoy volumetric Arctic Aurora visuals and 5 themes when open—or automatically destroy the WebView when gaming to run at <strong>~10–15 MB RAM & 0% GPU</strong> with lossless audio and scrobble sync intact.",
      "hero.winBtn": "Download for Windows (.exe)",
      "hero.macBtn": "Download for macOS (.dmg)",
      "hero.meta":
        'Edge-accelerated direct downloads · Windows 10/11 & macOS (Apple Silicon / Intel) · <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases" target="_blank" rel="noopener">All Releases</a>',
      "stats.ram": "Stealth Mode RAM",
      "stats.gpu": "Background GPU Usage",
      "stats.audio": "64 KB Streaming Lossless",
      "stats.rust": "Pure Rust · Zero Telemetry",
      "stage.tabHome": "Aurora Home",
      "stage.tabLyrics": "Bilingual Lyrics",
      "stage.tabWorkshop": "Live 5-Theme Workshop",
      "themes.aurora": "Arctic Aurora",
      "themes.obsidian": "Vinyl Obsidian",
      "themes.glow": "Album Glow",
      "themes.slate": "Matte Slate",
      "themes.wallpaper": "Wallpaper DIY",
      "workshop.artist": "Idle Music Box · Interactive Theme Preview",
      "workshop.dim": "Scrim Dim (Legibility Guard)",
      "workshop.blur": "Backdrop Gaussian Blur",
      "workshop.descDefault": "Switch between all 5 built-in themes above and drag the dim/blur sliders live.",
      "workshop.privacy": "Pure-Rust ≤1920px resize · Auto EXIF strip",
      "bench.title": "End the Compromise Between Beauty and FPS",
      "bench.subtitle": "Toggle between Interactive and Stealth Mode to see WebView destruction reclaim memory instantly.",
      "bench.btnStealth": "👻 Stealth / Gaming Mode",
      "bench.btnInteractive": "🖥️ Interactive Window",
      "bench.legacyLabel": "Official / Electron Music Clients",
      "bench.idleStealthLabel": "Idle Music Box (Stealth Mode)",
      "bench.idleInteractiveLabel": "Idle Music Box (Interactive)",
      "bench.footnote":
        "* Typical Stealth RSS measured during cached/local playback after destroying the WebView. Reproduce 60s sampling on your own hardware with <code>scripts/bench-stealth.ps1</code> or <code>scripts/bench-stealth.sh</code>.",
      "bench.telemetryTitle": "Live Process & Engine State",
      "bench.rowWebview": "WebView Renderer",
      "bench.valWebviewStealth": "Destroyed (0 processes)",
      "bench.valWebviewInteractive": "Single window (0fps blur freeze)",
      "bench.rowAudio": "Rust Dual-Deck Engine",
      "bench.valAudio": "48kHz Gapless Streaming",
      "bench.rowSmtc": "SMTC / Now Playing & Hotkeys",
      "bench.valSmtc": "Active without UI window",
      "bench.rowSync": "Scrobble & Listen Together",
      "bench.valSync": "Synced natively in Rust",
      "bench.rowNode": "Node.js Sidecar Processes",
      "bench.valNode": "Zero (100% Pure Rust)",
      "feat.title": "Focused Craft, Zero Bloat",
      "feat.subtitle": "No ads, no livestreams, no social feeds—just pure, obsessively tuned audio ergonomics.",
      "feat.c1Title": "Pure-Rust Dual-Deck Audio · Lossless FLAC & Hot-Switch",
      "feat.c1Desc":
        "Built on Symphonia + CPAL + lock-free ring buffers with 0ms gapless transitions and equal-power crossfade. 64 KB chunked LRU caching eliminates lossless memory spikes, supports live output device hot-switching with auto-reconnect, and parses local ID3/FLAC/M4A tags & artwork.",
      "feat.c2Title": "Windows Auto-Stealth Game Guard",
      "feat.c2Desc":
        "Detects fullscreen Direct3D games and custom game processes to enter Stealth automatically. Respects manual window wakes for your current session and brings back stealthed windows via single-instance shortcut recall.",
      "feat.c3Title": "Windows SMTC & macOS Now Playing",
      "feat.c3Desc":
        "Integrates seamlessly with the taskbar, lock screen, and Xbox Game Bar with artwork and transport controls. Anchored to a zero-UI message window on Windows so SMTC survives Stealth Mode, with a privacy toggle.",
      "feat.c4Title": "Dual-Platform Native Engine: NetEase + QQ Music",
      "feat.c4Desc":
        "Zero-dependency pure-Rust clients for NetEase Cloud Music and QQ Music with one-click global workspace switching and seamless mixed Local + NetEase + QQ Crossfade queues. Isolated encrypted sessions (silent Windows DPAPI / macOS 0600 AES-256-CBC-EtM, zero Keychain popups) with playlists, Liked Songs, subscribed albums, bilingual lyrics, Listen Together, and Stealth scrobbling.",
      "feat.c5Title": "5 WebGL2 Living Themes (incl. Light Mode) & Wallpaper DIY",
      "feat.c5Desc":
        "Arctic Aurora, Sakura Twilight, Fluid Album Silk, Morning Mist (Porcelain Light Mode), and Wallpaper Studio DIY with per-theme glass materials, 3 performance tiers, and 0fps blur freeze.",
      "feat.c6Title": "Custom Hotkeys & Sleep Timer",
      "feat.c6Desc":
        "Record custom global shortcuts with conflict checks, paired with a Stealth-safe sleep timer featuring 3-second fade-out or stop-after-current-track.",
      "feat.c7Title": "Privacy-First & MIT Open Source",
      "feat.c7Desc":
        "Zero telemetry, zero silent network calls, strict CSP, zero unsafe audio code, and zero-wakeup Stealth Game Guard—backed by 141 Rust + TypeScript unit tests and dual-OS CI gates.",
      "cl.title": "Relentless Iteration, Transparent Releases",
      "cl.subtitle": "Every release ships lean, tested, and verified across Windows and macOS.",
      "cl.latest": "Latest",
      "cl.allReleases": "All Release Notes →",
      "cl.v171c1Title": "🎨 Cinema Scene Themes & Swatches",
      "cl.v171c1i1": "Sea Salt Sky, Fluid Album Silk, and Polar Aurora now layer lightweight WebP artworks (172 KB total) with live WebGL2 sun-glints, cover-tinted silk, and aurora curtains.",
      "cl.v171c1i2": "All 4 live Settings theme swatches upgraded to real artwork previews with zero overhead in Lite or Stealth mode.",
      "cl.v171c2Title": "🪟 User-Tunable Translucent Glass",
      "cl.v171c2i1": "Top bar, Floating Island, and right Queue Drawer upgraded to overlay frosted glass with smooth scroll-through depth.",
      "cl.v171c2i2": "Added Settings → Glass Opacity (15%–95%) with a live miniature 3-surface preview, magnetic stops, and Rust persistence.",
      "cl.v171c3Title": "✨ Pointer-Captured Magnetic Sliders",
      "cl.v171c3i1": "Rebuilt PrecisionSlider with native pointer capture, cached track geometry, gentle magnetic tick snap, and live readout pill.",
      "cl.v171c3i2": "Zero new dependencies, 156 automated tests green, still ~10–15 MB RAM & 0% GPU in Stealth Mode.",
      "cl.v170c1Title": "🌧️ Neon Rain Window & Sea Salt Sky",
      "cl.v170c1i1": "Rebuilt Neon Rain Window (real Tokyo Tower night WebP + mipmapped spherical raindrop refraction & full gravity glide) and Sea Salt Sky (Shinkai cumulus + shimmering ocean).",
      "cl.v170c1i2": "Upgraded all 5 Settings theme swatches to miniature scene artwork; audio reactivity breathes city lights only, with zero raindrop jitter.",
      "cl.v170c2Title": "✨ De-AI-ified UI Overhaul & Silky Controls",
      "cl.v170c2i1": "Replaced all native inputs with custom Nordic switches, magnetic sliders, gliding pills, waveform seekbar, tighter Floating Island, and 2-col 5-tab Settings.",
      "cl.v170c2i2": "Pointer-captured vertical volume slider + eliminated 30Hz unused React re-renders; crossfade (including 0.0s gapless) now persists across restarts.",
      "cl.v170c3Title": "🎨 True Cover Palette & Desync Fix (156 Tests)",
      "cl.v170c3i1": "Allowlisted Rust thumbnail fetcher bypasses QQ Music CORS & WKWebView cache poisoning, rendering pearl-silver silk for white/monochrome covers.",
      "cl.v170c3i2": "Added playback generation guards & locked shuffle preload to prevent track/audio mismatch; 156 automated tests, still ~10–15 MB in Stealth.",
      "cl.v160c1Title": "🎨 5 WebGL2 Living Themes & Light Mode",
      "cl.v160c1i1": "Rebuilt Sakura Twilight sunset cloud sea, Fluid Album cover-driven liquid silk, and Morning Mist porcelain Light Mode with full-app glass skinning.",
      "cl.v160c1i2": "Unified 3 quality tiers & optional bass reactivity across all 4 living scenes (plus silver daylight Lyrics Stage), freezing at 0fps on blur.",
      "cl.v160c2Title": "💿 3 PlayerBars × 4 Lyrics Stages",
      "cl.v160c2i1": "Switch bottom bar layouts anytime between Classic Dock, Floating Island Pill, and Vinyl Compact.",
      "cl.v160c2i2": "4 full-screen stages: Editorial 2.0, Vinyl Turntable (articulated tonearm drop/lift), Cinema Focus (auto-hide chrome), and 3D Coverflow.",
      "cl.v160c3Title": "⌨️ Cmd/Ctrl+K & Queue Reorder (141 Tests)",
      "cl.v160c3i1": "Added global Command Palette, Rust-backed queue search/drag-reorder/play-next bump, L/Q/M/↑↓ shortcuts, and glass shimmer skeletons.",
      "cl.v160c3i2": "Zero new dependencies, 141 automated tests (79 Rust + 62 Vitest), keeping ~10–15 MB RAM & 0% GPU in Stealth Mode.",
      "cl.v154c1Title": "🎵 QQ Music Daily 30 Recommend",
      "cl.v154c1i1": "Added a pure-Rust Daily 30 module and upgraded QQ Home's right Hero card to Daily 30 for one-click personalized playback.",
      "cl.v154c1i2": "Extended DailyTracksView to natively support QQ Music as a shared route with NetEase, including refresh, likes, and context menus.",
      "cl.v154c2Title": "❤️ Favorite QQ Playlists & Albums",
      "cl.v154c2i1": "Wired PlaylistFavWrite and AlbumFavWrite cloud endpoints to third-party QQ playlist and album detail headers.",
      "cl.v154c2i2": "0ms optimistic UI updates with per-target concurrency guards and automatic rollback on failure, syncing directly with your QQ Library.",
      "cl.v154c3Title": "🧪 135 Tests · Zero New Deps",
      "cl.v154c3i1": "Added unit tests for Daily 30 extraction, fav write checkers, and Store optimistic rollbacks—reaching 135 tests (78 Rust + 57 Vitest).",
      "cl.v154c3i2": "Zero new dependencies and zero silent network calls, preserving ~10–15 MB RAM & 0% GPU in Stealth Mode.",
      "cl.v153c1Title": "👻 Standalone Year-Round Xiao UU",
      "cl.v153c1i1": "Decoupled Xiao UU from seasonal Christmas decor with a persistent toggle in Settings (enabled by default, stays after Jan 3, disable anytime).",
      "cl.v153c1i2": "Automatically switches between festive and year-round dialogue lines while maintaining 0 MB / 0% GPU in Stealth Mode.",
      "cl.v153c2Title": "🔊 Wheel Volume & Quick Like",
      "cl.v153c2i1": "Scroll the mouse wheel over Xiao UU to adjust volume smoothly in 5% steps with live percentage bubble feedback and zero page scroll leakage.",
      "cl.v153c2i2": "Added a one-click Like/Unlike button to the double-click/right-click control capsule across NetEase, QQ Music, and local tracks.",
      "cl.v153c3Title": "🗑️ QQ Playlist Remove & 129 Tests",
      "cl.v153c3i1": "Added row and context-menu remove actions for user-owned QQ playlists using DelSonglist, updating track counts and Liked Songs sync cleanly.",
      "cl.v153c3i2": "Expanded unit tests for settings hydration, wheel volume clamping, and QQ removal concurrency guards to 129 tests (75 Rust + 54 Vitest).",
      "cl.v152c1Title": "👻 Smart Xiao UU Bubble Avoidance",
      "cl.v152c1i1": "Automatically shifts Xiao UU's speech bubble and quick controls to the right side when near the topbar (left near top-right, below on narrow windows) so nothing clips behind the navbar.",
      "cl.v152c1i2": "Fixed edge-squished narrow bubbles and 7-button quick-menu overflow, with live recomputation on window resize.",
      "cl.v152c2Title": "❤️ Dual-Platform Liked Songs Hero Card",
      "cl.v152c2i1": "Upgraded both NetEase and QQ Library Liked Songs cards with ambient blurred cover backdrops (disabled in lite mode) and a 3-card fanned cover stack.",
      "cl.v152c2i2": "Lazily extracts clean 2–3 line real lyric excerpts (filtering credits & instrumentals) with a one-click cycle button.",
      "cl.v152c3Title": "🔀 One-Click Shuffle & 126 Tests",
      "cl.v152c3i1": "Added a dedicated Shuffle Play action using typed setPlayMode(\"shuffle\") and safe random starting indices.",
      "cl.v152c3i2": "Added pure-function unit tests for bubble placement and Liked Card helpers, reaching 126 automated tests (75 Rust + 51 Vitest).",
      "cl.v151c1Title": "💎 Nordic Crystal Prism Lights",
      "cl.v151c1i1": "Replaced dense pine garland with airy silver-gold wire, faceted diamond ice prisms, and arctic-cyan/gold dewdrop LEDs.",
      "cl.v151c1i2": "Synced across both the desktop app and official website with automatic 0fps freeze on blur or lite mode.",
      "cl.v151c2Title": "✨ Cinematic Merry Christmas Greeting",
      "cl.v151c2i1": "Upgraded both NetEase and QQ Home greetings in Holiday mode to a two-line metallic-gold cursive Merry Christmas display.",
      "cl.v151c2i2": "Paired with a warm winter music subtitle and subtle starlight twinkle; reverts cleanly outside Holiday mode.",
      "cl.v151c3Title": "👻 Draggable Xiao UU Music Pet",
      "cl.v151c3i1": "Replaced the static gingerbread charm with our original anime Santa-hatted Xiao UU pet—freely draggable with saved position.",
      "cl.v151c3i2": "Vibes with music notes while playing, naps with Zzz when paused; click to pet, double-click/right-click for quick playback & stealth controls.",
      "cl.v151c3i3": "Expanded automated test coverage to 118 tests (75 Rust + 43 Vitest) while keeping Stealth Mode at 0 MB / 0% GPU.",
      "cl.v150c1Title": "🎄 3D Nordic Aurora Christmas",
      "cl.v150c1i1": "Sleek 1:1 tiled 3D frosted pine garland with velvet bows, pine cones, and volumetric twinkling bulb halos.",
      "cl.v150c1i2": "3D powdery alpine snowbank & translucent icicles on PlayerBar, 108px clickable glowing 3D Christmas tree, lantern snowman, gingerbread man, and tilted velvet Santa hat.",
      "cl.v150c1i3": "Official website upgraded in lockstep with matching 3D Christmas decor and a live Holiday/Classic toggle.",
      "cl.v150c2Title": "❄️ Macro Crystal Snow & Physics Sleigh",
      "cl.v150c2i1": "4 real macro 6-sided glacier crystal snowflake sprites drift across the full screen with gentle mouse breeze (plus slow snow in Lyrics Stage).",
      "cl.v150c2i2": "4-piece physics-articulated 3D Santa sleigh & 3 galloping reindeer with real flight-path pitch, dynamic golden catenary reins, and a silky aurora-gold ribbon trail.",
      "cl.v150c2i3": "Auto-freezes to 0fps on blur, reduced-motion, or lite mode, and drops to 0 MB / 0% GPU in Stealth Mode.",
      "cl.v150c3Title": "⚙️ Offline Seasonal Controls",
      "cl.v150c3i1": "Added a quick topbar tree toggle persisting immediately to local settings.json.",
      "cl.v150c3i2": "Settings offers Auto (Dec 20–Jan 3), Always On, and Off modes plus an independent snowfall particle toggle.",
      "cl.v150c3i3": "100% offline with zero extra dependencies; expanded automated coverage to 114 tests (75 Rust + 39 Vitest).",
      "cl.v144c1Title": "Monotonic Snapshots & Pure Prev-Track",
      "cl.v144c1i1": "Added lock-linearizable revision to PlayerSnapshot so stale IPC replies or delayed events never roll back newer UI state.",
      "cl.v144c1i2": "Extracted compute_prev_action into a pure Rust function with full boundary and wraparound unit tests.",
      "cl.v144c1i3": "Removed dead unconsumed usePlayerStore.error field; all errors surface directly through Toast.",
      "cl.v144c2Title": "Bilingual README Precision Alignment",
      "cl.v144c2i1": "Aligned technical specs across both READMEs: 64 KB buffered streaming, 5 themes, WebView2/WKWebView, and [25, 60]s Scrobble threshold.",
      "cl.v144c2i2": "Synced full QQ Music ecosystem capabilities and IMB_FK_V2 RFC 2104 HMAC-SHA256 session security notes.",
      "cl.v144c2i3": "Updated release timeline through v1.4.4 with 109 automated tests (74 Rust + 35 Vitest).",
      "cl.v144c3Title": "Unified Dual-OS Stealth Benchmarks",
      "cl.v144c3i1": "Upgraded macOS bench-stealth.sh to exact cumulative cputime deltas instead of lagging ps %cpu.",
      "cl.v144c3i2": "Aligned Windows and macOS scripts to output matching total-machine CPU %, single-core CPU %, and resident memory stats.",
      "cl.v144c3i3": "Completes the engineering hardening track ahead of the v1.5.0 Christmas Aurora major release.",
      "cl.v143c1Title": "Named-Enum Listen Together FSM",
      "cl.v143c1i1": "Refactored SyncFsmState into a named enum (Idle / Active) so illegal states are unrepresentable at compile time.",
      "cl.v143c1i2": "Routed room enter/leave and loop generation checks through the runtime-owned FSM so stale loops never clobber new rooms.",
      "cl.v143c1i3": "Added explicit network error logs and consolidated duplicated Listen Together broadcast helpers in lib.rs.",
      "cl.v143c2Title": "Audio & Safe Backup Replacement",
      "cl.v143c2i1": "Added shared replace_file_safely with .bak staging & rollback recovery on Windows overwrites.",
      "cl.v143c2i2": "Removed dead StereoResampler::prev_frame and logged mixer channel disconnects in AudioEngine::send.",
      "cl.v143c2i3": "Added explicit resolve_app_data_dir() so encrypted sessions never silently fall back to temp_dir.",
      "cl.v143c3Title": "RFC 2104 HMAC-SHA256 Sessions",
      "cl.v143c3i1": "Implemented zero-dependency pure-Rust HMAC-SHA256 for encrypted local sessions (IMB_FK_V2).",
      "cl.v143c3i2": "Preserved 100% seamless decryption of legacy IMB_FK_V1 blobs with zero forced re-login on upgrade.",
      "cl.v143c3i3": "Verified against official RFC 4231 vectors; expanded test suite to 107 tests (73 Rust + 34 Vitest).",
      "cl.v142c1Title": "Official QQ Music Toplists",
      "cl.v142c1i1": "Added pure-Rust read-only qq/toplists.rs fetching official QQ Music peak charts (Rising, Hot, New Songs, etc.).",
      "cl.v142c1i2": "Added a 6-chart featured strip at the top of QQ Explore with one-click full-chart playback, available even while logged out.",
      "cl.v142c1i3": "Added QqToplistDetailView with Top 3 rank highlights, in-chart search, red-heart likes, and context menu.",
      "cl.v142c2Title": "QQ Cloud Red-Heart Sync",
      "cl.v142c2i1": "Added pure-Rust qq/mutations.rs syncing QQ Liked Songs across both mobile QQ and WeChat sessions.",
      "cl.v142c2i2": "Wired QQ red-heart toggles across PlayerBar, Lyrics Stage, Search, Playlists, Albums, Artists, Toplists, and Context Menu.",
      "cl.v142c2i3": "Built-in 0ms optimistic updates, per-track concurrency deduplication, automatic rollback on failure, and explicit expiry prompts.",
      "cl.v142c3Title": "Dual-Platform Add-to-Playlist",
      "cl.v142c3i1": "Added dirId and isUserCreated to QqPlaylist to strictly allow writes only to user-owned QQ playlists and Liked Songs.",
      "cl.v142c3i2": "Upgraded AddToPlaylistModal to route NetEase and QQ tracks cleanly, fixing the mislabeled local-audio prompt.",
      "cl.v142c3i3": "Expanded automated test coverage to 103 tests (69 Rust + 34 Vitest) with zero new third-party dependencies.",
      "cl.v141c1Title": "WeChat QR Login for QQ Music",
      "cl.v141c1i1": "Zero-dependency pure-Rust WeChat Open Platform OAuth2 QR login with backend Data-URL QR fetching and zero CSP relaxation.",
      "cl.v141c1i2": "Added Mobile QQ | WeChat switcher inside the Account Center with bounded 4s long-polling and race-safe cancellation.",
      "cl.v141c1i3": "Persists login_type with 100% seamless backward compatibility for existing v1.4.0 encrypted sessions.",
      "cl.v141c2Title": "5-Tab QQ Search & Artist Pages",
      "cl.v141c2i1": "Unlocked Artists and Albums tabs in QQ Search for full 5-tab parity (All / Songs / Artists / Albums / Playlists).",
      "cl.v141c2i2": "Added batched QQ artist detail fetching (bio, hot songs, albums) with clickable QQ artist links across Search, Playlists, Albums, PlayerBar, and Lyrics Stage.",
      "cl.v141c2i3": "Extracted qq/artists.rs to keep all Rust source modules lean and under 1000 lines.",
      "cl.v141c3Title": "Context Menu & Session Expiry Guard",
      "cl.v141c3i1": "Extended TrackContextMenu to support QQ tracks (Play Now, Play Next, Enqueue, Go to Artist / Album).",
      "cl.v141c3i2": "Added zero-network local musickey expiry checks with gentle expiring-soon (<6h) and expired re-scan prompts.",
      "cl.v141c3i3": "Expanded automated test coverage to 98 tests (66 Rust + 32 Vitest) alongside Windows CI CRLF/Clippy hardening.",
      "cl.v140c1Title": "Pure-Rust QQ Music Engine",
      "cl.v140c1i1": "Zero-dependency pure-Rust zzc signing and mobile QQ QR OAuth login stored in isolated encrypted qq_session.enc.",
      "cl.v140c1i2": "Supports song/playlist search, Liked Songs, created/collected playlists, subscribed albums & album details, bilingual lyrics, and authorized unencrypted audio streaming (FLAC/HQ/STD fallback).",
      "cl.v140c1i3": "Strictly honors user account permissions with zero proprietary DRM cracking.",
      "cl.v140c2Title": "Dual-Platform UI & Mixed Queue",
      "cl.v140c2i1": "Added topbar global NetEase / QQ source switcher so Home, Explore, Library, and Search natively follow the active platform.",
      "cl.v140c2i2": "Dual-platform account center for independent sign-in; seamlessly mix Local, NetEase, and QQ tracks in one crossfading queue with source badges.",
      "cl.v140c2i3": "Automatic per-source bilingual lyrics in Lyrics Stage while keeping ~10-15 MB Stealth Mode.",
      "cl.v140c3Title": "Multi-Source Architecture Decoupling",
      "cl.v140c3i1": "Extracted shared storage/{fs,session,audio_cache} for isolated encrypted sessions and shared 500 MB streaming LRU caching.",
      "cl.v140c3i2": "Introduced typed TrackSource and state/online.rs with 100% lossless migration of legacy persisted queues.",
      "cl.v140c3i3": "Expanded automated test suite to 90 tests (61 Rust + 29 Vitest).",
      "cl.v135c1Title": "Wallpaper Validation & DPAPI Tests",
      "cl.v135c1i1": "Canonicalized local wallpaper paths with regular-file and JPG/PNG/WebP allowlist validation.",
      "cl.v135c1i2": "Extracted Windows DPAPI blob framing into pure functions tested across macOS & Windows CI.",
      "cl.v135c1i3": "Documented SAFETY invariants for Win32 unsafe blocks in game_guard.",
      "cl.v135c2Title": "Bounded Scrobble Retry FSM",
      "cl.v135c2i1": "Upgraded listening-time scrobble tracking to an explicit ScrobbleState machine.",
      "cl.v135c2i2": "Retries transient failures at most once after a 10s cooldown (hard anti-abuse cap of 2 attempts).",
      "cl.v135c2i3": "Validates track IDs on async completion so track switches never corrupt new sessions.",
      "cl.v135c3Title": "Zero-Wakeup Stealth Game Guard",
      "cl.v135c3i1": "Parks the Game Guard thread on Condvar with 0 wakeups/sec while in Stealth Mode.",
      "cl.v135c3i2": "Replaced blocking sleep with wait_for for 0ms shutdown and toggle responsiveness.",
      "cl.v135c3i3": "Expanded automated coverage to 74 tests (50 Rust + 24 Vitest), wrapping up v1.3.x hardening.",
      "cl.v134c1Title": "Zero-Popup macOS Session Encryption",
      "cl.v134c1i1": "Replaced macOS Login Keychain with a per-user 0600 OsRng master key + AES-256-CBC-EtM cached in memory for zero password popups.",
      "cl.v134c1i2": "Windows continues using silent native DPAPI encryption with zero breaking changes.",
      "cl.v134c1i3": "Legacy Keychain blobs are cleared silently on upgrade with a clear one-shot re-login prompt.",
      "cl.v134c2Title": "Audio & Cache Error Hardening",
      "cl.v134c2i1": "Separated genuine EOF from fatal decode/packet errors so failures surface explicitly instead of disguised auto-skip.",
      "cl.v134c2i2": "Reset playing state when device recovery fails and clear active_fade on early-EOF promotion to prevent audio bleed.",
      "cl.v134c2i3": "Added startup sweep for crashed .part cache files and included .part cleanup in Clear Cache.",
      "cl.v134c3Title": "SettingsModal Split & Unified Hydration",
      "cl.v134c3i1": "Split the 1060-line SettingsModal into 4 modular sections, shrinking the host file to 552 lines.",
      "cl.v134c3i2": "Unified allowlist validation and numeric clamping in settingsHydration.ts shared by App and SettingsModal.",
      "cl.v134c3i3": "Removed duplicate formatBytes and expanded automated coverage to 69 tests (45 Rust + 24 Vitest).",
      "cl.v133c1Title": "Store Error Convergence & Recovery",
      "cl.v133c1i1": "Replaced 9 silent catches in useNeteaseStore with Promise.allSettled and explicit authExpired alerts.",
      "cl.v133c1i2": "Stopped negative-caching failed lyric fetches so retries succeed cleanly after transient blips.",
      "cl.v133c1i3": "Wrapped root app in ErrorBoundary for recoverable UI fallback while Rust audio keeps playing.",
      "cl.v133c2Title": "Dead Setting Removal & Honesty",
      "cl.v133c2i1": "Removed the unused custom API base setting across UI, IPC, and NeteaseClient.",
      "cl.v133c2i2": "Preserved backward-compatible session JSON deserialization for seamless upgrades.",
      "cl.v133c2i3": "Added Stealth Mode benchmark footnotes to the Mermaid architecture diagrams in both READMEs.",
      "cl.v133c3Title": "Table-Driven FSM & Dual-OS Gate",
      "cl.v133c3i1": "Rewrote Listen Together FSM tests into a 15-case table-driven matrix covering all edge transitions.",
      "cl.v133c3i2": "Expanded release verify job to macOS + Windows matrix and added --locked to Clippy.",
      "cl.v133c3i3": "Expanded automated coverage to 64 tests (42 Rust + 22 Vitest) with all review Majors closed.",
      "cl.v132c1Title": "Observable Logging & Degradations",
      "cl.v132c1i1": "Wired tauri-plugin-log with stderr and 2 MB rotating log files so background warnings are actually observable.",
      "cl.v132c1i2": "Distinguished missing sessions from corrupt/denied credential loads with one-shot startup warnings.",
      "cl.v132c1i3": "Upgraded settings.json writes to atomic private files with explicit error logging.",
      "cl.v132c2Title": "Typed AppError & API Code Checks",
      "cl.v132c2i1": "Removed substring heuristics from AppError; domain errors are now constructed with exact types at the source.",
      "cl.v132c2i2": "Added self-contained AudioError to keep audio/ dependency-free while preserving typed error-chain downcasting.",
      "cl.v132c2i3": "Added HTTP status and weapi business-code checks (301 -> AuthExpired, -460/-462 -> Network).",
      "cl.v132c3Title": "QR Login Error Rendering Fix",
      "cl.v132c3i1": "Fixed [object Object] error rendering in QR Login by routing catches through parseAppError.",
      "cl.v132c3i2": "Added default fallback messages and tests when structured AppError detail is missing or non-string.",
      "cl.v132c3i3": "Expanded automated test coverage to 61 tests (42 Rust + 19 Vitest) with full CI/Release gates.",
      "cl.v131c1Title": "OS Media Controls & Output Hot-Switch",
      "cl.v131c1i1": "Native Windows SMTC and macOS Now Playing that survive Stealth Mode, with an opt-out privacy toggle.",
      "cl.v131c1i2": "Hot-switch speakers, Bluetooth headsets, or USB DACs live with automatic disconnect recovery.",
      "cl.v131c1i3": "Zero-dependency local ID3/Vorbis/MP4 metadata parsing and lazy embedded album art thumbnails.",
      "cl.v131c2Title": "Custom Shortcuts & Sleep Timer",
      "cl.v131c2i1": "Interactive global shortcut recorder in Settings with conflict validation and one-click reset.",
      "cl.v131c2i2": "Stealth-safe sleep timer in PlayerBar & Lyrics Stage (15/30/45/60/custom min or after current track).",
      "cl.v131c2i3": "Smooth 3-second volume fade-out before pausing and clean restoration of your original volume.",
      "cl.v131c3Title": "Personal FM & Graceful Shutdown",
      "cl.v131c3i1": "Automatic background Personal FM queue refill—keeps flowing even in Stealth Mode.",
      "cl.v131c3i2": "One-click FM Trash button to report dislikes and advance immediately.",
      "cl.v131c3i3": "Cooperative ShutdownSignal across all background threads plus 57 automated unit tests.",
      "cl.v130c1Title": "5-Theme Workshop & Wallpaper DIY",
      "cl.v130c1i1": "Added Aurora, Vinyl Obsidian, Album Glow, Matte Slate, and Local Static Wallpaper DIY.",
      "cl.v130c1i2": "Pure-Rust ≤1920px image downscaling with automatic EXIF/GPS metadata removal.",
      "cl.v130c1i3": "64×64 hue-bucket dominant color extraction with contrast-safe HSL clamping and dim/blur controls.",
      "cl.v130c2Title": "Streaming Cache + Lossless FLAC",
      "cl.v130c2i1": "64 KB chunked streaming disk writes with quality-keyed LRU caching and zero RAM spikes.",
      "cl.v130c2i2": "4-tier quality selector (Standard / ExHigh / Lossless FLAC / Hi-Res) with graceful fallback.",
      "cl.v130c3Title": "What's New Modal & P2 Overhaul",
      "cl.v130c3i1": "100% local post-update What's New dialog with zero silent network calls.",
      "cl.v130c3i2": "Removed legacy frontend mock state; introduced typed AppError, modular Rust split, and Listen Together FSM.",
      "cl.v122c1Title": "0ms Volume & Lyrics Stage Polish",
      "cl.v122c1i1": "Eliminated Windows volume/crossfade slider lag via direct atomic writes and 0ms optimistic UI.",
      "cl.v122c1i2": "Full playback controls and draggable top bar in Lyrics Stage; opt-in aurora audio reactivity (off by default).",
      "cl.v122c2Title": "Single Instance & 3D Coverflow",
      "cl.v122c2i1": "Single-instance guard recalls stealthed windows when re-launching desktop shortcuts.",
      "cl.v122c2i2": "Game Guard honors manual wakes; 3D Coverflow auto-syncs track changes and traps wheel scrolling.",
      "cl.v122c3Title": "P0 Security & CI Gates",
      "cl.v122c3i1": "MIT License and OS-native session encryption via Windows DPAPI / macOS Keychain.",
      "cl.v122c3i2": "Strict CSP, true LRU concurrent-safe cache, zero-unsafe AudioEngine, and GitHub Actions CI.",
      "cl.v120c1Title": "Frameless Unified Chrome",
      "cl.v120c1i1": "Minimal frameless window controls on Windows and native Overlay titlebar on macOS.",
      "cl.v120c1i2": "Vertical popover volume slider, VIP badge, and live system tray track tooltip.",
      "cl.v120c2Title": "Native Listen Together",
      "cl.v120c2i1": "Pure-Rust eapi room creation, invite-link joining, and mobile session attach.",
      "cl.v120c2i2": "Stays synced in Stealth Mode with zero idle polling and zero private-message access.",
      "cl.v120c3Title": "Queue Ergonomics & Breakpoint Resume",
      "cl.v120c3i1": "Lightweight progress ticks, Play Next / Enqueue actions, and opt-in local resume.",
      "guide.title": "Install & Seamless Upgrade",
      "guide.subtitle": "Install over older versions to keep your login, playlists, and settings.",
      "guide.g1Title": "🔄 Lossless Upgrade",
      "guide.g1Desc":
        "Quit the running tray app first, then install the latest build right over it (or replace the app on macOS). <strong>Your login session, cache, wallpaper, and shortcuts are fully preserved.</strong>",
      "guide.g2Title": "🪟 Windows First Launch",
      "guide.g2Desc":
        "Because this open-source build isn't commercially EV-signed, Windows SmartScreen may prompt on first run—click <strong>More info → Run anyway</strong> to install safely.",
      "guide.g3Title": "🍎 macOS First Launch",
      "guide.g3Desc":
        "After dragging to Applications, if macOS reports an unverified developer, run this one-liner in Terminal to clear quarantine:",
      "guide.copy": "Copy",
      "guide.copied": "Copied ✓",
      "cta.title": "Ready to Reclaim Your Background RAM?",
      "cta.subtitle": "Free, MIT open-source, zero ads, and built for people who care about every megabyte.",
      "cta.win": "Download for Windows (.exe)",
      "cta.mac": "Download for macOS (.dmg)",
      "footer.tagline": "Idle Music Box · MIT Open-Source Lightweight Desktop Player · Zero Telemetry",
      "footer.releases": "Releases",
      "footer.issues": "Issues & Feedback",
    },
  };

  let currentLang = localStorage.getItem("imb-lang") || (navigator.language.startsWith("zh") ? "zh" : "en");
  if (currentLang !== "zh" && currentLang !== "en") currentLang = "zh";
  let releaseMeta = { tag: "v1.7.1", winSize: null, macSize: null };
  let benchMode = "stealth";

  const fmtSize = (bytes) => (bytes ? ` (${(bytes / 1048576).toFixed(1)} MB)` : "");

  function t(key) {
    return I18N[currentLang][key] || I18N.zh[key] || key;
  }

  function renderReleaseStrings() {
    const navVer = document.getElementById("nav-version");
    if (navVer) navVer.textContent = releaseMeta.tag;

    const badgeText = document.getElementById("version-badge-text");
    if (badgeText) badgeText.textContent = t("hero.badge").replace("{tag}", releaseMeta.tag);

    const winLabel = document.getElementById("btn-win-label");
    if (winLabel) winLabel.textContent = `${t("hero.winBtn")}${fmtSize(releaseMeta.winSize)}`;

    const macLabel = document.getElementById("btn-mac-label");
    if (macLabel) macLabel.textContent = `${t("hero.macBtn")}${fmtSize(releaseMeta.macSize)}`;
  }

  function renderBenchMode() {
    const nameEl = document.getElementById("bench-idle-name");
    const metricEl = document.getElementById("bench-idle-metric");
    const barEl = document.getElementById("bench-idle-bar");
    const chipEl = document.getElementById("bench-status-chip");
    const webviewEl = document.getElementById("tel-webview");

    if (benchMode === "stealth") {
      if (nameEl) nameEl.textContent = t("bench.idleStealthLabel");
      if (metricEl) metricEl.textContent = "~12 MB RAM · 0% GPU";
      if (barEl) barEl.style.width = "6%";
      if (chipEl) chipEl.textContent = "STEALTH ACTIVE";
      if (webviewEl) webviewEl.textContent = t("bench.valWebviewStealth");
    } else {
      if (nameEl) nameEl.textContent = t("bench.idleInteractiveLabel");
      if (metricEl) metricEl.textContent = "~65 MB RAM · 0fps Blur Freeze";
      if (barEl) barEl.style.width = "18%";
      if (chipEl) chipEl.textContent = "INTERACTIVE UI";
      if (webviewEl) webviewEl.textContent = t("bench.valWebviewInteractive");
    }
  }

  function applyLang(lang) {
    currentLang = lang;
    localStorage.setItem("imb-lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t("pageTitle");

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });

    renderReleaseStrings();
    renderBenchMode();
  }

  // Language switcher
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyLang(btn.dataset.lang));
  });

  // OS detection: prioritize visitor's OS download CTA
  if (/Mac|iPhone|iPad/i.test(navigator.userAgent)) {
    const winBtn = document.getElementById("btn-win");
    const macBtn = document.getElementById("btn-mac");
    const box = document.getElementById("download-actions");
    if (winBtn && macBtn && box) {
      macBtn.className = "btn btn-primary";
      winBtn.className = "btn btn-secondary";
      box.prepend(macBtn);
    }
    const ctaWin = document.getElementById("cta-win");
    const ctaMac = document.getElementById("cta-mac");
    if (ctaWin && ctaMac && ctaWin.parentElement) {
      ctaMac.className = "btn btn-primary";
      ctaWin.className = "btn btn-secondary";
      ctaWin.parentElement.prepend(ctaMac);
    }
  }

  // Hydrate latest release metadata from Cloudflare Worker
  fetch("/download/latest")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !data.tag) return;
      releaseMeta = {
        tag: data.tag,
        winSize: data.win ? data.win.size : null,
        macSize: data.mac ? data.mac.size : null,
      };
      renderReleaseStrings();
    })
    .catch(() => {});

  // 3-in-1 Showcase Stage tabs
  document.querySelectorAll("[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.stage;
      document.querySelectorAll("[data-stage]").forEach((b) => {
        const active = b.dataset.stage === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll("[data-stage-panel]").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.stagePanel === target);
      });
    });
  });

  // Live 5-Theme Workshop Simulator
  const THEME_STYLES = {
    aurora: {
      bg: "radial-gradient(68% 60% at 18% 20%, rgba(20, 184, 166, 0.52), transparent 68%), radial-gradient(58% 58% at 84% 25%, rgba(56, 189, 248, 0.45), transparent 68%), linear-gradient(155deg, #061325 0%, #0a1f34 50%, #050a18 100%)",
      accent: "#5eead4",
    },
    vinyl_obsidian: {
      bg: "radial-gradient(circle at 30% 25%, rgba(39, 39, 42, 0.48), #070709 62%, #040406 100%)",
      accent: "#e4e4e7",
    },
    album_glow: {
      bg: "radial-gradient(55% 60% at 28% 45%, rgba(139, 92, 246, 0.56), transparent 72%), radial-gradient(50% 55% at 76% 30%, rgba(56, 189, 248, 0.42), transparent 70%), linear-gradient(160deg, #120d2a 0%, #0c1328 100%)",
      accent: "#c084fc",
    },
    matte_slate: {
      bg: "linear-gradient(145deg, #1e293b 0%, #111827 56%, #0b0f17 100%)",
      accent: "#94a3b8",
    },
    custom_wallpaper: {
      bg: "radial-gradient(60% 70% at 22% 28%, rgba(244, 114, 182, 0.52), transparent 66%), radial-gradient(65% 65% at 80% 72%, rgba(56, 189, 248, 0.52), transparent 68%), linear-gradient(135deg, #171333 0%, #102a43 52%, #0c1424 100%)",
      accent: "#f472b6",
    },
  };

  const simRoot = document.getElementById("workshop-sim");
  const simBg = document.getElementById("workshop-bg");
  const simScrim = document.getElementById("workshop-scrim");
  const simDim = document.getElementById("sim-dim");
  const simBlur = document.getElementById("sim-blur");
  const simDimVal = document.getElementById("sim-dim-val");
  const simBlurVal = document.getElementById("sim-blur-val");

  function setSimTheme(name) {
    const preset = THEME_STYLES[name] || THEME_STYLES.aurora;
    if (simBg) simBg.style.background = preset.bg;
    if (simRoot) simRoot.style.setProperty("--sim-accent", preset.accent);
    document.querySelectorAll(".theme-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.theme === name);
    });
  }

  document.querySelectorAll(".theme-chip").forEach((chip) => {
    chip.addEventListener("click", () => setSimTheme(chip.dataset.theme));
  });

  if (simDim && simScrim && simDimVal) {
    simDim.addEventListener("input", () => {
      simScrim.style.opacity = String(Number(simDim.value) / 100);
      simDimVal.textContent = `${simDim.value}%`;
    });
  }

  if (simBlur && simBg && simBlurVal) {
    simBlur.addEventListener("input", () => {
      simBg.style.filter = `blur(${simBlur.value}px)`;
      simBg.style.transform = Number(simBlur.value) > 0 ? "scale(1.06)" : "scale(1)";
      simBlurVal.textContent = `${simBlur.value} px`;
    });
  }

  setSimTheme("aurora");

  // Stealth vs Interactive Benchmark toggle
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      benchMode = btn.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === benchMode);
      });
      renderBenchMode();
    });
  });

  // Release Changelog Version Tabs
  document.querySelectorAll("[data-ver]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ver = btn.dataset.ver;
      document.querySelectorAll("[data-ver]").forEach((b) => {
        b.classList.toggle("active", b.dataset.ver === ver);
      });
      document.querySelectorAll("[data-ver-panel]").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.verPanel === ver);
      });
    });
  });

  // Copy macOS quarantine command
  const copyBtn = document.getElementById("copy-mac-cmd");
  const macCmd = document.getElementById("mac-cmd");
  if (copyBtn && macCmd) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(macCmd.textContent.trim());
        copyBtn.textContent = t("guide.copied");
        setTimeout(() => {
          copyBtn.textContent = t("guide.copy");
        }, 1600);
      } catch {
        // fallback ignored
      }
    });
  }

  // Bento Card cursor spotlight
  document.querySelectorAll(".bento-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });

  // Scroll Reveal Observer
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("visible"));
  }

  // High-DPI Starfield + Multi-Colored Arctic Meteor Shower (pauses when tab hidden)
  const canvas = document.getElementById("sky");
  if (canvas && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let dpr = 1;
    let paused = document.hidden;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => {
      paused = document.hidden;
    });

    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.45 + Math.random() * 1.15,
      a: 0.18 + Math.random() * 0.55,
      p: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.014,
    }));

    const METEOR_COLORS = [
      ["#99f6e4", "#2dd4bf"],
      ["#fde68a", "#f59e0b"],
      ["#bae6fd", "#38bdf8"],
      ["#e0e7ff", "#818cf8"],
    ];

    const meteors = [];
    let lastSpawn = performance.now();

    function spawnMeteor() {
      const [head, tail] = METEOR_COLORS[Math.floor(Math.random() * METEOR_COLORS.length)];
      const angle = (22 + Math.random() * 14) * (Math.PI / 180);
      const speed = 9 + Math.random() * 6;
      meteors.push({
        x: w * (0.25 + Math.random() * 0.8),
        y: -20 + Math.random() * (h * 0.25),
        vx: -Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 95 + Math.random() * 85,
        life: 1,
        decay: 0.014 + Math.random() * 0.01,
        head,
        tail,
      });
    }

    function frame(now) {
      requestAnimationFrame(frame);
      if (paused) return;

      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        s.p += s.speed;
        ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(s.p));
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (now - lastSpawn > 2800 + Math.random() * 2600 && meteors.length < 3) {
        lastSpawn = now;
        spawnMeteor();
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx;
        m.y += m.vy;
        m.life -= m.decay;
        if (m.life <= 0 || m.x < -200 || m.y > h + 200) {
          meteors.splice(i, 1);
          continue;
        }
        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;
        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        grad.addColorStop(0, m.head);
        grad.addColorStop(0.35, m.tail);
        grad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.save();
        ctx.globalAlpha = Math.min(1, m.life * 1.15);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    requestAnimationFrame(frame);
  }

  applyLang(currentLang);
})();
