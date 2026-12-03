/**
 * 心理分析客户端API
 * 用于提交问卷和图片到心理分析系统 (使用百度文心一言API)
 */

class PsychologyClient {
    constructor(wenxinToken, appId) {
        this.wenxinToken = wenxinToken;
        this.appId = appId;
        this.conversationId = null;
    }

    /**
     * 创建新对话
     * @private
     * @returns {Promise<string>} - 对话ID
     */
    async _createConversation() {
        try {
            const url = "https://qianfan.baidubce.com/v2/app/conversation";
            const payload = {
                app_id: this.appId
            };

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.wenxinToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`创建对话失败! status: ${response.status}`);
            }

            const result = await response.json();
            this.conversationId = result.conversation_id;
            console.log('创建对话成功, ID:', this.conversationId);
            return this.conversationId;
        } catch (error) {
            console.error('创建对话失败:', error);
            throw error;
        }
    }

    /**
     * 提交问卷数据到文心一言
     * @param {Object} questionnaire - 问卷数据对象
     * @returns {Promise<Object>} - 分析报告
     */
    async submitQuestionnaire(questionnaire) {
        try {
            // 1. 创建对话 (如果还没有)
            if (!this.conversationId) {
                await this._createConversation();
            }

            // 2. 发送问卷分析消息
            const messageUrl = "https://qianfan.baidubce.com/v2/app/conversation/runs";
            const messagePayload = {
                app_id: this.appId,
                query: `这是我的心理调查问卷数据，请你根据问卷内容分析我的心理状态。请使用纯文本的形式返回分析结果，严禁使用markdown格式，但是你可以使用html格式：\n\n${JSON.stringify(questionnaire, null, 2)}`,
                conversation_id: this.conversationId,
                stream: false
            };

            const response = await fetch(messageUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.wenxinToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(messagePayload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            return data;
        } catch (error) {
            console.error('提交问卷失败:', error);
            throw error;
        }
    }

    /**
     * 上传图片文件到文心一言
     * @param {File} imageFile - 要上传的图片文件
     * @returns {Promise<Object>} - 分析报告
     */
    async uploadImage(imageFile) {
        try {
            // 1. 创建对话
            if (!this.conversationId) {
                await this._createConversation();
            }

            // 2. 上传图片到文心一言
            const formData = new FormData();
            formData.append('app_id', this.appId);
            formData.append('conversation_id', this.conversationId);
            formData.append('file', imageFile);

            const uploadUrl = "https://qianfan.baidubce.com/v2/app/conversation/file/upload";
            const uploadResponse = await fetch(uploadUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.wenxinToken}`
                },
                body: formData
            });

            if (!uploadResponse.ok) {
                throw new Error(`图片上传失败! status: ${uploadResponse.status}`);
            }

            const uploadResult = await uploadResponse.json();
            const fileId = uploadResult.id;

            if (!fileId) {
                throw new Error('未获取到文件ID');
            }

            // 3. 发送消息进行分析
            const messageUrl = "https://qianfan.baidubce.com/v2/app/conversation/runs";
            const messagePayload = {
                app_id: this.appId,
                query: "这是我的绘画，请帮我分析一下我的心理状态，你可以使用html格式返回内容：",
                conversation_id: this.conversationId,
                stream: false,
                file_ids: [fileId]
            };

            const workflowResponse = await fetch(messageUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.wenxinToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(messagePayload)
            });

            if (!workflowResponse.ok) {
                throw new Error(`分析失败! status: ${workflowResponse.status}`);
            }

            return await workflowResponse.json();
        } catch (error) {
            console.error('图片上传分析失败:', error);
            throw error;
        }
    }
}

// 使用示例 (已更新为百度文心一言API):
/*
const client = new PsychologyClient('your-wenxin-token', 'd1534299-f286-48b6-98e8-f98594b36336');

// 提交问卷
const questionnaireData = {
    q1: { question: "你最近睡眠质量如何？", answer: "良好" },
    q2: { question: "你的心情如何？", answer: "开心" }
};

client.submitQuestionnaire(questionnaireData)
    .then(report => {
        console.log('问卷分析报告:', report);
        // 文心一言返回格式: { answer: "分析内容", ... }
        console.log('分析结果:', report.answer);
    })
    .catch(error => console.error('提交问卷失败:', error));

// 上传图片
const imageFile = document.querySelector('input[type="file"]').files[0];
client.uploadImage(imageFile)
    .then(report => {
        console.log('图片分析报告:', report);
        // 文心一言返回格式: { answer: "分析内容", ... }
        console.log('分析结果:', report.answer);
    })
    .catch(error => console.error('图片上传失败:', error));
*/
