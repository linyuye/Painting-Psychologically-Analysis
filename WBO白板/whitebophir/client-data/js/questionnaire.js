class PsychologyClient {
    constructor(wenxinToken, appId) {
        this.wenxinToken = wenxinToken;
        this.appId = appId;
        this.conversationId = null;
    }

    /**
     * 创建新对话（通过服务器代理）
     * @private
     * @returns {Promise<string>} - 对话ID
     */
    async _createConversation() {
        try {
            const response = await fetch('/api/wenxin/create-conversation', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`创建对话失败! status: ${response.status}, 详情: ${errorText}`);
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
     * 使用百度文心一言API上传并分析图片（通过服务器代理）
     * @param {File|Blob|String} imageData - 图片数据 (支持 Blob 或 Base64)
     * @returns {Promise<Object>} - 文心一言分析报告
     */
    async analyzeImageWithWenxin(imageData) {
        try {
            console.log('开始分析图片，数据类型:', typeof imageData);
            
            // 验证图片数据
            if (!imageData) {
                throw new Error('图片数据为空');
            }
            
            // 1. 创建对话（如果还没有）
            if (!this.conversationId) {
                await this._createConversation();
            }

            // 2. 将Base64转换为Blob
            const imageBlob = await this._base64ToBlob(imageData);
            console.log('转换后的Blob大小:', imageBlob.size);
            
            // 3. 将Blob转换为Base64用于传输
            const base64Data = await this._blobToBase64(imageBlob);
            
            // 4. 调用服务器代理上传图片
            console.log('正在通过服务器上传图片到文心一言...');
            const uploadResponse = await fetch('/api/wenxin/upload-image', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    app_id: this.appId,
                    conversation_id: this.conversationId,
                    image: base64Data,
                    filename: 'drawing.png'
                })
            });

            if (!uploadResponse.ok) {
                const errorText = await uploadResponse.text();
                console.error('上传失败响应:', errorText);
                throw new Error(`图片上传失败! status: ${uploadResponse.status}`);
            }

            const uploadResult = await uploadResponse.json();
            console.log('图片上传成功:', uploadResult);
            const fileId = uploadResult.id || uploadResult.data?.id;

            if (!fileId) {
                throw new Error('未获取到文件ID');
            }
            
            // 5. 发送消息进行分析
            console.log('正在调用文心一言进行分析...');
            const analysisResponse = await fetch('/api/wenxin/send-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    app_id: this.appId,
                    query: "这是我的绘画，请帮我分析一下我的心理状态",
                    conversation_id: this.conversationId,
                    stream: false,
                    file_ids: [fileId]
                })
            });

            if (!analysisResponse.ok) {
                const errorText = await analysisResponse.text();
                console.error('分析失败响应:', errorText);
                throw new Error(`分析失败! status: ${analysisResponse.status}`);
            }

            const result = await analysisResponse.json();
            console.log('文心一言分析完成:', result);
            return result;
        } catch (error) {
            console.error('文心一言图片分析失败:', error);
            throw error;
        }
    }

    /**
     * 使用百度文心一言API分析问卷数据
     * @param {Object} questionnaire - 问卷数据对象
     * @returns {Promise<Object>} - 文心一言分析报告
     */
    async analyzeQuestionnaireWithWenxin(questionnaire) {
        try {
            // 问卷专用的 app_id（使用相同的token）
            const questionnaireAppId = 'af332bbb-5283-4bf2-9170-e506edf50ca5';
            
            // 1. 为问卷分析创建新的对话（使用问卷专用app_id）
            console.log('为问卷分析创建新对话，使用app_id:', questionnaireAppId);
            const createResponse = await fetch('/api/wenxin/create-conversation', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    app_id: questionnaireAppId
                })
            });

            if (!createResponse.ok) {
                const errorText = await createResponse.text();
                throw new Error(`创建问卷分析对话失败! status: ${createResponse.status}, 详情: ${errorText}`);
            }

            const createResult = await createResponse.json();
            const questionnaireConversationId = createResult.conversation_id;
            console.log('问卷分析对话ID:', questionnaireConversationId);

            // 2. 发送问卷分析消息（使用问卷专用app_id和新的对话ID）
            console.log('正在调用文心一言分析问卷...');
            const response = await fetch('/api/wenxin/send-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    app_id: questionnaireAppId,
                    query: `这是我的心理调查问卷数据，请你根据问卷内容分析我的心理状态。注意：请只根据问卷数据进行分析，不要参考任何图像或绘画内容。请你使用符合html语言的形式返回，例如换行使用<br>标签\n\n问卷数据：${JSON.stringify(questionnaire, null, 2)}`,
                    conversation_id: questionnaireConversationId,
                    stream: false
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`文心一言API调用失败! status: ${response.status}, 详情: ${errorText}`);
            }

            const result = await response.json();
            console.log('文心一言问卷分析完成:', result);
            return result;
        } catch (error) {
            console.error('文心一言问卷分析失败:', error);
            throw error;
        }
    }
    _blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }
    _base64ToBlob(base64Data) {
        const parts = base64Data.split(';base64,');
        const contentType = parts[0].split(':')[1] || 'image/png';
        const raw = window.atob(parts[1]);
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);

        for (let i = 0; i < rawLength; ++i) {
            uInt8Array[i] = raw.charCodeAt(i);
        }

        return new Blob([uInt8Array], { type: contentType });
    }

}

// 创建客户端实例，使用百度文心一言（通过服务器代理，不需要 token）
const client = new PsychologyClient(
    null,  // 不需要 token，通过服务器代理
    'd1534299-f286-48b6-98e8-f98594b36336'  // 百度文心一言 app_id
);

// 获取绘画图片
const imageData = localStorage.getItem('canvasImage');
console.log('获取到的图片数据:', imageData ? '有数据 (长度: ' + imageData.length + ')' : '无数据');

// 验证图片数据格式
if (imageData) {
    if (imageData.startsWith('data:image/')) {
        console.log('图片数据格式正确: Base64编码');
    } else {
        console.warn('图片数据格式可能不正确，尝试添加前缀');
    }
}

// 自动扫描问卷文件
function getQuestionnaireFiles() {
    // 目录已知，文件名已知，自动生成映射
    const base = '/questionnaire-data/';
    const files = ['大五人格测试.json', '贝克抑郁问卷.json', 'STAI.json', '点我提交.json'];

    const mapping = {};
    files.forEach(f => {
        const key = f.replace('.json', '');
        mapping[key] = base + f;
    });
    return mapping;
}

// 动态生成问卷类型选项
function renderTypeOptions() {
    const files = ['大五人格测试.json', '贝克抑郁问卷.json', 'STAI.json', '点我提交.json'];
    const typeSelect = document.getElementById('questionnaireType');
    typeSelect.innerHTML = '';
    files.forEach(f => {
        const key = f.replace('.json', '');
        const opt = document.createElement('option');
        opt.value = key;
        opt.innerText = key;
        typeSelect.appendChild(opt);
    });
}

const questionnaireFiles = getQuestionnaireFiles();
renderTypeOptions();

// 动态加载问卷内容
async function loadQuestionnaire(type) {
    const url = questionnaireFiles[type];
    if (!url) return;
    const res = await fetch(url);
    const data = await res.json();
    renderQuestionnaire(data);
}

function getSavedAnswers(type) {
    const key = 'questionnaire_answers_' + type;
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : {};
}
function saveAnswers(type, answers) {
    const key = 'questionnaire_answers_' + type;
    localStorage.setItem(key, JSON.stringify(answers));
}

// 渲染问卷表单
function renderQuestionnaire(questions) {
    const form = document.getElementById('questionnaireForm');
    form.innerHTML = '';
    const type = document.getElementById('questionnaireType').value;
    const savedAnswers = getSavedAnswers(type);
    questions.forEach((q, idx) => {
        const qDiv = document.createElement('div');
        qDiv.className = 'question';
        qDiv.innerHTML = `<label>${idx + 1}. ${q.question}</label>`;
        const optionsDiv = document.createElement('div');
        optionsDiv.className = 'options';
        q.options.forEach(opt => {
            const btn = document.createElement('div');
            btn.className = 'option-btn';
            btn.innerText = `${opt.option}: ${opt.description}`;
            // 恢复已选答案
            if (savedAnswers[`q${idx + 1}`] === opt.option) {
                btn.classList.add('selected');
            }
            btn.onclick = function() {
                // 单选
                Array.from(optionsDiv.children).forEach(c => c.classList.remove('selected'));
                btn.classList.add('selected');
                savedAnswers[`q${idx + 1}`] = opt.option;
                saveAnswers(type, savedAnswers);
            };
            optionsDiv.appendChild(btn);
        });
        qDiv.appendChild(optionsDiv);
        form.appendChild(qDiv);
    });
}

// 问卷类型切换
const typeSelect = document.getElementById('questionnaireType');
typeSelect.onchange = function() {
    loadQuestionnaire(typeSelect.value);
};
// window.onload = function() {
//     // 登录校验
//     const userInfo = localStorage.getItem('userInfo');
//     if (!userInfo) {
//         window.location.href = '/auth/login.html';
//         return;
//     }
//     loadQuestionnaire(typeSelect.value);
// };

// 提交问卷
const submitBtn = document.getElementById('submitBtnquestionnaire');

// 获取所有问卷类型（改回不带.json的格式）
const allTypes = ['大五人格测试', '贝克抑郁问卷', 'STAI', '点我提交'];

// 异步加载所有问卷内容
async function getAllQuestionnaireData() {
    const result = {};
    for (const type of allTypes) {
        const url = questionnaireFiles[type];
        if (!url) continue;
        try {
            const res = await fetch(url);
            const data = await res.json();
            result[type] = data;
        } catch (e) {
            result[type] = [];
        }
    }
    return result;
}

// 生成结构化答题结果
async function getAllAnswersStructured() {
    const allData = await getAllQuestionnaireData();
    const answersStructured = {};
    for (const type of allTypes) {
        const questions = allData[type] || [];
        const savedAnswers = getSavedAnswers(type);
        answersStructured[type] = questions.map((q, idx) => {
            const selectedOption = savedAnswers[`q${idx + 1}`];
            const optObj = q.options.find(opt => opt.option === selectedOption) || {};
            return {
                question: q.question,
                selected: selectedOption || '',
                description: optObj.description || '',
                option: optObj.option || '',
                score: optObj.score || null
            };
        });
    }
    console.log('结构化问卷答案:', answersStructured);
    return answersStructured;
}

// 提交问卷（结构化所有问卷结果）
submitBtn.onclick = async function() {
    const resultDiv = document.getElementById('result');
    resultDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: #666;">正在分析，请稍候...</div>';
    
    let imageAnalysisResult = null;
    let questionnaireResult = null;
    
    // 图像分析
    if (imageData) {
        try {
            resultDiv.innerHTML += '<div style="margin: 10px 0; color: #0078d7;">正在分析绘画作品...</div>';
            imageAnalysisResult = await client.analyzeImageWithWenxin(imageData);
            console.log('图片分析结果:', imageAnalysisResult);
        } catch (e) {
            console.error('图片分析失败:', e);
            resultDiv.innerHTML += '<div style="margin: 10px 0; color: #ff6b6b;">图片分析失败: ' + e.message + '</div>';
        }
    }
    
    // 问卷分析
    const allAnswers = await getAllAnswersStructured();
    try {
        resultDiv.innerHTML += '<div style="margin: 10px 0; color: #0078d7;">正在分析问卷数据...</div>';
        questionnaireResult = await client.analyzeQuestionnaireWithWenxin(allAnswers);
    } catch (err) {
        console.error('问卷分析失败:', err);
        resultDiv.innerHTML += '<div style="margin: 10px 0; color: #ff6b6b;">问卷分析失败: ' + err.message + '</div>';
    }
    
    // 显示综合分析结果
    displayAnalysisResults(imageAnalysisResult, questionnaireResult);// 保存所有信息到本地MongoDB
    const username = getCurrentUsername();
    const userInfo = localStorage.getItem('userInfo') ? JSON.parse(localStorage.getItem('userInfo')) : {};
    const safeImageAnalysisResult = imageAnalysisResult ? JSON.parse(JSON.stringify(imageAnalysisResult)) : null;
    const safeQuestionnaireResult = questionnaireResult ? JSON.parse(JSON.stringify(questionnaireResult)) : null;
    const allAnswersStructured = allAnswers;
    const savePayload = {
        id: username,
        timestamp: new Date().toISOString(),
        user: userInfo,
        imageBase64: typeof imageData === 'string' ? imageData : '',
        questionnaire: allAnswersStructured,
        imageAnalysisResult: safeImageAnalysisResult,
        questionnaireResult: safeQuestionnaireResult,
        wenxinParams: {
            app_id: 'd1534299-f286-48b6-98e8-f98594b36336',
            image: imageData ? '[图片已上传]' : '无',
            questionnaire: allAnswersStructured
        }
    };
    
    // 使用新的保存函数
    if (typeof saveAnalysisToServer === 'function') {
        saveAnalysisToServer(savePayload).then(result => {
            if (!result.success) {
                console.error('保存分析结果失败:', result.error);
            }
        });
    } else {
        console.error('保存分析函数未找到，请确保已加载 save-analysis.js');
    }
};

// 显示综合分析结果
function displayAnalysisResults(imageAnalysisResult, questionnaireResult) {
    const resultDiv = document.getElementById('result');
    let html = '<div style="margin-top: 30px;">';
    
    // 显示图片分析结果
    if (imageAnalysisResult) {
        html += `
            <div style="margin-bottom: 30px; padding: 20px; background: #f0f8ff; border-radius: 8px; border-left: 4px solid #0078d7;">
                <h3 style="color: #0078d7; margin-top: 0;">🎨 绘画心理分析</h3>
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    ${formatImageAnalysisResult(imageAnalysisResult)}
                </div>
            </div>
        `;
    } else if (imageData) {
        html += `
            <div style="margin-bottom: 30px; padding: 20px; background: #fff3cd; border-radius: 8px; border-left: 4px solid #ffc107;">
                <h3 style="color: #856404; margin-top: 0;">🎨 绘画心理分析</h3>
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    <p style="color: #856404;">图片分析失败，请检查网络连接或稍后重试</p>
                </div>
            </div>
        `;
    }
    
    // 显示问卷分析结果
    if (questionnaireResult && questionnaireResult.answer) {
        // 文心一言返回格式: { answer: "分析内容", ... }
        html += `
            <div style="margin-bottom: 30px; padding: 20px; background: #f0fff0; border-radius: 8px; border-left: 4px solid #28a745;">
                <h3 style="color: #28a745; margin-top: 0;">📋 问卷心理分析</h3>
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0; line-height: 1.6;">
                    ${questionnaireResult.answer.replace(/\n/g, '<br>')}
                </div>
            </div>
        `;
    } else {
        html += `
            <div style="margin-bottom: 30px; padding: 20px; background: #fff3cd; border-radius: 8px; border-left: 4px solid #ffc107;">
                <h3 style="color: #856404; margin-top: 0;">📋 问卷心理分析</h3>
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    <p style="color: #856404;">问卷分析失败，请检查网络连接或稍后重试</p>
                </div>
            </div>
        `;
    }
    
    // 显示完成提示
    html += `
        <div style="text-align: center; padding: 20px; background: #e9ecef; border-radius: 8px; margin-top: 20px;">
            <p style="margin: 0; color: #495057; font-weight: bold;">✅ 心理评估完成</p>
            <p style="margin: 10px 0 0 0; color: #6c757d; font-size: 14px;">
                您的评估结果已自动保存，可在个人主页查看历史记录
            </p>
        </div>
    `;
    
    html += '</div>';
    resultDiv.innerHTML = html;
}

// 格式化图片分析结果
function formatImageAnalysisResult(result) {
    try {
        // 文心一言返回格式: { answer: "分析内容", ... } ['大五人格测试.json', '贝克抑郁问卷.json', 'STAI.json', '点我提交.json']
        if (result.answer) {
            return result.answer.replace(/\n/g, '<br>');
        } else if (result.data) {
            // 兼容其他可能的返回格式
            if (typeof result.data === 'string') {
                try {
                    const parsed = JSON.parse(result.data);
                    return parsed.answer || parsed.output || result.data;
                } catch {
                    return result.data;
                }
            } else if (result.data.answer) {
                return result.data.answer.replace(/\n/g, '<br>');
            } else {
                return JSON.stringify(result.data, null, 2);
            }
        } else if (result.output) {
            return result.output.replace(/\n/g, '<br>');
        } else {
            return '图片分析完成，但未获取到详细结果';
        }
    } catch (error) {
        console.error('格式化图片分析结果失败:', error);
        return '图片分析结果格式化失败';
    }
}
