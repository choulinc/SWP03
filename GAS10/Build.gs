/** GAS10：讀取老師的外送訂單大表，正規化成四張資料表，再用 XLOOKUP 組回查詢表。 */
var GAS10 = {
  csvUrl: 'https://chihchao.github.io/slides-aiad115a/03-GoogleAppsScript/assets/gas10.csv',
  title: 'GAS10 外送平台點餐訂單資料庫',
  headerColor: '#3f5185',
  keyColor: '#e8eefc'
};

// 在 Apps Script 編輯器執行一次，回傳新試算表網址。
function buildDeliveryDatabase() {
  var rows = Utilities.parseCsv(UrlFetchApp.fetch(GAS10.csvUrl).getContentText('UTF-8').replace(/^﻿/, ''));
  var header = rows.shift();
  var col = {};
  header.forEach(function (name, index) { col[name] = index; });
  var raw = rows.filter(function (row) { return row[col['訂單ID']]; });

  var customers = unique_(raw, col['顧客ID'], ['顧客ID', '顧客姓名', '顧客電話', '外送地址'], col);
  var products = unique_(raw, col['餐點ID'], ['餐點ID', '餐點名稱', '餐點分類', '單價'], col);
  var orders = unique_(raw, col['訂單ID'], ['訂單ID', '下單時間', '顧客ID', '外送費', '訂單狀態'], col);
  var items = raw.map(function (row, index) {
    return ['D' + ('000' + (index + 1)).slice(-3), row[col['訂單ID']], row[col['餐點ID']], Number(row[col['數量']])];
  });

  var spreadsheet = SpreadsheetApp.create(GAS10.title);
  spreadsheet.setSpreadsheetTimeZone('Asia/Taipei');
  var first = spreadsheet.getSheets()[0];

  writeTable_(spreadsheet, '原始大表', header, raw, []);
  writeTable_(spreadsheet, '顧客', ['顧客ID (PK)', '顧客姓名', '顧客電話', '外送地址'], customers, [0]);
  writeTable_(spreadsheet, '餐點', ['餐點ID (PK)', '餐點名稱', '餐點分類', '單價'], numeric_(products, [3]), [0]);
  writeTable_(spreadsheet, '訂單', ['訂單ID (PK)', '下單時間', '顧客ID (FK)', '外送費', '訂單狀態'], numeric_(orders, [3]), [0, 2]);
  writeTable_(spreadsheet, '訂單明細', ['明細ID (PK)', '訂單ID (FK)', '餐點ID (FK)', '數量'], items, [0, 1, 2]);
  buildDetailView_(spreadsheet, items.length);
  buildOrderView_(spreadsheet, orders.length);
  buildCheck_(spreadsheet, raw.length);
  buildNotes_(spreadsheet);
  spreadsheet.deleteSheet(first);
  spreadsheet.setActiveSheet(spreadsheet.getSheetByName('說明'));
  spreadsheet.moveActiveSheet(1);
  console.log('GAS10 試算表：' + spreadsheet.getUrl());
  return spreadsheet.getUrl();
}

function unique_(raw, keyIndex, names, col) {
  var seen = {}, result = [];
  raw.forEach(function (row) {
    var key = row[keyIndex];
    if (seen[key]) return;
    seen[key] = true;
    result.push(names.map(function (name) { return row[col[name]]; }));
  });
  return result.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
}

function numeric_(rows, indexes) {
  return rows.map(function (row) {
    return row.map(function (value, index) { return indexes.indexOf(index) >= 0 ? Number(value) : value; });
  });
}

function writeTable_(spreadsheet, name, header, rows, keyColumns) {
  var sheet = spreadsheet.insertSheet(name);
  // 電話與 ID 保留前導 0 與原字串，避免被轉成數字。
  sheet.getRange(1, 1, rows.length + 1, header.length).setNumberFormat('@');
  rows.length && header.forEach(function (title, index) {
    if (typeof rows[0][index] === 'number') sheet.getRange(2, index + 1, rows.length, 1).setNumberFormat('0');
  });
  sheet.getRange(1, 1, 1, header.length).setValues([header]);
  if (rows.length) sheet.getRange(2, 1, rows.length, header.length).setValues(rows);
  styleHeader_(sheet, header.length);
  keyColumns.forEach(function (index) {
    if (rows.length) sheet.getRange(2, index + 1, rows.length, 1).setBackground(GAS10.keyColor);
  });
  sheet.autoResizeColumns(1, header.length);
  return sheet;
}

function styleHeader_(sheet, width) {
  sheet.getRange(1, 1, 1, width).setFontWeight('bold').setFontColor('#ffffff').setBackground(GAS10.headerColor);
  sheet.setFrozenRows(1);
}

// 等同 SQL：訂單明細 JOIN 訂單 JOIN 顧客 JOIN 餐點，小計由單價 × 數量即時計算。
function buildDetailView_(spreadsheet, count) {
  var sheet = spreadsheet.insertSheet('查詢_訂單明細');
  var header = ['明細ID', '訂單ID', '餐點ID', '數量', '下單時間', '顧客ID', '顧客姓名', '顧客電話', '外送地址',
    '餐點名稱', '餐點分類', '單價', '小計', '外送費', '訂單狀態'];
  sheet.getRange(1, 1, 1, header.length).setValues([header]);
  var formulas = [];
  for (var r = 2; r <= count + 1; r++) {
    formulas.push([
      '=訂單明細!A' + r, '=訂單明細!B' + r, '=訂單明細!C' + r, '=訂單明細!D' + r,
      '=XLOOKUP(B' + r + ', 訂單!A:A, 訂單!B:B, "查無訂單")',
      '=XLOOKUP(B' + r + ', 訂單!A:A, 訂單!C:C, "查無訂單")',
      '=XLOOKUP(F' + r + ', 顧客!A:A, 顧客!B:B, "查無顧客")',
      '=XLOOKUP(F' + r + ', 顧客!A:A, 顧客!C:C, "查無顧客")',
      '=XLOOKUP(F' + r + ', 顧客!A:A, 顧客!D:D, "查無顧客")',
      '=XLOOKUP(C' + r + ', 餐點!A:A, 餐點!B:B, "查無餐點")',
      '=XLOOKUP(C' + r + ', 餐點!A:A, 餐點!C:C, "查無餐點")',
      '=XLOOKUP(C' + r + ', 餐點!A:A, 餐點!D:D, 0)',
      '=L' + r + '*D' + r,
      '=XLOOKUP(B' + r + ', 訂單!A:A, 訂單!D:D, 0)',
      '=XLOOKUP(B' + r + ', 訂單!A:A, 訂單!E:E, "查無訂單")'
    ]);
  }
  sheet.getRange(2, 1, count, header.length).setFormulas(formulas);
  styleHeader_(sheet, header.length);
  sheet.getRange(1, 5, count + 1, 11).setBackground(null);
  sheet.getRange(1, 5, 1, 11).setBackground('#5b6f9e');
  sheet.autoResizeColumns(1, header.length);
}

// 每張訂單一列：餐點合計用 SUMIFS 加總明細，再加外送費。
function buildOrderView_(spreadsheet, count) {
  var sheet = spreadsheet.insertSheet('查詢_訂單總覽');
  var header = ['訂單ID', '下單時間', '顧客姓名', '訂單狀態', '品項數', '餐點合計', '外送費', '訂單總額'];
  sheet.getRange(1, 1, 1, header.length).setValues([header]);
  var formulas = [];
  for (var r = 2; r <= count + 1; r++) {
    formulas.push([
      '=訂單!A' + r, '=訂單!B' + r,
      '=XLOOKUP(訂單!C' + r + ', 顧客!A:A, 顧客!B:B, "查無顧客")',
      '=訂單!E' + r,
      '=COUNTIF(訂單明細!B:B, A' + r + ')',
      '=SUMIFS(查詢_訂單明細!M:M, 查詢_訂單明細!B:B, A' + r + ')',
      '=訂單!D' + r,
      '=F' + r + '+G' + r
    ]);
  }
  sheet.getRange(2, 1, count, header.length).setFormulas(formulas);
  styleHeader_(sheet, header.length);
  sheet.autoResizeColumns(1, header.length);
}

// 逐列比對：從四張表組回的資料必須與原始大表完全相同。
function buildCheck_(spreadsheet, count) {
  var sheet = spreadsheet.insertSheet('驗證');
  sheet.getRange('A1:B1').setValues([['檢查項目', '結果']]);
  var view = '查詢_訂單明細';
  var pairs = [['訂單ID', 'A', 'B'], ['餐點ID', 'G', 'C'], ['數量', 'K', 'D'], ['下單時間', 'B', 'E'], ['顧客ID', 'C', 'F'], ['顧客姓名', 'D', 'G'], ['顧客電話', 'E', 'H'],
    ['外送地址', 'F', 'I'], ['餐點名稱', 'H', 'J'], ['餐點分類', 'I', 'K'], ['單價', 'J', 'L'], ['小計', 'L', 'M'],
    ['外送費', 'M', 'N'], ['訂單狀態', 'N', 'O']];
  var rows = [['原始資料筆數', '=COUNTA(原始大表!A2:A)'], ['組回的明細筆數', '=COUNTA(' + view + '!A2:A)']];
  pairs.forEach(function (pair) {
    rows.push([pair[0] + ' 不一致筆數',
      '=SUMPRODUCT(--(TO_TEXT(原始大表!' + pair[1] + '2:' + pair[1] + (count + 1) + ')<>TO_TEXT(' + view + '!' + pair[2] + '2:' + pair[2] + (count + 1) + ')))']);
  });
  rows.push(['全部訂單總額', '=SUM(查詢_訂單總覽!H2:H)']);
  sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  styleHeader_(sheet, 2);
  sheet.autoResizeColumns(1, 2);
}

function buildNotes_(spreadsheet) {
  var sheet = spreadsheet.insertSheet('說明');
  var notes = [
    ['GAS10 外送平台點餐訂單資料庫：正規化結果'],
    [''],
    ['原始大表一列 = 一筆訂單中的一道餐點，顧客、餐點、訂單資料不斷重複，會產生更新、新增、刪除異常。'],
    ['依「每格一值、依賴主鍵、各表一題」拆成四張資料表：'],
    ['顧客（顧客ID）：姓名、電話、外送地址。改電話只要改一處。'],
    ['餐點（餐點ID）：名稱、分類、單價。新餐點沒人點也能先建立。'],
    ['訂單（訂單ID）：下單時間、顧客ID (FK)、外送費、訂單狀態。外送費與狀態屬於整張訂單，不在每道餐點重複。'],
    ['訂單明細（明細ID）：訂單ID (FK)、餐點ID (FK)、數量。訂單與餐點是多對多，靠這張中繼表連結。'],
    ['小計 = 單價 × 數量，是可算出的衍生資料，不另外儲存；在查詢表即時計算。'],
    [''],
    ['查詢_訂單明細：用 XLOOKUP 依外鍵把四張表組回原本的大表（等同 SQL JOIN）。'],
    ['查詢_訂單總覽：每張訂單的品項數、餐點合計、外送費與訂單總額。'],
    ['驗證：逐欄比對組回的資料與原始大表，所有「不一致筆數」為 0 代表拆表沒有遺失資訊。'],
    ['淡藍色欄位為主鍵 (PK) 或外鍵 (FK)。']
  ];
  sheet.getRange(1, 1, notes.length, 1).setValues(notes);
  sheet.getRange('A1').setFontSize(14).setFontWeight('bold');
  sheet.setColumnWidth(1, 760);
}
