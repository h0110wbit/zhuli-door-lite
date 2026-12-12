# 住理·开门（Zhuli Door Lite）

一个**极简的校园门锁开门 App**：只做一件事——用手机打开你寝室的「住理」门锁。

- 包名：`com.zhuli.opendoor`
- 版本：v1.0（versionCode 1）
- 安装包体积：约 213 KB（含官方支付宝 SDK；对比原「住理生活」App 的 82 MB）
- 技术栈：Android 原生壳（WebView + NFC + BLE）+ 纯 H5 前端（无框架、无依赖）

> 协议与接口逆向自「住理生活 v3.12.20」，并交叉参考了开源项目 [SEU-Door-Unlock](https://github.com/Haa1024/SEU-Door-Unlock)。
> 本项目仅用于学习与个人便利，请勿用于商业用途或未经授权的门禁系统。

---

## 界面预览

<p align="center">
  <img src="docs/home.jpg" width="320" alt="首页">
</p>

首页从上到下：寝室信息卡片（楼栋 · 楼层 · 房间）、开门大按钮、开门方式胶囊（点击切换 自动 / 蓝牙 / NFC）、门锁列表、开门记录入口。截图中的寝室与门锁名称已打码。

---

## 一、它能做什么

| 功能 | 状态 | 说明 |
|---|---|---|
| 账号登录 | ✅ | 手机号 + 6 位数字密码（初始密码为身份证后六位） |
| 忘记密码 | ✅ | 短信验证码重置（`sendresetpwdSMS` → `resetpwd`） |
| 支付宝登录 | ⚠️ 待真机验证 | 集成官方 Alipay SDK 15.8.17：`auth_info` → `AuthTask.authV2` → `oauth/login` 换 token |
| 学校/项目绑定 | ✅ | 搜索学校 → 绑定项目（`/webapi/v2/user/bind_project`） |
| 寝室信息 | ✅ | 楼栋 / 楼层 / 房间 + 门锁列表（`/webapi/v1/staff/credentials`） |
| **蓝牙开门** | ✅ | 原生实现 XN 门锁完整协议（0x74 凭证头 → 0x75 分包 → 0x78 开锁） |
| **NFC 开门** | ✅ 真机验证 | 原生 NfcA 裸帧 0xB1 指令；ReaderMode 读卡（60 秒等待窗口，可取消） |
| 开门方式指示 | ✅ | 首页常驻胶囊显示当前方式，点击循环切换 |
| 凭证轮换 | ✅ | 门锁下发新 chainKey 后本地优先使用；失效时自动同步重试 |
| 在线开门兜底 | ✅ | 服务器下发指令包 → 蓝牙执行 → 服务器解析，可重建失效凭证 |
| 开门方式选择 | ✅ | 设置页可选「自动 / 蓝牙 / NFC」；首页胶囊可一键切换 |
| 系统返回键 | ✅ | 二级页回退上页，首页退到后台（不误关） |
| 凭证同步 | ✅ | 设置 → 维护 → 重新同步门锁凭证（修复「用户已删除」） |
| 开门记录 | ⚠️ 基础 | 界面存在，接口以服务端实际返回为准 |

---

## 二、目录结构

```
住理开门/
├── README.md                    本文件
├── docs/
│   ├── home.jpg                 首页截图（README 预览用）
│   └── 原APP解包分析报告.md      原版「住理生活」解包分析
├── apk/
│   └── zhuli-door-lite-v1.0.apk  已签名的成品安装包（文件名用 ASCII，避免 GitHub 上传时中文被截断）
└── app/                         源码工程
    ├── AndroidManifest.xml      权限、Activity、NFC intent-filter
    ├── build.sh                 一键构建（Linux / macOS：aapt2 → javac → d8 → 对齐 → 签名）
    ├── build.ps1                一键构建（Windows PowerShell 版，六步流程一致）
    ├── res/                     图标与字符串资源
    ├── libs/
    │   └── alipaysdk-15.8.17.jar  支付宝 SDK（javac/d8 编译时自动纳入）
    ├── signing/
    │   └── zhuli-lite.keystore  签名密钥（别名 zhuli / 密码 zhuli2026）
    ├── java/com/zhuli/opendoor/
    │   ├── MainActivity.java    WebView 容器 + JS 桥（NFC/BLE/HTTP/支付宝/震动/返回键）
    │   ├── DoorBle.java         XN 门锁蓝牙协议（RC4 + CRC8 + 链式密钥）
    │   ├── DoorNfc.java         XN 门锁 NFC 协议（NfcA 裸帧 0xB1）
    │   └── ...
    └── assets/www/              H5 前端（直接被 WebView 加载）
        ├── index.html
        ├── css/style.css
        └── js/
            ├── api.js           请求签名（平台签名 + 项目级 gt 签名）、MD5
            └── app.js           路由与页面逻辑
```

---

## 三、构建

### 依赖

- **JDK 11+**（`javac`、`keytool` 由 JDK 提供）
- **Android build-tools**（含 `aapt2`、`d8`、`zipalign`、`apksigner`）
- **android.jar**（platform-34）

### 步骤

```bash
# 1. 准备依赖（示例：Linux）
#    build-tools: https://dl.google.com/android/repository/build-tools_r34-linux.zip
#    platform-34: https://dl.google.com/android/repository/platform-34-ext7_r03.zip
#    解压后得到 /path/to/build-tools 与 /path/to/platform-34/android.jar

# 2. 构建
cd app
BT=/path/to/build-tools \
PLATFORM=/path/to/platform-34/android.jar \
OUT=../住理开门_新版本.apk \
bash build.sh
```

`build.sh` 默认值：`BT=/tmp/android-14`、`PLATFORM=/tmp/platform/android-34/android.jar`、`OUT=<项目目录>/../住理开门_独立版.apk`。

### Windows（PowerShell）

```powershell
cd app
.\build.ps1
```

`build.ps1` 与 `build.sh` 的六步流程完全一致，默认读取 `ANDROID_HOME`（如 `D:\env\android`），使用 build-tools 34.0.0、platform-34 与 JDK 17，产物输出到 `../apk/zhuli-door-lite-v1.0.apk`。可用参数覆盖：

```powershell
.\build.ps1 -Sdk "D:\env\android" -JdkHome "D:\java\jdk-17.0.2" -Out "..\apk\custom.apk"
```

两个坑已经处理掉了，但值得知道：aapt2 无法处理含中文的路径，脚本会先把资源复制到 `%TEMP%\zhuli-apk-build` 再构建；`JAVA_HOME` 指向 JDK 8 时必须用 `-JdkHome` 指定 JDK 11+，因为 `javac -source 11` 在 8 上直接报错。

### 签名说明

工程内附带自签名密钥 `signing/zhuli-lite.keystore`：

- 别名 `zhuli`，storepass / keypass 均为 `zhuli2026`
- **升级安装必须使用同一密钥**，否则系统会拒绝覆盖（需先卸载旧版）

---

## 四、接口与协议要点

### 4.1 服务器

| 用途 | 地址 |
|---|---|
| 平台接口（登录、验证码、搜索/绑定项目） | `https://pm.whxinna.com` |
| 项目级接口（门锁、凭证、开门命令） | 登录响应 `server_info.server_addr` 返回的项目服务器 |
| 登录高可用 | 依次尝试 `pm` → `m5-zhuli` → `p4-zhuli` → `f5-zhuli` |

### 4.2 请求签名（两套）

**平台签名**（登录、验证码、搜索/绑定项目）：

```
1. 参数对象中的嵌套对象 → base64_ 前缀 + URL-safe Base64
2. 加入 timestamp（秒）、noncestr（32 位随机串）
3. 签名串 = 按 key 字典序拼 k=v（v 用 JSON.stringify）→ 去引号/空格 → 末尾追加 &key=<全局密钥> → MD5 大写
4. GET 请求参数全部放 query
```

**项目级 gt 签名**（门锁列表、凭证、开门命令）：

```
在平台签名基础上，自动注入登录态参数：user_id / pid / appid / identitycode
密钥优先级：session_secret → appsecret → 全局密钥
```

> 全局密钥硬编码在 `js/api.js` 中（与原 App 一致），属于客户端固有弱点。

### 4.3 蓝牙开门（DoorBle.java）

```
帧格式（20 字节）：[0x14][0x00][cmd][16B RC4 密文][CRC8]
密钥：deviceId 经 TEA 类变换派生 16 字节 RC4 key
流程：0x74 凭证头 → 锁返回随机数 ran → 0x75 凭证分包（15B/包）→ 0x78 开锁
	   若返回 27：走 0x76/0x77 拉取新 chainKey 并保存
连接：优先用 MAC 直连，失败则扫描 "XN-<deviceId>"；固定 MTU 23，不请求 MTU
```

结果码：`0` 成功、`10/23` 门已打开、`14` 用户已删除、`15` 项目ID不一致、`24` 凭证脱链、`25` 离线次数用完、`27` 需更新密钥。

### 4.4 NFC 开门（DoorNfc.java）

```
门锁感应区为 ISO14443-A Type 2（SAK=0），没有 IsoDep，必须走 NfcA 裸帧
帧格式：[0xB1][0x0D][密文长度][RC4(projectId LE4 + chainKey)][CRC8]
重试：3 次，每次 700ms 超时，间隔 150ms
响应：结果码 + 新 chainKey(32B) + seq
```

> NFC 已在本机真机验证可用。注意：标签接收必须使用 **ReaderMode**——前台 Intent 分发在部分机型（如测试机）收不到标签。
> 门锁 UID 前 3 字节为 ASCII `XN-`，后 4 字节 LE 右移 8 位即 deviceId；不应在发指令前读 NDEF（会拆掉射频会话）。

### 4.5 支付宝登录

```
① GET /webapi/oauth/alipay/auth_info → authStr（平台签名，无需登录）
② 原生 AuthTask.authV2(authStr) → 支付宝客户端 → auth_code
   resultStatus: 9000 成功 / 6001 取消 / 4000 失败；auth_code 从 result 串中解析
③ GET /webapi/oauth/login
   base64_systemInfo + base64_authInfo({auth_code, oauth_type:"alipay_app", sign_type:"RSA"})
   → data.platform_token / user_info / server_info
```

> SDK 走的是官方 `alipaysdk-android:15.8.17`（与原 App 同版本），已放入 `app/libs/`。
> 未安装支付宝客户端时，界面会直接提示，不进入 H5 兜底（aar 不含资源文件，H5 兜底路径未适配）。

---

## 五、使用流程

1. 安装 APK，打开 App
2. 输入手机号 + 6 位数字密码（初始密码为身份证后六位；忘记则点「忘记密码？」走短信重置）
3. 首次使用：主页点宿舍卡片 → 搜索学校 → 绑定
4. 绑定后自动加载寝室与门锁
5. 主页点大圆按钮开门（蓝牙/NFC 由设置决定）
6. 若提示「用户已删除 / 凭证失效」→ 设置 → 维护 → 重新同步门锁凭证（需靠近门锁）

---

## 六、已知问题与限制

1. **凭证失效**：门锁端用户被删除（错误码 14）时，离线开门必定失败，需用「重新同步门锁凭证」或官方 App 重新绑定。
2. **NFC 兼容性**：需手机 NFC 开启、屏幕解锁、贴准感应区；部分锁型/固件可能不支持。
3. **门锁权限以服务端为准**：账号、学校、寝室分配均由学校后台管理，App 无法绕过。
4. **升级覆盖**：与官方 App 包名不同（`com.zhuli.opendoor`），可与官方并存；本 App 各版本之间可直接覆盖（同签名）。注意版本号自 v1.0 起重置为 1，若装过早期的 v4.x 包，需先卸载再安装（否则系统判定为降级而拒绝）。
5. **无后台保活/推送**：不含任何广告、统计、推送 SDK。

---

## 七、合规与免责

- 本项目通过分析自有账号的客户端通信实现功能，**不包含任何破解、绕过鉴权或窃取数据的行为**；所有开门操作均需服务端签发的有效凭证。
- 请仅在你**本人有权使用**的门锁上使用；不得用于他人门禁或未授权场景。
- 因使用本项目造成的任何直接或间接损失，作者不承担责任。
- 「住理生活」相关商标与接口归其权利人所有。
