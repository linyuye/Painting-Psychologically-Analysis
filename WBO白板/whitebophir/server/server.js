var app = require("http").createServer(handler),
  sockets = require("./sockets.js"),
  { log, monitorFunction } = require("./log.js"),
  path = require("path"),
  fs = require("fs"),
  crypto = require("crypto"),
  serveStatic = require("serve-static"),
  createSVG = require("./createSVG.js"),
  templating = require("./templating.js"),
  config = require("./configuration.js"),
  polyfillLibrary = require("polyfill-library"),
  check_output_directory = require("./check_output_directory.js"),
  jwtauth = require("./jwtauth.js");
jwtBoardName = require("./jwtBoardnameAuth.js");

// 文心一言API代理所需的依赖
const https = require("https");
const http = require("http");

var MIN_NODE_VERSION = 10.0;

if (parseFloat(process.versions.node) < MIN_NODE_VERSION) {
  console.warn(
    "!!! You are using node " +
      process.version +
      ", wbo requires at least " +
      MIN_NODE_VERSION +
      " !!!",
  );
}

check_output_directory(config.HISTORY_DIR);

// Credentials stay on the server; never serve them from client-data.
const APP_ID = process.env.WENXIN_APP_ID || 'd1534299-f286-48b6-98e8-f98594b36336';
let WENXIN_TOKEN = (process.env.WENXIN_TOKEN || '').trim();
if (!WENXIN_TOKEN) {
  const tokenPath = path.join(__dirname, 'token.txt');
  try {
    if (fs.existsSync(tokenPath)) {
      WENXIN_TOKEN = fs.readFileSync(tokenPath, 'utf-8').trim();
    }
  } catch (err) {
    log('wenxin-token-error', { error: err.toString() });
  }
}
log('wenxin-token', { loaded: Boolean(WENXIN_TOKEN) });

// 存储文心一言会话ID
const conversationMap = new Map();

sockets.start(app);

app.listen(config.PORT, config.HOST);
log("server started", { port: config.PORT });

var CSP = [
  "default-src * 'unsafe-inline' 'unsafe-eval'",
  "style-src * 'unsafe-inline'",
  "script-src * 'unsafe-inline' 'unsafe-eval'",  // 明确脚本来源
  "img-src * data: blob:",  // 允许所有图片来源，包括data和blob
  "connect-src *",  // 允许所有连接，已包含ws和wss
  "object-src 'none'"  // 增强安全性，禁止object标签
].join('; ');

var fileserver = serveStatic(config.WEBROOT, {
  maxAge: 2 * 3600 * 1000,
  setHeaders: function (res) {
    res.setHeader("X-UA-Compatible", "IE=Edge");
    res.setHeader("Content-Security-Policy", CSP);
    // 允许跨域访问
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Credentials", "true");
  },
});

var errorPage = fs.readFileSync(path.join(config.WEBROOT, "error.html"));
function serveError(request, response) {
  return function (err) {
    log("error", { error: err && err.toString(), url: request.url });
    response.writeHead(err ? 500 : 404, { "Content-Length": errorPage.length });
    response.end(errorPage);
  };
}

/**
 * Write a request to the logs
 * @param {import("http").IncomingMessage} request
 */
function logRequest(request) {
  log("connection", {
    ip: request.socket.remoteAddress,
    original_ip:
      request.headers["x-forwarded-for"] || request.headers["forwarded"],
    user_agent: request.headers["user-agent"],
    referer: request.headers["referer"],
    language: request.headers["accept-language"],
    url: request.url,
  });
}

/**
 * @type {import('http').RequestListener}
 */
function handler(request, response) {
  try {
    handleRequestAndLog(request, response);
  } catch (err) {
    console.trace(err);
    response.writeHead(500, { "Content-Type": "text/plain" });
    response.end(err.toString());
  }
}

const boardTemplate = new templating.BoardTemplate(
  path.join(config.WEBROOT, "board.html"),
);
const indexTemplate = new templating.Template(
  path.join(config.WEBROOT, "index.html"),
);

/**
 * Throws an error if the given board name is not allowed
 * @param {string} boardName
 * @throws {Error}
 */
function validateBoardName(boardName) {
  if (/^[\w%\-_~()]*$/.test(boardName)) return boardName;
  throw new Error("Illegal board name: " + boardName);
}

/**
 * @type {import('http').RequestListener}
 */
function handleRequest(request, response) {
  var parsedUrl = new URL(request.url, "http://wbo/");
  var parts = parsedUrl.pathname.split("/");

  if (parts[0] === "") parts.shift();

  var fileExt = path.extname(parsedUrl.pathname);
  var staticResources = [".js", ".css", ".svg", ".ico", ".png", ".jpg", "gif"];
  // If we're not being asked for a file, then we should check permissions.
  var isModerator = false;
  if (!staticResources.includes(fileExt)) {
    isModerator = jwtauth.checkUserPermission(parsedUrl);
  }

  switch (parts[0]) {
    case "boards":
      // "boards" refers to the root directory
      if (parts.length === 1) {
        // '/boards?board=...' This allows html forms to point to boards
        var boardName = parsedUrl.searchParams.get("board") || "anonymous";
        jwtBoardName.checkBoardnameInToken(parsedUrl, boardName);
        var headers = { Location: "boards/" + encodeURIComponent(boardName) };
        response.writeHead(301, headers);
        response.end();
      } else if (parts.length === 2 && parsedUrl.pathname.indexOf(".") === -1) {
        var boardName = validateBoardName(parts[1]);
        jwtBoardName.checkBoardnameInToken(parsedUrl, boardName);
        boardTemplate.serve(request, response, isModerator);
        // If there is no dot and no directory, parts[1] is the board name
      } else {
        request.url = "/" + parts.slice(1).join("/");
        fileserver(request, response, serveError(request, response));
      }
      break;

    case "download":
      var boardName = validateBoardName(parts[1]),
        history_file = path.join(
          config.HISTORY_DIR,
          "board-" + boardName + ".json",
        );
      jwtBoardName.checkBoardnameInToken(parsedUrl, boardName);
      if (parts.length > 2 && /^[0-9A-Za-z.\-]+$/.test(parts[2])) {
        history_file += "." + parts[2] + ".bak";
      }
      log("download", { file: history_file });
      fs.readFile(history_file, function (err, data) {
        if (err) return serveError(request, response)(err);
        response.writeHead(200, {
          "Content-Type": "application/json",
          "Content-Disposition": 'attachment; filename="' + boardName + '.wbo"',
          "Content-Length": data.length,
        });
        response.end(data);
      });
      break;

    case "export":
    case "preview":
      var boardName = validateBoardName(parts[1]),
        history_file = path.join(
          config.HISTORY_DIR,
          "board-" + boardName + ".json",
        );
      jwtBoardName.checkBoardnameInToken(parsedUrl, boardName);
      response.writeHead(200, {
        "Content-Type": "image/svg+xml",
        "Content-Security-Policy": CSP,
        "Cache-Control": "public, max-age=30",
      });
      var t = Date.now();
      createSVG
        .renderBoard(history_file, response)
        .then(function () {
          log("preview", { board: boardName, time: Date.now() - t });
          response.end();
        })
        .catch(function (err) {
          log("error", { error: err.toString(), stack: err.stack });
          response.end("<text>Sorry, an error occured</text>");
        });
      break;

    case "random":
      var name = crypto
        .randomBytes(32)
        .toString("base64")
        .replace(/[^\w]/g, "-");
      response.writeHead(307, { Location: "boards/" + name });
      response.end(name);
      break;

    case "polyfill.js": // serve tailored polyfills
    case "polyfill.min.js":
      polyfillLibrary
        .getPolyfillString({
          uaString: request.headers["user-agent"],
          minify: request.url.endsWith(".min.js"),
          features: {
            default: { flags: ["gated"] },
            es5: { flags: ["gated"] },
            es6: { flags: ["gated"] },
            es7: { flags: ["gated"] },
            es2017: { flags: ["gated"] },
            es2018: { flags: ["gated"] },
            es2019: { flags: ["gated"] },
            "performance.now": { flags: ["gated"] },
          },
        })
        .then(function (bundleString) {
          response.setHeader(
            "Cache-Control",
            "private, max-age=172800, stale-while-revalidate=1728000",
          );
          response.setHeader("Vary", "User-Agent");
          response.setHeader("Content-Type", "application/javascript");
          response.end(bundleString);
        });
      break;

    case "api":
      // 文心一言 API 代理
      if (parts[1] === "wenxin") {
        handleWenxinProxy(request, response, parts.slice(2), parsedUrl);
      } else {
        serveError(request, response)();
      }
      break;

    case "": // Index page
      logRequest(request);
      if (config.DEFAULT_BOARD) {
        response.writeHead(302, {
          Location: "boards/" + encodeURIComponent(config.DEFAULT_BOARD),
        });
        response.end(name);
      } else indexTemplate.serve(request, response);
      break;

    default:
      fileserver(request, response, serveError(request, response));
  }
}

const handleRequestAndLog = monitorFunction(handleRequest);

/**
 * 文心一言 API 代理处理函数
 */
function handleWenxinProxy(request, response, pathParts, parsedUrl) {
  // 设置 CORS 头
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  
  // 处理 OPTIONS 预检请求
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const action = pathParts[0]; // create-conversation, upload-image, send-message

  if (!WENXIN_TOKEN) {
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ success: false, error: "服务器未配置文心一言 Token" }));
    return;
  }

  // 收集请求体
  let body = [];
  request.on('data', chunk => body.push(chunk));
  request.on('end', () => {
    const bodyStr = Buffer.concat(body).toString();
    
    switch (action) {
      case "create-conversation":
        createWenxinConversation(response, bodyStr);
        break;
      case "upload-image":
        uploadImageToWenxin(response, bodyStr);
        break;
      case "send-message":
        sendWenxinMessage(response, bodyStr);
        break;
      default:
        response.writeHead(404, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ success: false, error: "Unknown API endpoint" }));
    }
  });
}

/**
 * 创建文心一言对话
 */
function createWenxinConversation(response, bodyStr) {
  // 从请求体中获取 app_id，如果没有则使用默认值
  let appId = APP_ID;
  if (bodyStr) {
    try {
      const body = JSON.parse(bodyStr);
      if (body.app_id) {
        appId = body.app_id;
        console.log('使用请求中的 app_id:', appId);
      }
    } catch (e) {
      console.log('解析请求体失败，使用默认 app_id');
    }
  }
  
  const postData = JSON.stringify({ app_id: appId });
  
  const options = {
    hostname: 'qianfan.baidubce.com',
    port: 443,
    path: '/v2/app/conversation',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${WENXIN_TOKEN}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      response.writeHead(res.statusCode, { 
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      });
      response.end(data);
    });
  });

  req.on('error', (e) => {
    log('wenxin-error', { error: e.toString() });
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ success: false, error: e.message }));
  });

  req.write(postData);
  req.end();
}

/**
 * 上传图片到文心一言（使用multipart/form-data）
 */
function uploadImageToWenxin(response, bodyStr) {
  try {
    const bodyData = JSON.parse(bodyStr);
    const { app_id, conversation_id, image, filename } = bodyData;
    
    // 将 Base64 转换为 Buffer
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');
    
    // 构建 multipart/form-data
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const parts = [];
    
    // app_id 字段
    parts.push(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="app_id"\r\n\r\n` +
      `${app_id}\r\n`
    );
    
    // conversation_id 字段
    parts.push(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="conversation_id"\r\n\r\n` +
      `${conversation_id}\r\n`
    );
    
    // file 字段
    parts.push(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${filename || 'drawing.png'}"\r\n` +
      `Content-Type: image/png\r\n\r\n`
    );
    
    const header = Buffer.from(parts.join(''), 'utf8');
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
    const payload = Buffer.concat([header, imageBuffer, footer]);
    
    const options = {
      hostname: 'qianfan.baidubce.com',
      port: 443,
      path: '/v2/app/conversation/file/upload',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WENXIN_TOKEN}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': payload.length
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        response.writeHead(res.statusCode, { 
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*"
        });
        response.end(data);
      });
    });

    req.on('error', (e) => {
      log('wenxin-upload-error', { error: e.toString() });
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: false, error: e.message }));
    });

    req.write(payload);
    req.end();
  } catch (e) {
    log('wenxin-upload-parse-error', { error: e.toString() });
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ success: false, error: e.message }));
  }
}

/**
 * 发送文心一言消息（包括图片和问卷分析）
 */
function sendWenxinMessage(response, bodyStr) {
  const options = {
    hostname: 'qianfan.baidubce.com',
    port: 443,
    path: '/v2/app/conversation/runs',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${WENXIN_TOKEN}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(bodyStr)
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      response.writeHead(res.statusCode, { 
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      });
      response.end(data);
    });
  });

  req.on('error', (e) => {
    log('wenxin-error', { error: e.toString() });
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ success: false, error: e.message }));
  });

  req.write(bodyStr);
  req.end();
}

module.exports = app;
