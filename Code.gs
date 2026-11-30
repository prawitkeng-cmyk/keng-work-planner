/**
 * All-in-One Google Apps Script Web App + JSON API
 * สำหรับ Keng_Plan_V2_Data (Daily Work Planner + TimeSheet)
 * Spreadsheet ID: 1f85CD9QXFnirT3T8fDTsqa0cevnwlcRIQhivNpv8nAs
 *
 * รองรับ 2 โหมดในลิงก์เดียว:
 * 1) เปิดลิงก์ Web App โดยตรง -> แสดงหน้าเว็บ Daily Work Planner + TimeSheet ใช้งานได้จริง (อ่าน-เขียนตรงลง Google Sheet)
 * 2) เรียกด้วย ?mode=api (GET) หรือ POST JSON -> ใช้เป็น REST API ให้หน้าเว็บที่โฮสต์ที่อื่นเชื่อมต่อฐานข้อมูลเดียวกันได้
 */

// (ไม่บังคับ) ตั้ง Token หากต้องการล็อกการเรียกแบบ API ภายนอก
const API_TOKEN = '';

// สำรอง Spreadsheet ID กรณีสร้างเป็น Standalone Script (ถ้าสร้างจาก Extensions > Apps Script ในชีตจะใช้ชีตนั้นอัตโนมัติ)
const FALLBACK_SPREADSHEET_ID = '1f85CD9QXFnirT3T8fDTsqa0cevnwlcRIQhivNpv8nAs';

const SHEET_NAMES = {
  TASKS: 'Tasks',
  ROWS: 'Rows',
  DAY_STATUS: 'DayStatus',
  HOLIDAYS: 'Holidays',
  NOTES: 'Notes',
  SETTINGS: 'Settings'
};

const DEFAULT_SETTINGS_DESC = {
  'general|start': 'วันจันทร์เริ่มต้นของสัปดาห์ที่เปิดแสดงผลเริ่มต้น (Default Week Start)',
  'general|work_start_min': 'เวลาเริ่มงาน (นาทีจาก 00:00 = 08.00 น.)',
  'general|lunch_start_min': 'เวลาเริ่มพักเที่ยง (นาทีจาก 00:00 = 12.00 น.)',
  'general|lunch_end_min': 'เวลาสิ้นสุดพักเที่ยง (นาทีจาก 00:00 = 13.00 น.)',
  'texts|title': 'ชื่อหัวข้อหน้าเว็บ',
  'texts|sub': 'คำอธิบายใต้ชื่อหัวข้อ',
  'sizes|row': 'ความสูงแถวตาราง (px)',
  'theme|bg': 'สีพื้นหลังหน้าเว็บ',
  'theme|navy': 'สีหัวตาราง',
  'theme|pre': 'สีงาน Pre-Screen',
  'theme|service': 'สีงาน Service',
  'theme|update': 'สีงาน Update',
  'theme|ot': 'สีงาน OT',
  'theme|holiday': 'สีวันหยุด',
  'widths|mon': 'ความกว้างคอลัมน์วันจันทร์ (px)',
  'widths|tue': 'ความกว้างคอลัมน์วันอังคาร (px)',
  'widths|wed': 'ความกว้างคอลัมน์วันพุธ (px)',
  'widths|thu': 'ความกว้างคอลัมน์วันพฤหัสบดี (px)',
  'widths|fri': 'ความกว้างคอลัมน์วันศุกร์ (px)',
  'widths|sat': 'ความกว้างคอลัมน์วันเสาร์ (px)',
  'widths|sun': 'ความกว้างคอลัมน์วันอาทิตย์ (px)'
};

function getSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.openById(FALLBACK_SPREADSHEET_ID);
}

/**
 * Web App Entry Point:
 * - เปิด URL ปกติ -> แสดงหน้าเว็บ Index.html
 * - เปิด URL?mode=api -> คืนค่า JSON ข้อมูลทั้งหมดสำหรับหน้าเว็บภายนอก
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.mode === 'api') {
    try {
      const token = params.token || '';
      if (API_TOKEN && token !== API_TOKEN) {
        return jsonResponse_({ ok: false, error: 'Unauthorized: invalid token' });
      }
      const payload = buildClientPayload_();
      return jsonResponse_(payload);
    } catch (err) {
      return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  }

  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Daily Work Planner + TimeSheet')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * REST API POST สำหรับหน้าเว็บภายนอก (ส่ง Content-Type: text/plain เพื่อหลีกเลี่ยง CORS preflight)
 */
function doPost(e) {
  const lock = LockService.getDocumentLock();
  try {
    lock.waitLock(15000);
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);

    if (API_TOKEN && body.token !== API_TOKEN) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: invalid token' });
    }

    const action = body.action || 'saveAll';
    if (action === 'saveAll') {
      if (!body.state || typeof body.state !== 'object') {
        return jsonResponse_({ ok: false, error: 'Missing state object' });
      }
      writeAllState_(body.state);
      return jsonResponse_({
        ok: true,
        action: 'saveAll',
        updatedAt: new Date().toISOString()
      });
    }

    if (action === 'ping') {
      return jsonResponse_({ ok: true, pong: true, updatedAt: new Date().toISOString() });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/**
 * ฟังก์ชันที่ Index.html เรียกผ่าน google.script.run (ส่งคืนเป็น JSON string เพื่อหลีกเลี่ยงปัญหา Date serialization)
 */
function getPlannerState() {
  try {
    return JSON.stringify(buildClientPayload_());
  } catch (err) {
    return JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function savePlannerState(stateJson) {
  const lock = LockService.getDocumentLock();
  try {
    lock.waitLock(15000);
    const state = typeof stateJson === 'string' ? JSON.parse(stateJson) : stateJson;
    if (!state || typeof state !== 'object') {
      return JSON.stringify({ ok: false, error: 'Invalid state payload' });
    }
    writeAllState_(state);
    const meta = computeMeta_(state);
    return JSON.stringify({
      ok: true,
      updatedAt: new Date().toISOString(),
      meta: meta
    });
  } catch (err) {
    return JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function formatDateCell_(val, tz) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function getSheetRows_(ss, name, numCols) {
  const sh = ss.getSheetByName(name);
  if (!sh) return [];
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  return sh.getRange(2, 1, lastRow - 1, numCols).getValues();
}

function parseHours_(v) {
  const s = String(v || '');
  let m = s.match(/^([\d.]+)\s*hr/i);
  if (m) return Number(m[1]) || 0;
  m = s.match(/^([\d.]+)\//);
  return m ? (Number(m[1]) || 0) : 0;
}

function computeMeta_(state) {
  const rowTypeMap = {};
  (state.rows || []).forEach(r => { rowTypeMap[r.name] = r.type; });
  const dates = Object.keys(state.data || {}).filter(d => Object.keys(state.data[d] || {}).length > 0);
  let taskCount = 0;
  let normalHours = 0;
  let otHours = 0;
  dates.forEach(d => {
    Object.entries(state.data[d] || {}).forEach(([rn, v]) => {
      if (!String(v || '').trim()) return;
      taskCount++;
      const h = parseHours_(v);
      if (rowTypeMap[rn] === 'ot') otHours += h;
      else normalHours += h;
    });
  });
  return {
    rowCount: (state.rows || []).length,
    dateCount: dates.length,
    taskCount: taskCount,
    normalHours: Math.round(normalHours * 100) / 100,
    otHours: Math.round(otHours * 100) / 100
  };
}

function buildClientPayload_() {
  const ss = getSpreadsheet_();
  const state = readAllState_(ss);
  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    sheetId: ss.getId(),
    sheetUrl: ss.getUrl(),
    meta: computeMeta_(state),
    state: state
  };
}

function readAllState_(ss) {
  const tz = ss.getSpreadsheetTimeZone() || 'Asia/Bangkok';

  // 1. Rows
  const rawRows = getSheetRows_(ss, SHEET_NAMES.ROWS, 4);
  const rows = rawRows
    .filter(r => String(r[1] || '').trim() !== '' && r[3] !== false && String(r[3]).toUpperCase() !== 'FALSE')
    .sort((a, b) => (Number(a[0]) || 999) - (Number(b[0]) || 999))
    .map(r => ({
      name: String(r[1]).trim(),
      type: String(r[2] || 'update').trim()
    }));

  // 2. Tasks (columns A:C are source of truth)
  const rawTasks = getSheetRows_(ss, SHEET_NAMES.TASKS, 3);
  const data = {};
  rawTasks.forEach(r => {
    const d = formatDateCell_(r[0], tz);
    const rowName = String(r[1] || '').trim();
    const taskText = String(r[2] || '').trim();
    if (!d || !rowName || !taskText) return;
    if (!data[d]) data[d] = {};
    data[d][rowName] = taskText;
  });

  // 3. DayStatus
  const rawStatus = getSheetRows_(ss, SHEET_NAMES.DAY_STATUS, 2);
  const status = {};
  rawStatus.forEach(r => {
    const d = formatDateCell_(r[0], tz);
    const st = String(r[1] || '').trim();
    if (d && st) status[d] = st;
  });

  // 4. Holidays
  const rawHolidays = getSheetRows_(ss, SHEET_NAMES.HOLIDAYS, 2);
  const holidays = {};
  rawHolidays.forEach(r => {
    const d = formatDateCell_(r[0], tz);
    const name = String(r[1] || '').trim();
    if (d && name) holidays[d] = name;
  });

  // 5. Notes
  const rawNotes = getSheetRows_(ss, SHEET_NAMES.NOTES, 2);
  const notes = {};
  rawNotes.forEach(r => {
    const wk = formatDateCell_(r[0], tz);
    const note = String(r[1] || '');
    if (wk && note.trim() !== '') notes[wk] = note;
  });

  // 6. Settings
  const state = {
    start: '2026-11-02',
    schedule: { workStart: 480, lunchStart: 720, lunchEnd: 780 },
    rows: rows,
    data: data,
    status: status,
    holidays: holidays,
    notes: notes,
    widths: [190, 190, 190, 190, 190, 84, 84],
    theme: {
      bg: '#edf3f8',
      navy: '#153b60',
      pre: '#00a651',
      service: '#7030a0',
      update: '#0070c0',
      ot: '#ef0000',
      holiday: '#fff200'
    },
    sizes: { row: 42 },
    texts: {
      title: 'Daily Work Planner + TimeSheet',
      sub: 'ข้อมูลแผนงานปี 2026 จาก Excel • เริ่ม 08.00 น. • พัก 12.00-13.00 น.'
    }
  };

  const widthIndex = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
  const rawSettings = getSheetRows_(ss, SHEET_NAMES.SETTINGS, 3);
  rawSettings.forEach(r => {
    const cat = String(r[0] || '').trim();
    const key = String(r[1] || '').trim();
    const val = r[2] instanceof Date ? formatDateCell_(r[2], tz) : String(r[2] === undefined || r[2] === null ? '' : r[2]).trim();
    if (!cat || !key) return;
    if (cat === 'general') {
      if (key === 'start' && val) state.start = val;
      if (key === 'work_start_min' && val) state.schedule.workStart = Number(val) || 480;
      if (key === 'lunch_start_min' && val) state.schedule.lunchStart = Number(val) || 720;
      if (key === 'lunch_end_min' && val) state.schedule.lunchEnd = Number(val) || 780;
    } else if (cat === 'texts') {
      state.texts[key] = val;
    } else if (cat === 'sizes') {
      state.sizes[key] = Number(val) || 42;
    } else if (cat === 'theme') {
      state.theme[key] = val;
    } else if (cat === 'widths' && Object.prototype.hasOwnProperty.call(widthIndex, key)) {
      state.widths[widthIndex[key]] = Number(val) || 190;
    }
  });

  return state;
}

function replaceBody_(sh, numCols, rows, textCols) {
  if (!sh) return;
  const maxRows = sh.getMaxRows();
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) {
    sh.getRange(2, 1, lastRow - 1, numCols).clearContent();
  }
  if (!rows || rows.length === 0) return;
  if (rows.length + 1 > maxRows) {
    sh.insertRowsAfter(maxRows, rows.length + 1 - maxRows);
  }
  if (textCols && textCols.length) {
    textCols.forEach(colIdx => {
      sh.getRange(2, colIdx, rows.length, 1).setNumberFormat('@');
    });
  }
  sh.getRange(2, 1, rows.length, numCols).setValues(rows);
}

function writeAllState_(S) {
  const ss = getSpreadsheet_();

  // 1. Rows
  const shRows = ss.getSheetByName(SHEET_NAMES.ROWS);
  const rowOrderMap = {};
  const rowValues = (S.rows || []).map((r, i) => {
    rowOrderMap[r.name] = i + 1;
    return [i + 1, String(r.name || '').trim(), String(r.type || 'update').trim(), true];
  });
  replaceBody_(shRows, 4, rowValues, [2, 3]);

  // 2. Tasks — เขียนเฉพาะคอลัมน์ A:C เพื่อให้สูตร ARRAYFORMULA ใน D1:F1 และ DailySummary ทำงานต่อได้อัตโนมัติ
  const shTasks = ss.getSheetByName(SHEET_NAMES.TASKS);
  const taskValues = [];
  const dates = Object.keys(S.data || {}).sort();
  dates.forEach(d => {
    const dayObj = S.data[d] || {};
    const rNames = Object.keys(dayObj).sort((a, b) => (rowOrderMap[a] || 999) - (rowOrderMap[b] || 999));
    rNames.forEach(rn => {
      const txt = String(dayObj[rn] || '').trim();
      if (d && rn && txt) {
        taskValues.push([String(d), String(rn), txt]);
      }
    });
  });
  replaceBody_(shTasks, 3, taskValues, [1, 2, 3]);

  // 3. DayStatus
  const shStatus = ss.getSheetByName(SHEET_NAMES.DAY_STATUS);
  const statusValues = Object.keys(S.status || {})
    .sort()
    .filter(d => String(S.status[d] || '').trim() !== '')
    .map(d => [String(d), String(S.status[d]).trim()]);
  replaceBody_(shStatus, 2, statusValues, [1, 2]);

  // 4. Holidays
  const shHolidays = ss.getSheetByName(SHEET_NAMES.HOLIDAYS);
  const holidayValues = Object.keys(S.holidays || {})
    .sort()
    .filter(d => String(S.holidays[d] || '').trim() !== '')
    .map(d => [String(d), String(S.holidays[d]).trim()]);
  replaceBody_(shHolidays, 2, holidayValues, [1, 2]);

  // 5. Notes
  const shNotes = ss.getSheetByName(SHEET_NAMES.NOTES);
  const noteValues = Object.keys(S.notes || {})
    .sort()
    .filter(wk => String(S.notes[wk] || '').trim() !== '')
    .map(wk => [String(wk), String(S.notes[wk])]);
  replaceBody_(shNotes, 2, noteValues, [1, 2]);

  // 6. Settings
  const shSettings = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const sch = S.schedule || { workStart: 480, lunchStart: 720, lunchEnd: 780 };
  const widths = S.widths || [190, 190, 190, 190, 190, 84, 84];
  const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const settingPairs = [
    ['general', 'start', String(S.start || '2026-11-02')],
    ['general', 'work_start_min', String(sch.workStart || 480)],
    ['general', 'lunch_start_min', String(sch.lunchStart || 720)],
    ['general', 'lunch_end_min', String(sch.lunchEnd || 780)],
    ['texts', 'title', String((S.texts && S.texts.title) || 'Daily Work Planner + TimeSheet')],
    ['texts', 'sub', String((S.texts && S.texts.sub) || '')],
    ['sizes', 'row', String((S.sizes && S.sizes.row) || 42)]
  ];
  const themeObj = S.theme || {};
  ['bg', 'navy', 'pre', 'service', 'update', 'ot', 'holiday'].forEach(k => {
    if (themeObj[k]) settingPairs.push(['theme', k, String(themeObj[k])]);
  });
  dayKeys.forEach((dk, idx) => {
    settingPairs.push(['widths', dk, String(widths[idx] !== undefined ? widths[idx] : (idx >= 5 ? 84 : 190))]);
  });
  const settingRows = settingPairs.map(([cat, k, v]) => [
    cat, k, v, DEFAULT_SETTINGS_DESC[cat + '|' + k] || ''
  ]);
  replaceBody_(shSettings, 4, settingRows, [1, 2, 3, 4]);
}
