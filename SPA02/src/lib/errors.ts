/** 從 Firebase 錯誤取出 code；拋出的值不是物件時回傳空字串。 */
export function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}
