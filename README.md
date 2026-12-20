# 绘画心理分析-GitCode-文心-智源AI应用大赛  

## 项目简介

基于AI的绘画心理分析应用，集成了在线白板和问卷调查功能。调用百度千帆API，主要使用：

- **ERNIE 4.5 VL** - 利用文心4.5模型的多模态识图核心能力
- **ERNIE 4.5 Turbo** - 利用文心4.5模型对于长上下文理解的核心能力

## 项目结构

### Python主应用

- `main.py` - 主函数，启动显式界面  
- `auth_window.py` - 注册逻辑和界面  
- `painting_analyzer_app.py` - 分析逻辑  
- `psychology_report.py` - 外接大模型，返回分析结果  
- `questionnaire_window.py` - 题库界面逻辑和题库  
- `user_db.py` - MySQL管理的数据库  
- `data/` - 数据库文件  
- `save_images/` - 缓存图片  

### Node.js服务

- `auth/` - 用户认证服务
- `WBO白板/whitebophir/` - 在线绘画白板

### Mongod数据库  
- 本项目依赖于Mongod数据库，确保数据库中有dbName = 'psychology_analysis'; collectionName = 'analysis_records';  

## 安装说明

### 1. Python环境配置

```bash
cd 绘画心理分析v1.1
pip install -r requirements.txt
```

### 2. Node.js服务配置

**首次使用必须安装依赖！**

#### 安装WBO白板依赖

```bash
cd 绘画心理分析v1.1/WBO白板/whitebophir
npm install
```

#### 安装认证服务依赖

```bash
cd 绘画心理分析v1.1/auth
npm install
```

## 运行说明

### 启动认证服务

```bash
cd 绘画心理分析v1.1/auth
node server.js
```

### 启动WBO白板

```bash
cd 绘画心理分析v1.1/WBO白板/whitebophir
npm start
```

### 启动主应用

```bash
cd 绘画心理分析v1.1
python main.py
```

## 配置说明

- 根目录本地 `token.txt` - Python 百度客户端凭证，不进入 Git；必须自行创建。
- API地址：https://qianfan.baidubce.com/v2/app/conversation
- 白板服务器凭证：环境变量 `WENXIN_TOKEN`，或服务器私有的 `WBO白板/whitebophir/server/token.txt`；禁止放入前端静态目录或源码。  

## 依赖要求

- Python 3.7+
- Node.js 12.0+
- npm 6.0+

## 注意事项

⚠️ **重要：** 项目中的 `node_modules` 目录已被忽略，首次使用前必须运行 `npm install` 安装依赖

## 许可证

本项目中由 linyuye 持有版权的原创代码与文档采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。项目内的 WBO/Whitebophir 源码、依赖和其他第三方材料继续遵循各自的许可。

## 2026-12-03 服务器源码同步

- `WBO白板/whitebophir/` 现包含服务器实际白板源码，不再只是无法独立检出的嵌套 Git 指针；保留 WBO 原始许可证。
- `auth/` 同步服务器认证服务：50 MB 请求体、CORS 处理及分析结果 SQLite/MongoDB 双写。
- 根目录保留 GitHub 的百度千帆 Python 客户端；`心理分析/` 单独保留服务器 Coze 版本。两者不是同一个模型后端，不应互相覆盖。运行 Coze 版本前切换到该目录并提供自己的本地 `token.txt`。
- 认证服务启动前必须设置 `JWT_SECRET` 和 `REGISTRATION_INVITE_CODE`。Coze 目录的问卷调用需设置 `SILICONFLOW_API_KEY`。`.env.example` 只列出变量，程序不会自动加载 `.env`。
- 不同步 token、用户数据库、绘画、日志、依赖目录和 Python 缓存。已进入历史的旧凭证必须撤销/轮换；本次提交不重写 Git 历史。
- 本次为源码同步和凭证处理，不代表已完成生产安全加固或端到端验证。生产服务未部署这些改动。
