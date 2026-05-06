// ═══════════════════════════════════════════════════════════════
//  แอปส้มสด — Apps Script (Code.gs)
//  รองรับ: sync ข้อมูล + แชท real-time + presence + แจ้งเตือน
// ═══════════════════════════════════════════════════════════════

const SPREADSHEET_NAME = 'แอปส้มสด - ข้อมูลธุรกิจ';
const PROP_KEY         = 'APPSOMSOD_SHEET_ID';
const IMG_FOLDER_NAME  = 'แอปส้มสด - รูปภาพ';
const IMG_FOLDER_KEY   = 'APPSOMSOD_IMG_FOLDER';

const SHEETS = {
  daily:       { name: 'บันทึกรายวัน',           headers: ['วันที่','ประเภท','หมวดหมู่','รายการ','จำนวน','หน่วย','ราคา/หน่วย','ยอดรวม','หมายเหตุ','ผู้บันทึก','บันทึกเมื่อ','รูป'] },
  inventory:   { name: 'คลังสินค้า',             headers: ['รหัส','หมวดหมู่','ชื่อสินค้า','คงเหลือ','หน่วย','จุดสั่งซื้อ','ต้นทุน/หน่วย','มูลค่ารวม','อัปเดตล่าสุด','รูป'] },
  movement:    { name: 'เคลื่อนไหวสต๊อก',        headers: ['เวลา','รหัส','ชื่อสินค้า','ประเภท','จำนวน','หน่วย','คงเหลือก่อน','คงเหลือหลัง','หมายเหตุ','ผู้บันทึก','รูป'] },
  count:       { name: 'นับสต๊อก',               headers: ['วันที่','รหัส','ชื่อสินค้า','หมวดหมู่','ยอดในระบบ','ยอดนับจริง','ส่วนต่าง','หน่วย','ผู้ตรวจนับ','หมายเหตุ'] },
  catalog:     { name: 'รายการสินค้า',            headers: ['รหัส','หมวดหมู่','ชื่อสินค้า','หน่วยเริ่มต้น','ราคาเริ่มต้น','คำอธิบาย'] },
  production:  { name: 'การผลิต',                headers: ['วันที่ผลิต','Lot No.','น้ำตาล (kg)','เกลือ (kg)','กรดมะนาว (kg)','แพคติน (kg)','สีผสม (g/ml)','นมคาเนชั่น (กป.)','ส้มสายน้ำผึ้ง (kg)','ส้มเขียวหวาน (kg)','น้ำแข็งหลอด (kg)','ปริมาณน้ำส้ม (ml)','สถานะ','หมายเหตุ','บันทึกเมื่อ','ผู้บันทึก'] },
  bottling:    { name: 'บรรจุพร้อมจำหน่าย',       headers: ['วันที่บรรจุ','Lot No.','ขนาดขวด (ml)','จำนวนบรรจุ','น้ำส้มที่ใช้ (ml)','คงเหลือใน Lot (ml)','จำหน่ายแล้ว','คงคลัง','วันที่จำหน่าย','หมายเหตุ','บันทึกเมื่อ','ผู้บันทึก'] },
  emptyBottle: { name: 'บรรจุภัณฑ์ขวดเปล่า',      headers: ['วันที่','ประเภทรายการ','ขนาดขวด (ml)','จำนวน (ขวด)','ราคา/ขวด (บาท)','มูลค่ารวม (บาท)','ยอดคงเหลือ (ขวด)','หมายเหตุ / Supplier','บันทึกเมื่อ','ผู้บันทึก'] },
  finance:     { name: 'รายรับ-รายจ่าย (P&L)',    headers: ['วันที่','ที่มา','Lot อ้างอิง','หมวดหมู่','รายละเอียด','รายรับ (บาท)','รายจ่าย (บาท)','กำไรสุทธิ (บาท)','หมายเหตุ','ผู้บันทึก','บันทึกเมื่อ','Key'] },
  // ── ใหม่: แชท ──
  chat:        { name: 'ข้อความแชท',             headers: ['เวลา','roomId','ชื่อห้อง','email','ชื่อผู้ส่ง','ข้อความ','msgId','ประเภท'] },
  presence:    { name: 'สถานะออนไลน์',           headers: ['email','ชื่อ','roomId','lastSeen','สถานะ'] }
};

// ── Spreadsheet ──────────────────────────────────────────────
function getSS_() {
  const p = PropertiesService.getScriptProperties();
  let id = p.getProperty(PROP_KEY), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch(e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    p.setProperty(PROP_KEY, ss.getId());
    try { const d = ss.getSheets()[0]; if (d && d.getName() === 'Sheet1') ss.deleteSheet(d); } catch(e) {}
  }
  Object.values(SHEETS).forEach(def => {
    let sh = ss.getSheetByName(def.name);
    if (!sh) sh = ss.insertSheet(def.name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1,1,1,def.headers.length).setValues([def.headers])
        .setFontWeight('bold').setBackground('#1a1f2e').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    } else if (sh.getLastColumn() < def.headers.length) {
      sh.getRange(1,1,1,def.headers.length).setValues([def.headers])
        .setFontWeight('bold').setBackground('#1a1f2e').setFontColor('#ffffff');
    }
  });
  return ss;
}

// ── Image ─────────────────────────────────────────────────────
function getImgFolder_() {
  const p = PropertiesService.getScriptProperties();
  let id = p.getProperty(IMG_FOLDER_KEY), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); } catch(e) { f = null; } }
  if (!f) {
    f = DriveApp.createFolder(IMG_FOLDER_NAME);
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch(e) {}
    p.setProperty(IMG_FOLDER_KEY, f.getId());
  }
  return f;
}
function saveImg_(dataUrl, hint) {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  const m = dataUrl.match(/^data:(image\/[\w+.\-]+);base64,([\s\S]+)$/);
  if (!m) { if (/^https?:\/\//.test(dataUrl)) return dataUrl; return ''; }
  try {
    const mime = m[1], bytes = Utilities.base64Decode(m[2]);
    const ext = (mime.split('/')[1] || 'jpg').split('+')[0];
    const safe = String(hint || 'image').replace(/[^\w\-ก-๙ .]/g,'_').slice(0,50);
    const blob = Utilities.newBlob(bytes, mime, safe+'_'+Date.now()+'.'+ext);
    const file = getImgFolder_().createFile(blob);
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch(e) {}
    return 'https://drive.google.com/uc?export=view&id=' + file.getId();
  } catch(e) { return ''; }
}

// ── Helpers ───────────────────────────────────────────────────
function append_(name, rows) {
  if (!rows || !rows.length) return 0;
  const sh = getSS_().getSheetByName(name);
  const s = sh.getLastRow() + 1;
  sh.getRange(s,1,rows.length,rows[0].length).setValues(rows);
  return rows.length;
}
function upsert_(name, rows) {
  if (!rows || !rows.length) return 0;
  const sh = getSS_().getSheetByName(name);
  const data = sh.getDataRange().getValues();
  const idx = {};
  for (let i = 1; i < data.length; i++) idx[String(data[i][0])] = i+1;
  rows.forEach(r => {
    const key = String(r[0]);
    if (idx[key]) sh.getRange(idx[key],1,1,r.length).setValues([r]);
    else sh.appendRow(r);
  });
  return rows.length;
}
function finSrc_(e) {
  const k = String((e&&e.facKey)||'');
  if (k.indexOf('fac:lot:')===0) return '🏭 ผลิต';
  if (k.indexOf('fac:bot:')===0) return '📦 ขาย';
  if (k.indexOf('fac:emp:')===0) return '🍶 ขวด';
  if (e&&e.manual) return '✋ เอง';
  return 'อื่นๆ';
}
function upsertFin_(entries, by) {
  if (!entries||!entries.length) return 0;
  const sh = getSS_().getSheetByName(SHEETS.finance.name);
  const data = sh.getDataRange().getValues();
  const keyCol = SHEETS.finance.headers.length;
  const idx = {};
  for (let i = 1; i < data.length; i++) { const k = String(data[i][keyCol-1]||''); if (k) idx[k] = i+1; }
  const now = new Date(); let n = 0;
  entries.forEach(e => {
    const uid = String(e.facKey||e.id||'');
    if (!uid) return;
    if (e._deleted) { if (idx[uid]) { sh.deleteRow(idx[uid]); delete idx[uid]; } return; }
    const inc = Number(e.incTotal||0), exp = Number(e.expTotal||0);
    const net = Number.isFinite(Number(e.net)) ? Number(e.net) : inc-exp;
    const items = [].concat(e.incItems||[], e.expItems||[]);
    const desc = items.map(i=>i&&i.name).filter(Boolean).join(' · ') || (e.note||'');
    const cat = (items[0]&&items[0].category)||e.category||'';
    const row = [e.date||'',finSrc_(e),e.lot||'',cat,desc,inc,exp,net,e.note||'',by||'',now,uid];
    if (idx[uid]) sh.getRange(idx[uid],1,1,row.length).setValues([row]);
    else { sh.appendRow(row); idx[uid] = sh.getLastRow(); }
    n++;
  });
  return n;
}

// ── Chat helpers ──────────────────────────────────────────────
function upsertPresence_(email, name, roomId, status) {
  if (!email) return;
  const sh = getSS_().getSheetByName(SHEETS.presence.name);
  const data = sh.getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).toLowerCase() === email.toLowerCase()) {
      sh.getRange(i+1,1,1,5).setValues([[email, name||data[i][1], roomId||'', now, status||'online']]);
      return;
    }
  }
  sh.appendRow([email, name||'', roomId||'', now, status||'online']);
}

function getPresence_() {
  const sh = getSS_().getSheetByName(SHEETS.presence.name);
  const data = sh.getDataRange().getValues();
  const cutoff = new Date(Date.now() - 2*60*1000); // 2 นาที = offline
  const result = [];
  for (let i = 1; i < data.length; i++) {
    const lastSeen = data[i][3] ? new Date(data[i][3]) : null;
    const online = lastSeen && lastSeen > cutoff;
    result.push({
      email:    String(data[i][0]||''),
      name:     String(data[i][1]||''),
      roomId:   String(data[i][2]||''),
      lastSeen: data[i][3] ? new Date(data[i][3]).getTime() : 0,
      online:   online
    });
  }
  return result;
}

function getChatMessages_(roomId, sinceTs) {
  const sh = getSS_().getSheetByName(SHEETS.chat.name);
  const data = sh.getDataRange().getValues();
  const result = [];
  const since = sinceTs ? new Date(sinceTs) : new Date(0);
  for (let i = 1; i < data.length; i++) {
    const ts = data[i][0] ? new Date(data[i][0]) : null;
    if (!ts) continue;
    if (String(data[i][1]) !== roomId) continue;
    if (ts <= since) continue;
    result.push({
      ts:       ts.getTime(),
      roomId:   String(data[i][1]||''),
      roomName: String(data[i][2]||''),
      email:    String(data[i][3]||''),
      sender:   String(data[i][4]||''),
      text:     String(data[i][5]||''),
      msgId:    String(data[i][6]||''),
      type:     String(data[i][7]||'text')
    });
  }
  return result;
}

// ── doPost ────────────────────────────────────────────────────
function doPost(e) {
  try {
    const b   = JSON.parse((e&&e.postData&&e.postData.contents)||'{}');
    const t   = b.type||'';
    const d   = b.data||[];
    const by  = b.by||'';
    const now = new Date();
    let n = 0;

    if (t==='daily') {
      const rows = [];
      (d||[]).forEach(entry => {
        const date = entry.date||'';
        (entry.expItems||[]).forEach(i => {
          const img = saveImg_(i.photo, date+'_'+(i.name||'exp'));
          rows.push([date,'รายจ่าย',i.category||'',i.name||'',Number(i.qty||0),i.unit||'',Number(i.price||0),Number(i.total||0),'',by,now,img]);
        });
        (entry.incItems||[]).forEach(i => {
          const img = saveImg_(i.photo, date+'_'+(i.name||'inc'));
          rows.push([date,'รายรับ',i.category||'',i.name||'',Number(i.qty||0),i.unit||'',Number(i.price||0),Number(i.total||0),'',by,now,img]);
        });
      });
      n = append_(SHEETS.daily.name, rows);
    }
    else if (t==='movement') n = append_(SHEETS.movement.name, (d||[]).map(m => {
      const img = saveImg_(m.image,(m.name||'move')+'_'+(m.kind||''));
      return [new Date(m.ts||Date.now()),m.id||'',m.name||'',m.kind||'',Number(m.qty||0),m.unit||'',Number(m.before||0),Number(m.after||0),m.note||'',by,img];
    }));
    else if (t==='count') n = append_(SHEETS.count.name, (d||[]).map(c => [
      c.date||new Date().toISOString().slice(0,10),c.id||'',c.name||'',c.category||'',
      Number(c.system||0),Number(c.actual||0),Number(c.actual||0)-Number(c.system||0),c.unit||'',by,c.note||''
    ]));
    else if (t==='inventory') n = upsert_(SHEETS.inventory.name, (d||[]).map(it => {
      const q=Number(it.stock||0),c=Number(it.cost||0),img=saveImg_(it.image,it.name);
      return [it.id||'',it.category||'',it.name||'',q,it.unit||'',Number(it.reorder||0),c,q*c,now,img];
    }));
    else if (t==='catalog') n = upsert_(SHEETS.catalog.name, (d||[]).map(it => [
      it.id||'',it.category||'',it.name||'',it.unit||'',Number(it.price||0),it.description||''
    ]));
    else if (t==='production') n = append_(SHEETS.production.name, (d||[]).map(p => [
      p.date||'',p.lot||'',Number(p.sugar||0),Number(p.salt||0),Number(p.citric||0),Number(p.pectin||0),
      Number(p.color||0),Number(p.milk||0),Number(p.orangeA||0),Number(p.orangeB||0),Number(p.ice||0),
      Number(p.juiceMl||0),p.status||'ผลิตเสร็จ',p.note||'',now,by
    ]));
    else if (t==='bottling') n = append_(SHEETS.bottling.name, (d||[]).map(bv => {
      const s=Number(bv.size||0),q=Number(bv.qty||0),u=Number(bv.used||s*q),so=Number(bv.sold||0);
      return [bv.date||'',bv.lot||'',s,q,u,Number(bv.remaining||0),so,q-so,bv.soldDate||'',bv.note||'',now,by];
    }));
    else if (t==='emptyBottle') n = append_(SHEETS.emptyBottle.name, (d||[]).map(ev => {
      const q=Number(ev.qty||0),pr=Number(ev.price||0);
      return [ev.date||'',ev.kind||'ซื้อเข้า',Number(ev.size||0),q,pr,Math.abs(q)*pr,Number(ev.balance||0),ev.note||'',now,by];
    }));
    else if (t==='finance') n = upsertFin_(d, by);

    // ── แชท: ส่งข้อความ ──
    else if (t==='chat_message') {
      const rows = (d||[]).map(msg => [
        new Date(msg.ts||Date.now()),
        msg.roomId||'',
        msg.roomName||'',
        (msg.email||'').toLowerCase(),
        msg.sender||by,
        msg.text||'',
        msg.msgId||String(Date.now()),
        msg.type||'text'
      ]);
      n = append_(SHEETS.chat.name, rows);
    }

    // ── Presence: อัพเดตสถานะออนไลน์ ──
    else if (t==='chat_presence') {
      const msg = Array.isArray(d) ? d[0] : d;
      upsertPresence_((msg&&msg.email)||by, (msg&&msg.name)||by, (msg&&msg.roomId)||'', 'online');
      n = 1;
    }

    // ── Presence: ออกจากห้อง ──
    else if (t==='chat_leave') {
      const msg = Array.isArray(d) ? d[0] : d;
      upsertPresence_((msg&&msg.email)||by, (msg&&msg.name)||by, '', 'offline');
      n = 1;
    }

    else throw new Error('unknown type: ' + t);

    const ss = getSS_();
    return ContentService.createTextOutput(JSON.stringify({
      ok: true, count: n, spreadsheetId: ss.getId(), url: ss.getUrl()
    })).setMimeType(ContentService.MimeType.JSON);

  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ── doGet ─────────────────────────────────────────────────────
function doGet(e) {
  const params = (e&&e.parameter)||{};
  const action = params.action||'';

  try {
    const ss = getSS_();

    // Poll ข้อความใหม่ในห้อง
    if (action === 'chat_poll') {
      const roomId  = params.roomId||'';
      const sinceTs = Number(params.since||0);
      const email   = (params.email||'').toLowerCase();
      // อัพเดต presence ของคนที่ poll
      if (email) {
        const name = params.name||'';
        upsertPresence_(email, name, roomId, 'online');
      }
      const messages  = getChatMessages_(roomId, sinceTs);
      const presence  = getPresence_();
      return ContentService.createTextOutput(JSON.stringify({
        ok: true, messages, presence
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ดึง presence ทั้งหมด
    if (action === 'presence') {
      return ContentService.createTextOutput(JSON.stringify({
        ok: true, presence: getPresence_()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Default: ตรวจสอบ connection
    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      spreadsheetId: ss.getId(),
      url:  ss.getUrl(),
      name: ss.getName()
    })).setMimeType(ContentService.MimeType.JSON);

  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
