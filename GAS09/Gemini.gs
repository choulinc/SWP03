/** Gemini REST 介面。金鑰只從指令碼屬性讀取；GAS09 使用可讀圖片的 Flash 模型。 */
function geminiSettings_() {
  var properties = PropertiesService.getScriptProperties();
  var key = (properties.getProperty('GEMINI_API_KEY') || '').trim();
  if (!key) throw new Error('請先在「專案設定 → 指令碼屬性」設定 GEMINI_API_KEY。');
  var model = (properties.getProperty('GEMINI_OCR_MODEL') || 'gemini-3.5-flash').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error('GEMINI_OCR_MODEL 格式不正確，請填入模型 ID。');
  return { key: key, model: model, fallbackModel: 'gemini-3.5-flash-lite' };
}

// 免費額度下主模型常回 503 或 429，改用 Flash-Lite 再試一次，其他錯誤不重送。
function geminiGenerate_(request) {
  var settings = geminiSettings_();
  var models = [settings.model];
  if (settings.fallbackModel !== settings.model) models.push(settings.fallbackModel);
  var code;
  for (var i = 0; i < models.length; i++) {
    var response;
    try {
      response = UrlFetchApp.fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent',
        {
          method: 'post',
          contentType: 'application/json',
          headers: { 'x-goog-api-key': settings.key },
          payload: JSON.stringify(request),
          muteHttpExceptions: true
        }
      );
    } catch (err) {
      throw new Error('無法連線至 Gemini，請稍後再試。');
    }
    code = response.getResponseCode();
    if (code === 429 || code >= 500) continue;
    if (code < 200 || code >= 300) throw new Error(geminiHttpError_(code));
    var data;
    try { data = JSON.parse(response.getContentText()); }
    catch (err) { throw new Error('Gemini 回傳無法解析的內容，請稍後再試。'); }
    var result = geminiReadCandidate_(data);
    result.model = models[i];
    return result;
  }
  throw new Error(geminiHttpError_(code));
}

function geminiHttpError_(code) {
  if (code === 400) return 'Gemini 請求被拒絕。請確認模型支援所需功能，且輸入未超過模型限制。';
  if (code === 401 || code === 403) return 'Gemini 金鑰無效或沒有使用權限，請檢查 GEMINI_API_KEY 與專案設定。';
  if (code === 404) return '找不到設定的模型，請在指令碼屬性更新 GEMINI_OCR_MODEL。';
  if (code === 429) return 'Gemini 額度已用完或請求過於頻繁，請稍後再試並檢查 AI Studio 額度。';
  if (code >= 500) return 'Gemini 服務暫時無法使用，請稍後再試。';
  return 'Gemini 呼叫失敗（HTTP ' + code + '），請稍後再試。';
}

function geminiReadCandidate_(data) {
  var candidate = data && data.candidates && data.candidates[0];
  if (!candidate) throw new Error('Gemini 未產生回答，內容可能被安全機制阻擋。');
  if (candidate.finishReason && candidate.finishReason !== 'STOP') {
    if (candidate.finishReason === 'MAX_TOKENS' || candidate.finishReason === 'CONTINUATION') {
      throw new Error('Gemini 回覆超過長度限制，本次結果未採用。請縮短輸入或調整模型輸出額度。');
    }
    throw new Error('Gemini 未完整產生回答，內容可能被安全機制阻擋。');
  }
  var parts = (candidate.content && candidate.content.parts) || [];
  var text = parts.filter(function (part) {
    return typeof part.text === 'string' && !part.thought;
  }).map(function (part) { return part.text; }).join('\n').trim();
  if (!text) throw new Error('Gemini 沒有回傳可顯示的文字，請調整問題後重試。');
  return { text: text, grounding: candidate.groundingMetadata || {} };
}
