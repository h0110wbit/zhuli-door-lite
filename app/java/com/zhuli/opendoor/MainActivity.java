package com.zhuli.opendoor;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.util.Log;
import android.os.Vibrator;
import android.view.ViewGroup;
import java.net.HttpURLConnection;
import java.net.URL;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

/**
 * 住理·开门 独立版
 * WebView 容器 + NFC 透传桥 + BLE 门锁桥（协议组包在 JS，原生只做传输）
 */
public class MainActivity extends Activity {

    private WebView webView;
    private NfcAdapter nfcAdapter;
    private volatile Tag pendingTag;
    /** 标签发现时间（elapsedRealtime），用于判断标签是否已离开 */
    private volatile long pendingTagAt = 0;
    private static final long TAG_TTL_MS = 8000;   // 标签 8 秒内有效，兼顾“先贴卡再按按钮”

    private BluetoothAdapter btAdapter;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#f4f6fa"));
        getWindow().setNavigationBarColor(Color.parseColor("#f4f6fa"));

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        // file:// 页面需要跨域许可才能 fetch https 接口（API 16+）
        try {
            s.getClass().getMethod("setAllowUniversalAccessFromFileURLs", boolean.class)
                .invoke(s, true);
        } catch (Exception ignored) {}
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new NativeBridge(), "ZlNative");
        webView.loadUrl("file:///android_asset/www/index.html");
        setContentView(webView);

        nfcAdapter = NfcAdapter.getDefaultAdapter(this);
        BluetoothManager bm = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
        btAdapter = bm == null ? null : bm.getAdapter();
        requestBlePermissions();
        handleNfcIntent(getIntent());
    }

    private void requestBlePermissions() {
        String[] perms;
        if (Build.VERSION.SDK_INT >= 31) {
            perms = new String[]{Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT};
        } else {
            perms = new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
        }
        for (String p : perms) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(perms, 100);
                return;
            }
        }
    }

    private void js(String jsExpr) {
        runOnUiThread(() -> webView.evaluateJavascript(jsExpr, null));
    }

    /* ==================== NFC ==================== */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleNfcIntent(intent);
    }

    private void handleNfcIntent(Intent intent) {
        if (intent != null && NfcAdapter.ACTION_TAG_DISCOVERED.equals(intent.getAction())) {
            Tag tag = intent.getParcelableExtra(NfcAdapter.EXTRA_TAG);
            /* 只认门锁标签（UID 以 ASCII "XN-" 开头），校园卡/公交卡不参与开门 */
            if (tag != null && DoorNfc.deviceIdFromUid(tag.getId()) != null) {
                pendingTag = tag;
                pendingTagAt = SystemClock.elapsedRealtime();
            }
        }
    }

    /* NFC 读卡回调（ReaderMode）：界面在前台时任何 NfcA 标签都会回调到这里。
       实测前台 Intent 分发在部分机型收不到标签，ReaderMode 更可靠。
       注意：必须按 UID 过滤，否则任何一张 NFC 卡都会被当成门锁标签。 */
    private final NfcAdapter.ReaderCallback nfcReaderCallback = new NfcAdapter.ReaderCallback() {
        @Override
        public void onTagDiscovered(Tag tag) {
            byte[] uid = tag.getId();
            if (DoorNfc.deviceIdFromUid(uid) == null) {
                Log.d("NFC", "ignore non-lock tag: " + bytesToHex(uid));
                return;
            }
            pendingTag = tag;
            pendingTagAt = SystemClock.elapsedRealtime();
            Log.d("NFC", "lock tag discovered: " + bytesToHex(uid));
            vibrate(40);
        }
    };

    private void enableNfcReader() {
        if (nfcAdapter == null) return;
        try {
            if (!nfcAdapter.isEnabled()) return;
            android.os.Bundle opts = new android.os.Bundle();
            opts.putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 250);
            nfcAdapter.enableReaderMode(this, nfcReaderCallback,
                    NfcAdapter.FLAG_READER_NFC_A |
                    NfcAdapter.FLAG_READER_NFC_B |
                    NfcAdapter.FLAG_READER_NFC_F |
                    NfcAdapter.FLAG_READER_NFC_V |
                    NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK,
                    opts);
        } catch (Exception e) {
            Log.w("NFC", "enableReaderMode failed", e);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        enableNfcReader();
        if (webView != null) {
            webView.onResume();
            /* 用户可能刚在系统设置里开关蓝牙/NFC，回来时让 H5 重新计算能力状态 */
            js("window.__appResume && window.__appResume()");
        }
    }

    /* 系统返回键 / 返回手势：优先回退 WebView 内的页面历史，首页则退到后台而不是关闭 App */
    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){var h=(location.hash||'#/home').replace('#/','').split('?')[0];" +
                "return (h==='home'||h==='')?'home':'inner';})()",
                value -> {
                    boolean atHome = value != null && value.contains("home");
                    if (!atHome && webView.canGoBack()) {
                        webView.goBack();
                    } else if (!atHome) {
                        js("window.history.back && window.history.back()");
                    } else {
                        moveTaskToBack(true);
                    }
                });
            return;
        }
        moveTaskToBack(true);
    }

    @Override
    protected void onPause() {
        if (nfcAdapter != null) {
            try { nfcAdapter.disableReaderMode(this); } catch (Exception ignored) {}
        }
        if (webView != null) webView.onPause();
        super.onPause();
    }

    private void vibrate(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
        } else {
            v.vibrate(ms);   // API 24/25 没有 VibrationEffect，直接走老的 vibrate(long)
        }
    }

    private static String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private static byte[] hexToBytes(String hex) {
        int len = hex.length();
        byte[] out = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            out[i / 2] = (byte) ((Character.digit(hex.charAt(i), 16) << 4)
                    + Character.digit(hex.charAt(i + 1), 16));
        }
        return out;
    }

    /* ==================== JS 桥 ==================== */
    public class NativeBridge {

        @JavascriptInterface
        public String appVersion() {
            /* 版本号唯一来源是 AndroidManifest，避免 Java 里再写一份字符串 */
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }

        /* ---- 原生 HTTP（绕开 WebView 网络限制） ---- */
        @JavascriptInterface
        public void httpRequest(String url, String method, String headersJson,
                                String body, final String cbId) {
            new Thread(() -> {
                int status = 0; String respBody = ""; String error = "";
                try {
                    HttpURLConnection conn = (HttpURLConnection) (new URL(url)).openConnection();
                    conn.setRequestMethod(method);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(20000);
                    try {
                        org.json.JSONObject hs = new org.json.JSONObject(headersJson);
                        java.util.Iterator<String> it = hs.keys();
                        while (it.hasNext()) {
                            String k = it.next();
                            conn.setRequestProperty(k, hs.getString(k));
                        }
                    } catch (Exception ignored) {}
                    if (body != null && body.length() > 0 && !"GET".equals(method)) {
                        conn.setDoOutput(true);
                        java.io.OutputStream os = conn.getOutputStream();
                        os.write(body.getBytes("UTF-8"));
                        os.close();
                    }
                    status = conn.getResponseCode();
                    java.io.InputStream is = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                    if (is != null) {
                        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                        is.close();
                        respBody = bo.toString("UTF-8");
                    }
                } catch (Exception e) {
                    error = String.valueOf(e.getMessage());
                }
                String payload;
                try {
                    payload = new org.json.JSONObject()
                        .put("status", status)
                        .put("body", respBody)
                        .put("error", error)
                        .put("cb", cbId)
                        .toString();
                } catch (Exception e) { payload = "{\"status\":0,\"error\":\"encode\",\"cb\":\"" + cbId + "\"}"; }
                String p = payload;
                js("window.__nativeHttpCb && window.__nativeHttpCb(" + p + ")");
            }).start();
        }

        /* ---- NFC ---- */
        @JavascriptInterface
        public boolean nfcSupported() { return nfcAdapter != null; }

        @JavascriptInterface
        public boolean nfcEnabled() { return nfcAdapter != null && nfcAdapter.isEnabled(); }

        @JavascriptInterface
        public boolean nfcTagPresent() {
            return pendingTag != null && (SystemClock.elapsedRealtime() - pendingTagAt) < TAG_TTL_MS;
        }

        /** 是否安装支付宝客户端 */
        @JavascriptInterface
        public boolean alipayInstalled() {
            try {
                getPackageManager().getPackageInfo("com.eg.android.AlipayGphone", 0);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** 支付宝授权：调起支付宝客户端拿 auth_code（阻塞调用，需后台线程） */
        @JavascriptInterface
        public void alipayAuth(final String authInfo, final String cbId) {
            new Thread(() -> {
                org.json.JSONObject o = new org.json.JSONObject();
                try {
                    com.alipay.sdk.app.AuthTask task = new com.alipay.sdk.app.AuthTask(MainActivity.this);
                    java.util.Map<String, String> map = task.authV2(authInfo, true);
                    String status = map == null ? "" : map.get("resultStatus");
                    String memo = map == null ? "" : map.get("memo");
                    String result = map == null ? "" : map.get("result");
                    String code = "";
                    if (result != null) {
                        for (String pair : result.split("&")) {
                            int i = pair.indexOf('=');
                            if (i > 0 && "auth_code".equals(pair.substring(0, i))) {
                                code = java.net.URLDecoder.decode(pair.substring(i + 1), "UTF-8");
                                break;
                            }
                        }
                    }
                    o.put("status", status == null ? "" : status);
                    o.put("memo", memo == null ? "" : memo);
                    o.put("code", code);
                    o.put("raw", result == null ? "" : result);
                } catch (Throwable t) {
                    try { o.put("error", String.valueOf(t.getMessage())); } catch (Exception ignored) {}
                }
                js("window.__alipayCb && window.__alipayCb(" + o + ")");
            }, "alipay-auth").start();
        }

        /** 最近一次 NFC 标签信息（诊断用）：UID / techList / ATQA / SAK / UID内嵌设备ID */
        @JavascriptInterface
        public String nfcLastTag() { return DoorNfc.tagInfo(pendingTag); }

        /** NFC 开门：NfcA 裸帧 0xB1 指令（本地构造，返回 JSON 结果） */
        @JavascriptInterface
        public String nfcOpen(String deviceId, String projectId, String chainKeyHex) {
            Tag tag = pendingTag;
            if (tag == null) {
                return "{\"ok\":false,\"msg\":\"未检测到 NFC 标签，请把手机背面贴紧门锁感应区\"}";
            }
            int devId, pid;
            try {
                devId = Integer.parseInt(deviceId.trim());
                pid = Integer.parseInt((projectId == null || projectId.trim().isEmpty()) ? "0" : projectId.trim());
            } catch (Exception e) {
                return "{\"ok\":false,\"msg\":\"参数错误\"}";
            }
            return DoorNfc.open(tag, devId, pid, chainKeyHex);
        }

        @JavascriptInterface
        public void clearNfcTag() { pendingTag = null; pendingTagAt = 0; }

        /* ---- BLE ---- */
        @JavascriptInterface
        public boolean bleSupported() {
            return btAdapter != null && getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE);
        }

        @JavascriptInterface
        public boolean bleEnabled() {
            return btAdapter != null && btAdapter.isEnabled();
        }

        /** 在线开门：发送服务器下发的指令包，回传门锁响应（逗号分隔 hex） */
        @JavascriptInterface
        public void bleSendPackets(String deviceId, String mac, String packetsCsv) {
            final int devId;
            try { devId = Integer.parseInt(deviceId.trim()); }
            catch (Exception e) {
                js("window.__blePacketsCb && window.__blePacketsCb({ok:false,msg:'参数错误'})");
                return;
            }
            DoorBle.sendPackets(MainActivity.this, devId, mac, packetsCsv, new DoorBle.Listener() {
                @Override public void onProgress(String msg) {
                    js("window.__bleProgress && window.__bleProgress(" + org.json.JSONObject.quote(msg) + ")");
                }
                @Override public void onResult(boolean ok, int code, String msg, String newKey) {
                    try {
                        org.json.JSONObject o = new org.json.JSONObject();
                        o.put("ok", ok);
                        o.put("msg", msg == null ? "" : msg);
                        js("window.__blePacketsCb && window.__blePacketsCb(" + o + ")");
                    } catch (Exception ignored) {}
                }
            });
        }

        /** 原生一键开门：deviceId/projectId/credentialId/chainKey/mac 全部由服务端数据给出 */
        @JavascriptInterface
        public void bleUnlock(String deviceId, String projectId, String credentialId,
                              String chainKeyHex, String mac) {
            final int devId, pid, cid;
            try {
                devId = Integer.parseInt(deviceId.trim());
                pid = Integer.parseInt((projectId == null || projectId.trim().isEmpty()) ? "0" : projectId.trim());
                cid = Integer.parseInt((credentialId == null || credentialId.trim().isEmpty()) ? "0" : credentialId.trim());
            } catch (Exception e) {
                js("window.__bleUnlockCb && window.__bleUnlockCb({ok:false,code:-1,msg:'参数错误'})");
                return;
            }
            final int[] seq = {0};
            DoorBle.unlock(MainActivity.this, devId, pid, cid, chainKeyHex, mac, new DoorBle.Listener() {
                @Override public void onProgress(String msg) {
                    js("window.__bleProgress && window.__bleProgress(" + org.json.JSONObject.quote(msg) + ")");
                }
                @Override public void onSeq(int s) { seq[0] = s; }
                @Override public void onResult(boolean ok, int code, String msg, String newKey) {
                    try {
                        org.json.JSONObject o = new org.json.JSONObject();
                        o.put("ok", ok);
                        o.put("code", code);
                        o.put("msg", msg == null ? "" : msg);
                        if (seq[0] > 0) o.put("seq", seq[0]);
                        if (newKey != null) o.put("newKey", newKey);
                        js("window.__bleUnlockCb && window.__bleUnlockCb(" + o + ")");
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) { MainActivity.this.vibrate(ms); }

    }
}
