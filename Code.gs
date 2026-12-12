function initSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let wsSantri = ss.getSheetByName('Santri');
  if (!wsSantri) {
    wsSantri = ss.insertSheet('Santri');
    wsSantri.appendRow(['Timestamp', 'Nama', 'Kelas', 'Foto', 'Ortu', 'Alamat', 'Hobi', 'Cita']);
  }

  let wsSoal = ss.getSheetByName('Soal');
  if (!wsSoal) {
    wsSoal = ss.insertSheet('Soal');
    wsSoal.appendRow(['Timestamp', 'Teks Arab', 'Pertanyaan', 'Kunci Jawaban', 'Sumber Ayat']);
  } else if (wsSoal.getLastColumn() < 5) {
    wsSoal.getRange(1, 5).setValue('Sumber Ayat');
  }

  return { ss, wsSantri, wsSoal };
}

function doGet(e) {
  try {
    const action = e.parameter.action;
    const sheets = initSheets();

    if (action === 'getData') {
      const santriRows = sheets.wsSantri.getDataRange().getValues();
      const soalRows = sheets.wsSoal.getDataRange().getValues();

      const santri = [];
      for (let i = 1; i < santriRows.length; i++) {
        if (!santriRows[i][1]) continue;
        santri.push({
          nama: santriRows[i][1] || '',
          kelas: santriRows[i][2] || '',
          foto: santriRows[i][3] || '',
          ortu: santriRows[i][4] || '',
          alamat: santriRows[i][5] || '',
          hobi: santriRows[i][6] || '',
          cita: santriRows[i][7] || ''
        });
      }

      const soal = [];
      for (let i = 1; i < soalRows.length; i++) {
        if (!soalRows[i][1]) continue;
        soal.push({
          teks: soalRows[i][1] || '',
          pertanyaan: soalRows[i][2] || '',
          jawaban: soalRows[i][3] || '',
          sumber: soalRows[i][4] || ''
        });
      }

      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        santri: santri,
        soal: soal
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'getCommand') {
      const props = PropertiesService.getScriptProperties();
      const cmdStr = props.getProperty('LATEST_COMMAND');
      const command = cmdStr ? JSON.parse(cmdStr) : null;
      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        command: command
      })).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Action tidak dikenali'
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const sheets = initSheets();

    // --- KONTROL PERINTAH LAYAR (2 PERANGKAT) ---
    if (data.action === 'setCommand') {
      const props = PropertiesService.getScriptProperties();
      props.setProperty('LATEST_COMMAND', JSON.stringify(data.command));
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // --- SANTRI ---
    if (data.action === 'addSantri') {
      sheets.wsSantri.appendRow([
        new Date(),
        data.nama || '',
        data.kelas || '',
        data.foto || '',
        data.ortu || '',
        data.alamat || '',
        data.hobi || '',
        data.cita || ''
      ]);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'updateSantri') {
      const row = parseInt(data.id) + 2;
      sheets.wsSantri.getRange(row, 2, 1, 7).setValues([[
        data.nama || '',
        data.kelas || '',
        data.foto || '',
        data.ortu || '',
        data.alamat || '',
        data.hobi || '',
        data.cita || ''
      ]]);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'deleteSantri') {
      sheets.wsSantri.deleteRow(parseInt(data.id) + 2);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // --- SOAL ---
    if (data.action === 'addSoal') {
      sheets.wsSoal.appendRow([
        new Date(),
        data.teks || '',
        data.pertanyaan || '',
        data.jawaban || '',
        data.sumber || ''
      ]);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'updateSoal') {
      const row = parseInt(data.id) + 2;
      sheets.wsSoal.getRange(row, 2, 1, 4).setValues([[
        data.teks || '',
        data.pertanyaan || '',
        data.jawaban || '',
        data.sumber || ''
      ]]);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'deleteSoal') {
      sheets.wsSoal.deleteRow(parseInt(data.id) + 2);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // --- DELETE BULK (HAPUS BANYAK SEKALIGUS) ---
    if (data.action === 'deleteBulkSantri') {
      const ids = (data.ids || []).map(Number).sort((a, b) => b - a);
      ids.forEach(id => sheets.wsSantri.deleteRow(id + 2));
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'deleteBulkSoal') {
      const ids = (data.ids || []).map(Number).sort((a, b) => b - a);
      ids.forEach(id => sheets.wsSoal.deleteRow(id + 2));
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Action POST tidak dikenali'
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}