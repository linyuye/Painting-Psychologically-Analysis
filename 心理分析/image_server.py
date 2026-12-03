from flask import Flask, request, jsonify, send_from_directory
import base64
import os
from datetime import datetime
import threading
import importlib.util
from flask_cors import CORS

app = Flask(__name__)
CORS(app)
SAVE_DIR = os.path.join(os.path.dirname(__file__), 'save_images')
os.makedirs(SAVE_DIR, exist_ok=True)

# 动态加载 questionnaire_window.py 里的 generate_report_deepseek
spec = importlib.util.spec_from_file_location("questionnaire_window", os.path.join(os.path.dirname(__file__), "questionnaire_window.py"))
questionnaire_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(questionnaire_module)

def call_generate_report_deepseek(final_answers):
    # 直接调用类方法
    return questionnaire_module.QuestionnaireWindow.generate_report_deepseek(None, final_answers)

@app.after_request
def apply_csp(response):
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; "
        "style-src 'self' 'unsafe-inline'; "
        "connect-src 'self' http://localhost:5000 ws: wss:"
    )
    return response

@app.route('/upload_image', methods=['POST'])
def upload_image():
    data = request.get_json()
    img_data = data.get('image')
    if not img_data:
        return jsonify({'error': 'No image data'}), 400
    # 解析base64图片
    header, encoded = img_data.split(',', 1)
    img_bytes = base64.b64decode(encoded)
    # 保存图片
    filename = datetime.now().strftime('%Y%m%d_%H%M%S') + '.png'
    filepath = os.path.join(SAVE_DIR, filename)
    with open(filepath, 'wb') as f:
        f.write(img_bytes)
    return jsonify({'success': True, 'filename': filename})

@app.route('/submit_all', methods=['POST'])
def submit_all():
    data = request.get_json()
    img_data = data.get('image')
    answers = data.get('answers')
    if not img_data or not answers:
        return jsonify({'error': '缺少图片或问卷内容'}), 400
    # 保存图片
    header, encoded = img_data.split(',', 1)
    img_bytes = base64.b64decode(encoded)
    filename = datetime.now().strftime('%Y%m%d_%H%M%S') + '.png'
    filepath = os.path.join(SAVE_DIR, filename)
    with open(filepath, 'wb') as f:
        f.write(img_bytes)
    # 调用 upload.py 进行图片上传（假设为分析用）
    try:
        import upload
        upload.generate_psychology_report()
    except Exception as e:
        print(f"图片分析失败: {e}")
    # 调用问卷分析
    try:
        report = call_generate_report_deepseek(answers)
        return jsonify({'success': True, 'report': report})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/questionnaire.html')
def serve_questionnaire():
    return send_from_directory(
        os.path.join(os.path.dirname(__file__), '../WBO白板/whitebophir/client-data'),
        'questionnaire.html'
    )

@app.route('/board.html')
def serve_board():
    return send_from_directory(
        os.path.join(os.path.dirname(__file__), '../WBO白板/whitebophir/client-data'),
        'board.html'
    )

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
