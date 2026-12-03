// 保存分析结果到MongoDB
const { MongoClient } = require('mongodb');
const uri = 'mongodb://localhost:27017'; // 本地MongoDB连接
const dbName = 'psychology_analysis';
const collectionName = 'analysis_records';

async function saveAnalysisToDB(data) {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);
        const collection = db.collection(collectionName);
        const result = await collection.insertOne(data);
        return { success: true, insertedId: result.insertedId };
    } catch (err) {
        console.error('保存到MongoDB失败:', err);
        return { success: false, error: err.message };
    } finally {
        await client.close();
    }
}

// Express接口
const express = require('express');
const app = express();
const cors = require('cors');
app.use(cors());
app.use(express.json({limit: '10mb'})); // 支持大图片

app.post('/api/saveAnalysis', async (req, res) => {
    const data = req.body;
    const result = await saveAnalysisToDB(data);
    res.json(result);
});

app.listen(3001, () => {
    console.log('分析结果保存服务已启动，端口3001');
});

// 导出方法（如需在其他地方调用）
module.exports = { saveAnalysisToDB };
