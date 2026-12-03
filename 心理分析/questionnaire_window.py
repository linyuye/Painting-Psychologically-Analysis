import os
import threading
import tkinter as tk
from tkinter import ttk, messagebox
import json
import requests


class UserDB:
    def add_second_final_report(self, user_id, content):
        pass


class QuestionnaireWindow:
    def __init__(self, master, on_submit, user_id, analysis_id):
        self.final_answers = None
        self.master = master
        self.on_submit = on_submit
        self.user_id = user_id  # 新增用户 ID
        self.analysis_id = analysis_id  # 新增 analysis_id
        self.answers = {}
        self.current_questionnaire = 0
        self.json_files = ["data/1.json", "data/BDI.json", "data/STAY.json"]
        # self.json_files = ["data/test.json"] #用于测试
        self.questionnaires = [self.load_questions(file) for file in self.json_files]
        self.db = UserDB()  # 初始化数据库对象
        self.menu_items = []  # 用于存储菜单项
        self.questionnaire_menu = None  # 保存问卷菜单的引用

        self.window = tk.Toplevel(master)
        self.window.title("心理测评问卷")
        self.window.geometry("600x400")

        self._create_menu()
        self._create_widgets()
        self.update_menu()  # 初始化菜单显示

    def load_questions(self, json_file_path):
        try:
            with open(json_file_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            print("错误: 文件未找到!")
        except json.JSONDecodeError:
            print("错误: 无法解析 JSON 文件!")
        return []

    def _create_menu(self):
        menubar = tk.Menu(self.window)
        self.questionnaire_menu = tk.Menu(menubar, tearoff=0)

        for i, _ in enumerate(self.questionnaires):
            # 保存菜单项以便后续更新
            self.questionnaire_menu.add_command(
                label=f"问卷 {i + 1}",
                command=lambda idx=i: self.show_questionnaire(idx)
            )

        menubar.add_cascade(label="问卷选择", menu=self.questionnaire_menu)
        self.window.config(menu=menubar)

    def update_menu(self):
        """更新菜单显示，突出显示当前选中的问卷"""
        for i in range(len(self.questionnaires)):
            # 获取当前菜单项的标签
            current_label = self.questionnaire_menu.entrycget(i, "label")

            # 移除可能存在的突出显示符号
            if current_label.startswith("▶ "):
                new_label = current_label[3:]
                self.questionnaire_menu.entryconfig(i, label=new_label)

            # 为当前选中的问卷添加突出显示符号
            if i == self.current_questionnaire:
                new_label = f"▶ {current_label}"
                self.questionnaire_menu.entryconfig(i, label=new_label)

    def show_questionnaire(self, idx):
        self.current_questionnaire = idx
        self._create_widgets()
        self.update_menu()  # 更新菜单显示

    def _create_widgets(self):
        if hasattr(self, 'notebook'):
            self.notebook.destroy()
        if hasattr(self, 'btn_frame'):
            self.btn_frame.destroy()

        self.notebook = ttk.Notebook(self.window)
        questions = self.questionnaires[self.current_questionnaire]

        # 创建一个框架用于容纳题目和滚动条
        scrollable_frame = ttk.Frame(self.notebook)
        scrollable_frame.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        # 创建垂直滚动条
        scrollbar = ttk.Scrollbar(scrollable_frame, orient=tk.VERTICAL)
        scrollbar.pack(side=tk.RIGHT, fill=tk.Y)

        # 创建一个画布用于承载题目
        canvas = tk.Canvas(scrollable_frame, yscrollcommand=scrollbar.set)
        canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        scrollbar.config(command=canvas.yview)

        # 创建一个内部框架用于实际放置题目
        inner_frame = ttk.Frame(canvas)
        canvas.create_window((0, 0), window=inner_frame, anchor=tk.NW)

        for i, question in enumerate(questions):
            page = ttk.Frame(inner_frame)
            ttk.Label(page, text=f"{i + 1}. {question['question']}").pack(pady=5)
            if isinstance(question.get("options"), list):
                self.answers.setdefault(self.current_questionnaire, {})[f"q{i + 1}"] = tk.StringVar()
                for opt in question["options"]:
                    if isinstance(opt, dict):
                        ttk.Radiobutton(page, text=f"{opt['option']}. {opt['description']}",
                                        variable=self.answers[self.current_questionnaire][f"q{i + 1}"],
                                        value=opt['option']).pack(anchor=tk.W)
                    else:
                        print(f"Unexpected option format: {opt}")
            elif question.get("type") == "text":
                self.answers.setdefault(self.current_questionnaire, {})[f"q{i + 1}"] = tk.Text(page, height=8, width=50,
                                                                                               highlightbackground="gray",
                                                                                               highlightthickness=1)
                self.answers[self.current_questionnaire][f"q{i + 1}"].pack(padx=10, pady=5)
            elif question.get("type") == "checkbox":
                self.answers.setdefault(self.current_questionnaire, {})[f"q{i + 1}"] = []
                for opt in question["options"]:
                    var = tk.IntVar()
                    ttk.Checkbutton(page, text=opt, variable=var).pack(anchor=tk.W)
                    self.answers[self.current_questionnaire][f"q{i + 1}"].append(var)
            page.pack(fill=tk.BOTH, expand=True)

        # 更新画布的滚动区域
        inner_frame.update_idletasks()
        canvas.config(scrollregion=canvas.bbox("all"))

        # 绑定鼠标滚轮事件
        def _on_mousewheel(event):
            canvas.yview_scroll(int(-1 * (event.delta / 120)), "units")

        canvas.bind_all("<MouseWheel>", _on_mousewheel)

        self.notebook.add(scrollable_frame, text=f"问卷 {self.current_questionnaire + 1}")
        self.notebook.pack(expand=True, fill=tk.BOTH, padx=10, pady=10)

        # 控制按钮
        self.btn_frame = ttk.Frame(self.window)
        # 上一题下一题的按钮，由于采用了滑轮，故废除
        # ttk.Button(self.btn_frame, text="上一题", command=self.prev_page).pack(side=tk.LEFT, padx=5)
        # ttk.Button(self.btn_frame, text="下一题", command=self.next_page).pack(side=tk.LEFT, padx=5)
        ttk.Button(self.btn_frame, text="跳到上一个问卷", command=self.behind_questionnaire).pack(side=tk.LEFT, padx=5)
        ttk.Button(self.btn_frame, text="跳到下一个问卷", command=self.next_questionnaire).pack(side=tk.LEFT, padx=5)
        ttk.Button(self.btn_frame, text="提交", command=self.submit).pack(side=tk.RIGHT, padx=5)
        self.btn_frame.pack(pady=10)

    def prev_page(self):
        if self.notebook.index("current") > 0:
            self.notebook.select(self.notebook.index("current") - 1)

    def next_page(self):
        if self.notebook.index("current") < len(self.questionnaires[self.current_questionnaire]) - 1:
            self.notebook.select(self.notebook.index("current") + 1)

    def next_questionnaire(self):
        if self.current_questionnaire < len(self.questionnaires) - 1:
            self.current_questionnaire += 1
            self._create_widgets()
            self.update_menu()  # 更新菜单显示

    def behind_questionnaire(self):
        if self.current_questionnaire > 0:
            self.current_questionnaire -= 1
            self._create_widgets()
            self.update_menu()  # 更新菜单显示

    def submit(self):
        # 收集答案
        final_answers = {}
        for q_idx, questions in enumerate(self.questionnaires):
            final_answers[q_idx] = {}
            for i in range(len(questions)):
                question = questions[i]["question"]
                if isinstance(questions[i].get("options"), list):
                    if not self.answers[q_idx][f"q{i + 1}"].get():
                        messagebox.showerror("错误",
                                             f"问卷 {q_idx + 1} 问题 {i + 1}:'{question}' 未作答，请选择一个选项。")
                        return
                    selected_option = self.answers[q_idx][f"q{i + 1}"].get()
                    for opt in questions[i]["options"]:
                        if opt["option"] == selected_option:
                            final_answers[q_idx][question] = {
                                "option": selected_option,
                                "description": opt["description"],
                                "score": opt["score"]
                            }
                            break
                elif questions[i].get("type") == "text":
                    answer = self.answers[q_idx][f"q{i + 1}"].get("1.0", tk.END).strip()
                    if not answer:
                        messagebox.showerror("错误", f"问卷 {q_idx + 1} 问题 {i + 1}:'{question}' 未作答，请输入内容。")
                        return
                    final_answers[q_idx][question] = answer
                elif questions[i].get("type") == "checkbox":
                    selected_options = []
                    for j, var in enumerate(self.answers[q_idx][f"q{i + 1}"]):
                        if var.get() == 1:
                            selected_options.append(questions[i]["options"][j])
                    if not selected_options:
                        messagebox.showerror("错误", f"问卷 {q_idx + 1} 问题 '{question}' 未作答，请选择至少一个选项。")
                        return
                    final_answers[q_idx][question] = selected_options
        print("提交的答案：", final_answers)
        self.handle_submit(final_answers)
        self.final_answers = final_answers
        self.on_submit(final_answers)
        self.window.destroy()

    def handle_submit(self, final_answers):
        def show_loading():
            loading_window = tk.Toplevel(self.master)
            loading_window.title("正在生成报告...")
            loading_window.geometry("400x300")
            loading_window.resizable(False, False)

            style = ttk.Style()
            style.theme_use('default')
            style.configure("TProgressbar", thickness=30)
            progress = ttk.Progressbar(loading_window, style="TProgressbar", mode='indeterminate')
            progress.pack(pady=20)
            progress.start()

            return loading_window

        def hide_loading(loading_window):
            loading_window.destroy()

        def generate_report_async():
            loading_window = show_loading()
            try:
                report = self.generate_report_deepseek(final_answers)
                if report:
                    try:
                        content = report["choices"][0]["message"]["content"]
                        messagebox.showinfo("生成的报告", content)
                        print(content)
                        self.db.add_second_final_report(self.user_id, content)  # 保存报告到数据库
                    except (KeyError, json.JSONDecodeError):
                        messagebox.showerror("错误", "无法解析报告内容")
                hide_loading(loading_window)
                self.window.destroy()
            except Exception as e:
                hide_loading(loading_window)
                messagebox.showerror("错误", str(e))
                self.window.destroy()

        threading.Thread(target=generate_report_async, daemon=True).start()

    def generate_report_deepseek(self, final_answers):
        url = "https://api.siliconflow.cn/v1/chat/completions"
        payload = {
            "model": "deepseek-ai/DeepSeek-V3",
            "stream": False,
            "max_tokens": 1024,
            "temperature": 0.7,
            "top_p": 0.7,
            "top_k": 50,
            "frequency_penalty": 0.5,
            "n": 1,
            "stop": [],
            "messages": [
                {
                    "content": f"这是我的心里调查问卷，你能通过这份文件分析我的心里是否存在问题吗？请你使用纯文本的形式返回，严禁markdown格式：{final_answers}",
                    "role": "user"
                }
            ]
        }
        headers = {
            "Authorization": "Bearer " + os.environ["SILICONFLOW_API_KEY"],
            "Content-Type": "application/json"
        }

        try:
            response = requests.post(url, json=payload, headers=headers)
            response.raise_for_status()
            return response.json()
        except requests.exceptions.RequestException as e:
            print(f"请求发生错误: {e}")
            return None