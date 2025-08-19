import {request} from "@/api/config";
import type {LoginModel} from "@/api/interface/auth.ts";

/**
 * 登录
 * @param data
 * @constructor
 */
function login(data: LoginModel) {
    return request({
        url: '/login',
        method: 'POST',
        data
    })
}

/**
 * 认证
 */
function auth() {
    return request({
        url: '/auth'
    })
}

/**
 * 退出登录
 */
function logout() {
    return request({
        url: '/logout'
    })
}

export default {
    login,
    auth,
    logout
}