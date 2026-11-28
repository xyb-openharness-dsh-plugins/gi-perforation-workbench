/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（消化道穿孔 GI Perforation · 小护胃宝 GiPerfPal · CX-009）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（gi-perforation-main）。
 * `API_PREFIX` 必须为包名 slug（gi-perforation-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'gi-perforation-main'
export const PACKAGE_NAME = '@xyb-community/gi-perforation-workbench'
export const API_PREFIX = 'gi-perforation'
export const HOME_DIR = 'gi-perforation'
export const DB_FILE = 'gi_perforation_workbench.sqlite'
export const UI_ENTRY = 'index.html'
export const DEV_PORT = 7879
