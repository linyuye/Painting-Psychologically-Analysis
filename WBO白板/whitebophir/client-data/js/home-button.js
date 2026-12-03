// 动态加载返回主页按钮
(function() {
    // 检查是否已经加载
    if (document.querySelector('.home-button-container')) {
        return;
    }

    // 创建按钮HTML
    const buttonHTML = `
        <div class="home-button-container">
            <a href="/" class="home-button" title="返回主页">
                <svg class="home-icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
                </svg>
                <span>主页</span>
            </a>
        </div>
    `;

    // 创建样式
    const style = document.createElement('style');
    style.textContent = `
        .home-button-container {
            position: fixed;
            top: 10px;
            left: 10px;
            z-index: 9999;
        }
        
        .home-button {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            background: #0078d7;
            color: white;
            text-decoration: none;
            border-radius: 6px;
            font-size: 14px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
            transition: background 0.2s, transform 0.1s;
        }
        
        .home-button:hover {
            background: #005a9e;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        }
        
        .home-button:active {
            transform: translateY(0);
        }
        
        .home-icon {
            width: 16px;
            height: 16px;
        }
    `;

    // 添加样式到head
    document.head.appendChild(style);

    // DOMContentLoaded后添加按钮
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            document.body.insertAdjacentHTML('afterbegin', buttonHTML);
        });
    } else {
        document.body.insertAdjacentHTML('afterbegin', buttonHTML);
    }
})();