/**
 * 保存分析结果到服务器
 * @param {Object} payload - 要保存的数据载荷
 * @returns {Promise<Object>} - 服务器响应
 */
async function saveAnalysisToServer(payload) {
    try {
        console.log('开始保存分析结果到服务器...');
        console.log('Payload 数据:', {
            username: payload.id || payload.username,
            timestamp: payload.timestamp,
            hasImage: !!payload.imageBase64,
            imageSize: payload.imageBase64 ? payload.imageBase64.length : 0,
            hasQuestionnaire: !!payload.questionnaire,
            hasImageAnalysis: !!payload.imageAnalysisResult,
            hasQuestionnaireResult: !!payload.questionnaireResult
        });
        
        // 获取token（如果存在）
        const token = localStorage.getItem('token');
        const headers = { 
            'Content-Type': 'application/json'
        };
        
        // 如果有token，添加到请求头
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        // 确保payload中的数据格式正确
        const dataToSend = {
            id: payload.id || payload.username,
            username: payload.username || payload.id,
            timestamp: payload.timestamp || new Date().toISOString(),
            imageBase64: payload.imageBase64 || '',
            questionnaire: payload.questionnaire || {},
            imageAnalysisResult: payload.imageAnalysisResult || {},
            questionnaireResult: payload.questionnaireResult || {},
            cozeParams: payload.cozeParams || {},
            deepseekParams: payload.deepseekParams || {}
        };
        
        console.log('发送请求到服务器...');
        const response = await fetch('http://8.147.234.141:3000/api/saveAnalysis', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(dataToSend),
            mode: 'cors',
            credentials: 'include'
        });
        
        console.log('服务器响应状态:', response.status, response.statusText);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('服务器返回错误:', errorText);
            throw new Error(`服务器错误: ${response.status} - ${errorText}`);
        }
        
        const data = await response.json();
        console.log('服务器响应数据:', data);
        
        if (data.success) {
            console.log('✓ 分析结果已成功保存到数据库, ID:', data.insertedId);
            return { success: true, id: data.insertedId };
        } else {
            console.error('✗ 保存到数据库失败:', data.error);
            return { success: false, error: data.error };
        }
    } catch (error) {
        console.error('✗ 保存分析结果时发生错误:', error);
        console.error('错误详情:', {
            message: error.message,
            stack: error.stack
        });
        return { success: false, error: error.message || '未知错误' };
    }
}

// 导出函数供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { saveAnalysisToServer };
}
