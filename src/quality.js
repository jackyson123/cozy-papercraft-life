// 畫質設定 — 存喺裝置 localStorage（唔入遊戲存檔，明信片唔會帶走部機嘅畫質選擇）
// 'hd'：1024 資產貼圖（public/assets）+ 2048 影 + pixelRatio 上限 2（預設）
// 'standard'：256 紋理 + 1024 影 + pixelRatio 上限 1.5（舊機 / 省電用，隨時切返）
// 紋理喺開場生成，所以切換後要 reload 先完全生效（設定頁會自動 reload）。
const KEY = 'cozy-papercraft-quality';

export function getQuality() {
  try {
    return localStorage.getItem(KEY) === 'standard' ? 'standard' : 'hd';
  } catch {
    return 'hd';
  }
}

export function setQuality(q) {
  try {
    localStorage.setItem(KEY, q === 'standard' ? 'standard' : 'hd');
  } catch { /* 儲存唔到就算，今次 session 照用預設 */ }
}

export const isHD = () => getQuality() === 'hd';
