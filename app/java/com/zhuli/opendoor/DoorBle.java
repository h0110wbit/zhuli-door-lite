package com.zhuli.opendoor;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.Build;
import android.os.ParcelUuid;
import android.util.Log;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 住理 XN 门锁 BLE 开门协议（移植自开源实现 SEU-Door-Unlock 的 Crypto + BleUnlockManager）
 * 帧: [0x14][0x00][cmd][16B 密文][CRC8]
 * 流程: 0x74 凭证头 -> 0x75 凭证分包 -> 0x78 开锁 -> (0x76/0x77 密钥轮换)
 */
public class DoorBle {

    public interface Listener {
        void onProgress(String msg);
        void onResult(boolean ok, int code, String msg, String newKey);
        /** 0x78 响应里的流水号，用于开门记录上报（原版同样回传） */
        default void onSeq(int seq) {}
    }

    private static final String TAG = "DoorBle";
    private static final UUID SERVICE_UUID = UUID.fromString("0000ff12-0000-1000-8000-00805f9b34fb");
    private static final UUID WRITE_UUID = UUID.fromString("0000ff01-0000-1000-8000-00805f9b34fb");
    private static final UUID READ_UUID = UUID.fromString("0000ff02-0000-1000-8000-00805f9b34fb");
    private static final UUID CCCD_UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private static final int CMD_CERT_HEAD = 0x74;
    private static final int CMD_CERT_PACK = 0x75;
    private static final int CMD_RECHAIN_REQ = 0x76;
    private static final int CMD_PACK_READ = 0x77;
    private static final int CMD_UNLOCK = 0x78;

    private static final int RESP_CERT_HEAD = 116;
    private static final int RESP_CERT_PACK = 117;
    private static final int RESP_RECHAIN_KEY = 118;
    private static final int RESP_PACK_READ = 119;
    private static final int RESP_CHAIN_KEY = 120;
    /* 门锁对下发帧本身的拒绝：0xF0 数据 CRC 错、0xF1 未知命令（原版同样单列） */
    private static final int RESP_CRC_ERROR = 240;
    private static final int RESP_UNKNOWN_CMD = 241;

    private static final int ERR_SUCCESS = 0;
    private static final int ERR_USER_DELETED = 12;
    private static final int ERR_PROJECT_MISMATCH = 14;
    private static final int ERR_DOOR_ALREADY_OPEN = 23;
    private static final int ERR_EXPIRED = 24;
    private static final int ERR_OFFLINE_EXHAUSTED = 25;
    private static final int ERR_NEED_UPDATE_KEY = 27;

    private static final int[] FIXED_KEY = {
            0xAC, 0xAB, 0xBC, 0xDA, 0xAE, 0xBF, 0x14, 0x26,
            0x35, 0x42, 0x54, 0x65, 0x72, 0x87, 0x92, 0x01
    };

    private static final int[] CRC8_TABLE = {
            0, 94, 188, 226, 97, 63, 221, 131, 194, 156, 126, 32, 163, 253, 31, 65,
            157, 195, 33, 127, 252, 162, 64, 30, 95, 1, 227, 189, 62, 96, 130, 220,
            35, 125, 159, 193, 66, 28, 254, 160, 225, 191, 93, 3, 128, 222, 60, 98,
            190, 224, 2, 92, 223, 129, 99, 61, 124, 34, 192, 158, 29, 67, 161, 255,
            70, 24, 250, 164, 39, 121, 155, 197, 132, 218, 56, 102, 229, 187, 89, 7,
            219, 133, 103, 57, 186, 228, 6, 88, 25, 71, 165, 251, 120, 38, 196, 154,
            101, 59, 217, 135, 4, 90, 184, 230, 167, 249, 27, 69, 198, 152, 122, 36,
            248, 166, 68, 26, 153, 199, 37, 123, 58, 100, 134, 216, 91, 5, 231, 185,
            140, 210, 48, 110, 237, 179, 81, 15, 78, 16, 242, 172, 47, 113, 147, 205,
            17, 79, 173, 243, 112, 46, 204, 146, 211, 141, 111, 49, 178, 236, 14, 80,
            175, 241, 19, 77, 206, 144, 114, 44, 109, 51, 209, 143, 12, 82, 176, 238,
            50, 108, 142, 208, 83, 13, 239, 177, 240, 174, 76, 18, 145, 207, 45, 115,
            202, 148, 118, 40, 171, 245, 23, 73, 8, 86, 180, 234, 105, 55, 213, 139,
            87, 9, 235, 181, 54, 104, 138, 212, 149, 203, 41, 119, 244, 170, 72, 22,
            233, 183, 85, 11, 136, 214, 52, 106, 43, 117, 151, 201, 74, 20, 246, 168,
            116, 42, 200, 150, 21, 75, 169, 247, 182, 232, 10, 84, 215, 137, 107, 53
    };

    /* ---------- 工具 ---------- */
    static int crc8(byte[] d, int off, int len) {
        int r = 0;
        for (int i = off; i < off + len; i++) r = CRC8_TABLE[(r ^ (d[i] & 0xFF)) & 0xFF];
        return r;
    }
    static int crc8(byte[] d) { return crc8(d, 0, d.length); }

    static byte[] hexToBytes(String hex) {
        String h = hex.replace(" ", "").replace("\n", "");
        if (h.startsWith("0x")) h = h.substring(2);
        if (h.length() % 2 != 0) throw new IllegalArgumentException("hex 长度异常");
        byte[] out = new byte[h.length() / 2];
        for (int i = 0; i < out.length; i++)
            out[i] = (byte) Integer.parseInt(h.substring(i * 2, i * 2 + 2), 16);
        return out;
    }

    static String bytesToHex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02X", x));
        return sb.toString();
    }

    static byte[] le4(int v) {
        return new byte[]{(byte) (v & 0xFF), (byte) ((v >> 8) & 0xFF), (byte) ((v >> 16) & 0xFF), (byte) ((v >> 24) & 0xFF)};
    }

    static int readLe4(byte[] d, int off) {
        return (d[off] & 0xFF) | ((d[off + 1] & 0xFF) << 8) | ((d[off + 2] & 0xFF) << 16) | ((d[off + 3] & 0xFF) << 24);
    }

    /* ---------- 设备密钥派生（与 H5 一致） ---------- */
    static byte[] deriveDeviceKey(int deviceId) {
        byte[] le = le4(deviceId);
        int a = ((le[0] & 0xFF) << 24) | ((le[1] & 0xFF) << 16) | ((le[2] & 0xFF) << 8) | (le[3] & 0xFF);
        ByteBuffer buf = ByteBuffer.wrap(new byte[]{
                (byte) FIXED_KEY[0], (byte) FIXED_KEY[1], (byte) FIXED_KEY[2], (byte) FIXED_KEY[3],
                (byte) FIXED_KEY[4], (byte) FIXED_KEY[5], (byte) FIXED_KEY[6], (byte) FIXED_KEY[7],
                (byte) FIXED_KEY[8], (byte) FIXED_KEY[9], (byte) FIXED_KEY[10], (byte) FIXED_KEY[11],
                (byte) FIXED_KEY[12], (byte) FIXED_KEY[13], (byte) FIXED_KEY[14], (byte) FIXED_KEY[15]
        }).order(ByteOrder.LITTLE_ENDIAN);
        int[] n = new int[4];
        for (int i = 0; i < 4; i++) n[i] = buf.getInt();
        for (int i = 0; i < 4; i++) {
            int e = (int) ((2654435769L + 305419896L * i) & 0xFFFFFFFFL);
            long t1 = (a & e) & 0xFFFFFFFFL;
            long t2 = (a | e) & 0xFFFFFFFFL;
            long t3 = ((~a) ^ e) & 0xFFFFFFFFL;
            long t = ((t1 + i) + (t2 - 2L * i) - t3) & 0xFFFFFFFFL;
            n[i] = n[i] ^ (int) t;
        }
        ByteBuffer out = ByteBuffer.allocate(16).order(ByteOrder.BIG_ENDIAN);
        for (int v : n) out.putInt(v);
        return out.array();
    }

    /* ---------- RC4 ---------- */
    static byte[] rc4(byte[] data, byte[] key) {
        int[] s = new int[256];
        for (int i = 0; i < 256; i++) s[i] = i;
        int j = 0;
        for (int i = 0; i < 256; i++) {
            j = (j + s[i] + (key[i % key.length] & 0xFF)) % 256;
            int t = s[i]; s[i] = s[j]; s[j] = t;
        }
        byte[] out = new byte[data.length];
        int i = 0; j = 0;
        for (int k = 0; k < data.length; k++) {
            i = (i + 1) % 256;
            j = (j + s[i]) % 256;
            int t = s[i]; s[i] = s[j]; s[j] = t;
            out[k] = (byte) (data[k] ^ s[(s[i] + s[j]) % 256]);
        }
        return out;
    }

    /* ---------- 组包 ---------- */
    static byte[] buildPacket(int cmd, byte[] enc16, byte[] rawForCrc) {
        byte[] p = new byte[20];
        p[0] = 20; p[1] = 0; p[2] = (byte) cmd;
        System.arraycopy(enc16, 0, p, 3, Math.min(16, enc16.length));
        p[19] = (byte) crc8(rawForCrc);
        return p;
    }

    static byte[] buildCredentialHead(String chainKeyHex, int deviceId, int projectId) {
        byte[] chain = hexToBytes(chainKeyHex);
        byte[] pid = le4(projectId);
        int totalLen = chain.length + 4 + pid.length;
        byte[] all = new byte[pid.length + chain.length];
        System.arraycopy(pid, 0, all, 0, pid.length);
        System.arraycopy(chain, 0, all, pid.length, chain.length);
        byte[] header = new byte[16];
        header[0] = (byte) (totalLen & 0xFF);
        header[1] = (byte) ((totalLen >> 8) & 0xFF);
        header[2] = (byte) ((totalLen + 14) / 15);
        header[3] = (byte) crc8(all);
        return buildPacket(CMD_CERT_HEAD, rc4(header, deriveDeviceKey(deviceId)), header);
    }

    static List<byte[]> buildCredentialPacks(String chainKeyHex, int ran, int deviceId, int projectId) {
        byte[] chain = hexToBytes(chainKeyHex);
        byte[] pid = le4(projectId);
        byte[] ranB = le4(ran);
        byte[] payload = new byte[4 + 4 + chain.length];
        System.arraycopy(ranB, 0, payload, 0, 4);
        System.arraycopy(pid, 0, payload, 4, 4);
        System.arraycopy(chain, 0, payload, 8, chain.length);

        byte[] key = deriveDeviceKey(deviceId);
        List<byte[]> out = new ArrayList<>();
        int chunk = 15;
        for (int i = 0; i < payload.length; i += chunk) {
            int end = Math.min(i + chunk, payload.length);
            byte[] pack = new byte[16];
            pack[0] = (byte) (i / chunk);
            System.arraycopy(payload, i, pack, 1, end - i);
            out.add(buildPacket(CMD_CERT_PACK, rc4(pack, key), pack));
        }
        return out;
    }

    static byte[] buildUnlock(int deviceId) {
        byte[] data = new byte[16];
        return buildPacket(CMD_UNLOCK, rc4(data, deriveDeviceKey(deviceId)), data);
    }

    static byte[] buildRechain(int credentialId, int deviceId) {
        byte[] data = new byte[16];
        byte[] c = le4(credentialId);
        System.arraycopy(c, 0, data, 0, 4);
        return buildPacket(CMD_RECHAIN_REQ, rc4(data, deriveDeviceKey(deviceId)), data);
    }

    static byte[] buildPackRead(int idx, int deviceId) {
        byte[] data = new byte[16];
        data[0] = (byte) idx;
        return buildPacket(CMD_PACK_READ, rc4(data, deriveDeviceKey(deviceId)), data);
    }

    /* ---------- 响应解析 ---------- */
    static class Parsed {
        boolean ok;            // 数据有效
        int cmd;
        int code = -1;
        int seq;
        boolean success;       // 业务成功
        boolean doorOpen;
        boolean needUpdateKey;
        int ran;
        int packCount;
        int totalLen;
        int crcVal;
        int packIndex;
        String dataHex = "";
        String error;
    }

    static Parsed parse(byte[] raw, int deviceId) {
        Parsed r = new Parsed();
        if (raw == null || raw.length < 20) { r.error = "响应长度错误"; return r; }
        r.cmd = raw[2] & 0xFF;
        byte[] payload = new byte[16];
        System.arraycopy(raw, 3, payload, 0, 16);
        int expectCrc = raw[19] & 0xFF;
        byte[] dec = rc4(payload, deriveDeviceKey(deviceId));
        /* 先看门锁是否直接拒绝了这一帧（0xF0 / 0xF1），此时内容不参与校验 */
        if (r.cmd == RESP_CRC_ERROR) {
            r.ok = true; r.code = 1; r.error = "门锁回报：数据 CRC 错误";
            return r;
        }
        if (r.cmd == RESP_UNKNOWN_CMD) {
            r.ok = true; r.code = 255; r.error = "门锁回报：未知命令";
            return r;
        }
        int actual = crc8(dec);
        if (actual != expectCrc) { r.error = "CRC校验失败(" + actual + "/" + expectCrc + ")"; return r; }
        r.ok = true;
        switch (r.cmd) {
            case RESP_CERT_HEAD:
                r.code = dec[0] & 0xFF;
                r.ran = readLe4(dec, 4);
                r.success = r.code == ERR_SUCCESS;
                break;
            case RESP_CERT_PACK:
                r.success = true;
                break;
            case RESP_RECHAIN_KEY:
                r.code = dec[0] & 0xFF;
                r.packCount = dec[1] & 0xFF;
                r.totalLen = (dec[2] & 0xFF) | ((dec[3] & 0xFF) << 8);
                r.crcVal = dec[4] & 0xFF;
                r.success = r.code == ERR_SUCCESS || r.code == ERR_DOOR_ALREADY_OPEN;
                break;
            case RESP_PACK_READ:
                r.packIndex = dec[0] & 0xFF;
                byte[] seg = new byte[15];
                System.arraycopy(dec, 1, seg, 0, 15);
                r.dataHex = bytesToHex(seg);
                r.success = true;
                break;
            case RESP_CHAIN_KEY:
                r.code = dec[0] & 0xFF;
                r.seq = dec[4] & 0xFF;
                r.doorOpen = r.code == ERR_DOOR_ALREADY_OPEN;
                r.success = r.code == ERR_SUCCESS || r.doorOpen;
                r.needUpdateKey = r.code == ERR_NEED_UPDATE_KEY;
                break;
            default:
                r.code = dec[0] & 0xFF;
                r.success = false;
                r.error = "未知命令 0x" + Integer.toHexString(r.cmd);
        }
        return r;
    }

    /** 蓝牙错误码表（与原版 hooks 里 BLE 的码表一致，注意与 NFC 的 0~15 编号不同） */
    public static String codeText(int code) {
        switch (code) {
            case 0: return "成功";
            case 1: return "数据CRC校验错误";
            case 2: return "随机数错误，请重新握手";
            case 3: return "设备已被占用";
            case 4: return "保存消费数据到Flash失败";
            case 5: return "没有历史账单";
            case 6: return "无流量，已关阀";
            case 7: return "没有设置密钥";
            case 12: return "用户已删除";
            case 13: return "随机数校验失败";
            case 14: return "项目ID不一致";
            case 16: return "生成随机密钥失败";
            case 17: return "用户凭证保存失败";
            case 18: return "开锁交换密钥失败";
            case 19: return "解密随机密钥失败";
            case 20: return "未找到用户信息";
            case 21: return "钥匙类型不匹配";
            case 22: return "管理员随机数不匹配";
            case 23: return "门锁状态已打开";
            case 24: return "已过有效期";
            case 25: return "离线次数已用完";
            case 26: return "用户凭证更新失败";
            case 27: return "需要更新开锁密钥";
            case 255: return "未知命令";
            default: return "错误码 " + code;
        }
    }

    /* ---------- 在线开门：发送服务器生成的指令包，收集门锁响应 ---------- */
    public static void sendPackets(final Context ctx, final int deviceId, final String mac,
                                   final String packetsCsv, final Listener l) {
        new Thread(() -> {
            GattSession s = new GattSession(ctx, l);
            try {
                BluetoothManager bm = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
                BluetoothAdapter adapter = bm == null ? null : bm.getAdapter();
                if (adapter == null || !adapter.isEnabled()) {
                    l.onResult(false, -1, "蓝牙未开启", null);
                    return;
                }
                l.onProgress("连接门锁…");
                String addr = (mac != null && mac.length() > 0) ? mac : s.scan(adapter, "XN-" + deviceId);
                if (addr == null) { l.onResult(false, -1, "未发现门锁设备", null); return; }
                if (!s.connect(ctx, addr)) { l.onResult(false, -1, "连接门锁失败", null); return; }
                s.lastDeviceId = deviceId;

                String[] packs = packetsCsv.split(",");
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < packs.length; i++) {
                    String hex = packs[i].trim();
                    if (hex.isEmpty()) continue;
                    l.onProgress("在线指令 " + (i + 1) + "/" + packs.length + "…");
                    byte[] resp = s.exchangeRaw(hexToBytes(hex));
                    if (resp == null) { l.onResult(false, -1, "指令 " + (i + 1) + " 无响应", null); return; }
                    if (sb.length() > 0) sb.append(",");
                    sb.append(bytesToHex(resp));
                }
                l.onResult(true, 0, sb.toString(), null);
            } catch (Exception e) {
                l.onResult(false, -1, String.valueOf(e.getMessage()), null);
            } finally {
                s.close();
            }
        }, "door-ble-online").start();
    }

    /* ---------- 主流程 ---------- */
    public static void unlock(final Context ctx, final int deviceId, final int projectId,
                              final int credentialId, final String chainKeyHex, final String mac,
                              final Listener l) {
        new Thread(() -> {
            GattSession s = new GattSession(ctx, l);
            try {
                if (chainKeyHex == null || chainKeyHex.length() < 8) {
                    l.onResult(false, -1, "缺少开门凭证(chainKey)，请重新登录或刷新凭证", null);
                    return;
                }
                BluetoothManager bm = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
                BluetoothAdapter adapter = bm == null ? null : bm.getAdapter();
                if (adapter == null || !adapter.isEnabled()) {
                    l.onResult(false, -1, "蓝牙未开启", null);
                    return;
                }
                l.onProgress("准备连接门锁…");
                String addr = (mac != null && mac.length() > 0) ? mac : s.scan(adapter, "XN-" + deviceId);
                if (addr == null) {
                    l.onResult(false, -1, "未发现门锁设备 XN-" + deviceId + "，请靠近门锁重试", null);
                    return;
                }
                if (!s.connect(ctx, addr)) {
                    l.onResult(false, -1, "连接门锁失败，请靠近重试", null);
                    return;
                }
                s.lastDeviceId = deviceId;

                l.onProgress("发送凭证…");
                Parsed head = s.exchange(buildCredentialHead(chainKeyHex, deviceId, projectId));
                if (head == null) { l.onResult(false, -1, "门锁无响应(0x74)", null); return; }
                if (!head.ok) { l.onResult(false, -1, "凭证头异常: " + head.error, null); return; }
                if (!head.success) {
                    l.onResult(false, head.code, "凭证被拒绝: " + codeText(head.code), null);
                    return;
                }

                l.onProgress("传输凭证…");
                List<byte[]> packs = buildCredentialPacks(chainKeyHex, head.ran, deviceId, projectId);
                for (int i = 0; i < packs.size(); i++) {
                    Parsed p = s.exchange(packs.get(i));
                    if (p == null) { l.onResult(false, -1, "分包" + (i + 1) + "无响应", null); return; }
                    if (!p.ok || !p.success) {
                        l.onResult(false, p.code, "分包" + (i + 1) + "失败: " + codeText(p.code), null);
                        return;
                    }
                }

                l.onProgress("开锁中…");
                Parsed u = s.exchange(buildUnlock(deviceId));
                if (u == null) { l.onResult(false, -1, "开锁命令无响应", null); return; }
                if (u.ok) l.onSeq(u.seq);

                if (u.success) {
                    l.onResult(true, u.code, u.doorOpen ? "门已打开" : "开门成功", null);
                    return;
                }
                if (u.needUpdateKey) {
                    // 门已开，顺带轮换密钥
                    String newKey = s.rechain(credentialId, deviceId);
                    l.onResult(true, u.code, "开门成功", newKey);
                    return;
                }
                if (u.code == ERR_EXPIRED || u.code == ERR_OFFLINE_EXHAUSTED) {
                    l.onResult(false, u.code, codeText(u.code), null);
                    return;
                }
                l.onResult(false, u.code, "开锁失败: " + (u.error != null ? u.error : codeText(u.code)), null);
            } catch (Exception e) {
                Log.e(TAG, "unlock error", e);
                l.onResult(false, -1, String.valueOf(e.getMessage()), null);
            } finally {
                s.close();
            }
        }, "door-ble-unlock").start();
    }

    /* ---------- GATT 会话 ---------- */
    static class GattSession {
        private final Context ctx;
        private final Listener l;
        private BluetoothGatt gatt;
        private BluetoothGattCharacteristic writeChar;
        private final ArrayBlockingQueue<byte[]> responses = new ArrayBlockingQueue<>(8);
        private final CountDownLatch servicesLatch = new CountDownLatch(1);
        private final AtomicBoolean connected = new AtomicBoolean(false);

        GattSession(Context ctx, Listener l) { this.ctx = ctx; this.l = l; }

        @SuppressLint("MissingPermission")
        String scan(BluetoothAdapter adapter, final String targetName) {
            BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
            if (scanner == null) return null;
            final CountDownLatch found = new CountDownLatch(1);
            final String[] addr = new String[1];
            ScanCallback cb = new ScanCallback() {
                @Override public void onScanResult(int type, ScanResult result) {
                    String name = null;
                    try {
                        name = result.getDevice().getName();
                        if (name == null && result.getScanRecord() != null) name = result.getScanRecord().getDeviceName();
                    } catch (SecurityException ignored) {}
                    if (name != null && name.equals(targetName)) {
                        addr[0] = result.getDevice().getAddress();
                        found.countDown();
                    }
                }
            };
            try {
                ScanSettings st = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
                scanner.startScan(new ArrayList<android.bluetooth.le.ScanFilter>(), st, cb);
                found.await(15, TimeUnit.SECONDS);
            } catch (Exception e) {
                Log.w(TAG, "scan fail: " + e);
            } finally {
                try { scanner.stopScan(cb); } catch (Exception ignored) {}
            }
            return addr[0];
        }

        @SuppressLint("MissingPermission")
        boolean connect(Context context, String address) {
            try {
                BluetoothManager bm = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
                BluetoothAdapter adapter = bm.getAdapter();
                BluetoothDevice dev = adapter.getRemoteDevice(address);
                gatt = dev.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE);
                if (!servicesLatch.await(8, TimeUnit.SECONDS)) return false;
                BluetoothGattService svc = gatt.getService(SERVICE_UUID);
                if (svc == null) return false;
                writeChar = svc.getCharacteristic(WRITE_UUID);
                BluetoothGattCharacteristic readChar = svc.getCharacteristic(READ_UUID);
                if (writeChar == null || readChar == null) return false;
                gatt.setCharacteristicNotification(readChar, true);
                BluetoothGattDescriptor cccd = readChar.getDescriptor(CCCD_UUID);
                if (cccd != null) {
                    cccd.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                    gatt.writeDescriptor(cccd);
                    Thread.sleep(600);
                }
                return true;
            } catch (Exception e) {
                Log.w(TAG, "connect fail: " + e);
                return false;
            }
        }

        @SuppressLint("MissingPermission")
        Parsed exchange(byte[] packet) {
            try {
                responses.clear();
                writeChar.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                writeChar.setValue(packet);
                if (!gatt.writeCharacteristic(writeChar)) return null;
                byte[] resp = responses.poll(3, TimeUnit.SECONDS);
                if (resp == null) return null;
                return parse(resp, lastDeviceId);
            } catch (Exception e) {
                Log.w(TAG, "exchange fail: " + e);
                return null;
            }
        }

        int lastDeviceId = 0;

        @SuppressLint("MissingPermission")
        byte[] exchangeRaw(byte[] packet) {
            try {
                responses.clear();
                writeChar.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                writeChar.setValue(packet);
                if (!gatt.writeCharacteristic(writeChar)) return null;
                return responses.poll(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                Log.w(TAG, "exchangeRaw fail: " + e);
                return null;
            }
        }

        /** 密钥轮换：0x76 请求 → 0x77 逐包读取 → 拼装校验 */
        String rechain(int credentialId, int deviceId) {
            lastDeviceId = deviceId;
            try {
                Parsed r = exchange(buildRechain(credentialId, deviceId));
                if (r == null || !r.ok || !r.success) return null;
                int count = r.packCount, total = r.totalLen, crc = r.crcVal;
                if (count <= 0 || count > 8 || total <= 0) return null;
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < count; i++) {
                    Parsed p = exchange(buildPackRead(i, deviceId));
                    if (p == null || !p.ok) return null;
                    sb.append(p.dataHex);
                }
                byte[] all = hexToBytes(sb.toString());
                if (all.length < total) return null;
                byte[] key = new byte[total];
                System.arraycopy(all, 0, key, 0, total);
                if (crc8(key) != crc) return null;
                return bytesToHex(key);
            } catch (Exception e) {
                return null;
            }
        }

        @SuppressLint("MissingPermission")
        void close() {
            try { if (gatt != null) { gatt.close(); } } catch (Exception ignored) {}
            gatt = null;
        }

        private final BluetoothGattCallback callback = new BluetoothGattCallback() {
            @SuppressLint("MissingPermission")
            @Override public void onConnectionStateChange(BluetoothGatt g, int status, int newState) {
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    connected.set(true);
                    try { g.discoverServices(); } catch (Exception ignored) {}
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    servicesLatch.countDown();
                }
            }
            @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
                servicesLatch.countDown();
            }
            @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
                byte[] v = c.getValue();
                if (v != null && v.length >= 20) responses.offer(v.clone());
            }
            @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {
                if (value != null && value.length >= 20) responses.offer(value.clone());
            }
        };
    }
}
