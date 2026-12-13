<div align="center">

# 住理·开门

**极简校园门锁 App —— 只做一件事：用手机打开你寝室的「住理」门锁**

![Platform](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)
![minSdk](https://img.shields.io/badge/minSdk-24-blue)
![targetSdk](https://img.shields.io/badge/targetSdk-34-blue)
![Version](https://img.shields.io/badge/version-1.2-orange)
![Size](https://img.shields.io/badge/APK-217%20KB-brightgreen)

[功能](#功能) · [快速开始](#快速开始) · [构建](#从源码构建) · [原理](#工作原理) · [常见问题](#常见问题)

</div>

---

原版「住理生活」App 有 82 MB、211 个 Activity、十几家广告 SDK，而日常真正用到的只有一件事：开门。

这个项目把那件事单独拎出来，做成一个 217 KB 的小工具——保留完整的蓝牙 / NFC 开门链路，去掉其余一切。

| | 原版 | 本项目 |
|---|---|---|
| 安装包 | 82 MB | **217 KB** |
| 技术栈 | 加固壳 + uni-app + 十余家 SDK | 原生壳（WebView / NFC / BLE）+ 纯 H5 |
| 后台行为 | 推送、统计、广告、保活 | 无 |

> 协议与接口逆向自「住理生活 v3.12.20」，并交叉参考了开源项目 [SEU-Door-Unlock](https://github.com/Haa1024/SEU-Door-Unlock)。
> 仅供学习与个人便利使用，请勿用于商业用途或未经授权的门禁系统。

## 界面预览

<p align="center">
  <img src="docs/home.jpg" width="320" alt="首页">
</p>

首页自上而下：寝室信息卡片（楼栋 · 楼层 · 房间）、开门大按钮、开门方式胶囊（点击切换 自动 / 蓝牙 / NFC）、门锁列表、开门记录入口。截图中的寝室与门锁名称已打码。

## 功能

| 功能 | 状态 | 说明 |
|---|:---:|---|
| 账号登录 | ✅ | 手机号 + 6 位数字密码（初始密码为身份证后六位） |
| 忘记密码 | ✅ | 短信验证码重置（`sendresetpwdSMS` → `resetpwd`） |
| 支付宝登录 | ⚠️ | 已集成官方 Alipay SDK 15.8.17，待真机验证 |
| 学校 / 项目绑定 | ✅ | 搜索学校 → 绑定项目（`/webapi/v2/user/bind_project`） |
| 寝室信息 | ✅ | 楼栋 / 楼层 / 房间 + 门锁列表（`/webapi/v1/staff/credentials`） |
| **蓝牙开门** | ✅ | 原生实现 XN 门锁完整协议（0x74 凭证头 → 0x75 分包 → 0x78 开锁） |
| **NFC 开门** | ✅ | NfcA 裸帧 0xB1，ReaderMode 读卡，60 秒等待窗口可取消（真机验证） |
| 凭证轮换 | ✅ | 门锁下发新 chainKey 后本地优先使用，失效时自动同步重试 |
| 在线开门兜底 | ✅ | 服务器下发指令包 → 蓝牙执行 → 服务器解析，可重建失效凭证 |
| 开门方式选择 | ✅ | 设置页可选「自动 / 蓝牙 / NFC」，首页胶囊一键切换 |
| 开门方式不可用提示 | ✅ | 蓝牙未开启且 NFC 未启用时直接提示，不会假报开门成功 |
| 凭证同步 | ✅ | 设置 → 维护 → 重新同步门锁凭证（修复「用户已删除」） |
| **添加数字钥匙** | ✅ | 凭证被删除或寝室未下发钥匙时，在门锁上新建一把数字钥匙（蓝牙激活，门锁播报「钥匙添加成功」） |
| 多寝室切换 | ✅ | 绑定了多个寝室时，点宿舍卡片选择主锁，门锁列表中也可一键切换 |
| NFC 标签诊断 | ✅ | 显示 UID / 标签类型 / ATQA·SAK / 内嵌设备 ID，便于排查 |
| 系统返回键 | ✅ | 二级页回退上页，首页退到后台（不误关） |
| 开门记录 | ✅ | 近 90 天记录（`/webapi/v1/door_lock/access/logs`），可按全部 / 成功 / 失败筛选，显示开门渠道与结果 |
| 开门记录上报 | ✅ | 成功与失败均上报，字段含渠道、结果、门锁流水号与客户端信息 |

## 快速开始

**安装**

从 [Releases](https://github.com/h0110wbit/zhuli-door-lite/releases) 下载 `zhuli-door-lite-v1.2.apk`（约 217 KB）安装。仓库不收录 APK，需要的话也可以按下方步骤自行构建。

**首次使用**

1. 输入手机号 + 6 位数字密码（默认密码为身份证后六位，忘记可点「忘记密码？」走短信重置）
2. 点宿舍卡片 → 搜索学校 → 绑定项目
3. 绑定后自动加载寝室与门锁列表
4. 回到首页点大圆按钮开门
5. 若提示「用户已删除 / 凭证失效」→ 设置 → 维护 → **重新同步门锁凭证**；仍打不开则用 **添加数字钥匙** 在门锁上重建一把（均需靠近门锁、开启蓝牙）

## 从源码构建

构建只依赖官方命令行工具，不需要 Gradle 或 Android Studio。

**依赖**

- JDK 11+（提供 `javac`、`keytool`）
- Android build-tools（含 `aapt2`、`d8`、`zipalign`、`apksigner`）
- `android.jar`（platform-34）

**Windows**

```powershell
cd app
.\build.ps1
```

默认读取 `ANDROID_HOME`（如 `D:\env\android`），使用 build-tools 34.0.0、platform-34 与 JDK 17，产物输出到 `../apk/zhuli-door-lite-v1.2.apk`。构建结束会自动调用 `verify.ps1` 校验版本号、assets 一致性与签名。可覆盖参数：

```powershell
.\build.ps1 -Sdk "D:\env\android" -JdkHome "D:\java\jdk-17.0.2" -Out "..\apk\custom.apk"
```

**Linux / macOS**

```bash
BT=/path/to/build-tools \
PLATFORM=/path/to/platform-34/android.jar \
OUT=../zhuli-door-lite-v1.2.apk \
bash build.sh
```

两个已知的坑，脚本里已经处理：aapt2 无法处理含中文的路径（脚本先把资源复制到 `%TEMP%` 下的 ASCII 目录）；`JAVA_HOME` 指向 JDK 8 时 `javac -source 11` 会直接报错，需要用 `-JdkHome` 指定 JDK 11+。

**签名**

工程附带自签名密钥 `app/signing/zhuli-lite.keystore`（别名 `zhuli`，storepass / keypass 均为 `zhuli2026`）。本 App 各版本之间必须使用同一密钥才能覆盖升级。

> 这是一套一次性的自签名证书，密码写在脚本里，目的是让别人也能复现出可覆盖安装的包。若要上架应用商店，请换成正式签名。

## 工作原理

原生壳只做传输，协议与业务逻辑都在 H5 里：

| 层 | 位置 | 职责 |
|---|---|---|
| H5 前端 | `app/assets/www` | 路由、页面、开门状态机、凭证缓存与降级重试、请求签名 |
| 原生壳 | `MainActivity.java` | WebView 容器；JSBridge（`ZlNative`）暴露 NFC 透传、BLE、原生 HTTP、支付宝、震动、返回键 |
| 协议层 | `DoorBle.java` / `DoorNfc.java` | 帧组包与解析、CRC8、RC4、设备密钥派生、GATT 会话 |

开门时按可用能力选路，失败会逐级降级：

```
蓝牙可用  ──▶ 离线蓝牙开门（本地凭证直连门锁）
              └─ 14 / 15 / 24 / 25 ──▶ 在线开门（服务端下发指令）──▶ 重拉凭证再试一次
蓝牙不可用、NFC 可用 ──▶ 贴卡 NFC 开门
两者都不可用 ──▶ 明确提示「无法开门」，不发起请求
```

凭证有两处缓存：内存中的 `API.dorm.items` 和 `localStorage['zl_chainkey_<deviceId>']`。门锁回报 27（需更新密钥）时会走 0x76/0x77 拉取新 chainKey 并原地替换，下次开门直接用新凭证。

<details>
<summary><b>协议与接口细节</b>（点击展开）</summary>

### 服务器

| 用途 | 地址 |
|---|---|
| 平台接口（登录、验证码、搜索 / 绑定项目） | `https://pm.whxinna.com` |
| 项目级接口（门锁、凭证、开门命令） | 登录响应 `server_info.server_addr` 返回的项目服务器 |
| 登录高可用 | 依次尝试 `pm` → `m5-zhuli` → `p4-zhuli` → `f5-zhuli` |

### 请求签名（两套）

**平台签名**（登录、验证码、搜索 / 绑定项目）：

```
1. 参数对象中的嵌套对象 → base64_ 前缀 + URL-safe Base64
2. 加入 timestamp（秒）、noncestr（32 位随机串）
3. 签名串 = 按 key 字典序拼 k=v（v 用 JSON.stringify）→ 去引号 / 空格
   → 末尾追加 &key=<全局密钥> → MD5 大写
4. GET 请求参数全部放 query
```

**项目级 gt 签名**（门锁列表、凭证、开门命令）：

```
在平台签名基础上，自动注入登录态参数：user_id / pid / appid / identitycode
密钥优先级：session_secret → appsecret → 全局密钥
```

> 全局密钥硬编码在 `js/api.js` 中（与原 App 一致），属于客户端固有弱点。

### 蓝牙开门（`DoorBle.java`）

```
帧格式（20 字节）：[0x14][0x00][cmd][16B RC4 密文][CRC8]
密钥：deviceId 经 TEA 类变换派生 16 字节 RC4 key
流程：0x74 凭证头 → 锁返回随机数 ran → 0x75 凭证分包（15B/包）→ 0x78 开锁
      若返回 27：走 0x76 / 0x77 拉取新 chainKey 并保存
连接：优先用 MAC 直连，失败则扫描 "XN-<deviceId>"；固定 MTU 23，不主动请求 MTU
```

结果码：

| 码 | 含义 |
|:---:|---|
| 0 | 成功 |
| 10 / 23 | 门已打开 |
| 14 | 用户已删除 |
| 15 | 项目 ID 不一致 |
| 24 | 凭证脱链 |
| 25 | 离线次数用完 |
| 27 | 需更新密钥 |

### NFC 开门（`DoorNfc.java`）

```
门锁感应区为 ISO14443-A Type 2（ATQA=4400 / SAK=0），没有 IsoDep，必须走 NfcA 裸帧
帧格式：[0xB1][0x0D][密文长度][RC4(projectId LE4 + chainKey)][CRC8]
重试：3 次，每次 700ms 超时，间隔 150ms
响应：结果码 + 新 chainKey(32B) + seq
```

两个实测结论：

- 标签接收必须用 **ReaderMode**——前台 Intent 分发在部分机型收不到标签
- 门锁 UID 前 3 字节为 ASCII `XN-`，后 4 字节 LE 右移 8 位即 deviceId；发指令前不要读 NDEF（会拆掉射频会话）

### 支付宝登录

```
① GET /webapi/oauth/alipay/auth_info → authStr（平台签名，无需登录）
② 原生 AuthTask.authV2(authStr) → 支付宝客户端 → auth_code
   resultStatus：9000 成功 / 6001 取消 / 4000 失败
③ GET /webapi/oauth/login
   base64_systemInfo + base64_authInfo({auth_code, oauth_type:"alipay_app", sign_type:"RSA"})
   → data.platform_token / user_info / server_info
```

SDK 使用官方 `alipaysdk-android:15.8.17`（与原 App 同版本）。未安装支付宝客户端时会直接提示；aar 不含资源文件，H5 兜底路径未适配。

</details>

## 目录结构

```
住理开门/
├── README.md
├── docs/
│   ├── home.jpg                    首页截图
│   └── 原APP解包分析报告.md         原版「住理生活」解包分析
├── apk/                            本地构建产物（*.apk 不入库，走 Releases）
└── app/
    ├── AndroidManifest.xml         权限、Activity、NFC intent-filter
    ├── build.sh                    一键构建（Linux / macOS）
    ├── build.ps1                   一键构建（Windows PowerShell，六步流程一致）
    ├── res/                        图标与字符串资源
    ├── libs/
    │   └── alipaysdk-15.8.17.jar   支付宝 SDK（编译时自动纳入）
    ├── signing/
    │   └── zhuli-lite.keystore     自签名密钥（详见「签名」）
    ├── java/com/zhuli/opendoor/
    │   ├── MainActivity.java       WebView 容器 + JS 桥
    │   ├── DoorBle.java            XN 门锁蓝牙协议
    │   └── DoorNfc.java            XN 门锁 NFC 协议
    └── assets/www/                 H5 前端（WebView 直接加载）
        ├── index.html
        ├── css/style.css
        └── js/
            ├── api.js              请求签名 + MD5 + 原生 HTTP 封装
            └── app.js              路由、页面、开门状态机
```

## 常见问题

**提示「用户已删除」或「凭证失效」**

门锁端已删除该用户凭证，离线开门必然失败。靠近门锁后在「设置 → 维护」里**重新同步门锁凭证**；如果同步也失败（服务端已经没有这把钥匙），用 **添加数字钥匙** 新建一把，门锁会播报「钥匙添加成功」。

**绑定学校后查不到寝室 / 门锁**

客户端只绑定到「学校（项目）」这一层，寝室和门锁由学校后台按手机号分配。查不到时依次确认：绑定的是否正确项目（同校可能有多个校区）、登录手机号是否与门锁登记的实名一致、宿管是否已在后台分配房间。分配后回首页刷新，或进设置点「重新同步门锁凭证」。

**NFC 贴卡没反应**

确认手机 NFC 已开启、屏幕已解锁、背面（摄像头附近）贴准感应区并停留 1~2 秒。可在「设置 → 维护 → NFC 标签诊断」查看标签是否被识别。多次无响应时改用蓝牙开门。

**能和官方 App 共存吗**

可以。包名不同（`com.zhuli.opendoor`），两者互不影响；本 App 各版本之间可直接覆盖（同一签名）。

**从 v1.0 升级**

直接覆盖安装即可。v1.2 的 versionCode 为 43，高于 v1.1 的 42 与 v1.0 的 1。若装过更早期的 v4.x 包（版本号更高），需先卸载再安装，否则系统判定为降级而拒绝。

**会收集数据吗**

不会。包内没有任何广告、统计、推送或保活 SDK，除开门必需的请求外不访问网络。

**为什么开门依赖服务端**

账号、学校、寝室分配和门锁凭证都由学校后台管理，App 无法绕过；本地只缓存服务端签发的凭证。

## 更新日志

### v1.2（versionCode 43）

工程优化 + 体验补齐，开门协议未变。

- 移除 `MainActivity` 中约 170 行无调用的蓝牙栈与桥方法（实际开门由 `DoorBle` 独立实现），`classes.dex` 减少约 6 KB
- 版本号收敛为单一来源：`appVersion()` 读取 APK 自身版本，不再在 Java 里重复写字符串
- 新增构建后自动校验 `verify.ps1`：包名、版本号、assets 哈希、签名与摘要，任一不符即构建失败
- **多寝室切换**：宿舍卡片点开可选择主锁，门锁列表里点条目也能切换，主锁带「主锁」标记
- **状态随系统刷新**：从系统设置开关蓝牙/NFC 回到 App，首页胶囊与设置页能力状态立即更新
- **开门记录分页**：每页 30 条，底部「加载更多」，不再一次拉取近 90 天全部记录
- **记录时间修正**：兼容带秒 / 不带秒 / ISO 三种时间格式，不再出现「2026-12-13 12」这种被切掉分钟的显示
- 兜底状态文案由「未就绪开门」改为「开门不可用」
- 登录页记住上次手机号，密码支持显示 / 隐藏
- **蓝牙扫描声明 `neverForLocation`**：Android 12+ 不再因缺少定位权限导致扫描返回空
- **登录态自动续期**：调用 `/webapi/v2/user/refresh_token`，启动、回到前台或遇到「登录已失效」时先续期再重试，续期失败才回登录页
- 安装包 222,000 字节

### v1.1（versionCode 42）

- 修复自动模式下蓝牙与 NFC 均不可用时仍提示「已开门」的问题，改为明确提示「无法开门」
- 开门记录按原版接口重写：近 90 天，支持全部 / 成功 / 失败筛选，渠道与结果按服务端字典展示
- 蓝牙错误码表与原版对齐（用户已删除 `12`、项目ID不一致 `14`、已过有效期 `24` 等），凭证失效时能正确触发在线兜底
- 开门结果按原版格式上报（渠道、结果、门锁流水号、客户端信息），失败也上报
- 新增「添加数字钥匙」：蓝牙激活，凭证被删除或新寝室未下发钥匙时可自助重建
- 修复 Android 7.x 贴 NFC 标签闪退（`VibrationEffect` 版本判断）
- 修复任意 NFC 卡被当成门锁标签、标签长时间不失效
- 修复连点开门并发建立两条 GATT 连接
- 修复绑定项目缺少 `server_id` 导致签名参数不完整；换绑学校后清理旧寝室缓存与凭证

### v1.0（versionCode 1）

首个版本：登录、绑定项目、蓝牙 / NFC 开门、凭证轮换、在线开门兜底、开门记录界面。

## 免责声明

- 本项目通过分析**自有账号**的客户端通信实现功能，不包含破解、绕过鉴权或窃取数据的行为；所有开门操作都需要服务端签发的有效凭证。
- 请仅在**你本人有权使用**的门锁上使用，不得用于他人门禁或未授权场景。
- 因使用本项目造成的任何直接或间接损失，作者不承担责任。
- 「住理生活」相关商标与接口归其权利人所有。

## 致谢

- [SEU-Door-Unlock](https://github.com/Haa1024/SEU-Door-Unlock) —— 门锁协议的重要参考实现
- 支付宝开放平台 —— 官方 Alipay SDK

## License

仓库暂未添加开源许可证，默认保留所有权利。代码仅供学习参考，转载或复用请先联系作者。
