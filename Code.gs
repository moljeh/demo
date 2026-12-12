function doGet(e) {
  const action = e.parameter.action;

  if (action === 'getCommand') {
    const props = PropertiesService.getScriptProperties();
    const cmdStr = props.getProperty('LATEST_COMMAND');
    const command = cmdStr ? JSON.parse(cmdStr) : null;
    return jsonResponse({ success: true, command: command });
  }

  if (action === 'getData') {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetSantri = getOrCreateSheet(ss, 'Santri', ['Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
    const sheetSoal = getOrCreateSheet(ss, 'Soal', ['Teks', 'Sumber', 'Pertanyaan', 'Jawaban']);

    const santriRows = sheetSantri.getDataRange().getValues();
    const santri = [];
    for (let i = 1; i < santriRows.length; i++) {
      if (!santriRows[i][0]) continue;
      santri.push({
        nama: String(santriRows[i][0] || ''),
        kelas: String(santriRows[i][1] || ''),
        foto: String(santriRows[i][2] || ''),
        ortu: String(santriRows[i][3] || ''),
        alamat: String(santriRows[i][4] || ''),
        hobi: String(santriRows[i][5] || ''),
        cita: String(santriRows[i][6] || '')
      });
    }

    const soalRows = sheetSoal.getDataRange().getValues();
    const soal = [];
    for (let i = 1; i < soalRows.length; i++) {
      if (!soalRows[i][0]) continue;
      soal.push({
        teks: String(soalRows[i][0] || ''),
        sumber: String(soalRows[i][1] || ''),
        pertanyaan: String(soalRows[i][2] || ''),
        jawaban: String(soalRows[i][3] || '')
      });
    }

    return jsonResponse({ success: true, santri: santri, soal: soal });
  }

  return jsonResponse({ success: false, error: 'Action tidak dikenali.' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;

    // === PERINTAH LAYAR ===
    if (action === 'setCommand') {
      PropertiesService.getScriptProperties().setProperty('LATEST_COMMAND', JSON.stringify(data.command));
      return jsonResponse({ success: true });
    }

    // === KEAMANAN PASSWORD ===
    if (action === 'verifyPassword') {
      const currentPass = getAdminPassword();
      if (String(data.password) === currentPass) {
        return jsonResponse({ success: true });
      }
      return jsonResponse({ success: false, error: 'Password salah!' });
    }

    if (action === 'changePassword') {
      const currentPass = getAdminPassword();
      if (String(data.oldPassword) !== currentPass) {
        return jsonResponse({ success: false, error: 'Password lama tidak sesuai!' });
      }
      if (!data.newPassword || String(data.newPassword).trim().length < 4) {
        return jsonResponse({ success: false, error: 'Password baru minimal 4 karakter!' });
      }
      setAdminPassword(String(data.newPassword).trim());
      return jsonResponse({ success: true });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // === CRUD SOAL ===
    if (action === 'addSoal') {
      const sheet = getOrCreateSheet(ss, 'Soal', ['Teks', 'Sumber', 'Pertanyaan', 'Jawaban']);
      sheet.appendRow([data.teks || '', data.sumber || '', data.pertanyaan || '', data.jawaban || '']);
      return jsonResponse({ success: true });
    }

    if (action === 'updateSoal') {
      const sheet = getOrCreateSheet(ss, 'Soal', ['Teks', 'Sumber', 'Pertanyaan', 'Jawaban']);
      const rowNum = parseInt(data.id) + 2;
      sheet.getRange(rowNum, 1, 1, 4).setValues([[data.teks || '', data.sumber || '', data.pertanyaan || '', data.jawaban || '']]);
      return jsonResponse({ success: true });
    }

    if (action === 'deleteSoal') {
      const sheet = getOrCreateSheet(ss, 'Soal', ['Teks', 'Sumber', 'Pertanyaan', 'Jawaban']);
      sheet.deleteRow(parseInt(data.id) + 2);
      return jsonResponse({ success: true });
    }

    if (action === 'deleteBulkSoal') {
      const sheet = getOrCreateSheet(ss, 'Soal', ['Teks', 'Sumber', 'Pertanyaan', 'Jawaban']);
      const sortedIds = (data.ids || []).map(Number).sort((a, b) => b - a);
      sortedIds.forEach(id => sheet.deleteRow(id + 2));
      return jsonResponse({ success: true });
    }

    // === CRUD SANTRI ===
    if (action === 'addSantri') {
      const sheet = getOrCreateSheet(ss, 'Santri', ['Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
      sheet.appendRow([data.nama || '', data.kelas || '', data.foto || '', data.ortu || '', data.alamat || '', data.hobi || '', data.cita || '']);
      return jsonResponse({ success: true });
    }

    if (action === 'updateSantri') {
      const sheet = getOrCreateSheet(ss, 'Santri', ['Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
      const rowNum = parseInt(data.id) + 2;
      sheet.getRange(rowNum, 1, 1, 7).setValues([[data.nama || '', data.kelas || '', data.foto || '', data.ortu || '', data.alamat || '', data.hobi || '', data.cita || '']]);
      return jsonResponse({ success: true });
    }

    if (action === 'deleteSantri') {
      const sheet = getOrCreateSheet(ss, 'Santri', ['Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
      sheet.deleteRow(parseInt(data.id) + 2);
      return jsonResponse({ success: true });
    }

    if (action === 'deleteBulkSantri') {
      const sheet = getOrCreateSheet(ss, 'Santri', ['Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
      const sortedIds = (data.ids || []).map(Number).sort((a, b) => b - a);
      sortedIds.forEach(id => sheet.deleteRow(id + 2));
      return jsonResponse({ success: true });
    }

    return jsonResponse({ success: false, error: 'Action POST tidak dikenali.' });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  }
  return sheet;
}

function getAdminPassword() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Pengaturan');
  if (!sheet) {
    sheet = ss.insertSheet('Pengaturan');
    sheet.appendRow(['Key', 'Value']);
    sheet.appendRow(['ADMIN_PASSWORD', 'admin123']);
    return 'admin123';
  }
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === 'ADMIN_PASSWORD') {
      return String(data[i][1]);
    }
  }
  sheet.appendRow(['ADMIN_PASSWORD', 'admin123']);
  return 'admin123';
}

function setAdminPassword(newPass) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Pengaturan');
  if (!sheet) {
    sheet = ss.insertSheet('Pengaturan');
    sheet.appendRow(['Key', 'Value']);
    sheet.appendRow(['ADMIN_PASSWORD', String(newPass)]);
    return;
  }
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === 'ADMIN_PASSWORD') {
      sheet.getRange(i + 1, 2).setValue(String(newPass));
      return;
    }
  }
  sheet.appendRow(['ADMIN_PASSWORD', String(newPass)]);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}