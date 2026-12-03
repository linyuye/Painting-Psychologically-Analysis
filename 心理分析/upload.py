import os
import requests

# 使用前 pip install cozepy
# 修改工作流id,coze_api_token

workflow_id = "7487079846750388224"  # 测试工作流
with open('token.txt', 'r', encoding='utf-8') as file:
    coze_api_token = file.read()

coze_api_base = "https://api.coze.cn/v3/chat?"
from cozepy import Coze, TokenAuth
coze = Coze(auth=TokenAuth(token=coze_api_token), base_url=coze_api_base)
def generate_psychology_report():
    with open('token.txt', 'r', encoding='utf-8') as file:
        coze_api_token = file.read()
    # ------------------上传逻辑------------------
# 在这中间可以修改选择哪张照片↓↓↓↓↓↓↓↓↓↓↓↓
    # 找到 images 文件夹下最新的图片
    images_folder = 'save_images'
    if not os.path.exists(images_folder):
        print(f"错误: 文件夹 {images_folder} 不存在。")
        return None
    image_files = [os.path.join(images_folder, f) for f in os.listdir(images_folder) if
                   f.lower().endswith(('.png', '.jpg', '.jpeg'))]
    if not image_files:
        print("错误: images 文件夹中没有图片文件。")
        return None
    latest_image = max(image_files, key=os.path.getctime)
# 在这中间可以修改选择哪张照片↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑
    # 上传文件
    upload_url = 'https://api.coze.cn/v1/files/upload'
    headers = {
        "Authorization": f"Bearer {coze_api_token}",
    }
    files = {
        'file': open(latest_image, 'rb')
    }
    try:
        print("准备上传")
        response_upload = requests.post(upload_url, headers=headers, files=files)
        response_upload.raise_for_status()
        upload_result = response_upload.json()
        print(response_upload.json())
        file_id = upload_result.get('data', {}).get('id')
        print(file_id)
        print("文件上传成功，响应内容:", upload_result)
    # ------------------上传逻辑------------------
    # ------------------调用工作流逻辑------------------
        if file_id:
            try:
                from cozepy import COZE_CN_BASE_URL, WorkflowExecuteStatus, TokenAuth, WorkflowRunResult
                with open('token.txt', 'r', encoding='utf-8') as file:
                    coze_api_token = file.read()
                coze_api_base = COZE_CN_BASE_URL
                from cozepy import Coze
                coze = Coze(auth=TokenAuth(token=coze_api_token), base_url=coze_api_base)
                parameters = {
                    "input": "https://example.com/example.png"
                }
                parameters_1 = {
                    "input": {"file_id": file_id}
                }
                workflow_run = coze.workflows.runs.create(workflow_id=workflow_id, parameters=parameters_1)
                print(workflow_run)
                return str(workflow_run)
            # ------------------调用工作流逻辑------------------

            except requests.RequestException as e:
                print(f"错误: 创建对话消息时发生请求错误: {e}")
        else:
            print("错误: 未从上传响应中获取到有效的 file_id。")
    except requests.RequestException as e:
        print(f"错误: 上传文件时发生请求错误: {e}")
    finally:
        if 'file' in locals():
            files['file'].close()
    return None
if __name__ == "__main__":
    generate_psychology_report()