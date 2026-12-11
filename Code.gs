const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();

function checkAndCreateSheets() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  let wsSantri = ss.getSheetByName('Santri');
  if (!wsSantri) {
    wsSantri = ss.insertSheet('Santri');
    wsSantri.appendRow(['Timestamp', 'Nama', 'Kelas', 'FotoBase64', 'Nama Ortu', 'Alamat', 'Hobi', 'Cita-cita']);
    wsSantri.getRange(1, 1, 1, 8).setFontWeight("bold").setBackground("#e2e8f0");
  }
  
  let wsSoal = ss.getSheetByName('Soal');
  if (!wsSoal) {
    wsSoal = ss.insertSheet('Soal');
    wsSoal.appendRow(['Timestamp', 'Teks Ayat', 'Pertanyaan', 'Jawaban Tajwid', 'Sumber Ayat']);
    wsSoal.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#e2e8f0");
  }
  
  return { wsSantri, wsSoal };
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    // --- KONTROL 2 PERANGKAT (SIMPAN PERINTAH) ---
    if (data.action === 'setCommand') {
      PropertiesService.getScriptProperties().setProperty('LIVE_COMMAND', JSON.stringify(data.command));
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }

    const sheets = checkAndCreateSheets();
    
    // --- CREATE ---
    if (data.action === 'addSantri') {
      sheets.wsSantri.appendRow([new Date(), data.nama, data.kelas, data.foto, data.ortu, data.alamat, data.hobi, data.cita]);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    } 
    if (data.action === 'addSoal') {
      sheets.wsSoal.appendRow([new Date(), data.teks, data.pertanyaan, data.jawaban, data.sumber || '']);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }

    // --- UPDATE ---
    if (data.action === 'updateSantri') {
      const row = data.id + 2;
      sheets.wsSantri.getRange(row, 1, 1, 8).setValues([[new Date(), data.nama, data.kelas, data.foto, data.ortu, data.alamat, data.hobi, data.cita]]);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    if (data.action === 'updateSoal') {
      const row = data.id + 2;
      sheets.wsSoal.getRange(row, 1, 1, 5).setValues([[new Date(), data.teks, data.pertanyaan, data.jawaban, data.sumber || '']]);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }

    // --- DELETE ---
    if (data.action === 'deleteSantri') {
      sheets.wsSantri.deleteRow(data.id + 2);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    if (data.action === 'deleteSoal') {
      sheets.wsSoal.deleteRow(data.id + 2);
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.message })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    const action = e.parameter.action;

    // --- KONTROL 2 PERANGKAT (AMBIL PERINTAH) ---
    if (action === 'getCommand') {
      const cmd = PropertiesService.getScriptProperties().getProperty('LIVE_COMMAND');
      return ContentService.createTextOutput(JSON.stringify({ 
        success: true, 
        command: cmd ? JSON.parse(cmd) : null 
      })).setMimeType(ContentService.MimeType.JSON);
    }

    const sheets = checkAndCreateSheets();
    
    if (action === 'getData') {
      const dataSantri = sheets.wsSantri.getDataRange().getValues();
      const dataSoal = sheets.wsSoal.getDataRange().getValues();
      
      if (dataSantri.length > 0) dataSantri.shift();
      if (dataSoal.length > 0) dataSoal.shift();
      
      const santriFormat = dataSantri.map(row => ({ 
          nama: row[1] || '', kelas: row[2] || '', foto: row[3] || '', 
          ortu: row[4] || '', alamat: row[5] || '', hobi: row[6] || '', cita: row[7] || ''
      }));
      const soalFormat = dataSoal.map(row => ({ 
          teks: row[1] || '', 
          pertanyaan: row[2] || '', 
          jawaban: row[3] || '',
          sumber: row[4] || ''
      }));
      
      return ContentService.createTextOutput(JSON.stringify({ success: true, santri: santriFormat, soal: soalFormat }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput("Sistem Backend Aktif.");
  } catch (error) { 
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.message })).setMimeType(ContentService.MimeType.JSON); 
  }
}