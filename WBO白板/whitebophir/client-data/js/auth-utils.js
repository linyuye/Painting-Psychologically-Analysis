// 通用登录状态工具函数

/**
 * 获取当前登录的用户名
 * @returns {string} 当前登录的用户名，如果未登录则返回 'anonymous'
 */
function getCurrentUsername() {
    return localStorage.getItem('username') || 'anonymous';
}

/**
 * 获取当前登录的 token
 * @returns {string|null} 当前登录的 token，如果未登录则返回 null
 */
function getCurrentToken() {
    return localStorage.getItem('token');
}

/**
 * 检查用户是否已登录
 * @returns {boolean} 如果用户已登录则返回 true，否则返回 false
 */
function isUserLoggedIn() {
    const username = getCurrentUsername();
    const token = getCurrentToken();
    return username !== 'anonymous' && token !== null;
}

/**
 * 重定向到登录页面
 * @param {string} [returnUrl] - 登录后返回的 URL
 */
function redirectToLogin(returnUrl) {
    if (returnUrl) {
        sessionStorage.setItem('returnUrl', returnUrl);
    }
    window.location.href = '/auth/login.html';
}

/**
 * 登出用户
 */
function logoutUser() {
    // 清除所有与登录相关的本地存储
    localStorage.removeItem('username');
    localStorage.removeItem('token');
    sessionStorage.removeItem('currentHistoryDetail');
    
    // 可选：调用后端登出接口
    const token = localStorage.getItem('token');
    if (token) {
        fetch('http://localhost:3000/api/auth/logout', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }).catch(err => console.error('登出API调用失败:', err));
    }
}
