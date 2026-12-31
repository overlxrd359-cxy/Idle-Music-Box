export interface ReleaseHighlightItem {
  tag: string;
  title: string;
  description: string;
}

export interface ReleaseHighlightsEntry {
  version: string;
  headline: string;
  subtitle: string;
  items: ReleaseHighlightItem[];
}

export const RELEASE_HIGHLIGHTS: Record<string, ReleaseHighlightsEntry> = {
  "1.7.1": {
    version: "1.7.1",
    headline: "🪟 电影级实景主题升级 · 可调通透毛玻璃 · 磁吸跟手滑块",
    subtitle:
      "零新增依赖的视觉质感与操控精修：四套主题全面接入电影级实景原画与实景缩略图，顶栏/悬浮岛/右侧播放队列升级通透毛玻璃并支持透明度实时自定义，横向滑块全线升级 Pointer Capture 磁吸操控。",
    items: [
      {
        tag: "电影实景",
        title: "四大活体主题与设置缩略图全线升级实景原画",
        description:
          "「海盐晴空」「流体唱片」「极光夜空」全部接入轻量 WebP 实景原画（合计仅 172 KB），叠加实时 WebGL2 阳光碎浪、封面取色液态流动与极光流星，设置页 4 张主题预览同步呈现真实画面。",
      },
      {
        tag: "通透毛玻璃",
        title: "顶栏、悬浮岛与右侧播放队列毛玻璃 + 透明度自定义",
        description:
          "顶栏、底部悬浮岛与右侧播放队列抽屉升级为穿层通透毛玻璃；新增「设置 → 外观与舞台 → 毛玻璃透明度」（15%–95%），内置实时微缩预览条与四档磁吸刻度，Rust 落盘持久保存且省电/潜行零额外开销。",
      },
      {
        tag: "丝滑滑块",
        title: "全局横向滑块升级 Pointer Capture 指针直追与磁吸",
        description:
          "重写 PrecisionSlider 为原生指针捕获与轨道缓存计算，靠近刻度自动轻柔磁吸并浮出实时读数气泡，连播过渡、壁纸压暗/模糊与毛玻璃透明度调节全线跟手不卡顿。",
      },
    ],
  },
  "1.7.0": {
    version: "1.7.0",
    headline: "🌧️ 霓虹雨窗 & 海盐晴空 · 全站质感交互重构 · 封面真取色",
    subtitle:
      "零新增依赖的视觉与手感全面精修：两大电影级活体主题重做 + 5 张微型实景预览卡、全站自研控件与丝滑音量/悬浮岛、流体唱片 Rust 零跨域真取色，以及播控串台与连播过渡持久化彻底修复。",
    items: [
      {
        tag: "两大主题",
        title: "全新「霓虹雨窗」物理折射雨滴 &「海盐晴空」夏日云海",
        description:
          "「霓虹雨窗」搭载真实东京塔雨夜底图与 Mipmap 球冠折射雨滴（单调重力滑落不抖动、灯光随节奏呼吸）；「海盐晴空」升级新海诚立体积云 + 碎金海面瓷白浅色；设置页 5 张主题统一升级微型实景预览卡。",
      },
      {
        tag: "丝滑交互",
        title: "全站去 AI 味交互重构、指针直追音量与精简悬浮岛",
        description:
          "全站替换原生控件为自研开关、磁吸滑块、滑动胶囊与声波进度条；收紧悬浮岛比例，升级 2 栏 5 Tab 可视化设置工作台；重写竖向音量指针追踪并消除 30Hz 无效全局重渲染，调节音量丝滑跟手。",
      },
      {
        tag: "真取色 & 稳态",
        title: "流体唱片零跨域真取色、过渡记忆与防曲目串台加固",
        description:
          "Rust 白名单缩略图直取绕开 QQ 跨域与缓存投毒，精准识别纯白/黑白极简封面；连播过渡（含 0s 无缝）实时持久化不再重启回退；音频引擎引入代际校验与随机下一首锁定，杜绝显示曲目与音频不一致。",
      },
    ],
  },
  "1.6.0": {
    version: "1.6.0",
    headline: "🎨 五大 WebGL2 活体主题（含浅色模式）· 多样式播放器 · 顺手交互",
    subtitle:
      "零新增依赖把全套主题拉齐到极光同级：全新「绯樱暮色 / 流体唱片 / 晨雾晴空（高质感浅色）」WebGL2 活体场景 + 主题专属玻璃换肤、3 套底栏 × 4 套全屏舞台，以及 Cmd/Ctrl+K 命令面板与队列拖拽排序。",
    items: [
      {
        tag: "五大主题",
        title: "极光同级 WebGL2 活体场景 + 全站玻璃材质换肤 + 首款浅色模式",
        description:
          "彻底重做三大预设：「绯樱暮色」WebGL2 晚霞云海 + 远山薄雾 + 慢飘樱瓣与暖玫瑰玻璃；「流体唱片」Apple Music 级封面实时取色液态丝绸；「晨雾晴空」日光云海 + 瓷白浅色模式（全屏歌词与浅银黑胶底座同步适配），4 大活体主题统一支持三档画质与低频律动，失焦 0fps 冻结。",
      },
      {
        tag: "多样式舞台",
        title: "3 套底栏形态 × 4 套全屏沉浸舞台（含拟真黑胶唱片机）",
        description:
          "底部播放栏支持「经典全宽 / 悬浮灵动岛 / 黑胶紧凑条」自由切换；全屏舞台升级「流体画报 / 拟真黑胶唱机（播放落针、暂停抬针，浅色下自动切换浅银唱机底座）/ 大字专注模式（静置 3.5 秒自动隐控件）/ 3D 队列」，歌词支持景深微模糊。",
      },
      {
        tag: "顺手交互",
        title: "Cmd/Ctrl+K 全局快捷指令面板、队列搜歌/拖拽排序与全套快捷键",
        description:
          "按下 Cmd/Ctrl+K 秒搜曲目或一键切主题/浅色/舞台/潜行/睡眠定时；队列抽屉支持队内搜歌、拖拽调序与一键置顶下一首；补齐 L/Q/M/↑↓ 窗内快捷键与玻璃微光骨架屏，潜行依然 ~10–15 MB 与 0% GPU。",
      },
    ],
  },
  "1.5.4": {
    version: "1.5.4",
    headline: "🎵 QQ 音乐「每日 30 首」个性化推荐 & 收藏他人歌单/专辑",
    subtitle:
      "补齐 QQ 音乐最后两块高频核心拼图：首页与每日推荐页正式接入 QQ 每日 30 首今日私享，支持云端收藏/取消收藏他人 QQ 歌单与专辑。",
    items: [
      {
        tag: "每日 30 首",
        title: "纯 Rust 接入 QQ 音乐「每日 30 首」个性化推荐",
        description:
          "QQ 首页右侧 Hero 卡片升级为「每日 30 首」，点击直达每日推荐页（与网易云对称支持），支持整页播放、单曲红心、收藏歌单、插播/加队列与右键菜单。",
      },
      {
        tag: "云端收藏",
        title: "支持收藏 / 取消收藏他人 QQ 歌单与专辑",
        description:
          "在他人 QQ 歌单详情页与 QQ 专辑详情页新增一键收藏/取消收藏按钮（0ms 乐观更新 + 防并发去重 + 失败自动回滚），即时同步至 QQ 音乐库与手机端。",
      },
    ],
  },
  "1.5.3": {
    version: "1.5.3",
    headline: "👻 小uu 全年常驻独立开关 & QQ 自建歌单移出单曲",
    subtitle:
      "将「小uu」从圣诞限定解耦为全年默认常驻桌宠并补齐滚轮调音量与一键红心；同时补齐本人自建 QQ 音乐歌单的「从歌单移出」闭环。",
    items: [
      {
        tag: "小uu 升级",
        title: "「小uu」桌宠独立常驻开关、滚轮调音量与胶囊一键红心",
        description:
          "小uu 与圣诞装扮正式解耦（默认常驻，设置页随时独立开关），非圣诞季自动切换全年通用台词；悬停小uu 滚轮即可顺滑微调音量（不误滚页面），双击/右键胶囊新增一键红心收藏当前曲目。",
      },
      {
        tag: "QQ 歌单",
        title: "本人自建 QQ 音乐歌单支持「从歌单移出」",
        description:
          "复用后端已验证的 DelSonglist 接口，在本人自建 QQ 歌单详情页行操作与右键菜单新增「从当前歌单移出」，即时更新列表与曲目计数，并同步维护「我喜欢」红心状态。",
      },
    ],
  },
  "1.5.2": {
    version: "1.5.2",
    headline: "👻 小uu 气泡智能避让顶栏 & 双平台「我喜欢」质感 Hero 卡片",
    subtitle:
      "针对实机体验的两项精准打磨：小uu 拖到顶栏附近不再被遮挡，网易云与 QQ 音乐库「我喜欢的音乐」卡片焕新为封面叠层 + 真实歌词摘录 + 一键随机播放。",
    items: [
      {
        tag: "小uu 避让",
        title: "小uu 对话气泡与播控胶囊智能避让顶栏及窗口边缘",
        description:
          "拖到偏上位置时自动将气泡与快捷播控移至小uu 右侧（右上角自动切左侧，窄窗退至下方），彻底避免被顶栏红绿灯遮挡，同时修复贴边窄条与 7 键胶囊限宽溢出问题。",
      },
      {
        tag: "我喜欢焕新",
        title: "双平台音乐库「我喜欢的音乐」Hero 卡片与一键随机播放",
        description:
          "网易云与 QQ 音乐库顶部卡片同步升级：模糊封面氛围底纹（极简模式自动降级）、3 层扇形去重封面叠层、单首懒加载真实红心歌词摘录与「换一句」切换，并新增一键「随机播放」入口。",
      },
    ],
  },
  "1.5.1": {
    version: "1.5.1",
    headline: "💎 北欧冰晶钻石彩灯、电影感 Merry Christmas 欢迎语与「小uu」音乐桌宠",
    subtitle:
      "圣诞视觉精致度与交互体验精修：摒弃繁杂花环换上通透北欧冰晶灯串，首页升级双行鎏金艺术字欢迎语，吉祥物「小uu」正式化身为可自由拖动的界面桌宠。",
    items: [
      {
        tag: "冰晶彩灯",
        title: "顶栏焕新「北欧冰晶钻石垂坠灯串」（客户端 & 官网同步）",
        description:
          "以纤细银金微灯丝、多面体钻石冰晶棱镜与极光青/香槟金微光露珠取代旧版松枝条，85% 留白通透克制，失焦/极简自动 0fps 冻结。",
      },
      {
        tag: "艺术欢迎语",
        title: "圣诞模式首页升级双行电影感艺术字 Merry Christmas",
        description:
          "网易云与 QQ 音乐双视角首页同步升级：上方呈现鎏金流光花体 Merry Christmas 与星芒点缀，下方配专属冬夜音乐祝福副标题。",
      },
      {
        tag: "小uu 桌宠",
        title: "移除底栏姜饼人，上线可自由拖动与快捷播控的「小uu」桌宠",
        description:
          "原版动漫圣诞帽小uu 进驻主界面：支持自由拖拽与位置记忆、听歌随拍摇摆/暂停打盹 Zzz、单击摸头撒星对话，双击或右键一键切歌/暂停/潜行，潜行销毁 WebView 依然 0 MB / 0% GPU。",
      },
    ],
  },
  "1.5.0": {
    version: "1.5.0",
    headline: "🎄 3D 圣诞极光限定特别版（3D 松枝彩灯 · 真冰晶飘雪 · 物理驯鹿雪橇）",
    subtitle:
      "零新增依赖打造 Blender 3D 渲染级北欧圣诞氛围：无缝松枝彩灯花环、粉末真积雪与冰凌、108px 发光圣诞树与提灯雪人、4 段物理驯鹿雪橇，潜行零额外开销。",
    items: [
      {
        tag: "3D 圣诞装扮",
        title: "3D 霜雪松针花环、真积雪冰凌与 108px 发光圣诞树彩蛋",
        description:
          "顶栏垂挂 1:1 无缝平铺 3D 霜雪松针彩灯花环与实时呼吸灯晕；底栏覆以 3D 粉末积雪与透明冰凌，配 108px 可点击发光 3D 圣诞树（星屑+12 条冬日祝福）、提灯雪人、姜饼人与斜扣绒布圣诞帽。",
      },
      {
        tag: "冰晶雪与雪橇",
        title: "4 种微距真冰晶全屏飘雪 & 4 段物理铰接驯鹿雪橇",
        description:
          "4 种真实微距 6 瓣冰晶雪花全屏旋转洒落并随鼠标微风轻摆；圣诞老人与 3 只驯鹿（红鼻鲁道夫）拆分为 4 段独立物理起伏+动态金色悬链缰绳+极细流光尾迹，失焦/极简自动 0fps 冻结，潜行零占用。",
      },
      {
        tag: "双端同步",
        title: "顶栏一键 🎄 开关、离线应季预设 & 官网同款圣诞装修",
        description:
          "纯本地日历 12.20 – 1.3 自动点亮，设置页支持自动应季 / 常驻开启 / 关闭与独立飘雪开关；官方网站同步上线同款 3D 圣诞极光特别版。",
      },
    ],
  },
  "1.4.4": {
    version: "1.4.4",
    headline: "快照单调序号防旧包覆盖、上一首纯函数化与双平台基准口径对齐",
    subtitle:
      "工程质量收口收官补丁：消除前后端异步快照竞态与死状态字段，全面对齐双语 README 技术细节与 Windows/macOS 潜行性能基准测量方法论。",
    items: [
      {
        tag: "状态与竞态",
        title: "PlayerSnapshot 单调序号门禁、prev_track 纯函数与死字段清理",
        description:
          "在 Rust 队列锁内生成严格单调的 snapshot.revision，前端 invoke 返回与 player://state 事件统一丢弃旧序号包杜绝状态回退；抽离 compute_prev_action 纯函数补齐单测并移除无消费者的 error 死字段。",
      },
      {
        tag: "文档口径",
        title: "双语 README 工程技术口径全面校准",
        description:
          "同步更新 64 KB 流式缓冲（BufWriter）、5 套主题、Windows WebView2 / macOS WKWebView、潜行 Scrobble [25, 60]s 阈值、QQ 音乐完整生态、IMB_FK_V2 会话加密与 109 项自动化单测口径。",
      },
      {
        tag: "性能基准",
        title: "Windows / macOS 双平台潜行基准脚本测量方法论统一",
        description:
          "将 macOS scripts/bench-stealth.sh 升级为累计进程 CPU 时间差值法（消除 ps %cpu 1 分钟衰减滞后），与 Windows bench-stealth.ps1 统一输出总机 CPU %、单核等效 % 与常驻内存，为 v1.5.0 大版本做好基线准备。",
      },
    ],
  },
  "1.4.3": {
    version: "1.4.3",
    headline: "一起听具名状态机收口、安全原子替换与标准 HMAC-SHA256 会话加密",
    subtitle:
      "纯 Rust 后端工程质量加固：零新增依赖消除非法状态与文件覆盖丢数据风险，本地加密会话平滑升级至标准 RFC 2104 HMAC-SHA256。",
    items: [
      {
        tag: "状态机收口",
        title: "一起听全生命周期移交具名枚举 FSM & 广播样板收拢",
        description:
          "将 SyncFsmState 升级为编译期杜绝非法状态的具名枚举（Idle / Active），进房、退房与跨代际循环校验全部交由状态机驱动，旧房间异步回调不再误伤新房间。",
      },
      {
        tag: "音频与存储",
        title: "备份式安全原子替换、通道告警与敏感目录显式校验",
        description:
          "新增共享 replace_file_safely（Windows 覆盖前先建 .bak 备份、失败自动回滚恢复），清理重采样器死字段、补齐音频通道关闭日志，并确保敏感会话与主密钥绝不静默回退至临时目录。",
      },
      {
        tag: "会话安全",
        title: "本地加密会话升级至标准 RFC 2104 HMAC-SHA256（IMB_FK_V2）",
        description:
          "基于现有 sha2 纯 Rust 实现标准 HMAC-SHA256 并通过 RFC 4231 官方测试向量验证，写入统一采用 IMB_FK_V2，读取 100% 向后兼容旧版 IMB_FK_V1，老用户升级无需重新登录。",
      },
    ],
  },
  "1.4.2": {
    version: "1.4.2",
    headline: "QQ 官方巅峰排行榜、红心云端同步与双平台收藏歌单",
    subtitle:
      "补齐 QQ 音乐发现内容丰度与个人曲库双向写操作：官方巅峰榜开箱即听，红心我喜欢与自建歌单真实同步云端。",
    items: [
      {
        tag: "官方榜单",
        title: "QQ 音乐官方巅峰排行榜（发现页专区 + 榜单详情）",
        description:
          "纯 Rust 只读模块直连 QQ 音乐官方巅峰榜（飙升榜、热歌榜、新歌榜等），支持发现页一键整榜播放与榜单详情排位浏览、榜内搜索，未登录也可畅听。",
      },
      {
        tag: "红心同步",
        title: "QQ 红心「我喜欢」云端双向收藏与 0ms 乐观更新",
        description:
          "全站打通底栏、歌词舞台、搜索/歌单/专辑/歌手/榜单页与右键菜单的 QQ 红心按钮，兼容 QQ 与微信登录态真实同步云端，内置单曲并发防重入与失败自动回滚。",
      },
      {
        tag: "歌单收藏",
        title: "AddToPlaylistModal 双平台适配与 QQ 自建歌单写入",
        description:
          "收藏到歌单弹窗按当前曲目来源自动切换网易云 / QQ 自建歌单（含我喜欢），并彻底修复播放 QQ 曲目点「+」误报本地音频的提示问题。",
      },
    ],
  },
  "1.4.1": {
    version: "1.4.1",
    headline: "QQ 音乐微信扫码登录、完整 5-Tab 搜索与歌手主页、右键菜单与会话护栏",
    subtitle:
      "补齐 QQ 音乐三大日常高频体验：支持微信/手机 QQ 双入口扫码、全量歌手/专辑检索与直达主页，以及曲目右键菜单与 72h 会话过期提醒。",
    items: [
      {
        tag: "微信登录",
        title: "QQ 音乐接入微信扫码登录（QQ / 微信双入口）",
        description:
          "纯 Rust 零新增依赖接入微信开放平台 OAuth2 扫码，双平台账号中心新增「手机 QQ 扫码 | 微信扫码」切换胶囊，独立加密落盘并完整兼容已有 v1.4.0 会话。",
      },
      {
        tag: "搜索与歌手",
        title: "QQ 完整 5-Tab 搜索（艺人/专辑）与纯 Rust 歌手主页",
        description:
          "搜索页在 QQ 模式下开放综合/单曲/艺人/专辑/歌单全部 5 个标签；歌单、专辑、底栏播放条与歌词舞台中的 QQ 歌手名均可点击直达歌手主页查看热门单曲与全部专辑。",
      },
      {
        tag: "交互与护栏",
        title: "QQ 曲目统一右键菜单 & 72h 会话临期/过期优雅护栏",
        description:
          "搜索、歌单、专辑、歌手页与音乐库全面接入 QQ 曲目右键菜单（立即播放/插播/加队尾/前往艺人或专辑）；纯本地零联网检测 musickey 有效期，临期或过期一键引导重新扫码。",
      },
    ],
  },
  "1.4.0": {
    version: "1.4.0",
    headline: "纯 Rust 接入 QQ 音乐、双平台混合队列与底层多源解耦",
    subtitle:
      "零新增依赖直连 QQ 音乐，本地 / 网易云 / QQ 三源同队无缝混排，并完成共享加密会话与多源流式缓存解耦。",
    items: [
      {
        tag: "QQ 音乐",
        title: "纯 Rust 原生 QQ 音乐引擎 & 手机 QQ 扫码登录",
        description:
          "零新增第三方依赖实现 zzc 签名、手机 QQ 扫码 OAuth 登录（加密落盘至独立 qq_session.enc）、单曲与歌单搜索、个人我喜欢/歌单与双语歌词；仅播合法授权未加密音频流并支持 FLAC/HQ/STD 逐级回退。",
      },
      {
        tag: "多源融合",
        title: "全局音乐源切换、双平台账号中心与跨平台混合队列",
        description:
          "顶栏新增「网易云 / QQ」全局视角切换，首页、发现、音乐库与搜索页全面随当前平台自适应（零串台登录提示），同时支持双账号独立管理，本地/网易云/QQ 曲目依然可在同一队列无缝混排 Crossfade。",
      },
      {
        tag: "架构解耦",
        title: "抽离共享存储原语、多源 LRU 缓存与强类型 TrackSource",
        description:
          "抽离 storage/{fs,session,audio_cache} 统一加密落盘与 500 MB 跨源流式缓存；拆出 state/online.rs 统一多源解析与预载，强类型 TrackSource 无损向后兼容旧版持久化队列。",
      },
    ],
  },
  "1.3.5": {
    version: "1.3.5",
    headline: "安全校验补强、打卡有限重试与潜行零唤醒守护",
    subtitle:
      "补齐壁纸路径规范化校验与跨平台 DPAPI 单测，让听歌打卡可从瞬断恢复，并彻底消除游戏守护潜行空转。",
    items: [
      {
        tag: "安全与测试",
        title: "壁纸路径 canonicalize 校验 & Windows DPAPI 封装单测",
        description:
          "导入本地壁纸先执行路径规范化与 JPG/PNG/WebP 白名单校验；抽离 DPAPI blob 封装/解包纯函数实现跨平台 CI 覆盖，并补齐 Win32 unsafe 安全注释。",
      },
      {
        tag: "听歌打卡",
        title: "Scrobble 打卡失败 10s 冷却有限重试",
        description:
          "引入显式 ScrobbleState 状态机，网络瞬断失败后冷却 10 秒最多自动重试 1 次（防风控硬上限 2 次），切歌时严格校验曲目 ID 防止状态错乱。",
      },
      {
        tag: "极致省电",
        title: "Game Guard 潜行态彻底零唤醒 & 0ms 响应退出",
        description:
          "游戏守护线程在进入潜行模式后于 Condvar 彻底休眠（0 唤醒/秒），唤出主窗自动恢复；退出与关闭配置从最坏等待 3 秒降至 0ms 即时响应。",
      },
    ],
  },
  "1.3.4": {
    version: "1.3.4",
    headline: "根治 macOS 钥匙串弹窗、音频容错升级与设置中心解耦",
    subtitle:
      "彻底告别 macOS 钥匙串密码弹窗，补齐音频解码与缓存错误边界，并将设置中心重构为更清晰的模块化结构。",
    items: [
      {
        tag: "体验根治",
        title: "彻底消除 macOS 钥匙串反复弹窗",
        description:
          "Windows 保持原生静默 DPAPI；macOS 停用系统 Login Keychain，改为 0600 仅当前用户可读的 OsRng 随机主密钥 + AES-256-CBC Encrypt-then-MAC 加密落盘并进程内缓存，0 弹窗运行。",
      },
      {
        tag: "音频与缓存",
        title: "修复解码伪切歌、设备假播放、Crossfade 串音与 .part 残留",
        description:
          "非 EOF 解码异常与设备重连失败显式上报并复位播放态；Crossfade 提前 EOF 晋升自动清理旧轨防串音；启动与清空缓存自动回收崩溃残留 .part 文件。",
      },
      {
        tag: "代码整洁",
        title: "拆分超千行 SettingsModal & 统一设置水合",
        description:
          "将主题壁纸、游戏守护、快捷键与更新中心拆为独立子组件，主文件由 1060 行压降至 552 行；App 与设置弹窗共用 settingsHydration 白名单校验并移除重复工具函数。",
      },
    ],
  },
  "1.3.3": {
    version: "1.3.3",
    headline: "错误链路全面收敛、防白屏恢复与双平台发布门禁",
    subtitle:
      "清零全部高优工程审计项：消除前端静默吞错与歌词负缓存，移除无效备用地址配置，补齐真表驱动状态机单测与双平台门禁。",
    items: [
      {
        tag: "前端健壮",
        title: "收敛 Store 静默吞错、修复歌词负缓存 & 全局 ErrorBoundary",
        description:
          "网易云曲库加载不再把登录过期静默吞成空列表；歌词拉取失败不再固化为整会话空缓存；顶层接入 ErrorBoundary，渲染异常可一键恢复而非白屏。",
      },
      {
        tag: "诚实精简",
        title: "整链移除无效「自建备用地址」配置 & 统一文档口径",
        description:
          "彻底清理不参与 weapi/eapi 协议请求的死设置输入框与后端命令，降低配置误导与凭据风险；双语 README 架构图补齐性能口径脚注。",
      },
      {
        tag: "测试与门禁",
        title: "一起听真表驱动 FSM 单测 & 双平台 Tag 发布门禁",
        description:
          "一起听同步状态机测试重写为 15 组用例表驱动矩阵（覆盖 404/488/连错熔断/死态不变量）；Release 预检升级为 macOS + Windows 双平台矩阵并锁定 Clippy 依赖。",
      },
    ],
  },
  "1.3.2": {
    version: "1.3.2",
    headline: "日志可观测性、强类型错误链路与登录体验修复",
    subtitle:
      "一次专注工程健壮性的维护更新：打通本地滚动日志、消除字符串猜测分类，并修复扫码登录错误展示。",
    items: [
      {
        tag: "可观测性",
        title: "接入本地滚动日志与启动降级提醒",
        description:
          "集成 tauri-plugin-log（stderr + 2 MB 单文件轮转），让所有后台警告真正可见；会话解密失败、非原生密钥库回退与配置写盘失败均记录日志并原子落盘。",
      },
      {
        tag: "错误架构",
        title: "强类型 AppError 源头构造 & 业务码校验",
        description:
          "移除按中文子串猜测错误类型的逻辑，改为在错误产生处直接构造强类型变体（含独立 AudioError）；weapi_post 新增 301 登录过期与风控状态码识别。",
      },
      {
        tag: "登录体验",
        title: "修复扫码登录错误显示 [object Object]",
        description:
          "扫码弹窗接入统一 parseAppError 解析，并补齐 detail 缺失或非字符串时的分类默认中文兜底文案与单元测试。",
      },
    ],
  },
  "1.3.1": {
    version: "1.3.1",
    headline: "系统媒体控制、输出设备热切与日常听歌进阶",
    subtitle: "补齐系统级媒体融合、硬件热插拔容错与高频实用播控，依然保持 ~10–15 MB 极轻潜行体验。",
    items: [
      {
        tag: "系统融合",
        title: "Windows SMTC & macOS 正在播放集成",
        description:
          "当前曲目与封面直连任务栏、锁屏与 Xbox Game Bar 媒体浮窗（潜行销毁窗口后依然常驻有效），设置页附带独立隐私开关随时停播。",
      },
      {
        tag: "音频进阶",
        title: "输出设备热切换、断连自动重连 & 本地标签解析",
        description:
          "可在设置中自由切换耳机/音箱/外置声卡，拔出设备自动平滑回退不中断；导入本地 MP3/FLAC/M4A 自动解析 ID3/Vorbis 歌名歌手专辑并懒加载内嵌封面。",
      },
      {
        tag: "随心播控",
        title: "自定义全局快捷键 & 潜行级睡眠定时器",
        description:
          "全局快捷键支持设置页可视化录制改键与冲突检测；底栏与沉浸歌词页新增睡眠定时器（支持定时淡出或播完本曲暂停，潜行同样生效）。",
      },
      {
        tag: "电台与稳定",
        title: "私人 FM 自动续杯 / 垃圾桶 & 优雅退出回收",
        description:
          "播放私人 FM 快见底时自动续杯，新增「不喜欢/垃圾桶」一键切歌反馈；全后台线程与协程统一接入协作式退出信号。",
      },
    ],
  },
  "1.3.0": {
    version: "1.3.0",
    headline: "主题工坊、无损 FLAC 音质与架构焕新",
    subtitle: "更纯粹的极轻架构、更自由的桌面视觉美学，以及零内存峰值的无损听觉体验。",
    items: [
      {
        tag: "无损音质",
        title: "流式分块缓存 + 无损 FLAC / Hi-Res 切换",
        description:
          "在线音频下载升级为 64 KB 流式分块落盘，消除大文件内存峰值；设置页现已支持自由切换标准 / 极高 / 无损 FLAC / Hi-Res 音质。",
      },
      {
        tag: "视觉工坊",
        title: "5 套风格主题 + 本地静态壁纸 DIY",
        description:
          "新增纯黑黑胶、专辑流光、哑光硬朗与自定义静态壁纸模式；选图后自动压缩至 1920px 并剥离 EXIF 隐私元数据，支持自动取色与遮罩/模糊微调。",
      },
      {
        tag: "版本提示",
        title: "升级后首次启动「更新亮点弹窗」",
        description:
          "每次覆盖安装升级新版本后首次打开软件，自动用一页简洁卡片介绍本版新增与改进（纯本地记录，零静默外联），也可在设置页随时重看。",
      },
      {
        tag: "底层重构",
        title: "移除前端假状态与强类型错误架构",
        description:
          "彻底贯彻 Rust 唯一真相源，移除残留演示假时间轴；后端引入强类型 AppError 并拆分超大模块，含「一起听」显式状态机与核心自动化单测。",
      },
    ],
  },
};

export function getHighlightsForVersion(version: string): ReleaseHighlightsEntry {
  const clean = version.trim().replace(/^[vV]/, "");
  return (
    RELEASE_HIGHLIGHTS[clean] ?? {
      version: clean || "1.7.1",
      headline: `已更新至 v${clean || "1.7.1"}`,
      subtitle: "感谢持续使用 Idle Music Box，本次版本带来了体验优化与底层稳定性提升。",
      items: RELEASE_HIGHLIGHTS["1.7.1"].items,
    }
  );
}

/**
 * Determine whether to automatically show the What's New dialog on launch.
 * Pure local comparison (zero network calls).
 */
export function shouldShowWhatsNew(
  currentVersion: string,
  lastSeenVersion: string | null | undefined,
): boolean {
  const cur = currentVersion.trim().replace(/^[vV]/, "");
  if (!cur) return false;
  const seen = (lastSeenVersion ?? "").trim().replace(/^[vV]/, "");
  return seen !== cur;
}
