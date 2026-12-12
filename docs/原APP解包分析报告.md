# 住理生活 APP v3.12.20 解包分析报告

> 解包对象：`住理生活_v3.12.20.apk`（81.2MB，MD5: 00c704063ed4caffd2c6c21f96ef614c）
> 解包时间：2026-12-11

## 一、基本信息

| 项目 | 内容 |
|---|---|
| 包名 | `com.whxinna.userplatform` |
| 版本 | 3.12.20（versionCode 673） |
| 开发商 | 武汉市辛纳电子科技有限公司 |
| 启动页 | `com.whxinna.zhuli.SplashActivity` |
| Activity 总数 | 211 |

## 二、关键发现：加固壳 + uni-app 前端

**1. Java 层被加固（SecShell 壳）**

- `classes.dex` 有 72MB，但 jadx 反编译只得到 **182 个 Java 文件**，且没有 `com.whxinna` 业务包
- 存在 `com.SecShell.SecShell` 壳入口，真实业务代码在运行时才解密加载
- 结论：**Java 层拿不到业务源码**（需要脱壳，须真机 + Frida/FRIDA-DEXDump 等运行时 dump）

**2. 真实业务代码在 uni-app H5 包里（未加密！）✅**

- 位置：`assets/apps/zhuli/zhuli.zip`（7.2MB）
- 技术栈：**Vue 3 + Vite 构建的 uni-app H5**，运行在 WebView 中
- 内容：**439 个 JS 文件 + 136 个 CSS 文件**（约 15MB），已全部解出
- 注意：JS 为构建后的压缩产物（混淆/压缩过的 ES 代码），非原始工程源码，可读但无注释

## 三、解包目录结构

```
住理生活_解包/
├── raw/                  # APK 原始解压内容（res/assets/lib/manifest 等）
│   ├── assets/           # 18MB，含 uniapp 包、加固数据、cer 证书等
│   ├── lib/              # 39MB，arm64-v8a + armeabi-v7a 双架构 so
│   ├── res/              # 16MB 资源
│   └── classes.dex       # 72MB 加固壳 dex
├── uniapp/               # ★ 业务前端代码（zhuli.zip 解出）
│   ├── index.html        # 应用入口
│   ├── manifest.json     # 资源清单（版本 3.12.20，718 个文件）
│   └── public/js/…       # 439 个业务 JS 模块
├── 源码/                  # jadx 反编译的 Java（仅壳代码，182 个文件）
└── resources/            # jadx 解码的资源 + 可读的 AndroidManifest.xml
```

## 四、业务功能模块（从 uniapp 页面提取）

- **门锁/门禁**：`doorLock`（开门、密码管理、钥匙管理、宿舍管理、签到统计、NFC 开门、开门历史）
- **预约用水**：`appointment`（预约、详情、消费中、等待）
- **支付充值**：`recharge`、`oneCardRecharge`、`payWay`、`paymentCode`、`purchasePackage`、支付宝/农行卡绑定
- **用户体系**：`account`、`info`、`changePassword`、学生/班级列表、监护人/亲情账户、提现
- **其他**：人脸采集（face）、消费码、报修（addRepair）、优惠券、客服、签到（checkIn）、云卡

## 五、后端接口域名

| 域名 | 用途（推测） |
|---|---|
| `zhuli.whxinna.com` | 主 API / 官网 |
| `zhuli-pay.whxinna.com` | 支付 |
| `im.whxinna.com` / `zhuli-im-chat-ui` | IM 聊天 |
| `mp.whxinna.com` / `pm.whxinna.com` | 小程序/管理 |
| `p4-zhuli / m5-zhuli.whxinna.com` | 静态资源/接口节点 |
| `api.weixin.qq.com` / `qr.alipay.com` | 微信/支付宝 |

接口路径示例：`/order`、`/order/details`、`/user/info`、`/appointment/*`、`/doorLock/*`、`/devices/choose`、`/user/withdrawal` 等。

## 六、集成的第三方 SDK（Java 层可见）

- **加固**：SecShell（乐固类壳）
- **厂商服务**：华为 HMS（推送/定位/地图）、Google play-services
- **广告 SDK（数量惊人）**：创坚 cj.mobile、Vlion、AdGain 等十余家 —— 说明壳 dex 里塞了大量广告 SDK，占用了 72MB
- **支付**：微信、支付宝
- **其他**：百度人脸 SDK（libbdface_sdk）、蓝牙水控（libcj_mobile_zf_base）

## 七、Android 权限清单（节选）

NFC、蓝牙（SCAN/CONNECT/ADVERTISE）、精确定位+后台定位、摄像头、通话（CALL_PHONE）、网络/WiFi 状态、前台服务（定位/数据同步）、媒体文件读取、查询全部应用（QUERY_ALL_PACKAGES）等。

## 八、如何进一步看"源码"

1. **uniapp JS**：`uniapp/public/js/` 下按页面模块命名（如 `doorLock.*.js`），格式化后可读。可用 `npx prettier` 美化，或用 Chrome DevTools 断点调试
2. **Java 业务层**：需脱壳。在真机运行 APP 后用 Frida dump 内存中的 dex（工具：FRIDA-DEXDump、blackdex、Youpk），再用 jadx 反编译 dump 出的 dex
3. **原生 so**：`lib/*.so` 中有水控/人脸等核心逻辑，可用 Ghidra/IDA 分析
