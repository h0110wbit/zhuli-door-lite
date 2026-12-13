/* 住理·开门 独立版 主逻辑 */
var appEl = document.getElementById('app');
var curLock = null;

/* ============ 工具 ============ */
function toast(msg, ms) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(function () { t.classList.remove('show'); }, ms || 2200);
}
var dlgResolve = null;
function confirmDlg(title, text) {
  return new Promise(function (resolve) {
    dlgResolve = resolve;
    document.getElementById('dlg-title').textContent = title;
    document.getElementById('dlg-text').textContent = text;
    document.getElementById('mask').classList.add('show');
  });
}
function dlg(v) {
  document.getElementById('mask').classList.remove('show');
  if (dlgResolve) { dlgResolve(v); dlgResolve = null; }
}
function fmtTime(ts) {
  var d = new Date(ts);
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) {
    return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c];
  });
}
function hasNative() { return typeof window.ZlNative !== 'undefined'; }
function vibr(ms) { if (hasNative()) { try { window.ZlNative.vibrate(ms); } catch (e) {} } }

/* ============ 路由 ============ */
var routes = { login: viewLogin, reset: viewReset, home: viewHome, bind: viewBind, history: viewHistory, settings: viewSettings };
function go(hash) { location.hash = hash; }
window.addEventListener('hashchange', render);
function render() {
  var name = (location.hash || '#/home').replace('#/', '').split('?')[0];
  (routes[name] || viewHome)();
  window.scrollTo(0, 0);
}

/* ============ 登录页 ============ */
function viewLogin() {
  appEl.innerHTML =
    '<div class="page">' +
    '  <div class="login-hero"><div class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="8.2" cy="8.2" r="4.2"/><path d="M11.3 11.3L20 20"/><path d="M16.8 16.8l2-2"/><path d="M19 19l2-2"/></svg></div><h1>住理·开门</h1>' +
    '  <p>校园门锁 · 精简版</p></div>' +
    '  <div class="field"><input id="f-phone" type="tel" inputmode="numeric" placeholder="手机号" maxlength="11"></div>' +
    '  <div class="field"><input id="f-pwd" type="password" inputmode="numeric" placeholder="6位数字密码" maxlength="6">' +
    '  <button class="pwd-eye" id="btn-eye" type="button">显示</button></div>' +
    '  <div class="field" id="row-code" style="display:none"><input id="f-code" type="text" inputmode="numeric" placeholder="图形验证码" maxlength="4">' +
    '  <div id="code-img" style="flex-shrink:0" onclick="sendCaptcha()"></div></div>' +
    '  <div class="pwd-hint"><div class="ph-title">初始密码</div>' +
    '  <div class="ph-body">默认密码为<strong>身份证后六位</strong>；若已修改过请用新密码，忘记可点「忘记密码？」用短信重置</div></div>' +
    '  <button class="btn" id="btn-login">登 录</button>' +
    '  <div class="login-divider"><span>其他登录方式</span></div>' +
    '  <button class="btn alipay" id="btn-alipay"><span class="alipay-ico">支</span>支付宝登录</button>' +
    '  <div id="dbg" style="min-height:18px;font-size:12px;color:var(--text-2);text-align:center;padding:4px 16px;word-break:break-all"></div>' +
    '  <p class="link-row" style="justify-content:center"><span id="btn-reset">忘记密码？</span></p>' +
    '  <p style="text-align:center;font-size:12px;color:var(--text-2);padding:6px 0 30px">账号与原住理生活 APP 互通 · <span id="ver-tag"></span></p>' +
    '</div>';
  var verEl = document.getElementById('ver-tag');
  verEl.textContent = 'v' + (hasNative() ? window.ZlNative.appVersion() : 'web');
  /* 记住上次登录的手机号 */
  var phoneInput = document.getElementById('f-phone');
  var lastPhone = localStorage.getItem('zl_last_phone') || '';
  if (lastPhone && phoneInput) phoneInput.value = lastPhone;
  /* 密码显隐 */
  var eye = document.getElementById('btn-eye');
  if (eye) {
    eye.onclick = function () {
      var p = document.getElementById('f-pwd');
      var show = p.type === 'password';
      p.type = show ? 'text' : 'password';
      eye.textContent = show ? '隐藏' : '显示';
    };
  }
  document.getElementById('btn-reset').onclick = function () { go('#/reset'); };
  document.getElementById('btn-login').onclick = doLogin;
  var ab = document.getElementById('btn-alipay');
  if (ab) ab.onclick = doAlipayLogin;
}
function sendCaptcha() {
  var phone = document.getElementById('f-phone').value.trim();
  if (!/^1\d{10}$/.test(phone)) return toast('请输入正确的手机号');
  API.get(API.EP.getLoginCode, { phone: phone }).then(function (data) {
    document.getElementById('code-img').innerHTML = (data && data.codeImg) || '';
  }).catch(function (e) { toast((e && e.msg) || '图形验证码获取失败'); });
}
function needCaptcha(msg) {
  msg = msg || '';
  return msg.indexOf('验证') >= 0 || msg.indexOf('CAPTCHA') >= 0;
}
function dbg(msg) {
  var el = document.getElementById('dbg');
  if (el) el.textContent = msg || '';
}
function doLogin() {
  var phone = document.getElementById('f-phone').value.trim();
  var pwd = document.getElementById('f-pwd').value.trim();
  if (!/^1\d{10}$/.test(phone)) return toast('请输入正确的手机号');
  if (!/^\d{6}$/.test(pwd)) return toast('密码为6位数字');
  var btn = document.getElementById('btn-login');
  btn.disabled = true; btn.textContent = '登录中…';
  dbg('正在签名请求…');
  API.mode = 'real';
  localStorage.setItem('zl_mode', 'real');
  localStorage.setItem('zl_phone', phone);
  localStorage.setItem('zl_last_phone', phone);
  var codeRow = document.getElementById('row-code');
  var code = codeRow.style.display === 'none' ? '' : document.getElementById('f-code').value.trim();
  // 参照 SEU-Door-Unlock 已验证实现：登录只签 phone/pwd/code 三个参数
  var signed = API.beforeRequest({ phone: phone, pwd: pwd, code: code });
  var qs = Object.keys(signed).map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(signed[k]);
  }).join('&');
  var servers = [
    'https://pm.whxinna.com',
    'https://m5-zhuli.whxinna.com',
    'https://p4-zhuli.whxinna.com',
    'https://f5-zhuli.whxinna.com'
  ];
  var firstRefusal = '';
  function fail(msg) {
    btn.disabled = false; btn.textContent = '登 录';
    toast(msg || '登录失败');
  }
  function tryNext(i) {
    if (i >= servers.length) {
      dbg('');
      fail(firstRefusal || '登录失败：所有服务器均无有效响应，请检查手机网络');
      return;
    }
    var host = servers[i].replace('https://', '');
    dbg('(' + (i + 1) + '/' + servers.length + ') 正在请求 ' + host + ' …');
    API.rawGet(servers[i] + '/webapi/users/login?' + qs).then(function (o) {
      if (!o || o.result !== true) {
        var msg = (o && (o.msg || o.message)) || '';
        if (needCaptcha(msg)) {
          codeRow.style.display = 'flex';
          dbg('');
          fail(msg);
          sendCaptcha();
          return;
        }
        if (!firstRefusal && msg) firstRefusal = msg;
        dbg(host + ' 拒绝: ' + (msg || '无有效结果'));
        tryNext(i + 1);
        return;
      }
      dbg('登录成功，正在保存会话…');
      ['zl_dorm_cache', 'zl_project_server', 'zl_server_appid', 'zl_server_id', 'zl_appsecret', 'zl_session_secret'].forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('zl_chainkey_') === 0) localStorage.removeItem(k); });
      var data = API.decodeData(o);
      var dataObj = (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
      var token = o.platform_token || dataObj.platform_token || '';
      if (!token) { dbg('服务器未返回 token'); fail('登录异常：服务器未返回凭证'); return; }
      API.token = token;
      localStorage.setItem('zl_token', token);
      var ui = dataObj.user_info || o.user_info || null;
      if (ui) {
        API.userInfo = ui;
        API.userId = ui.id || '';
        API.identityCode = ui.identity_code || '';
        localStorage.setItem('zl_user_id', API.userId);
        localStorage.setItem('zl_id_code', API.identityCode);
      }
      var si = dataObj.server_info || o.server_info || null;
      if (si) {
        if (si.server_addr) {
          API.projectServer = si.server_addr;
          localStorage.setItem('zl_project_server', si.server_addr);
        }
        if (si.server_appid) localStorage.setItem('zl_server_appid', si.server_appid);
        if (si.server_id) localStorage.setItem('zl_server_id', si.server_id);
        if (si.appsecret) localStorage.setItem('zl_appsecret', si.appsecret);
        if (si.session_secret) localStorage.setItem('zl_session_secret', si.session_secret);
      }
      dbg('');
      toast('登录成功');
      go('#/home');
    }).catch(function (e) {
      dbg(host + ' 失败: ' + ((e && e.msg) || '网络错误'));
      tryNext(i + 1);
    });
  }
  try {
    tryNext(0);
  } catch (e) {
    fail('内部错误: ' + (e && e.message || e));
  }
}

/* ============ 支付宝登录 ============ */
function jsEncodeUtf8(str) {
  try { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_'); }
  catch (e) { return ''; }
}
/* 保存登录会话（账号密码登录 / 支付宝登录共用） */
function saveSession(data) {
  data = data || {};
  var token = data.platform_token || data.token || '';
  if (!token) throw { msg: '登录异常：服务器未返回凭证' };
  ['zl_dorm_cache', 'zl_project_server', 'zl_server_appid', 'zl_server_id', 'zl_appsecret', 'zl_session_secret'].forEach(function (k) { localStorage.removeItem(k); });
  Object.keys(localStorage).forEach(function (k) { if (k.indexOf('zl_chainkey_') === 0) localStorage.removeItem(k); });
  API.token = token;
  localStorage.setItem('zl_token', token);
  var ui = data.user_info || null;
  if (ui) {
    API.userInfo = ui;
    API.userId = ui.id || '';
    API.identityCode = ui.identity_code || '';
    localStorage.setItem('zl_user_id', API.userId);
    localStorage.setItem('zl_id_code', API.identityCode);
    if (ui.phone) { localStorage.setItem('zl_phone', ui.phone); }
  }
  var si = data.server_info || null;
  if (si) {
    if (si.server_addr) { API.projectServer = si.server_addr; localStorage.setItem('zl_project_server', si.server_addr); }
    if (si.server_appid) localStorage.setItem('zl_server_appid', si.server_appid);
    if (si.server_id) localStorage.setItem('zl_server_id', si.server_id);
    if (si.appsecret) localStorage.setItem('zl_appsecret', si.appsecret);
    if (si.session_secret) localStorage.setItem('zl_session_secret', si.session_secret);
    if (si.projectname) localStorage.setItem('zl_project_name', si.projectname);
  }
}
function doAlipayLogin() {
  if (!hasNative() || !window.ZlNative.alipayAuth) return toast('当前版本不支持支付宝登录');
  try {
    if (window.ZlNative.alipayInstalled && !window.ZlNative.alipayInstalled()) {
      return toast('未检测到支付宝客户端，请先安装支付宝');
    }
  } catch (e) {}
  var btn = document.getElementById('btn-alipay');
  btn.disabled = true; btn.textContent = '正在唤起支付宝…';
  API.mode = 'real';
  localStorage.setItem('zl_mode', 'real');
  API.get(API.EP.alipayAuthInfo, {}, 'platform').then(function (authStr) {
    if (!authStr || typeof authStr !== 'string') throw { msg: '获取支付宝授权信息失败' };
    return new Promise(function (resolve, reject) {
      var done = false;
      window.__alipayCb = function (r) {
        if (done) return;
        done = true;
        window.__alipayCb = null;
        if (r.error) { reject({ msg: '支付宝调用失败：' + r.error }); return; }
        if (r.status === '9000' && r.code) { resolve(r.code); return; }
        if (r.status === '6001') { reject({ msg: '已取消支付宝授权' }); return; }
        reject({ msg: '支付宝授权失败(' + (r.status || '') + ') ' + (r.memo || '') });
      };
      try { window.ZlNative.alipayAuth(authStr, 'a1'); }
      catch (e) { done = true; reject({ msg: '调起支付宝失败' }); return; }
      setTimeout(function () { if (!done) { done = true; reject({ msg: '支付宝授权超时，请重试' }); } }, 120000);
    });
  }).then(function (code) {
    btn.textContent = '正在登录…';
    var sys = {
      appVersion: hasNative() ? window.ZlNative.appVersion() : 'web',
      systemType: 'android', systemVersion: '14',
      deviceModel: 'android', deviceToken: ''
    };
    var auth = { auth_code: code, oauth_type: 'alipay_app', sign_type: 'RSA' };
    return API.get(API.EP.alipayLogin, {
      base64_systemInfo: jsEncodeUtf8(JSON.stringify(sys)),
      base64_authInfo: jsEncodeUtf8(JSON.stringify(auth)),
      app_version: sys.appVersion
    }, 'platform');
  }).then(function (data) {
    saveSession(data);
    toast('登录成功');
    go('#/home');
  }).catch(function (e) {
    btn.disabled = false; btn.textContent = '支付宝登录';
    toast((e && (e.msg || e.message)) || '支付宝登录失败');
  });
}

/* ============ 忘记密码（短信验证码重置） ============ */
function viewReset() {
  appEl.innerHTML =
    '<div class="page">' +
    '  <div class="login-hero"><div class="logo">&#128273;</div><h1>重置密码</h1>' +
    '  <p>通过短信验证码设置新的6位数字密码</p></div>' +
    '  <div class="field"><input id="r-phone" type="tel" inputmode="numeric" placeholder="手机号" maxlength="11"></div>' +
    '  <div class="field"><input id="r-code" type="text" inputmode="numeric" placeholder="短信验证码" maxlength="6">' +
    '  <button class="code-btn" id="btn-code">获取验证码</button></div>' +
    '  <div class="field"><input id="r-pwd" type="password" inputmode="numeric" placeholder="新密码（6位数字）" maxlength="6"></div>' +
    '  <div class="field"><input id="r-pwd2" type="password" inputmode="numeric" placeholder="确认新密码" maxlength="6"></div>' +
    '  <button class="btn" id="btn-reset2">重置密码</button>' +
    '  <p style="text-align:center;font-size:12px;color:var(--text-2);padding:10px 0 30px">重置成功后请返回登录页使用新密码登录</p>' +
    '</div>';
  document.getElementById('btn-code').onclick = sendResetSms;
  document.getElementById('btn-reset2').onclick = doResetPwd;
}
function sendResetSms() {
  var phone = document.getElementById('r-phone').value.trim();
  if (!/^1\d{10}$/.test(phone)) return toast('请输入正确的手机号');
  var btn = document.getElementById('btn-code');
  API.mode = 'real';
  localStorage.setItem('zl_mode', 'real');
  btn.disabled = true; btn.textContent = '发送中…';
  API.get(API.EP.getResetPwdCode, { phone: phone }).then(function () {
    toast('验证码已发送，请查收短信');
    var n = 60;
    btn.textContent = n + 's';
    var timer = setInterval(function () {
      btn.textContent = (--n) + 's';
      if (n <= 0) { clearInterval(timer); btn.disabled = false; btn.textContent = '获取验证码'; }
    }, 1000);
  }).catch(function (e) {
    btn.disabled = false; btn.textContent = '获取验证码';
    toast((e && e.msg) || '验证码发送失败');
  });
}
function doResetPwd() {
  var phone = document.getElementById('r-phone').value.trim();
  var code = document.getElementById('r-code').value.trim();
  var p1 = document.getElementById('r-pwd').value.trim();
  var p2 = document.getElementById('r-pwd2').value.trim();
  if (!/^1\d{10}$/.test(phone)) return toast('请输入正确的手机号');
  if (!code) return toast('请输入短信验证码');
  if (!/^\d{6}$/.test(p1)) return toast('密码必须为6位数字');
  if (p1 !== p2) return toast('两次输入的密码不一致');
  var btn = document.getElementById('btn-reset2');
  btn.disabled = true; btn.textContent = '重置中…';
  API.get(API.EP.resetpwd, {
    newpwd: p2, phone: phone, code: code,
    system_type: 'android', sign_type: 'RSA'
  }).then(function () {
    toast('重置成功，请使用新密码登录');
    go('#/login');
  }).catch(function (e) {
    btn.disabled = false; btn.textContent = '重置密码';
    toast((e && e.msg) || '重置失败，请检查验证码');
  });
}

/* ============ 开门主页 ============ */
function topbar(title, back, action) {
  return '<div class="topbar">' +
    (back ? '<button class="back" onclick="history.back()">&#8592;</button>' : '') +
    '<span class="title">' + title + '</span>' +
    (action || '') + '</div>';
}
/* 寝室信息：/webapi/v1/staff/credentials（原 APP getAddress 真正调用的端点）
   返回楼栋/楼层/房间 + 门锁设备 + 开门凭证 chainKey */
function fetchDorm() {
  var tryOnce = function (mode) {
    return API.get(API.EP.staffCredentials, {}, mode);
  };
  var parse = function (data) {
    var rows = Array.isArray(data) ? data : ((data && data.rows) || []);
    var items = rows.map(function (r) {
      var lock = r.door_lock || r;
      var acc = r.accommodation || r;
      var item = {
        deviceId: lock.device_id || r.device_id,
        name: lock.ble_name || r.ble_name || ('门锁 ' + (lock.device_id || r.device_id)),
        mac: lock.ble_mac || r.ble_mac || '',
        credentialId: lock.credential_id || r.credential_id,
        projectId: lock.project_id || r.project_id || Number(localStorage.getItem('zl_server_appid')) || 0,
        chainKey: lock.credential || r.credential || '',
        battery: lock.battery_level || r.battery_level || 0,
        building: acc.building_name || '',
        floor: acc.floor_name || '',
        room: acc.room_name || ''
      };
      if (item.chainKey && item.deviceId) localStorage.setItem('zl_chainkey_' + item.deviceId, item.chainKey);
      return item;
    });
    var first = items[0] || {};
    API.dorm = {
      address: [first.building, first.floor, first.room].filter(Boolean).join(' · '),
      room: first.room || '',
      items: items
    };
    try { localStorage.setItem('zl_dorm_cache', JSON.stringify(API.dorm)); } catch (e) {}
    return API.dorm;
  };

  return tryOnce('gt').catch(function (e1) {
    // 项目级接口可能不接受 Authorization，或当前应在项目服务器上
    return tryOnce('noauth').catch(function (e2) {
      // 都失败了：优先用上次成功缓存，避免界面空白
      try {
        var cached = JSON.parse(localStorage.getItem('zl_dorm_cache') || 'null');
        if (cached && cached.items && cached.items.length) {
          API.dorm = cached;
          return cached;
        }
      } catch (e) {}
      throw { msg: (e2 && e2.msg) || (e1 && e1.msg) || '寝室信息获取失败' };
    });
  }).then(parse);
}

function viewHome() {
  /* 未登录先去登录页 */
  if (!API.token) { go('#/login'); return; }
  appEl.innerHTML =
    topbar('住理·开门', false,
      '<button class="action" onclick="go(\'#/settings\')">设置</button>') +
    '<div class="page">' +
    '  <div class="card addr-card" onclick="openDormCard()" style="cursor:pointer"><div class="label">MY DORMITORY</div>' +
    '  <div class="addr" id="home-addr">加载中…</div><div class="sub" id="home-sub"></div>' +
    '  <div class="sub" style="color:var(--primary);font-weight:500" id="home-bind-hint"></div></div>' +
    '  <div class="open-btn-wrap">' +
    '    <button class="open-btn" id="btn-open" onclick="openMain()"><span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.6" y="10.6" width="14.8" height="9.4" rx="2.6"/><path d="M8 10.6V8a4 4 0 018 0v2.6"/><circle cx="12" cy="15.2" r="1.1" fill="currentColor" stroke="none"/></svg></span><span id="btn-open-label">开 门</span></button>' +
    '    <div class="method-chip" id="open-method" style="display:none"></div>' +
    '    <div class="open-tip" id="open-tip"></div>' +
    '    <button class="btn plain" id="alt-ble" style="display:none;margin-top:10px;width:auto;padding:0 22px;height:42px;font-size:14px" onclick="altOpenBle()">改用蓝牙开门</button>' +
    '  </div>' +
    '  <div class="page-title">我的门锁</div><div id="lock-list"><div class="empty">加载中…</div></div>' +
    '  <button class="btn ghost" onclick="go(\'#/history\')">开门记录</button>' +
    '</div>';
  loadHome();
}
function loadHome() {
  renderModeIndicator();
  var addrEl = document.getElementById('home-addr');
  var subEl = document.getElementById('home-sub');
  var listEl = document.getElementById('lock-list');
  fetchDorm().then(function (dorm) {
    var items = dorm.items || [];
    var cur = pickCurrentLock(items);
    if (cur) {
      addrEl.textContent = lockLabel(cur);
      subEl.textContent = items.length > 1
        ? ('共 ' + items.length + ' 把门锁 · 点击切换寝室')
        : '已绑定 1 把门锁';
    } else {
      addrEl.textContent = '未绑定寝室';
      setBindHint();
    }
    renderDormLocks(items);
    renderModeIndicator();
  }).catch(function (e) {
    addrEl.textContent = '寝室信息加载失败';
    var hint = document.getElementById('home-bind-hint');
    if (hint) { hint.textContent = '下拉重试或点此重新绑定 →'; }
    listEl.innerHTML = '<div class="empty">' + esc((e && e.msg) || '加载失败') + '</div>' +
      '<button class="btn plain" style="margin-top:10px" onclick="loadHome()">重试</button>' +
      '<button class="btn plain" style="margin-top:10px" onclick="go(\'#/bind\')">去绑定寝室</button>';
  });
}
/* ---- 多寝室：当前主锁存在 zl_current_device，未设置时用第一把 ---- */
function lockLabel(l) {
  if (!l) return '';
  var t = [l.building, l.floor, l.room].filter(Boolean).join(' · ');
  return t || ('门锁 ' + (l.deviceId || ''));
}
function currentDeviceId() { return localStorage.getItem('zl_current_device') || ''; }
function pickCurrentLock(items) {
  items = items || [];
  var id = currentDeviceId();
  for (var i = 0; i < items.length; i++) {
    if (String(items[i].deviceId) === String(id)) return items[i];
  }
  return items[0] || null;
}
function setCurrentLock(deviceId) {
  localStorage.setItem('zl_current_device', String(deviceId));
  toast('已设为主锁');
  render();
}
function openDormCard() {
  var items = (API.dorm && API.dorm.items) || [];
  if (items.length > 1) { chooseDorm(); return; }
  go('#/bind');
}
/* 多寝室选择：复用全局遮罩，把标题与内容换成寝室列表 */
function chooseDorm() {
  var items = (API.dorm && API.dorm.items) || [];
  if (!items.length) { go('#/bind'); return; }
  var cur = pickCurrentLock(items);
  var rows = items.map(function (l) {
    var on = cur && String(l.deviceId) === String(cur.deviceId);
    return '<span class="dlg-row' + (on ? ' on' : '') + '" data-id="' + esc(l.deviceId) + '">' +
      '<span>' + esc(lockLabel(l)) + '</span>' +
      (on ? '<span class="dlg-on">当前</span>' : '') + '</span>';
  }).join('');
  document.getElementById('dlg-title').textContent = '选择寝室';
  document.getElementById('dlg-text').innerHTML = '<span class="dlg-rows">' + rows + '</span>';
  document.getElementById('mask').classList.add('show');
  Array.prototype.forEach.call(document.querySelectorAll('#dlg-text .dlg-row'), function (el) {
    el.onclick = function () {
      localStorage.setItem('zl_current_device', el.getAttribute('data-id'));
      document.getElementById('mask').classList.remove('show');
      render();
    };
  });
}
function renderDormLocks(items) {
  var listEl = document.getElementById('lock-list');
  items = items || [];
  if (!items.length) {
    listEl.innerHTML = '<div class="empty">未查询到寝室门锁</div>' +
      '<button class="btn plain" style="margin-top:10px" onclick="go(\'#/bind\')">去绑定寝室</button>';
    return;
  }
  var cur = pickCurrentLock(items);
  listEl.innerHTML = items.map(function (l) {
    var sub = [];
    if (l.mac) sub.push(l.mac);
    if (l.battery) sub.push('电量 ' + l.battery + '%');
    var on = cur && String(l.deviceId) === String(cur.deviceId);
    return '<div class="lock-item"><div class="l-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="8.2" cy="8.2" r="4.2"/><path d="M11.3 11.3L20 20"/></svg></div>' +
      '<div class="l-info" onclick="setCurrentLock(\'' + esc(l.deviceId) + '\')">' +
      '<div class="l-name">' + esc(l.name || '门锁') + (on ? '<span class="l-badge">主锁</span>' : '') + '</div>' +
      '<div class="l-sub">' + esc(lockLabel(l)) + (sub.length ? ' · ' + esc(sub.join(' · ')) : '') + '</div></div>' +
      '<button class="l-btn" onclick="openLock(\'' + esc(l.deviceId) + '\')">开门</button></div>';
  }).join('');
  curLock = cur;
}
/* 未绑定/未查到地址时，在宿舍卡片下显示绑定引导 */
function setBindHint() {
  var hint = document.getElementById('home-bind-hint');
  if (hint) hint.textContent = '点此搜索学校并绑定寝室 →';
}

/* ---- 开门 ---- */
/* 主页大按钮：对当前寝室主门锁执行开门 */
function openMain() {
  if (nfcWaitTimer) {
    cancelNfcWait();
    openingDoor = false;
    setBtnState('', '开 门');
    openTip('');
    renderModeIndicator();
    toast('已取消等待贴卡');
    return;
  }
  if (openingDoor) { toast('正在开门，请稍候'); return; }
  var id = curLock && (curLock.deviceId || curLock.device_id || curLock.id);
  if (!id) {
    toast('未找到门锁，请先绑定寝室');
    return;
  }
  openLock(id);
}
function setBtnState(state, label) {
  var b = document.getElementById('btn-open');
  b.className = 'open-btn' + (state ? ' ' + state : '');
  document.getElementById('btn-open-label').textContent = label;
}
function openTip(msg) {
  var el = document.getElementById('open-tip');
  if (el) el.textContent = msg;
}
/* 获取开门凭证 {credentialId, chainKey}（真实模式） */
function getCredential(deviceId) {
  var localKey = localStorage.getItem('zl_chainkey_' + deviceId);
  function pick(items) {
    items = items || [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (String(it.deviceId || it.device_id) === String(deviceId)) {
        var ck = localKey || it.chainKey || it.credential || it.chain_key;
        if (ck) return {
          deviceId: it.deviceId || it.device_id,
          credentialId: it.credentialId || it.credential_id || Number(deviceId),
          projectId: it.projectId || it.project_id || Number(localStorage.getItem('zl_server_appid')) || 0,
          mac: it.mac || it.ble_mac || '',
          chainKey: ck
        };
      }
    }
    throw new Error('NO_CREDENTIAL');
  }
  if (API.dorm && API.dorm.items && API.dorm.items.length) {
    try { return Promise.resolve(pick(API.dorm.items)); } catch (e) {}
  }
  return fetchDorm().then(function (d) { return pick(d.items); }).catch(function () {
    return API.get(API.EP.credentials, { device_id: deviceId }).then(function (list) {
      list = list || [];
      if (list.rows) list = list.rows;
      var item = null;
      for (var i = 0; i < list.length; i++) if (String(list[i].device_id) === String(deviceId)) item = list[i];
      if (!item) throw new Error('NO_CREDENTIAL');
      return { credentialId: item.credential_id || item.id || deviceId, chainKey: localKey || item.credential || item.chain_key || item.code };
    });
  });
}
/* 蓝牙开门（协议在 ble.js） */
/* 在线开门：服务器生成指令包 → 门锁执行 → 服务器解析（离线凭证失效时的兜底） */
function onlineOpen(deviceId) {
  return getCredential(deviceId).then(function (cred) {
    return API.get(API.EP.nfcCommandCreate, {
      device_id: deviceId, command: 1, credential_id: cred.credentialId || 0, type: 'ble'
    }).then(function (data) {
      var payload = (data && data.payload) || '';
      if (!payload) throw { msg: '服务器未返回开门指令' };
      var packets = payload.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      if (!packets.length) throw { msg: '开门指令为空' };
      return new Promise(function (resolve, reject) {
        var done = false;
        window.__bleProgress = function (msg) { openStep(msg); };
        window.__blePacketsCb = function (r) {
          if (done) return;
          done = true;
          window.__blePacketsCb = null;
          if (!r || !r.ok) { reject({ msg: (r && r.msg) || '在线指令执行失败' }); return; }
          resolve(r.msg || '');
        };
        try { window.ZlNative.bleSendPackets(String(deviceId), cred.mac || '', packets.join(',')); }
        catch (e) { done = true; reject({ msg: '蓝牙调用失败' }); return; }
        setTimeout(function () {
          if (!done) { done = true; reject({ msg: '在线开门超时（30秒）' }); }
        }, 30000);
      }).then(function (responses) {
        openStep('提交结果给服务器校验…');
        return API.postForm(API.EP.commandParse, {
          device_id: deviceId, command: 1, credential_id: cred.credentialId || 0,
          type: 'ble', payload: responses
        }).then(function (d) {
          if (d && d.code) {
            localStorage.setItem('zl_chainkey_' + deviceId, d.code);
            if (API.dorm && API.dorm.items) {
              API.dorm.items.forEach(function (it) { if (String(it.deviceId) === String(deviceId)) it.chainKey = d.code; });
            }
          }
          return d;
        });
      });
    });
  });
}

/* ---- 数字钥匙激活（对齐原版 activate 页：蓝牙链路）----
   ① credential/create 生成钥匙 → ② command/create 取指令包 →
   ③ 蓝牙下发 → ④ command/parse 回传响应，服务端可能继续下发新包，直到返回 chainKey */
function randKeyValue() {
  var v = String(Math.floor(Math.random() * 1000000));
  while (v.length < 6) v = '0' + v;
  return v;
}
function createCredential(deviceId) {
  return API.postForm(API.EP.createCredential, {
    device_id: deviceId, type: 3, value: randKeyValue()
  }).then(function (d) {
    var id = d && (d.id || d.credential_id || (d.data && d.data.id));
    if (!id) throw { msg: '创建数字钥匙失败：服务端未返回 credential_id' };
    return id;
  });
}
function bleSendPacketsOnce(deviceId, mac, packets) {
  return new Promise(function (resolve, reject) {
    var done = false;
    window.__blePacketsCb = function (r) {
      if (done) return;
      done = true;
      window.__blePacketsCb = null;
      if (!r || !r.ok) { reject({ msg: (r && r.msg) || '激活指令下发失败' }); return; }
      resolve(r.msg || '');
    };
    try { window.ZlNative.bleSendPackets(String(deviceId), mac || '', packets.join(',')); }
    catch (e) { done = true; reject({ msg: '蓝牙调用失败: ' + e }); return; }
    setTimeout(function () { if (!done) { done = true; reject({ msg: '激活指令超时（30秒）' }); } }, 30000);
  });
}
function splitPackets(payload) {
  return String(payload || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
}
function activateKeyBle(deviceId, mac, credId) {
  var round = 0;
  function roundTrip(id, packets) {
    round++;
    if (round > 8) return Promise.reject({ msg: '激活轮次过多，已中止' });
    toast('激活中…第 ' + round + ' 轮');
    return bleSendPacketsOnce(deviceId, mac, packets).then(function (responses) {
      return API.postForm(API.EP.commandParse, {
        device_id: deviceId, command: 1, credential_id: id, type: 'ble', payload: responses
      });
    }).then(function (r) {
      if (r && r.code && r.credential_id) return { chainKey: r.code, credentialId: r.credential_id };
      var next = splitPackets(r && r.payload);
      if (next.length) return roundTrip(id, next);
      throw { msg: '激活失败：服务端未返回钥匙' };
    });
  }
  return API.get(API.EP.nfcCommandCreate, {
    device_id: deviceId, command: 1, credential_id: credId, type: 'ble'
  }).then(function (d) {
    var packets = splitPackets(d && d.payload);
    if (!packets.length) throw { msg: '服务端未返回激活指令' };
    return roundTrip(credId, packets);
  });
}
/* 设置页「添加数字钥匙」入口：旧钥匙可能已被删除，失败则新建一把重试 */
function activateKey() {
  var lock = curLock || (API.dorm && pickCurrentLock(API.dorm.items));
  if (!lock) return toast('请先绑定寝室');
  if (!hasNative() || !window.ZlNative.bleUnlock) return toast('当前版本不支持激活');
  if (!window.ZlNative.bleEnabled()) return toast('请先打开蓝牙');
  var deviceId = lock.deviceId;
  confirmDlg('添加数字钥匙', '请靠近门锁并保持蓝牙开启，过程中门锁会播报「钥匙添加成功」。继续？').then(function (ok) {
    if (!ok) return;
    toast('准备激活…');
    var run = function (id) { return activateKeyBle(deviceId, lock.mac, id); };
    var p = lock.credentialId
      ? run(lock.credentialId).catch(function () { return createCredential(deviceId).then(run); })
      : createCredential(deviceId).then(run);
    p.then(function (r) {
      localStorage.setItem('zl_chainkey_' + deviceId, r.chainKey);
      if (API.dorm && API.dorm.items) {
        API.dorm.items.forEach(function (it) {
          if (String(it.deviceId) === String(deviceId)) {
            it.chainKey = r.chainKey;
            it.credentialId = r.credentialId;
          }
        });
      }
      toast('钥匙添加成功，可以开门了');
      render();
    }).catch(function (e) {
      toast((e && (e.msg || e.message)) || '激活失败');
    });
  });
}

/* 蓝牙开门：走原生协议实现（DoorBle.java，移植自开源验证版） */
function openViaBle(deviceId, isRetry) {
  return getCredential(deviceId).then(function (cred) {
    if (!hasNative() || !window.ZlNative.bleUnlock) {
      throw { msg: '当前版本不支持蓝牙开门' };
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      window.__bleProgress = function (msg) { openStep(msg); };
      window.__bleUnlockCb = function (r) {
        if (settled) return;
        settled = true;
        window.__bleUnlockCb = null;
        if (r.newKey) {
          localStorage.setItem('zl_chainkey_' + deviceId, r.newKey);
          if (API.dorm && API.dorm.items) {
            API.dorm.items.forEach(function (it) { if (String(it.deviceId) === String(deviceId)) it.chainKey = r.newKey; });
          }
        }
        if (r.ok) { resolve(r); return; }
        // 12(用户已删除) / 14(项目ID不一致) / 24(已过有效期) / 25(离线次数用完)：门锁不认凭证 → 先试「在线开门」
        if ((r.code === 12 || r.code === 14 || r.code === 24 || r.code === 25) && !isRetry) {
          openStep('离线凭证失效，正在尝试在线开门…');
          onlineOpen(deviceId).then(resolve).catch(function () {
            openStep('在线开门失败，刷新凭证后重试…');
            localStorage.removeItem('zl_chainkey_' + deviceId);
            API.dorm = null;
            fetchDorm().then(function () {
              return openViaBle(deviceId, true);
            }).then(resolve).catch(function (e3) { reject(e3 || { msg: r.msg }); });
          });
          return;
        }
        reject({ msg: r.msg || ('开门失败，错误码 ' + r.code), code: r.code });
      };
      try {
        window.ZlNative.bleUnlock(
          String(deviceId),
          String(cred.projectId || 0),
          String(cred.credentialId || 0),
          cred.chainKey || '',
          cred.mac || ''
        );
      } catch (e) {
        settled = true;
        reject({ msg: '蓝牙模块调用失败: ' + e });
        return;
      }
      setTimeout(function () {
        if (!settled) { settled = true; reject({ msg: '开门超时（90秒），请靠近门锁后重试' }); }
      }, 90000);
    });
  });
}
/* 等待 NFC 标签靠近（轮询 ZlNative.nfcTagPresent），支持倒计时与取消 */
var nfcWaitTimer = null;
function cancelNfcWait() {
  var had = !!nfcWaitTimer;
  if (nfcWaitTimer) { clearInterval(nfcWaitTimer); nfcWaitTimer = null; }
  return had;
}
function waitForNfcTag(timeoutMs, onTick) {
  if (!hasNative()) return Promise.reject({ msg: '当前版本不支持 NFC' });
  cancelNfcWait();
  return new Promise(function (resolve, reject) {
    var start = Date.now();
    nfcWaitTimer = setInterval(function () {
      var present = false;
      try { present = window.ZlNative.nfcTagPresent(); } catch (e) {}
      if (present) {
        cancelNfcWait();
        resolve();
        return;
      }
      var elapsed = Date.now() - start;
      var remain = Math.max(0, Math.ceil((timeoutMs - elapsed) / 1000));
      if (onTick) onTick(remain);
      if (elapsed > timeoutMs) {
        cancelNfcWait();
        reject({ msg: '已等待 ' + Math.round(timeoutMs / 1000) + ' 秒仍未检测到 NFC 标签，请贴紧门锁感应区后重试' });
      }
    }, 400);
  });
}
/* 开门方式标识（蓝牙 / NFC / 远程） */
var openMethod = '';
function setMethodChip(name, cls) {
  openMethod = name;
  var chip = document.getElementById('open-method');
  if (!chip) return;
  if (!name) { chip.style.display = 'none'; chip.textContent = ''; return; }
  chip.style.display = 'inline-block';
  chip.className = 'method-chip ' + (cls || '');
  chip.textContent = name === '演示' ? '演示模式' : (cls === 'off' ? '开门不可用' : name + '开门');
}
/* 当前开门方式指示器（常驻首页，点击可快速切换） */
function effectiveMethod() {
  var pref = getUnlockPref();
  var nfcOk = hasNative() && window.ZlNative.nfcSupported() && window.ZlNative.nfcEnabled();
  var bleOk = hasNative() && window.ZlNative.bleSupported() && window.ZlNative.bleEnabled();
  if (pref === 'nfc') {
    if (nfcOk) return { m: 'nfc', text: 'NFC 开门 · 贴近门锁' };
    return bleOk ? { m: 'ble', text: 'NFC 不可用 · 自动用蓝牙' } : { m: 'off', text: '蓝牙未开启 · 无法开门' };
  }
  if (pref === 'ble') {
    if (bleOk) return { m: 'ble', text: '蓝牙开门 · 靠近门锁' };
    return nfcOk ? { m: 'nfc', text: '蓝牙不可用 · 自动用 NFC' } : { m: 'off', text: '蓝牙未开启 · 无法开门' };
  }
  if (bleOk) return { m: 'ble', text: '自动 · 蓝牙优先' };
  if (nfcOk) return { m: 'nfc', text: '自动 · 蓝牙不可用，走 NFC' };
  return { m: 'off', text: '蓝牙未开启 · 请开启蓝牙' };
}
function renderModeIndicator() {
  var chip = document.getElementById('open-method');
  if (!chip) return;
  var eff = effectiveMethod();
  chip.style.display = 'inline-flex';
  chip.className = 'method-chip ' + eff.m + ' tap';
  chip.innerHTML = '<span class="dot-' + eff.m + '"></span>' + eff.text +
    '<span class="chip-switch">切换</span>';
  chip.onclick = cycleUnlockMode;
}
function cycleUnlockMode() {
  var order = ['auto', 'ble', 'nfc'];
  var cur = getUnlockPref();
  var next = order[(order.indexOf(cur) + 1) % order.length];
  localStorage.setItem('zl_unlock_pref', next);
  renderModeIndicator();
  toast(next === 'auto' ? '已切换：自动选择' : next === 'ble' ? '已切换：蓝牙开门' : '已切换：NFC 开门');
}
/* 从系统设置切回 App 时重新计算能力状态（蓝牙/NFC 可能刚被开关），顺手续期登录态 */
window.__appResume = function () {
  if (API.token) API.refreshToken().catch(function () {});
  var h = (location.hash || '#/home').replace('#/', '').split('?')[0];
  if (!h || h === 'home') { renderModeIndicator(); }
  else if (h === 'settings') { render(); }
};
/* 带方式前缀的进度提示 */
function openStep(msg) {
  openTip((openMethod && openMethod !== '演示' ? '【' + openMethod + '】' : '') + msg);
}
/* ---- 开门记录上报（对应原版 /webapi/v1/door_lock/access/create，POST 表单）----
   渠道：1 蓝牙 / 2 NFC；结果：1 成功 / 2 失败；sequence 取自门锁响应 */
function clientInfoB64() {
  try {
    var ua = navigator.userAgent || '';
    var ver = ua.match(/Android[\s\/]([\d.]+)/);
    var model = (ua.match(/;\s*([^;)]+?)\s+Build\//) || [])[1] || 'android';
    var info = {
      appVersion: hasNative() ? window.ZlNative.appVersion() : 'web',
      systemType: 'android',
      systemVersion: ver ? ver[1] : '',
      deviceModel: model
    };
    return btoa(unescape(encodeURIComponent(JSON.stringify(info))));
  } catch (e) { return ''; }
}
function reportOpen(deviceId, channel, seq, ok, reason) {
  var lock = null;
  var items = (API.dorm && API.dorm.items) || [];
  for (var i = 0; i < items.length; i++) {
    if (String(items[i].deviceId) === String(deviceId)) { lock = items[i]; break; }
  }
  var d = new Date();
  var params = {
    device_id: deviceId,
    access_time: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()),
    credential_id: (lock && (lock.credentialId || lock.credential_id)) || -1,
    access_result: ok ? 1 : 2,
    access_channel: channel,
    sequence: seq || 0,
    base64_client_info: clientInfoB64()
  };
  if (!ok && reason) params.fail_reason = String(reason).slice(0, 120);
  API.postForm(API.EP.uploadOpen, params).catch(function () {});
}
var lastOpenDeviceId = null;
/* 开门互斥：连点会并发建两条 GATT，且 __bleUnlockCb 是单槽会被后者覆盖 */
var openingDoor = false;
function altOpenBle() {
  if (!lastOpenDeviceId) return;
  if (openingDoor) { toast('正在开门，请稍候'); return; }
  openingDoor = true;
  var btn = document.getElementById('alt-ble');
  if (btn) btn.style.display = 'none';
  openViaBle(lastOpenDeviceId).then(function (res) {
    openingDoor = false;
    vibr(300);
    setBtnState('success', '已开门');
    openStep('门锁已打开，请及时进入');
    reportOpen(lastOpenDeviceId, 1, (res && res.seq) || 0, true);
    setTimeout(render, 2600);
  }).catch(function (e) {
    openingDoor = false;
    setBtnState('fail', '开门失败');
    var msg = (e && (e.msg || e.message)) || '蓝牙开门失败';
    openStep(msg);
    reportOpen(lastOpenDeviceId, 1, (e && e.seq) || 0, false, msg);
  });
}
function openLock(deviceId) {
  if (openingDoor) { toast('正在开门，请稍候'); return; }
  openingDoor = true;
  vibr(30);
  cancelNfcWait();
  lastOpenDeviceId = deviceId;
  var altBtn = document.getElementById('alt-ble');
  if (altBtn) altBtn.style.display = 'none';
  setBtnState('busy', '开门中');

  var nfcSupported = hasNative() && window.ZlNative.nfcSupported();
  var nfcEnabled = nfcSupported && window.ZlNative.nfcEnabled();
  var bleAvailable = hasNative() && window.ZlNative.bleSupported() && window.ZlNative.bleEnabled();
  var tagPresent = nfcEnabled && window.ZlNative.nfcTagPresent();

  var pref = getUnlockPref();
  var method;
  if (pref === 'nfc') {
    method = nfcEnabled ? 'nfc' : (bleAvailable ? 'ble' : 'none');
  } else {
    /* 自动 / 蓝牙：蓝牙优先，蓝牙不可用则降级到完整 NFC 流程（等待贴卡） */
    method = bleAvailable ? 'ble' : (nfcEnabled ? 'nfc' : 'none');
  }

  var p;
  if (method === 'nfc') {
    setMethodChip('NFC', 'nfc');
    if (tagPresent) {
      openStep('正在与门锁 NFC 交互…');
      p = nfcOpenFlow(deviceId);
    } else {
      openStep('请将手机背面贴近门锁 NFC 感应区… 60s');
      p = waitForNfcTag(60000, function (remain) {
        openStep('等待贴卡… 剩余 ' + remain + ' 秒（再点按钮可取消）');
      }).then(function () {
        openStep('已检测到标签，正在开门…');
        return nfcOpenFlow(deviceId);
      });
    }
  } else if (method === 'ble') {
    setMethodChip('蓝牙', 'ble');
    openStep(pref === 'nfc' ? 'NFC 未开启，改用蓝牙开门…' : '正在连接门锁…');
    p = openViaBle(deviceId);
  } else {
    setBtnState('fail', '无法开门');
    setMethodChip('未就绪', 'off');
    openTip(nfcSupported ? '蓝牙未开启且 NFC 未启用，请在系统设置中开启任一方式后重试'
                        : '蓝牙未开启，请打开手机蓝牙后重试');
    openingDoor = false;
    return;
  }

  p.then(function (res) {
    openingDoor = false;
    vibr(300);
    setBtnState('success', '已开门');
    openStep('门锁已打开，请及时进入');
    reportOpen(deviceId, openMethod === 'NFC' ? 2 : 1, (res && res.seq) || 0, true);
    setTimeout(render, 2600);
  }).catch(function (e) {
    openingDoor = false;
    setBtnState('fail', '开门失败');
    var msg = (e && (e.msg || e.message)) || '';
    if (openMethod === 'NFC') {
      var alt = document.getElementById('alt-ble');
      if (alt) alt.style.display = 'inline-block';
      if (!msg || msg.indexOf('NFC') >= 0 || msg.indexOf('标签') >= 0) {
        msg = msg || '未检测到 NFC 标签，请确认手机 NFC 已开启、屏幕已解锁，并将手机背面贴紧门锁感应区';
      }
    }
    openTip(msg || '请将手机靠近门锁后重试');
    if (openMethod === 'NFC' || openMethod === '蓝牙') {
      reportOpen(deviceId, openMethod === 'NFC' ? 2 : 1, (e && e.seq) || 0, false, msg);
    }
  });
}
/* NFC 开门：本地构造 0xB1 指令，NfcA 裸帧直传（移植自开源验证实现） */
function nfcOpenFlow(deviceId, isRetry) {
  return getCredential(deviceId).then(function (cred) {
    if (!hasNative() || !window.ZlNative.nfcOpen) throw { msg: '当前版本不支持 NFC 开门' };
    var raw;
    try {
      raw = window.ZlNative.nfcOpen(String(deviceId), String(cred.projectId || 0), cred.chainKey || '');
    } catch (e) {
      throw { msg: 'NFC 调用失败: ' + e };
    }
    var r;
    try { r = JSON.parse(raw); } catch (e) { throw { msg: 'NFC 响应解析失败' }; }
    if (r.newKey) {
      localStorage.setItem('zl_chainkey_' + deviceId, r.newKey);
      if (API.dorm && API.dorm.items) {
        API.dorm.items.forEach(function (it) { if (String(it.deviceId) === String(deviceId)) it.chainKey = r.newKey; });
      }
    }
    try { window.ZlNative.clearNfcTag(); } catch (e) {}
    if (!r.ok) {
      // 11 已过有效期 / 12 离线次数用完 / 13 凭证更新失败 / 14 用户已删除 / 15 项目ID不一致
      if ([11, 12, 13, 14, 15].indexOf(r.code) >= 0 && !isRetry) {
        openStep('凭证失效(' + r.code + ')，正在同步后重试…');
        localStorage.removeItem('zl_chainkey_' + deviceId);
        API.dorm = null;
        return fetchDorm().catch(function () {}).then(function () {
          return nfcOpenFlow(deviceId, true);
        });
      }
      try { window.ZlNative.clearNfcTag(); } catch (e) {}
      throw { msg: r.msg || ('NFC 开门失败(' + r.code + ')'), code: r.code };
    }
    return r;
  });
}
/* ============ 绑定寝室 ============ */
function viewBind() {
  appEl.innerHTML =
    topbar('绑定寝室', true) +
    '<div class="page">' +
    '  <div class="field" style="margin-top:4px"><input id="q-name" type="text" placeholder="输入学校名称搜索">' +
    '  <button class="code-btn" id="q-btn">搜索</button></div>' +
    '  <div class="page-title">学校 / 项目</div>' +
    '  <div id="project-list"><div class="empty">输入名称后点击搜索</div></div>' +
    '  <div class="page-title">寝室门锁</div><div id="lock-list"><div class="empty">加载中…</div></div>' +
    '  <div id="bind-dbg" style="font-size:12px;color:var(--text-2);padding:8px 16px;word-break:break-all"></div>' +
    '</div>';
  document.getElementById('q-btn').onclick = searchProjects;
  document.getElementById('q-name').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') searchProjects(); });
  bdbg('已绑定服务器: ' + (API.projectServer ? API.projectServer.replace('https://', '') : '无（未绑定）'));
  loadLocks();
}
function bdbg(msg) {
  var el = document.getElementById('bind-dbg');
  if (el) el.textContent = msg || '';
}
/* 平台级接口双签名兜底：先平台签名，失败再试 gt 签名 */
function dualGet(path, params) {
  return API.get(path, params, 'platform').catch(function (e1) {
    return API.get(path, params, 'gt').catch(function () { throw e1; });
  });
}
/* 搜索学校项目（原协议 /webapi/projects/list，支持按名称搜索） */
function searchProjects() {
  var name = document.getElementById('q-name').value.trim();
  if (!name) return toast('请输入学校名称');
  bdbg('正在搜索「' + name + '」…');
  var usertype = (API.userInfo && API.userInfo.usertype != null) ? API.userInfo.usertype : '';
  dualGet(API.EP.projectList, { name: name, id: '', is_hide: usertype }).then(function (data) {
    var list = (data && data.projects) || [];
    bdbg('找到 ' + ((data && data.count) || list.length) + ' 个项目');
    document.getElementById('project-list').innerHTML = list.length ? list.map(function (p) {
      var dist = p.distance ? Number(p.distance) : 0;
      var distTxt = dist >= 1000 ? (dist / 1000).toFixed(2) + 'km' : dist > 0 ? dist + 'm' : '';
      return '<div class="row-item"><div><div class="r-label">' + esc(p.projectname || p.name || '') + '</div>' +
        '<div class="r-sub">ID: ' + esc(p.id) + (distTxt ? ' · ' + distTxt : '') + '</div></div>' +
        '<button class="l-btn" style="padding:8px 16px;border:none;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:13px;cursor:pointer" onclick="bindProject(' + Number(p.id) + ')">绑定</button></div>';
    }).join('') : '<div class="empty">没有找到，换个关键词试试</div>';
  }).catch(function (e) {
    bdbg('搜索失败: ' + ((e && e.msg) || ''));
    document.getElementById('project-list').innerHTML = '<div class="empty">搜索失败：' + esc((e && e.msg) || '网络错误') + '</div>';
  });
}
/* 绑定（原协议 /webapi/v2/user/bind_project，参数 phone + project_id） */
function bindProject(pid) {
  var phone = (API.userInfo && API.userInfo.phone) || localStorage.getItem('zl_phone') || '';
  if (!phone) return toast('登录信息缺少手机号，请重新登录');
  bdbg('正在绑定项目 ' + pid + ' …');
  dualGet(API.EP.bindProject, { phone: phone, project_id: pid }).then(function (data) {
    data = data || {};
    var ui = data.user_info;
    if (ui) {
      API.userInfo = Object.assign({}, API.userInfo || {}, ui);
      API.userId = ui.id || API.userId;
      API.identityCode = ui.identity_code || API.identityCode;
      localStorage.setItem('zl_user_id', API.userId);
      localStorage.setItem('zl_id_code', API.identityCode);
    }
    var si = data.server_info || {};
    if (si.server_addr) {
      API.projectServer = si.server_addr;
      localStorage.setItem('zl_project_server', si.server_addr);
    }
    if (si.server_appid) localStorage.setItem('zl_server_appid', si.server_appid);
    if (si.server_id) localStorage.setItem('zl_server_id', si.server_id);
    if (si.appsecret) localStorage.setItem('zl_appsecret', si.appsecret);
    if (si.session_secret) localStorage.setItem('zl_session_secret', si.session_secret);
    localStorage.setItem('zl_project_name', si.projectname || '');
    /* 换绑项目：旧学校的寝室缓存与链码必须清掉，否则会拿旧凭证开新门锁 */
    localStorage.removeItem('zl_dorm_cache');
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('zl_chainkey_') === 0) localStorage.removeItem(k);
    });
    API.dorm = null;
    bdbg('绑定成功！项目服务器: ' + (si.server_addr || '').replace('https://', ''));
    toast('绑定成功');
    loadLocks();
  }).catch(function (e) {
    bdbg('绑定失败: ' + ((e && e.msg) || ''));
    toast((e && e.msg) || '绑定失败');
  });
}
/* 寝室门锁（与原 APP getAddress 同端点） */
function loadLocks() {
  fetchDorm().then(function (dorm) {
    var items = dorm.items || [];
    var addrEl = document.getElementById('bind-dbg');
    if (dorm.address) bdbg('寝室: ' + dorm.address + ' · 门锁 ' + items.length + ' 把');
    document.getElementById('lock-list').innerHTML = items.length ? items.map(function (l) {
      var sub = [];
      if (l.mac) sub.push(l.mac);
      if (l.battery) sub.push('电量 ' + l.battery + '%');
      return '<div class="row-item"><div><div class="r-label">' + esc(l.name || '门锁') + '</div>' +
        '<div class="r-sub">设备ID: ' + esc(l.deviceId) + (sub.length ? ' · ' + esc(sub.join(' · ')) : '') + '</div></div>' +
        '<span style="color:var(--ok);font-size:13px">已绑定</span></div>';
    }).join('') : '<div class="empty">该账号未分配寝室门锁（需宿管在系统中分配）</div>';
  }).catch(function (e) {
    document.getElementById('lock-list').innerHTML = '<div class="empty">门锁信息加载失败：' + esc((e && e.msg) || '') + '</div>';
  });
}

/* ============ 开门记录 ============ */
var HISTORY_CH = { 0: '未知', 1: '蓝牙', 2: 'NFC', 3: '密码', 4: 'IC卡' };
var HISTORY_RES = { 1: '成功', 2: '失败', 3: '拒绝' };
var historyFilter = null;   // null=全部, 1=成功, 2=失败
var historyState = { page: 1, size: 30, rows: [], done: false, loading: false };
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function fmtDT(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
    ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}
/* 只截到分钟，兼容“带秒 / 不带秒 / ISO”三种返回，避免把分钟切掉 */
function historyTime(v) {
  var t = String(v || '').replace('T', ' ');
  var m = t.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/);
  return m ? (m[1] + ' ' + m[2]) : t;
}
function historyItemHtml(g) {
  var res = Number(g.access_result);
  var ch = Number(g.access_channel);
  var cls = res === 1 ? '' : (res === 3 ? ' warn' : ' fail');
  var resText = HISTORY_RES[res] || '未知';
  var chText = HISTORY_CH[ch] || '未知';
  return '<div class="log-item"><div class="dot' + cls + '"></div>' +
    '<div class="log-info"><div class="log-t1">使用' + esc(chText) + '开门 ' + esc(resText) + '</div>' +
    '<div class="log-t2">' + (g.device_name ? esc(g.device_name) : '寝室门锁') + '</div></div>' +
    '<div class="log-time">' + esc(historyTime(g.access_time)) + '</div></div>';
}
function renderHistoryList() {
  var listEl = document.getElementById('log-list');
  if (!listEl) return;
  if (!historyState.rows.length) {
    listEl.innerHTML = '<div class="empty">暂无开门记录</div>';
    return;
  }
  var html = historyState.rows.map(historyItemHtml).join('');
  if (!historyState.done) {
    html += '<button class="btn plain" style="margin-top:12px" onclick="loadHistory()">加载更多</button>';
  }
  listEl.innerHTML = html;
}
function viewHistory() {
  appEl.innerHTML =
    topbar('开门记录', true) +
    '<div class="page">' +
    '  <div class="seg" style="margin-top:8px">' +
    '    <button class="seg-btn' + (historyFilter === null ? ' on' : '') + '" onclick="setHistoryFilter(null)">全部</button>' +
    '    <button class="seg-btn' + (historyFilter === 1 ? ' on' : '') + '" onclick="setHistoryFilter(1)">开门成功</button>' +
    '    <button class="seg-btn' + (historyFilter === 2 ? ' on' : '') + '" onclick="setHistoryFilter(2)">开门失败</button>' +
    '  </div>' +
    '  <div id="log-list"><div class="empty">加载中…</div></div>' +
    '</div>';
  loadHistory(true);
}
function setHistoryFilter(v) {
  historyFilter = v;
  render();
}
/* reset=true 重新从第一页拉；不传则追加下一页 */
function loadHistory(reset) {
  var listEl = document.getElementById('log-list');
  if (!listEl || historyState.loading) return;
  if (reset) {
    historyState = { page: 1, size: 30, rows: [], done: false, loading: false };
    listEl.innerHTML = '<div class="empty">加载中…</div>';
  }
  if (historyState.done) return;
  var staffId = API.userId || localStorage.getItem('zl_user_id') || '';
  if (!staffId) {
    listEl.innerHTML = '<div class="empty">缺少用户信息，请退出后重新登录</div>';
    return;
  }
  var end = new Date();
  var begin = new Date(end.getTime() - 90 * 24 * 3600 * 1000);   // 近 90 天
  var params = {
    page_index: historyState.page, page_size: historyState.size,
    staff_id: staffId,
    access_start_time: fmtDT(new Date(begin.getFullYear(), begin.getMonth(), begin.getDate(), 0, 0, 0)),
    access_end_time: fmtDT(new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59))
  };
  if (historyFilter !== null) params.access_result = historyFilter;

  historyState.loading = true;
  API.get(API.EP.history, params).then(function (data) {
    var rows = (data && data.rows) || [];
    historyState.loading = false;
    historyState.page++;
    historyState.rows = historyState.rows.concat(rows);
    historyState.done = rows.length < historyState.size;
    renderHistoryList();
  }).catch(function (e) {
    historyState.loading = false;
    if (historyState.rows.length) { toast('加载失败：' + ((e && e.msg) || '网络错误')); return; }
    listEl.innerHTML = '<div class="empty">加载失败：' + esc((e && e.msg) || '网络错误') + '</div>' +
      '<button class="btn plain" style="margin-top:10px" onclick="loadHistory(true)">重试</button>';
  });
}

/* ============ 设置 ============ */
function getUnlockPref() { return localStorage.getItem('zl_unlock_pref') || 'auto'; }
function setUnlockPref(p) {
  localStorage.setItem('zl_unlock_pref', p);
  toast(p === 'ble' ? '已设为蓝牙开门' : p === 'nfc' ? '已设为 NFC 开门' : '已设为自动选择');
  render();
}
function viewSettings() {
  var NFC_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5.5 8.5a9 9 0 000 7"/><path d="M9.5 6.5a13 13 0 010 11"/><path d="M13.5 4.5a17 17 0 010 15"/><circle cx="19.5" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg>';
  var nfcOk = hasNative() && window.ZlNative.nfcSupported();
  var nfcOn = nfcOk && window.ZlNative.nfcEnabled();
  var bleOk = hasNative() && window.ZlNative.bleSupported();
  var pref = getUnlockPref();
  var seg = function (val, label) {
    return '<button class="seg-btn' + (pref === val ? ' on' : '') + '" onclick="setUnlockPref(\'' + val + '\')">' + label + '</button>';
  };
  appEl.innerHTML =
    topbar('设置', true) +
    '<div class="page">' +
    '  <div class="g-title">开门方式</div>' +
    '  <div class="group">' +
    '    <div class="seg">' + seg('auto', '自动选择') + seg('ble', '蓝牙') + seg('nfc', 'NFC') + '</div>' +
    '  </div>' +
    '  <div class="g-title">设备能力</div>' +
    '  <div class="group">' +
    '    <div class="g-row"><div class="g-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7.5l10 9-5 3.9V3.6l5 3.9-10 9"/></svg></div>' +
    '      <div class="g-main"><div class="g-label">蓝牙开门</div>' +
    '      <div class="g-sub">' + (bleOk ? '近距离自动连接门锁，无需贴近' : '当前设备不支持蓝牙') + '</div></div>' +
    '      <span class="pill ' + (bleOk ? 'ok' : 'no') + '">' + (bleOk ? '可用' : '不可用') + '</span></div>' +
    '    <div class="g-row"><div class="g-icon green">' + NFC_ICON + '</div>' +
    '      <div class="g-main"><div class="g-label">NFC 开门</div>' +
    '      <div class="g-sub">' + (nfcOk ? (nfcOn ? '已开启，开门时将手机贴近门锁感应区' : '系统 NFC 未开启') : '当前设备不支持 NFC') + '</div></div>' +
    '      <span class="pill ' + (nfcOn ? 'ok' : 'no') + '">' + (nfcOn ? '可用' : (nfcOk ? '未开启' : '不可用')) + '</span></div>' +
    '    <div class="g-row"><div class="g-icon gray">&#9432;</div>' +
    '      <div class="g-main"><div class="g-sub" style="margin-top:0">NFC 开门需将手机背面贴到门锁感应区并停留 1~2 秒；若多次无响应，可改用蓝牙开门</div></div></div>' +
    '  </div>' +
    '  <div class="g-title">维护</div>' +
    '  <div class="group">' +
    '    <div class="g-row"><div class="g-icon gray">&#128260;</div>' +
    '      <div class="g-main"><div class="g-label">重新同步门锁凭证</div>' +
    '      <div class="g-sub">门锁提示「用户已删除 / 凭证失效」时使用，需靠近门锁</div></div>' +
    '      <button class="g-action" style="background:var(--primary-soft);color:var(--primary)" onclick="resyncLock()">同步</button></div>' +
    '    <div class="g-row"><div class="g-icon gray">&#128273;</div>' +
    '      <div class="g-main"><div class="g-label">添加数字钥匙</div>' +
    '      <div class="g-sub">凭证已被删除、或新绑定寝室没有钥匙时使用，需靠近门锁并开启蓝牙</div></div>' +
    '      <button class="g-action" style="background:var(--primary-soft);color:var(--primary)" onclick="activateKey()">激活</button></div>' +
    '    <div class="g-row"><div class="g-icon gray">&#128241;</div>' +
    '      <div class="g-main"><div class="g-label">NFC 标签诊断</div>' +
    '      <div class="g-sub">把手机贴到门锁感应区后点「查看」，确认标签是否被识别</div></div>' +
    '      <button class="g-action" style="background:var(--primary-soft);color:var(--primary)" onclick="nfcDiag()">查看</button></div>' +
    '  </div>' +
    '  <div class="g-title">账号</div>' +
    '  <div class="group">' +
    '    <div class="g-row"><div class="g-icon gray"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8.2" r="3.4"/><path d="M5.2 19.4a6.8 6.8 0 0113.6 0"/></svg></div>' +
    '      <div class="g-main"><div class="g-label">' + esc((API.userInfo && (API.userInfo.name || API.userInfo.nickname)) || '已登录') + '</div>' +
    '      <div class="g-sub">' + esc((API.userInfo && API.userInfo.phone) || localStorage.getItem('zl_phone') || '') + '</div></div>' +
    '      <button class="g-action" onclick="logout()">退出</button></div>' +
    '  </div>' +
    '  <p class="footer-note">住理·开门 · 基于住理生活开放协议</p>' +
    '</div>';
}
/* 重新同步门锁凭证：走服务器在线指令链路，重建门锁上的用户凭证 */
function resyncLock() {
  var lock = curLock || (API.dorm && pickCurrentLock(API.dorm.items));
  var id = lock && (lock.deviceId || lock.device_id);
  if (!id) return toast('未找到门锁，请先绑定寝室');
  confirmDlg('重新同步凭证', '请靠近门锁并保持蓝牙开启，同步过程约需 10 秒。继续？').then(function (ok) {
    if (!ok) return;
    toast('正在同步…');
    onlineOpen(id).then(function () {
      localStorage.removeItem('zl_chainkey_' + id);
      API.dorm = null;
      return fetchDorm().catch(function () {});
    }).then(function () {
      toast('同步成功，请重试开门');
      render();
    }).catch(function (e) {
      toast((e && (e.msg || e.message)) || '同步失败');
    });
  });
}
/* NFC 标签诊断：显示最近一次检测到的标签信息与当前凭证摘要 */
function nfcDiag() {
  if (!hasNative() || !window.ZlNative.nfcLastTag) return toast('当前版本不支持 NFC 诊断');
  var info = {};
  try { info = JSON.parse(window.ZlNative.nfcLastTag() || '{}'); } catch (e) {}
  var lock = curLock || (API.dorm && pickCurrentLock(API.dorm.items));
  var lines = [];
  if (!info.present) {
    lines.push('尚未检测到任何 NFC 标签。');
    lines.push('请把手机背面（摄像头附近）贴到门锁感应区，停留 1~2 秒后再点「查看」。');
  } else {
    lines.push('UID: ' + (info.uid || '-'));
    lines.push('标签类型: ' + (info.techs || '-'));
    if (info.atqa) lines.push('ATQA/SAK: ' + info.atqa + ' / ' + (info.sak || '-'));
    lines.push('UID内嵌设备ID: ' + (info.uidDeviceId ? info.uidDeviceId : '无（非 XN- 格式）'));
    if (lock) {
      var match = info.uidDeviceId && String(info.uidDeviceId) === String(lock.deviceId);
      lines.push('凭证设备ID: ' + lock.deviceId + (info.uidDeviceId ? (match ? '（一致 ✓）' : '（不一致 ⚠）') : ''));
      lines.push('项目ID: ' + (lock.projectId || 0) + ' · 凭证长度: ' + ((lock.chainKey || '').length) + ' 位');
    } else {
      lines.push('当前未加载凭证（请先在主页加载寝室信息）');
    }
  }
  confirmDlg('NFC 诊断', lines.join('\n'));
}
function logout() {
  confirmDlg('退出登录', '确定退出当前账号？').then(function (ok) {
    if (!ok) return;
    ['zl_token', 'zl_dorm_cache', 'zl_project_server', 'zl_server_appid', 'zl_server_id', 'zl_appsecret',
      'zl_session_secret', 'zl_user_id', 'zl_id_code', 'zl_project_name'].forEach(function (k) {
      localStorage.removeItem(k);
    });
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('zl_chainkey_') === 0) localStorage.removeItem(k);
    });
    API.token = '';
    API.dorm = null;
    API.projectServer = '';
    go('#/login');
  });
}

/* ============ 启动 ============ */
API.mode = 'real';
localStorage.setItem('zl_mode', 'real');
/* 启动时静默续期，避免冷启动就撞上过期 token */
if (API.token) { API.refreshToken().catch(function () {}); }
render();
