package com.zhuli.opendoor;

import android.nfc.Tag;
import android.nfc.tech.NfcA;
import android.util.Log;

import org.json.JSONObject;

/**
 * XN 门锁 NFC 开门（移植自开源实现 SEU-Door-Unlock 的 NfcDoorLockManager + Crypto.NFC 部分）
 *
 * 关键结论（实测）：门锁感应区是 ISO14443-A Type 2 标签（ATQA=4400 / SAK=0），
 * 不支持 ISO/IEC 14443-4，因此 **没有 IsoDep**，必须走 NfcA 裸帧直传。
 *
 * 帧格式: [0xB1][0x0D][密文长度][RC4(projectId LE4 + chainKey)][CRC8]
 *   - RC4 密钥 = deriveDeviceKey(deviceId)
 *   - CRC8 输入 = [0x0D, 密文长度, ...明文]（对明文计算）
 */
public class DoorNfc {

    private static final String TAG = "DoorNfc";

    private static final int CMD_HEADER = 0xB1;
    private static final int SUB_OPEN = 0x0D;
    private static final int RESP_CRC_ERROR = 0xF0;
    private static final int RESP_UNKNOWN = 0xF1;

    private static final String[] MSG = {
            "成功", "设备已被占用", "数据CRC校验错误", "生成随机密钥失败",
            "用户凭证保存失败", "开锁交换密钥失败", "解密随机密钥失败", "未找到用户信息",
            "钥匙类型不匹配", "管理员随机数不匹配", "门锁状态已打开", "已过有效期",
            "离线次数已用完", "用户凭证更新失败", "用户已删除", "项目ID不一致"
    };

    private static String codeText(int code) {
        if (code >= 0 && code < MSG.length) return MSG[code];
        return "未知错误(" + code + ")";
    }

    /** 构造 0xB1 开锁帧 */
    static byte[] buildCommand(int deviceId, int projectId, String chainKeyHex) {
        byte[] chain = DoorBle.hexToBytes(chainKeyHex);
        byte[] pid = DoorBle.le4(projectId);
        byte[] plain = new byte[4 + chain.length];
        System.arraycopy(pid, 0, plain, 0, 4);
        System.arraycopy(chain, 0, plain, 4, chain.length);

        byte[] cipher = DoorBle.rc4(plain, DoorBle.deriveDeviceKey(deviceId));
        byte[] packet = new byte[3 + cipher.length + 1];
        packet[0] = (byte) CMD_HEADER;
        packet[1] = (byte) SUB_OPEN;
        packet[2] = (byte) cipher.length;
        System.arraycopy(cipher, 0, packet, 3, cipher.length);

        byte[] crcInput = new byte[2 + plain.length];
        crcInput[0] = packet[1];
        crcInput[1] = packet[2];
        System.arraycopy(plain, 0, crcInput, 2, plain.length);
        packet[packet.length - 1] = (byte) DoorBle.crc8(crcInput, 0, crcInput.length);
        return packet;
    }

    /** 解析 0xB1 响应，返回 JSON 字符串 */
    static String parseResponse(byte[] raw, int deviceId) {
        try {
            if (raw == null || raw.length < 4) return err("响应为空或过短");
            int start = -1;
            for (int i = 0; i <= raw.length - 4; i++) {
                if ((raw[i] & 0xFF) == CMD_HEADER) { start = i; break; }
            }
            if (start < 0) return err("响应不是 0xB1 帧（" + DoorBle.bytesToHex(raw).substring(0, Math.min(16, raw.length * 2)) + "）");

            int off = start;
            int subCmd = raw[off + 1] & 0xFF;
            if (subCmd == RESP_CRC_ERROR) return err("门锁回报：数据 CRC 错误");
            if (subCmd == RESP_UNKNOWN) return err("门锁回报：未知命令");

            int cipherLen = raw[off + 2] & 0xFF;
            if (raw.length < off + 3 + cipherLen + 1) return err("响应长度不足");
            byte[] cipher = new byte[cipherLen];
            System.arraycopy(raw, off + 3, cipher, 0, cipherLen);
            int expectCrc = raw[off + 3 + cipherLen] & 0xFF;
            byte[] dec = DoorBle.rc4(cipher, DoorBle.deriveDeviceKey(deviceId));

            byte[] crcInput = new byte[2 + dec.length];
            crcInput[0] = raw[off + 1];
            crcInput[1] = raw[off + 2];
            System.arraycopy(dec, 0, crcInput, 2, dec.length);
            int actual = DoorBle.crc8(crcInput, 0, crcInput.length);
            if (actual != expectCrc) return err("CRC 校验失败(" + actual + "/" + expectCrc + ")");

            int code = dec[0] & 0xFF;
            boolean ok = code == 0 || code == 10;
            JSONObject o = new JSONObject();
            o.put("ok", ok);
            o.put("code", code);
            o.put("msg", codeText(code));
            if (ok && dec.length >= 36) {
                byte[] key = new byte[32];
                System.arraycopy(dec, 4, key, 0, 32);
                o.put("newKey", DoorBle.bytesToHex(key));
            }
            if (ok && dec.length >= 40) {
                o.put("seq", (dec[36] & 0xFF) | ((dec[37] & 0xFF) << 8) | ((dec[38] & 0xFF) << 16) | ((dec[39] & 0xFF) << 24));
            }
            return o.toString();
        } catch (Exception e) {
            Log.w(TAG, "parse fail", e);
            return err("解析异常: " + e.getMessage());
        }
    }

    /** 从门锁标签 UID 反推 deviceId（UID 前 3 字节为 ASCII "XN-"，后 4 字节 LE 右移 8 位） */
    public static Integer deviceIdFromUid(byte[] uid) {
        if (uid == null || uid.length < 7) return null;
        if ((uid[0] & 0xFF) != 'X' || (uid[1] & 0xFF) != 'N' || (uid[2] & 0xFF) != '-') return null;
        int raw = (uid[3] & 0xFF) | ((uid[4] & 0xFF) << 8) | ((uid[5] & 0xFF) << 16) | ((uid[6] & 0xFF) << 24);
        int id = raw >>> 8;
        return id > 0 ? id : null;
    }

    /** 标签概要信息（用于诊断） */
    public static String tagInfo(Tag tag) {
        try {
            JSONObject o = new JSONObject();
            o.put("present", tag != null);
            if (tag == null) return o.toString();
            byte[] uid = tag.getId();
            o.put("uid", DoorBle.bytesToHex(uid));
            StringBuilder sb = new StringBuilder();
            for (String t : tag.getTechList()) {
                if (sb.length() > 0) sb.append(',');
                sb.append(t.substring(t.lastIndexOf('.') + 1));
            }
            o.put("techs", sb.toString());
            Integer uidId = deviceIdFromUid(uid);
            o.put("uidDeviceId", uidId == null ? 0 : uidId);
            NfcA a = NfcA.get(tag);
            if (a != null) {
                o.put("atqa", DoorBle.bytesToHex(a.getAtqa()));
                o.put("sak", String.format("%02X", a.getSak()));
            }
            return o.toString();
        } catch (Exception e) {
            return "{\"present\":false}";
        }
    }

    private static String err(String msg) {
        try {
            return new JSONObject().put("ok", false).put("msg", msg).toString();
        } catch (Exception e) {
            return "{\"ok\":false,\"msg\":\"NFC 失败\"}";
        }
    }

    /**
     * 发送 0xB1 开锁指令：NfcA 裸帧，重试 3 次（NFC 易被移动打断），每次 700ms 超时。
     */
    public static String open(Tag tag, int deviceId, int projectId, String chainKeyHex) {
        if (tag == null) return err("未检测到 NFC 标签，请把手机背面贴紧门锁感应区");
        if (chainKeyHex == null || chainKeyHex.length() < 8) return err("缺少 NFC 开门凭证，请重新登录或同步凭证");

        Integer uidId = deviceIdFromUid(tag.getId());
        int effDeviceId = (uidId != null && uidId > 0) ? uidId : deviceId;

        byte[] cmd = buildCommand(effDeviceId, projectId, chainKeyHex);
        String lastCause = "未开始";
        for (int attempt = 0; attempt < 3; attempt++) {
            NfcA a = NfcA.get(tag);
            if (a == null) {
                StringBuilder techs = new StringBuilder();
                for (String t : tag.getTechList()) {
                    if (techs.length() > 0) techs.append(',');
                    techs.append(t.substring(t.lastIndexOf('.') + 1));
                }
                return err("该标签不支持 NfcA（" + techs + "）");
            }
            try {
                a.connect();
                a.setTimeout(700);
                byte[] resp = a.transceive(cmd);
                if (resp != null && resp.length >= 3 && (resp[0] & 0xFF) == CMD_HEADER) {
                    return parseResponse(resp, effDeviceId);
                }
                lastCause = "响应不是 0xB1 帧";
            } catch (Exception e) {
                lastCause = String.valueOf(e.getMessage());
            } finally {
                try { a.close(); } catch (Exception ignored) {}
            }
            try { Thread.sleep(150); } catch (InterruptedException ignored) {}
        }
        return err("NFC 通信失败：" + lastCause
                + "；UID=" + DoorBle.bytesToHex(tag.getId())
                + (uidId != null ? "（设备ID " + uidId + "）" : "（UID 非 XN- 格式）")
                + "；指令=" + DoorBle.bytesToHex(cmd).substring(0, Math.min(24, cmd.length * 2)));
    }
}
