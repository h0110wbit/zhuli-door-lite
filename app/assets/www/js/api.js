/**
 * 住理·开门 API 层
 * 真实模式：完整复刻原 APP 请求协议（base64 对象编码 + MD5 签名 + 响应解码）
 */

/* ---------- MD5 (blueimp 标准实现) ---------- */
!function(n){"use strict";function d(n,t){var r=(65535&n)+(65535&t);return(n>>16)+(t>>16)+(r>>16)<<16|65535&r}function f(n,t,r,e,o,u){return d((u=d(d(t,n),d(e,u)))<<o|u>>>32-o,r)}function l(n,t,r,e,o,u,c){return f(t&r|~t&e,n,t,o,u,c)}function g(n,t,r,e,o,u,c){return f(t&e|r&~e,n,t,o,u,c)}function v(n,t,r,e,o,u,c){return f(t^r^e,n,t,o,u,c)}function m(n,t,r,e,o,u,c){return f(r^(t|~e),n,t,o,u,c)}function c(n,t){var r,e,o,u;n[t>>5]|=128<<t%32,n[14+(t+64>>>9<<4)]=t;for(var c=1732584193,f=-271733879,i=-1732584194,a=271733878,h=0;h<n.length;h+=16)c=l(r=c,e=f,o=i,u=a,n[h],7,-680876936),a=l(a,c,f,i,n[h+1],12,-389564586),i=l(i,a,c,f,n[h+2],17,606105819),f=l(f,i,a,c,n[h+3],22,-1044525330),c=l(c,f,i,a,n[h+4],7,-176418897),a=l(a,c,f,i,n[h+5],12,1200080426),i=l(i,a,c,f,n[h+6],17,-1473231341),f=l(f,i,a,c,n[h+7],22,-45705983),c=l(c,f,i,a,n[h+8],7,1770035416),a=l(a,c,f,i,n[h+9],12,-1958414417),i=l(i,a,c,f,n[h+10],17,-42063),f=l(f,i,a,c,n[h+11],22,-1990404162),c=l(c,f,i,a,n[h+12],7,1804603682),a=l(a,c,f,i,n[h+13],12,-40341101),i=l(i,a,c,f,n[h+14],17,-1502002290),c=g(c,f=l(f,i,a,c,n[h+15],22,1236535329),i,a,n[h+1],5,-165796510),a=g(a,c,f,i,n[h+6],9,-1069501632),i=g(i,a,c,f,n[h+11],14,643717713),f=g(f,i,a,c,n[h],20,-373897302),c=g(c,f,i,a,n[h+5],5,-701558691),a=g(a,c,f,i,n[h+10],9,38016083),i=g(i,a,c,f,n[h+15],14,-660478335),f=g(f,i,a,c,n[h+4],20,-405537848),c=g(c,f,i,a,n[h+9],5,568446438),a=g(a,c,f,i,n[h+14],9,-1019803690),i=g(i,a,c,f,n[h+3],14,-187363961),f=g(f,i,a,c,n[h+8],20,1163531501),c=g(c,f,i,a,n[h+13],5,-1444681467),a=g(a,c,f,i,n[h+2],9,-51403784),i=g(i,a,c,f,n[h+7],14,1735328473),c=v(c,f=g(f,i,a,c,n[h+12],20,-1926607734),i,a,n[h+5],4,-378558),a=v(a,c,f,i,n[h+8],11,-2022574463),i=v(i,a,c,f,n[h+11],16,1839030562),f=v(f,i,a,c,n[h+14],23,-35309556),c=v(c,f,i,a,n[h+1],4,-1530992060),a=v(a,c,f,i,n[h+4],11,1272893353),i=v(i,a,c,f,n[h+7],16,-155497632),f=v(f,i,a,c,n[h+10],23,-1094730640),c=v(c,f,i,a,n[h+13],4,681279174),a=v(a,c,f,i,n[h],11,-358537222),i=v(i,a,c,f,n[h+3],16,-722521979),f=v(f,i,a,c,n[h+6],23,76029189),c=v(c,f,i,a,n[h+9],4,-640364487),a=v(a,c,f,i,n[h+12],11,-421815835),i=v(i,a,c,f,n[h+15],16,530742520),c=m(c,f=v(f,i,a,c,n[h+2],23,-995338651),i,a,n[h],6,-198630844),a=m(a,c,f,i,n[h+7],10,1126891415),i=m(i,a,c,f,n[h+14],15,-1416354905),f=m(f,i,a,c,n[h+5],21,-57434055),c=m(c,f,i,a,n[h+12],6,1700485571),a=m(a,c,f,i,n[h+3],10,-1894986606),i=m(i,a,c,f,n[h+10],15,-1051523),f=m(f,i,a,c,n[h+1],21,-2054922799),c=m(c,f,i,a,n[h+8],6,1873313359),a=m(a,c,f,i,n[h+15],10,-30611744),i=m(i,a,c,f,n[h+6],15,-1560198380),f=m(f,i,a,c,n[h+13],21,1309151649),c=m(c,f,i,a,n[h+4],6,-145523070),a=m(a,c,f,i,n[h+11],10,-1120210379),i=m(i,a,c,f,n[h+2],15,718787259),f=m(f,i,a,c,n[h+9],21,-343485551),c=d(c,r),f=d(f,e),i=d(i,o),a=d(a,u);return[c,f,i,a]}function i(n){for(var t="",r=32*n.length,e=0;e<r;e+=8)t+=String.fromCharCode(n[e>>5]>>>e%32&255);return t}function a(n){var t=[];for(t[(n.length>>2)-1]=void 0,e=0;e<t.length;e+=1)t[e]=0;for(var r=8*n.length,e=0;e<r;e+=8)t[e>>5]|=(255&n.charCodeAt(e/8))<<e%32;return t}function e(n){for(var t,r="0123456789abcdef",e="",o=0;o<n.length;o+=1)t=n.charCodeAt(o),e+=r.charAt(t>>>4&15)+r.charAt(15&t);return e}function r(n){return unescape(encodeURIComponent(n))}function o(n){return i(c(a(n=r(n)),8*n.length))}function u(n,t){return function(n,t){var r,e=a(n),o=[],u=[];for(o[15]=u[15]=void 0,16<e.length&&(e=c(e,8*n.length)),r=0;r<16;r+=1)o[r]=909522486^e[r],u[r]=1549556828^e[r];return t=c(o.concat(a(t)),512+8*t.length),i(c(u.concat(t),640))}(r(n),r(t))}function t(n,t,r){return t?r?u(t,n):e(u(t,n)):r?o(n):e(o(n))}"function"==typeof define&&define.amd?define(function(){return t}):"object"==typeof module&&module.exports?module.exports=t:n.md5=t}(typeof globalThis!=="undefined"?globalThis:this);
//# sourceMappingURL=md5.min.js.map

/* ---------- API 客户端 ---------- */
var API = {
  mode: 'real',
  base: 'https://pm.whxinna.com',
  secretKey: '6d5dbb85b949447a95ff8fda9a9b759b',   // 原包内嵌密钥，照实复刻
  token: localStorage.getItem('zl_token') || '',
  userInfo: null,
  projectServer: localStorage.getItem('zl_project_server') || '',
  userId: localStorage.getItem('zl_user_id') || '',
  identityCode: localStorage.getItem('zl_id_code') || '',

  EP: {
    login: '/webapi/users/login',
    getLoginCode: '/webapi/users/get_login_code',
    getResetPwdCode: '/webapi/users/sendresetpwdSMS',
    resetpwd: '/webapi/users/resetpwd',
    projectList: '/webapi/projects/list',
    getProjectByArea: '/webapi/projects/getbyarea',
    bindProject: '/webapi/v2/user/bind_project',
    unbindProject: '/webapi/users/unbind',
    historyProjects: '/webapi/users/history_projects',
    doorLockList: '/webapi/v1/door_lock/list',
    address: '/webapi/v1/student/accommodation/details',
    staffCredentials: '/webapi/v1/staff/credentials',
    credentials: '/webapi/v1/staff/door_lock/credentials',
    createCredential: '/webapi/v1/door_lock/credential/create',
    deleteCredential: '/webapi/v1/door_lock/credential/delete',
    updatePassword: '/webapi/v1/door_lock/credential/update/value',
    history: '/webapi/v1/door_lock/access/logs',
    uploadOpen: '/webapi/v1/door_lock/access/create',
    nfcCommandCreate: '/webapi/v1/door_lock/command/create',
    nfcParse: '/webapi/v1/door_lock/command/parse',
    nfcSendPack: '/webapi/v1/door_lock/command/nfc/send_pack',
    nfcResponse: '/webapi/v1/door_lock/command/nfc/activate/response',
    nfcAssemble: '/webapi/v1/door_lock/command/nfc/active/assemble',
    commandParse: '/webapi/v1/door_lock/command/parse',
    alipayAuthInfo: '/webapi/oauth/alipay/auth_info',
    alipayLogin: '/webapi/oauth/login',
    refreshToken: '/webapi/v2/user/refresh_token'
  },

  /* --- 协议复刻（与原包 JS 逐行对应） --- */
  b64encode: function (str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g,
      function (m, p) { return String.fromCharCode(parseInt(p, 16)); }));
  },
  b64decode: function (s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    var pad = (4 - s.length % 4) % 4;
    var bin = atob(s + '='.repeat(pad));
    return decodeURIComponent(bin.split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
  },
  toQueryString: function (obj) {
    return Object.keys(obj)
      .filter(function (k) { return obj[k] !== undefined && obj[k] !== '' && obj[k] !== null; })
      .sort()
      .map(function (k) { return k + '=' + JSON.stringify(obj[k]); })
      .join('&');
  },
  getSign: function (params) {
    var p = JSON.parse(JSON.stringify(params));
    delete p.sign;
    var qs = this.toQueryString(p).replace(/"/g, '').replace(/ /g, '');
    return md5(qs + '&key=' + this.secretKey).toUpperCase();
  },
  beforeRequest: function (params) {
    var out = {};
    for (var k in params) {
      if (typeof params[k] === 'object' && params[k] !== null) {
        out['base64_' + k] = this.b64encode(JSON.stringify(params[k])).replace(/\+/g, '-').replace(/\//g, '_');
      } else {
        out[k] = params[k];
      }
    }
    out.timestamp = String(Math.floor(Date.now() / 1000));
    out.noncestr = (function (n) {
      var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '';
      for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * 62));
      return s;
    })(32);
    out.sign = this.getSign(out);
    return out;
  },

  /* gt 签名（项目级接口）：自动注入登录态参数，密钥优先项目密钥（照搬 SEU-Door-Unlock 验证实现） */
  gtParams: function (params) {
    var p = JSON.parse(JSON.stringify(params || {}));
    var uid = this.userId || localStorage.getItem('zl_user_id') || '';
    var pid = localStorage.getItem('zl_server_appid') || '';
    var appid = localStorage.getItem('zl_server_id') || '';
    var idc = this.identityCode || localStorage.getItem('zl_id_code') || '';
    if (uid && !p.user_id) p.user_id = uid;
    if (pid && !p.pid) p.pid = pid;
    if (appid && !p.appid) p.appid = appid;
    if (idc && !p.identitycode) p.identitycode = idc;
    return p;
  },
  gtKey: function () {
    return localStorage.getItem('zl_session_secret') || localStorage.getItem('zl_appsecret') || this.secretKey;
  },
  /** 项目级接口签名（含 gt 参数与项目密钥） */
  beforeGtRequest: function (params) {
    var out = this.gtParams(params);
    for (var k in out) {
      if (typeof out[k] === 'object' && out[k] !== null) {
        out['base64_' + k] = this.b64encode(JSON.stringify(out[k])).replace(/\+/g, '-').replace(/\//g, '_');
        delete out[k];
      }
    }
    out.timestamp = String(Math.floor(Date.now() / 1000));
    out.noncestr = (function (n) {
      var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '';
      for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * 62));
      return s;
    })(32);
    out.sign = this.getSignWithKey(out, this.gtKey());
    return out;
  },
  getSignWithKey: function (params, key) {
    var p = JSON.parse(JSON.stringify(params));
    delete p.sign;
    var qs = this.toQueryString(p).replace(/"/g, '').replace(/ /g, '');
    return md5(qs + '&key=' + key).toUpperCase();
  },

  request: function (method, path, params, mode) {
    params = params || {};
    var self = this;
    // 签名方式分接口：
    //  - 平台级（登录/验证码/搜索项目/绑定项目）：全局密钥 + Authorization
    //  - 项目级（门锁列表/凭证/开门命令）：gt 签名（登录态参数 + 项目密钥）
    var PLATFORM_PATHS = [this.EP.login, this.EP.getLoginCode, this.EP.getResetPwdCode, this.EP.resetpwd,
      this.EP.projectList, this.EP.bindProject, this.EP.getProjectByArea, this.EP.unbindProject,
      this.EP.alipayAuthInfo, this.EP.alipayLogin];
    var isPlatform = mode ? (mode === 'platform') : PLATFORM_PATHS.indexOf(path) >= 0;
    var useAuth = !(mode === 'noauth');
    /* 每次执行都重新签名，token 刷新后才能带上新凭证 */
    function exec() {
      var data = isPlatform ? self.beforeRequest(params) : self.beforeGtRequest(params);
      var qs = Object.keys(data).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
      }).join('&');
      // 平台级接口走 pm；项目级接口（门锁/凭证/命令）走项目专属服务器
      var base = isPlatform ? self.base : (self.projectServer || self.base);
      var headers = useAuth ? { 'Authorization': self.token } : {};
      return self.rawGet(base + path + '?' + qs, headers).then(function (o) {
        return self.handleResponse(o);
      });
    }
    return this._withRefresh(exec);
  },
  get: function (path, params, mode) { return this.request('GET', path, params, mode); },
  post: function (path, params, mode) { return this.request('POST', path, params, mode); },

  /** 登录态失效时先刷新 token 再重试一次；刷新也失败才回登录页 */
  _withRefresh: function (exec) {
    var self = this;
    function expired() {
      self.token = '';
      localStorage.removeItem('zl_token');
      if (location.hash.indexOf('#/login') !== 0) location.hash = '#/login';
      return { msg: '登录已失效，请重新登录' };
    }
    return exec().catch(function (e) {
      if (!e || !e.loginExpired || !self.token) throw e;
      return self.refreshToken().then(function () {
        /* 刷新成功：重发一次；若仍然失效才退出登录 */
        return exec().catch(function (e2) {
          if (e2 && e2.loginExpired) throw expired();
          throw e2;
        });
      }, function () {
        throw expired();
      });
    });
  },

  /** 续期登录态：GET /webapi/v2/user/refresh_token（平台签名），返回新的 platform token */
  _refreshing: null,
  refreshToken: function () {
    var self = this;
    if (this._refreshing) return this._refreshing;
    var phone = localStorage.getItem('zl_phone') || '';
    if (!phone || !this.token) return Promise.reject({ msg: '缺少登录信息' });
    var params = {
      phone: phone,
      appVersion: (typeof window.ZlNative !== 'undefined' && window.ZlNative.appVersion)
        ? window.ZlNative.appVersion() : 'web',
      systemType: 'android',
      systemVersion: (function () {
        var m = (navigator.userAgent || '').match(/Android[\s\/]([\d.]+)/);
        return m ? m[1] : '';
      })(),
      deviceModel: 'android',
      deviceToken: '',
      user_extends: { isAlipayAppExist: false },
      pId: localStorage.getItem('zl_server_appid') || ''
    };
    var signed = this.beforeRequest(params);
    var qs = Object.keys(signed).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(signed[k]);
    }).join('&');
    var url = this.base + this.EP.refreshToken + '?' + qs;
    this._refreshing = this.rawGet(url, { 'Authorization': this.token }).then(function (o) {
      var data = self.decodeData(o);
      if (!data || !data.token) throw { msg: (o && (o.msg || o.message)) || '刷新登录态失败' };
      self.token = data.token;
      localStorage.setItem('zl_token', data.token);
      self._refreshing = null;
      return data;
    }, function (e) {
      self._refreshing = null;
      throw e;
    });
    return this._refreshing;
  },

  handleResponse: function (o) {
    if (o.msg === '登录信息已失效，请重新登录！') {
      /* 交给 _withRefresh 处理：先尝试续期，失败再回登录页 */
      throw { msg: '登录已失效', loginExpired: true };
    }
    if (o.result) {
      if (o.data !== undefined && o.data !== null) {
        try { o.data = JSON.parse(this.b64decode(o.data)); } catch (e) { /* 保留原文 */ }
      }
      return o.data;
    }
    var emsg = o.msg || o.message || o.err_msg || '';
    throw { msg: emsg || ('请求失败' + (o.code ? '(' + o.code + ')' : '')), code: o.code, raw: JSON.stringify(o).slice(0, 200) };
  },

  nativeHttpId: 0,
  /** 原生/fetch 通用：直接请求完整 URL，返回解析后的 JSON */
  rawGet: function (url, headers) {
    var self = this;
    headers = headers || {};
    if (typeof window.ZlNative !== 'undefined' && window.ZlNative.httpRequest) {
      return new Promise(function (resolve, reject) {
        var cbId = 'cb' + (++self.nativeHttpId) + '_' + Date.now();
        var done = false;
        self['_cb_' + cbId] = function (resp) {
          if (done) return;
          done = true;
          delete self['_cb_' + cbId];
          if (!resp.status) return reject({ msg: '网络错误: ' + (resp.error || '无响应'), raw: '' });
          var body = resp.body || '';
          try { resolve(JSON.parse(body)); }
          catch (e) { reject({ msg: '响应解析失败(HTTP ' + resp.status + ')', raw: body.slice(0, 200) }); }
        };
        window.__nativeHttpCb = function (resp) {
          if (self['_cb_' + resp.cb]) self['_cb_' + resp.cb](resp);
        };
        try {
          window.ZlNative.httpRequest(url, 'GET', JSON.stringify(headers), '', cbId);
        } catch (e) { reject({ msg: '原生网络模块异常: ' + e }); return; }
        setTimeout(function () {
          if (!done) {
            done = true;
            delete self['_cb_' + cbId];
            reject({ msg: '请求超时（10秒）', raw: '' });
          }
        }, 10000);
      });
    }
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
    return fetch(url, { method: 'GET', headers: headers, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        if (timer) clearTimeout(timer);
        try { return JSON.parse(t); }
        catch (e) { throw { msg: '响应解析失败(HTTP?)', raw: t.slice(0, 200) }; }
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        if (e && e.msg) throw e;
        if ((e && e.name) === 'AbortError') throw { msg: '请求超时（10秒）', raw: '' };
        throw { msg: '网络连接失败: ' + (e && e.message || ''), raw: '' };
      });
  },

  /** 原生/fetch 通用 POST（表单） */
  rawPost: function (url, headers, body) {
    var self = this;
    headers = headers || {};
    if (typeof window.ZlNative !== 'undefined' && window.ZlNative.httpRequest) {
      return new Promise(function (resolve, reject) {
        var cbId = 'cb' + (++self.nativeHttpId) + '_' + Date.now();
        var done = false;
        self['_cb_' + cbId] = function (resp) {
          if (done) return;
          done = true;
          delete self['_cb_' + cbId];
          if (!resp.status) return reject({ msg: '网络错误: ' + (resp.error || '无响应') });
          try { resolve(JSON.parse(resp.body || '{}')); }
          catch (e) { reject({ msg: '响应解析失败(HTTP ' + resp.status + ')', raw: (resp.body || '').slice(0, 200) }); }
        };
        window.__nativeHttpCb = function (resp) {
          if (self['_cb_' + resp.cb]) self['_cb_' + resp.cb](resp);
        };
        try { window.ZlNative.httpRequest(url, 'POST', JSON.stringify(headers), body || '', cbId); }
        catch (e) { reject({ msg: '原生网络模块异常: ' + e }); return; }
        setTimeout(function () {
          if (!done) { done = true; delete self['_cb_' + cbId]; reject({ msg: '请求超时（10秒）' }); }
        }, 10000);
      });
    }
    return fetch(url, { method: 'POST', headers: headers, body: body }).then(function (r) { return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw { msg: '响应解析失败' }; } });
  },

  /** 项目级 POST（gt 签名 + 表单体） */
  postForm: function (path, params) {
    var self = this;
    function exec() {
      var data = self.beforeGtRequest(params || {});
      var qs = Object.keys(data).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
      }).join('&');
      var url = (self.projectServer || self.base) + path;
      var headers = { 'Authorization': self.token, 'Content-Type': 'application/x-www-form-urlencoded' };
      return self.rawPost(url, headers, qs).then(function (o) { return self.handleResponse(o); });
    }
    return this._withRefresh(exec);
  },

  /** 解码响应 data 字段（base64 → JSON） */
  decodeData: function (o) {
    if (o && o.data !== undefined && o.data !== null && typeof o.data === 'string') {
      try { return JSON.parse(this.b64decode(o.data)); } catch (e) { return o.data; }
    }
    return o ? o.data : o;
  }
};
