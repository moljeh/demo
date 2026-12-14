const channel = new BroadcastChannel('tajwid_channel');
let globalSantri = []; 
let globalSoal = []; 
let soalAktif = null;
let santriSudahTampil = []; 
let soalSudahTampil = [];
let kandidatUndianSantri = [];
let kandidatUndianSoal = [];
let ukuranAyat = 72;

// State Pengaman Undian & Soundboard
let sedangUndian = false;
let cooldownSuara = false;

// State Al-Qur'an Digital
let daftarSurahQuran = [];
let cacheSurahQuran = {};
let surahAktifQuran = null;
let teksAyatTerpilih = "";
let sumberAyatTerpilih = "";

const swalConfig = { background: '#1e293b', color: '#f8fafc', confirmButtonColor: '#059669', cancelButtonColor: '#64748b' };
function getAvatarUrl(name) { return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=fff&size=128&bold=true`; }

function kirimPerintah(commandObj) {
    commandObj.id = Date.now();
    channel.postMessage(commandObj);
    fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'setCommand', command: commandObj })
    }).catch(err => console.error("Gagal kirim perintah ke server:", err));
}

function setKunciSoundboard(terkunci) {
    document.querySelectorAll('button[onclick^="putarEfekSuara"]').forEach(btn => {
        btn.disabled = terkunci;
        btn.classList.toggle('opacity-40', terkunci);
        btn.classList.toggle('cursor-not-allowed', terkunci);
        btn.classList.toggle('pointer-events-none', terkunci);
    });
}

function setKunciPanelSoal(terkunci) {
    const panel = document.getElementById('panelSoal');
    if (panel) panel.classList.toggle('opacity-50', terkunci);

    const ids = ['pilihSoal', 'btnToggleKandidatSoal', 'btnPapanSoal', 'btnAcakSoal', 'btnManualSoal', 'btnJawaban'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el && terkunci) {
            el.disabled = true;
            el.classList.add('cursor-not-allowed');
        }
    });
}

// === TARGET KANDIDAT UNDIAN SANTRI (1, 3, 5, ATAU BEBAS) ===
function togglePanelKandidat() {
    const box = document.getElementById('boxKandidatSantri');
    const ikon = document.getElementById('ikonToggleKandidat');
    if (!box) return;
    const isHidden = box.classList.toggle('hidden');
    if (ikon) ikon.innerText = isHidden ? '▼' : '▲';
}

function simpanKandidatSantri() {
    localStorage.setItem('tajwid_kandidat_santri', JSON.stringify(kandidatUndianSantri));
    updateBadgeKandidat();
}

function updateBadgeKandidat() {
    const badge = document.getElementById('badgeJumlahKandidat');
    if (!badge) return;
    const aktif = kandidatUndianSantri.filter(idx => !santriSudahTampil.includes(idx) && idx < globalSantri.length);
    if (aktif.length > 0) {
        badge.innerText = `${aktif.length} dipilih`;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function toggleKandidatSantri(idx, isChecked) {
    if (santriSudahTampil.includes(idx)) return;
    if (isChecked) {
        if (!kandidatUndianSantri.includes(idx)) kandidatUndianSantri.push(idx);
        const selSantri = document.getElementById('pilihSantri');
        if (selSantri) selSantri.value = '';
    } else {
        kandidatUndianSantri = kandidatUndianSantri.filter(i => i !== idx);
    }
    simpanKandidatSantri();
}

function resetKandidatSantri() {
    kandidatUndianSantri = [];
    simpanKandidatSantri();
    renderKandidatChecklist();
}

function renderKandidatChecklist() {
    const container = document.getElementById('listKandidatSantri');
    if (!container) return;

    if (globalSantri.length === 0) {
        container.innerHTML = '<p class="text-slate-500 text-center py-2">Data santri kosong.</p>';
        updateBadgeKandidat();
        return;
    }

    container.innerHTML = globalSantri.map((s, idx) => {
        const sudah = santriSudahTampil.includes(idx);
        const checked = !sudah && kandidatUndianSantri.includes(idx);
        if (sudah) {
            return `
                <label class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-800/40 text-slate-500 cursor-not-allowed">
                    <span class="flex items-center gap-2 truncate">
                        <input type="checkbox" disabled class="w-3.5 h-3.5 rounded opacity-40">
                        <span class="truncate line-through">${idx + 1}. ${s.nama} (${s.kelas})</span>
                    </span>
                    <span class="text-[10px] text-emerald-500/70 font-semibold shrink-0">Sudah</span>
                </label>`;
        }
        return `
            <label class="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-slate-800 text-slate-200 cursor-pointer transition">
                <span class="flex items-center gap-2 truncate">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleKandidatSantri(${idx}, this.checked)" class="w-3.5 h-3.5 accent-amber-500 rounded cursor-pointer">
                    <span class="truncate">${idx + 1}. ${s.nama} <span class="text-slate-400">(${s.kelas})</span></span>
                </span>
            </label>`;
    }).join('');

    updateBadgeKandidat();
}

// === TARGET KANDIDAT UNDIAN SOAL (1, 3, 5, ATAU BEBAS) ===
function togglePanelKandidatSoal() {
    const box = document.getElementById('boxKandidatSoal');
    const ikon = document.getElementById('ikonToggleKandidatSoal');
    if (!box) return;
    const isHidden = box.classList.toggle('hidden');
    if (ikon) ikon.innerText = isHidden ? '▼' : '▲';
}

function simpanKandidatSoal() {
    localStorage.setItem('tajwid_kandidat_soal', JSON.stringify(kandidatUndianSoal));
    updateBadgeKandidatSoal();
}

function updateBadgeKandidatSoal() {
    const badge = document.getElementById('badgeJumlahKandidatSoal');
    if (!badge) return;
    const aktif = kandidatUndianSoal.filter(idx => !soalSudahTampil.includes(idx) && idx < globalSoal.length);
    if (aktif.length > 0) {
        badge.innerText = `${aktif.length} dipilih`;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function toggleKandidatSoal(idx, isChecked) {
    if (soalSudahTampil.includes(idx)) return;
    if (isChecked) {
        if (!kandidatUndianSoal.includes(idx)) kandidatUndianSoal.push(idx);
        const selSoal = document.getElementById('pilihSoal');
        if (selSoal) selSoal.value = '';
    } else {
        kandidatUndianSoal = kandidatUndianSoal.filter(i => i !== idx);
    }
    simpanKandidatSoal();
}

function resetKandidatSoal() {
    kandidatUndianSoal = [];
    simpanKandidatSoal();
    renderKandidatSoalChecklist();
}

function renderKandidatSoalChecklist() {
    const container = document.getElementById('listKandidatSoal');
    if (!container) return;

    if (globalSoal.length === 0) {
        container.innerHTML = '<p class="text-slate-500 text-center py-2">Data soal kosong.</p>';
        updateBadgeKandidatSoal();
        return;
    }

    container.innerHTML = globalSoal.map((soal, idx) => {
        const sudah = soalSudahTampil.includes(idx);
        const checked = !sudah && kandidatUndianSoal.includes(idx);
        const rawPreview = (soal.sumber && soal.sumber.trim() !== '')
            ? soal.sumber
            : ((soal.pertanyaan && soal.pertanyaan.trim() !== '') ? soal.pertanyaan : (soal.teks || 'Soal'));
        const preview = rawPreview.replace(/</g, '&lt;').replace(/>/g, '&gt;').substring(0, 38);

        if (sudah) {
            return `
                <label class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-800/40 text-slate-500 cursor-not-allowed">
                    <span class="flex items-center gap-2 truncate">
                        <input type="checkbox" disabled class="w-3.5 h-3.5 rounded opacity-40">
                        <span class="truncate line-through">Soal ${idx + 1} • ${preview}</span>
                    </span>
                    <span class="text-[10px] text-emerald-500/70 font-semibold shrink-0">Sudah</span>
                </label>`;
        }
        return `
            <label class="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-slate-800 text-slate-200 cursor-pointer transition">
                <span class="flex items-center gap-2 truncate">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleKandidatSoal(${idx}, this.checked)" class="w-3.5 h-3.5 accent-amber-500 rounded cursor-pointer">
                    <span class="truncate"><span class="text-amber-400 font-bold">Soal ${idx + 1}</span> • ${preview}</span>
                </span>
            </label>`;
    }).join('');

    updateBadgeKandidatSoal();
}

// === KONTROL MODAL PENGATURAN + TOMBOL BACK HP ===
function bukaModalPengaturan() {
    const modal = document.getElementById('modalPengaturan');
    if (!modal || !modal.classList.contains('hidden')) return;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    history.pushState({ modal: 'pengaturan' }, '', '#pengaturan');
}

function tutupModalPengaturan(fromPopState = false) {
    const modal = document.getElementById('modalPengaturan');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
    if (!fromPopState && window.location.hash === '#pengaturan') {
        history.back();
    }
}

window.addEventListener('popstate', () => {
    const modal = document.getElementById('modalPengaturan');
    if (modal && !modal.classList.contains('hidden')) {
        tutupModalPengaturan(true);
    }
});

document.addEventListener("DOMContentLoaded", () => { 
    if (window.location.hash === '#pengaturan') {
        history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    loadSettings();
    document.getElementById('inputSpeed').addEventListener('input', saveSettings);
    document.getElementById('inputDuration').addEventListener('input', saveSettings);

    renderIconMata('inputLoginPassword');
    renderIconMata('inputPassLama');

    if (sessionStorage.getItem('tajwid_admin_auth') === 'true') {
        const overlay = document.getElementById('loginOverlay');
        if (overlay) overlay.classList.add('hidden');
        fetchData();
        loadDaftarSurah();
    } else {
        const inputPass = document.getElementById('inputLoginPassword');
        if (inputPass) inputPass.focus();
    }
});

// === FITUR AL-QUR'AN DIGITAL (API equran.id) ===
async function loadDaftarSurah() {
    const selSurah = document.getElementById('selectSurahQuran');
    const statusEl = document.getElementById('statusQuran');
    if (!selSurah) return;

    try {
        const res = await fetch('https://equran.id/api/v2/surat');
        const json = await res.json();
        if (json.code === 200 && json.data) {
            daftarSurahQuran = json.data;
            selSurah.innerHTML = '<option value="">-- Pilih Surah (1 - 114) --</option>';
            daftarSurahQuran.forEach(s => {
                selSurah.innerHTML += `<option value="${s.nomor}">${s.nomor}. ${s.namaLatin} (${s.nama}) - ${s.jumlahAyat} ayat</option>`;
            });
            if (statusEl) statusEl.innerText = "";
        }
    } catch (err) {
        selSurah.innerHTML = '<option value="">Gagal memuat daftar surah</option>';
        if (statusEl) statusEl.innerText = "Periksa koneksi internet";
    }
}

async function pilihSurahAlquran() {
    const nomor = document.getElementById('selectSurahQuran').value;
    const selMulai = document.getElementById('selectAyatMulai');
    const selSampai = document.getElementById('selectAyatSampai');
    const statusEl = document.getElementById('statusQuran');

    if (!nomor) {
        selMulai.innerHTML = '<option value="">-</option>';
        selSampai.innerHTML = '<option value="">-</option>';
        selMulai.disabled = true;
        selSampai.disabled = true;
        document.getElementById('previewAyatArab').innerText = "Silakan pilih surah dan ayat di atas...";
        document.getElementById('previewSumberQuran').innerText = "-";
        document.getElementById('btnTampilAyatLangsung').disabled = true;
        document.getElementById('btnSalinKeSoal').disabled = true;
        return;
    }

    if (statusEl) statusEl.innerText = "Memuat ayat...";
    try {
        if (!cacheSurahQuran[nomor]) {
            const res = await fetch(`https://equran.id/api/v2/surat/${nomor}`);
            const json = await res.json();
            if (json.code === 200 && json.data) {
                cacheSurahQuran[nomor] = json.data;
            }
        }
        surahAktifQuran = cacheSurahQuran[nomor];
        if (!surahAktifQuran) return;

        selMulai.innerHTML = '';
        selSampai.innerHTML = '';
        for (let i = 1; i <= surahAktifQuran.jumlahAyat; i++) {
            selMulai.innerHTML += `<option value="${i}">Ayat ${i}</option>`;
            selSampai.innerHTML += `<option value="${i}">Ayat ${i}</option>`;
        }
        selMulai.disabled = false;
        selSampai.disabled = false;
        selMulai.value = "1";
        selSampai.value = "1";

        if (statusEl) statusEl.innerText = "";
        updatePreviewAyat();
    } catch (err) {
        if (statusEl) statusEl.innerText = "Gagal memuat ayat";
    }
}

function sinkronAyatSampai() {
    const mulai = parseInt(document.getElementById('selectAyatMulai').value) || 1;
    const selSampai = document.getElementById('selectAyatSampai');
    const sampai = parseInt(selSampai.value) || 1;
    if (sampai < mulai) {
        selSampai.value = String(mulai);
    }
    updatePreviewAyat();
}

function updatePreviewAyat() {
    if (!surahAktifQuran || !surahAktifQuran.ayat) return;
    const mulai = parseInt(document.getElementById('selectAyatMulai').value) || 1;
    let sampai = parseInt(document.getElementById('selectAyatSampai').value) || mulai;
    if (sampai < mulai) {
        sampai = mulai;
        document.getElementById('selectAyatSampai').value = String(mulai);
    }

    const ayatDipilih = surahAktifQuran.ayat.filter(a => a.nomorAyat >= mulai && a.nomorAyat <= sampai);
    teksAyatTerpilih = ayatDipilih.map(a => a.teksArab).join(' ۝ ');
    sumberAyatTerpilih = (mulai === sampai)
        ? `QS. ${surahAktifQuran.namaLatin}: ${mulai}`
        : `QS. ${surahAktifQuran.namaLatin}: ${mulai} - ${sampai}`;

    document.getElementById('previewAyatArab').innerText = teksAyatTerpilih;
    document.getElementById('previewSumberQuran').innerText = sumberAyatTerpilih;
    document.getElementById('btnTampilAyatLangsung').disabled = false;
    document.getElementById('btnSalinKeSoal').disabled = false;
}

function tampilAyatKeLayar() {
    if (sedangUndian || !teksAyatTerpilih) return;
    kirimPerintah({
        type: 'TAMPIL_AYAT_LANGSUNG',
        teks: teksAyatTerpilih,
        sumber: sumberAyatTerpilih
    });
    Swal.fire({
        icon: 'success',
        title: 'Ditampilkan ke Layar',
        text: sumberAyatTerpilih,
        timer: 1300,
        showConfirmButton: false,
        ...swalConfig
    });
}

function salinKeFormSoal() {
    if (!teksAyatTerpilih) return;
    batalEditSoal();
    document.getElementById('inputTeks').value = teksAyatTerpilih;
    document.getElementById('inputSumber').value = sumberAyatTerpilih;
    switchTab('tab-input-soal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.getElementById('inputPertanyaan').focus();
}

function saveSettings() {
    localStorage.setItem('tajwid_speed', document.getElementById('inputSpeed').value);
    localStorage.setItem('tajwid_duration', document.getElementById('inputDuration').value);
    localStorage.setItem('tajwid_lebar', document.getElementById('inputLebarLayar').value);
    localStorage.setItem('tajwid_tinggi', document.getElementById('inputTinggiLayar').value);
}

function loadSettings() {
    if (localStorage.getItem('tajwid_speed')) document.getElementById('inputSpeed').value = localStorage.getItem('tajwid_speed');
    if (localStorage.getItem('tajwid_duration')) document.getElementById('inputDuration').value = localStorage.getItem('tajwid_duration');
    
    try {
        const savedRiwayatSantri = localStorage.getItem('tajwid_santri_tampil');
        if (savedRiwayatSantri) santriSudahTampil = JSON.parse(savedRiwayatSantri) || [];
    } catch (e) {
        santriSudahTampil = [];
        localStorage.removeItem('tajwid_santri_tampil');
    }

    try {
        const savedKandidat = localStorage.getItem('tajwid_kandidat_santri');
        if (savedKandidat) kandidatUndianSantri = JSON.parse(savedKandidat) || [];
    } catch (e) {
        kandidatUndianSantri = [];
        localStorage.removeItem('tajwid_kandidat_santri');
    }

    try {
        const savedRiwayatSoal = localStorage.getItem('tajwid_soal_tampil');
        if (savedRiwayatSoal) soalSudahTampil = JSON.parse(savedRiwayatSoal) || [];
    } catch (e) {
        soalSudahTampil = [];
        localStorage.removeItem('tajwid_soal_tampil');
    }

    try {
        const savedKandidatSoal = localStorage.getItem('tajwid_kandidat_soal');
        if (savedKandidatSoal) kandidatUndianSoal = JSON.parse(savedKandidatSoal) || [];
    } catch (e) {
        kandidatUndianSoal = [];
        localStorage.removeItem('tajwid_kandidat_soal');
    }

    const savedLebar = localStorage.getItem('tajwid_lebar'); 
    const savedTinggi = localStorage.getItem('tajwid_tinggi');
    if (savedLebar) document.getElementById('inputLebarLayar').value = savedLebar;
    if (savedTinggi) document.getElementById('inputTinggiLayar').value = savedTinggi;

    const savedUkuranAyat = localStorage.getItem('tajwid_ukuran_ayat');
    if (savedUkuranAyat) {
        ukuranAyat = parseInt(savedUkuranAyat) || 72;
        const lbl = document.getElementById('labelUkuranAyat');
        if (lbl) lbl.innerText = `${ukuranAyat}px`;
    }
}

function bukaJendelaLayar() {
    const win = window.open('layar.html', '_blank');
    if (!win) {
        Swal.fire({
            icon: 'warning',
            title: 'Pop-up Diblokir',
            text: 'Browser memblokir jendela baru. Silakan buka layar.html secara manual di tab baru.',
            ...swalConfig
        });
    }
}

let timerUkuran;
function aturUkuranLayar() { 
    const l = document.getElementById('inputLebarLayar').value; 
    const t = document.getElementById('inputTinggiLayar').value; 
    saveSettings(); 
    clearTimeout(timerUkuran);
    timerUkuran = setTimeout(() => {
        if (l || t) kirimPerintah({ type: 'UBAH_UKURAN', lebar: l, tinggi: t }); 
        else kirimPerintah({ type: 'RESET_UKURAN' }); 
    }, 400);
}

function resetUkuranLayar() { 
    document.getElementById('inputLebarLayar').value = ''; 
    document.getElementById('inputTinggiLayar').value = ''; 
    saveSettings(); 
    kirimPerintah({ type: 'RESET_UKURAN' }); 
}

// === KONTROL UKURAN AYAT DI LAYAR (TANPA BATAS) ===
function ubahUkuranAyat(delta) {
    ukuranAyat = Math.max(1, ukuranAyat + delta);
    const lbl = document.getElementById('labelUkuranAyat');
    if (lbl) lbl.innerText = `${ukuranAyat}px`;
    localStorage.setItem('tajwid_ukuran_ayat', ukuranAyat);
    kirimPerintah({ type: 'UBAH_UKURAN_AYAT', size: ukuranAyat });
}

function resetUkuranAyat() {
    ukuranAyat = 72;
    const lbl = document.getElementById('labelUkuranAyat');
    if (lbl) lbl.innerText = `${ukuranAyat}px`;
    localStorage.setItem('tajwid_ukuran_ayat', ukuranAyat);
    kirimPerintah({ type: 'UBAH_UKURAN_AYAT', size: ukuranAyat });
}

function switchTab(tabId) { 
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.add('hidden-tab')); 
    document.querySelectorAll('.tab-btn').forEach(btn => { 
        btn.classList.remove('bg-emerald-600', 'text-white', 'font-semibold'); 
        btn.classList.add('text-slate-400'); 
    }); 
    document.getElementById(tabId).classList.remove('hidden-tab'); 
    const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(btn => btn.getAttribute('onclick').includes(tabId)); 
    if (activeBtn) { 
        activeBtn.classList.remove('text-slate-400'); 
        activeBtn.classList.add('bg-emerald-600', 'text-white', 'font-semibold'); 
    } 
}

function convertFoto(event) {
    const file = event.target.files[0]; if (!file) return; 
    const reader = new FileReader();
    reader.onload = function(e) { 
        const img = new Image(); 
        img.onload = function() {
            const canvas = document.createElement('canvas'); 
            const MAX_SIZE = 450; 
            let width = img.width; let height = img.height;
            if (width > height) { if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; } } 
            else { if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; } }
            canvas.width = width; canvas.height = height; 
            const ctx = canvas.getContext('2d'); 
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            document.getElementById('inputFotoBase64').value = dataUrl; 
            document.getElementById('previewFoto').src = dataUrl; 
            document.getElementById('previewFoto').classList.remove('hidden');
        }; 
        img.src = e.target.result;
    }; 
    reader.readAsDataURL(file);
}

async function fetchData() {
    toggleLoading(true);
    try {
        const response = await fetch(`${APPS_SCRIPT_URL}?action=getData&t=${Date.now()}`); 
        const result = await response.json();
        if (result.success) { 
            globalSantri = result.santri; 
            globalSoal = result.soal; 
            santriSudahTampil = santriSudahTampil.filter(idx => idx < globalSantri.length);
            kandidatUndianSantri = kandidatUndianSantri.filter(idx => idx < globalSantri.length && !santriSudahTampil.includes(idx));
            soalSudahTampil = soalSudahTampil.filter(idx => idx < globalSoal.length);
            kandidatUndianSoal = kandidatUndianSoal.filter(idx => idx < globalSoal.length && !soalSudahTampil.includes(idx));
            simpanKandidatSantri();
            simpanKandidatSoal();
            populateDropdowns(); 
            renderTables(); 
        }
    } catch (error) { 
        console.error("Gagal memuat data:", error); 
    } finally { 
        toggleLoading(false); 
    }
}

function populateDropdowns() {
    const selSantri = document.getElementById('pilihSantri'); 
    const selSoal = document.getElementById('pilihSoal');
    const prevSantri = selSantri.value;
    const prevSoal = selSoal.value;

    selSantri.innerHTML = '<option value="">-- ACAK (YANG BELUM TAMPIL) --</option>'; 
    selSoal.innerHTML = '<option value="">-- ACAK (YANG BELUM TAMPIL) --</option>';
    
    globalSantri.forEach((santri, index) => { 
        const isTampil = santriSudahTampil.includes(index);
        const label = isTampil ? ' ✅ (Sudah)' : '';
        selSantri.innerHTML += `<option value="${index}">${index + 1}. ${santri.nama} (${santri.kelas})${label}</option>`; 
    });
    
    globalSoal.forEach((soal, index) => { 
        const isTampil = soalSudahTampil.includes(index);
        const label = isTampil ? ' ✅ (Sudah)' : '';
        const preview = (soal.pertanyaan && soal.pertanyaan.trim() !== '') 
            ? soal.pertanyaan.substring(0, 40) 
            : (soal.sumber || soal.teks || 'Soal').substring(0, 40);
        selSoal.innerHTML += `<option value="${index}">${index + 1}. ${preview}...${label}</option>`; 
    });

    if (prevSantri !== "" && prevSantri < globalSantri.length) selSantri.value = prevSantri;
    if (prevSoal !== "" && prevSoal < globalSoal.length) selSoal.value = prevSoal;

    renderKandidatChecklist();
    renderKandidatSoalChecklist();
}

function renderTables() {
    const tbSantri = document.getElementById('tabelSantriBody'); tbSantri.innerHTML = '';
    globalSantri.forEach((s, i) => { 
        let img = (s.foto && s.foto.startsWith('data:image')) ? s.foto : getAvatarUrl(s.nama); 
        tbSantri.innerHTML += `<tr class="block sm:table-row bg-slate-900/80 sm:bg-transparent border border-slate-700 sm:border-0 sm:border-b sm:border-slate-700 rounded-xl sm:rounded-none p-3.5 sm:p-0 hover:bg-slate-700/50 transition">
            <td class="flex items-center justify-between sm:table-cell pb-2.5 mb-2.5 border-b border-slate-800 sm:border-0 sm:pb-3 sm:mb-0 sm:p-3 sm:text-center">
                <label class="flex items-center gap-2 cursor-pointer sm:justify-center">
                    <input type="checkbox" value="${i}" onchange="updateBulkDeleteUI('Santri')" class="check-santri w-4 h-4 accent-emerald-500 cursor-pointer rounded">
                    <span class="sm:hidden text-[11px] font-bold text-slate-400">Santri #${i + 1}</span>
                </label>
                <span class="sm:hidden text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">${s.kelas}</span>
            </td>
            <td class="flex items-center gap-3 py-1 sm:p-3 font-semibold text-white">
                <img src="${img}" class="w-9 h-9 sm:w-8 sm:h-8 rounded-full object-cover border border-slate-500 shrink-0">
                <span>${s.nama}</span>
            </td>
            <td class="hidden sm:table-cell p-3">${s.kelas}</td>
            <td class="block sm:table-cell py-1 sm:p-3 text-slate-300">
                <span class="sm:hidden text-[11px] text-slate-400 mr-1">Asal:</span>${s.alamat || '-'}
            </td>
            <td class="flex items-center justify-end gap-2 pt-2.5 mt-2 border-t border-slate-800 sm:border-0 sm:pt-3 sm:mt-0 sm:table-cell sm:p-3 whitespace-nowrap">
                <button onclick="editSantri(${i})" class="bg-blue-500/15 sm:bg-transparent text-blue-400 hover:text-blue-300 px-3 py-1 sm:p-0 rounded-lg font-semibold sm:font-normal sm:mr-3 transition">Edit</button>
                <button onclick="hapusData('Santri', ${i})" class="bg-rose-500/15 sm:bg-transparent text-red-400 hover:text-red-300 px-3 py-1 sm:p-0 rounded-lg font-semibold sm:font-normal transition">Hapus</button>
            </td>
        </tr>`; 
    });

    const tbSoal = document.getElementById('tabelSoalBody'); tbSoal.innerHTML = '';
    globalSoal.forEach((s, i) => { 
        const badgeSumber = s.sumber ? `<div class="text-[11px] text-emerald-400 font-sans mt-1.5">${s.sumber}</div>` : '';
        tbSoal.innerHTML += `<tr class="block sm:table-row bg-slate-900/80 sm:bg-transparent border border-slate-700 sm:border-0 sm:border-b sm:border-slate-700 rounded-xl sm:rounded-none p-3.5 sm:p-0 hover:bg-slate-700/50 transition">
            <td class="flex items-center justify-between sm:table-cell pb-2.5 mb-2.5 border-b border-slate-800 sm:border-0 sm:pb-3 sm:mb-0 sm:p-3 sm:text-center">
                <label class="flex items-center gap-2 cursor-pointer sm:justify-center">
                    <input type="checkbox" value="${i}" onchange="updateBulkDeleteUI('Soal')" class="check-soal w-4 h-4 accent-emerald-500 cursor-pointer rounded">
                    <span class="sm:hidden text-[11px] font-bold text-amber-400">Soal #${i + 1}</span>
                </label>
                <span class="sm:hidden text-[10px] text-slate-400">${s.sumber || ''}</span>
            </td>
            <td class="block sm:table-cell p-3 bg-slate-950/60 sm:bg-transparent rounded-lg sm:rounded-none mb-2.5 sm:mb-0 text-right">
                <div class="font-arab text-lg sm:text-xl text-white" dir="rtl">${s.teks}</div>
                <div class="hidden sm:block">${badgeSumber}</div>
            </td>
            <td class="block sm:table-cell py-1 sm:p-3 text-slate-300">
                <span class="sm:hidden text-[11px] text-slate-400 block">Pertanyaan:</span>${s.pertanyaan || '-'}
            </td>
            <td class="block sm:table-cell py-1 sm:p-3 font-bold text-emerald-400">
                <span class="sm:hidden text-[11px] font-normal text-slate-400 block">Jawaban:</span>${s.jawaban || '-'}
            </td>
            <td class="flex items-center justify-end gap-2 pt-2.5 mt-2 border-t border-slate-800 sm:border-0 sm:pt-3 sm:mt-0 sm:table-cell sm:p-3 whitespace-nowrap">
                <button onclick="editSoal(${i})" class="bg-blue-500/15 sm:bg-transparent text-blue-400 hover:text-blue-300 px-3 py-1 sm:p-0 rounded-lg font-semibold sm:font-normal sm:mr-3 transition">Edit</button>
                <button onclick="hapusData('Soal', ${i})" class="bg-rose-500/15 sm:bg-transparent text-red-400 hover:text-red-300 px-3 py-1 sm:p-0 rounded-lg font-semibold sm:font-normal transition">Hapus</button>
            </td>
        </tr>`; 
    });

    updateBulkDeleteUI('Santri');
    updateBulkDeleteUI('Soal');
}

function togglePilihSemua(tipe, isChecked) {
    const className = tipe === 'Soal' ? '.check-soal' : '.check-santri';
    document.querySelectorAll(className).forEach(cb => { cb.checked = isChecked; });
    updateBulkDeleteUI(tipe);
}

function updateBulkDeleteUI(tipe) {
    const className = tipe === 'Soal' ? '.check-soal' : '.check-santri';
    const allChecks = document.querySelectorAll(className);
    const checkedItems = document.querySelectorAll(`${className}:checked`);

    const btn = document.getElementById(`btnHapusBulk${tipe}`);
    const countEl = document.getElementById(`countBulk${tipe}`);
    const checkAll = document.getElementById(`checkAll${tipe}`);
    const checkAllMobile = document.getElementById(`checkAll${tipe}Mobile`);
    const isAllChecked = allChecks.length > 0 && checkedItems.length === allChecks.length;

    if (countEl) countEl.innerText = checkedItems.length;
    if (btn) btn.classList.toggle('hidden', checkedItems.length === 0);
    if (checkAll) checkAll.checked = isAllChecked;
    if (checkAllMobile) checkAllMobile.checked = isAllChecked;
}

async function hapusTerpilih(tipe) {
    const className = tipe === 'Soal' ? '.check-soal' : '.check-santri';
    const checkedItems = Array.from(document.querySelectorAll(`${className}:checked`));
    if (checkedItems.length === 0) return;

    const ids = checkedItems.map(cb => parseInt(cb.value));
    const result = await Swal.fire({
        title: `Hapus ${ids.length} Data ${tipe}?`,
        text: `Semua data ${tipe} yang dicentang akan dihapus permanen dari database.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: `Ya, Hapus (${ids.length})`,
        cancelButtonText: 'Batal',
        ...swalConfig
    });

    if (result.isConfirmed) {
        toggleLoading(true);
        await postData({ action: `deleteBulk${tipe}`, ids: ids }, false);
        await fetchData();
        kirimPerintah({ type: 'RELOAD_DATA' });
        Swal.fire({
            title: 'Terhapus!',
            text: `${ids.length} data ${tipe} berhasil dihapus.`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false,
            ...swalConfig
        });
    }
}

function editSoal(index) { 
    const s = globalSoal[index]; 
    document.getElementById('editSoalId').value = index; 
    document.getElementById('inputTeks').value = s.teks; 
    document.getElementById('inputSumber').value = s.sumber || ''; 
    document.getElementById('inputPertanyaan').value = s.pertanyaan; 
    document.getElementById('inputJawaban').value = s.jawaban; 
    document.getElementById('judulFormSoal').innerText = "Edit Data Soal"; 
    const btn = document.getElementById('btnSubmitSoal'); 
    btn.innerText = "Update Data Soal"; 
    btn.classList.replace('bg-blue-600', 'bg-amber-600'); 
    document.getElementById('btnCancelSoal').classList.remove('hidden'); 
    window.scrollTo({ top: 0, behavior: 'smooth' }); 
}

function batalEditSoal() { 
    document.getElementById('editSoalId').value = ""; 
    document.getElementById('formSoal').reset(); 
    document.getElementById('judulFormSoal').innerText = "Tambah Soal Baru"; 
    const btn = document.getElementById('btnSubmitSoal'); 
    btn.innerText = "Simpan Soal ke Database"; 
    btn.classList.replace('bg-amber-600', 'bg-blue-600'); 
    document.getElementById('btnCancelSoal').classList.add('hidden'); 
}

function editSantri(index) { 
    const s = globalSantri[index]; 
    document.getElementById('editSantriId').value = index; 
    document.getElementById('inputNama').value = s.nama; 
    document.getElementById('inputKelas').value = s.kelas; 
    document.getElementById('inputOrtu').value = s.ortu; 
    document.getElementById('inputAlamat').value = s.alamat; 
    document.getElementById('inputHobi').value = s.hobi; 
    document.getElementById('inputCita').value = s.cita; 
    document.getElementById('inputFotoBase64').value = s.foto; 
    const prev = document.getElementById('previewFoto'); 
    prev.src = (s.foto && s.foto.startsWith('data:image')) ? s.foto : getAvatarUrl(s.nama); 
    prev.classList.remove('hidden'); 
    document.getElementById('judulFormSantri').innerText = "Edit Data Santri"; 
    const btn = document.getElementById('btnSubmitSantri'); 
    btn.innerText = "Update Data Santri"; 
    btn.classList.replace('bg-emerald-600', 'bg-amber-600'); 
    document.getElementById('btnCancelSantri').classList.remove('hidden'); 
    window.scrollTo({ top: 0, behavior: 'smooth' }); 
}

function batalEditSantri() { 
    document.getElementById('editSantriId').value = ""; 
    document.getElementById('formSantri').reset(); 
    document.getElementById('inputFotoBase64').value = ""; 
    document.getElementById('previewFoto').classList.add('hidden'); 
    document.getElementById('judulFormSantri').innerText = "Registrasi Biodata Santri Lengkap"; 
    const btn = document.getElementById('btnSubmitSantri'); 
    btn.innerText = "Simpan Data Santri"; 
    btn.classList.replace('bg-amber-600', 'bg-emerald-600'); 
    document.getElementById('btnCancelSantri').classList.add('hidden'); 
}

async function hapusData(tipe, index) { 
    const result = await Swal.fire({ 
        title: 'Hapus Data?', text: `Yakin ingin menghapus data ${tipe} ini?`, icon: 'warning', 
        showCancelButton: true, confirmButtonColor: '#ef4444', confirmButtonText: 'Ya, Hapus!', cancelButtonText: 'Batal', ...swalConfig 
    }); 
    if (result.isConfirmed) { 
        toggleLoading(true); 
        await postData({ action: `delete${tipe}`, id: index }, false); 
        await fetchData(); 
        kirimPerintah({ type: 'RELOAD_DATA' });
        Swal.fire({ title: 'Terhapus!', text: `Data ${tipe} berhasil dihapus.`, icon: 'success', timer: 1500, showConfirmButton: false, ...swalConfig }); 
    } 
}

async function submitSoal(e) { 
    e.preventDefault(); toggleLoading(true); 
    const id = document.getElementById('editSoalId').value; 
    await postData({ 
        action: id !== "" ? 'updateSoal' : 'addSoal', 
        id: id !== "" ? parseInt(id) : null, 
        teks: document.getElementById('inputTeks').value, 
        sumber: document.getElementById('inputSumber').value,
        pertanyaan: document.getElementById('inputPertanyaan').value, 
        jawaban: document.getElementById('inputJawaban').value 
    }); 
    batalEditSoal(); await fetchData(); kirimPerintah({ type: 'RELOAD_DATA' });
}

async function submitSantri(e) { 
    e.preventDefault(); toggleLoading(true); 
    const id = document.getElementById('editSantriId').value; 
    await postData({ action: id !== "" ? 'updateSantri' : 'addSantri', id: id !== "" ? parseInt(id) : null, nama: document.getElementById('inputNama').value, kelas: document.getElementById('inputKelas').value, foto: document.getElementById('inputFotoBase64').value, ortu: document.getElementById('inputOrtu').value, alamat: document.getElementById('inputAlamat').value, hobi: document.getElementById('inputHobi').value, cita: document.getElementById('inputCita').value }); 
    batalEditSantri(); await fetchData(); kirimPerintah({ type: 'RELOAD_DATA' });
}

function getSettings() { 
    return { 
        speed: parseInt(document.getElementById('inputSpeed').value) || 180, 
        duration: (parseInt(document.getElementById('inputDuration').value) || 5) * 1000 
    }; 
}

function aktifkanPanelSoal() {
    document.getElementById('panelSoal').classList.remove('opacity-50'); 
    document.getElementById('pilihSoal').disabled = false; 
    document.getElementById('pilihSoal').classList.remove('cursor-not-allowed'); 

    const btnKandidatSoal = document.getElementById('btnToggleKandidatSoal');
    if (btnKandidatSoal) {
        btnKandidatSoal.disabled = false;
        btnKandidatSoal.classList.remove('cursor-not-allowed');
        btnKandidatSoal.classList.add('cursor-pointer');
    }
    
    const btnPapan = document.getElementById('btnPapanSoal');
    btnPapan.disabled = false;
    btnPapan.classList.remove('bg-slate-700', 'text-slate-500', 'cursor-not-allowed', 'border-slate-600');
    btnPapan.classList.add('bg-teal-600', 'hover:bg-teal-500', 'text-white', 'border-teal-400', 'shadow-md');

    const btnSoal = document.getElementById('btnAcakSoal'); 
    btnSoal.disabled = false; 
    btnSoal.classList.remove('bg-slate-600', 'text-slate-400', 'cursor-not-allowed'); 
    btnSoal.classList.add('bg-emerald-600', 'hover:bg-emerald-500', 'text-white', 'shadow-lg');

    const btnManualSoal = document.getElementById('btnManualSoal'); 
    btnManualSoal.disabled = false; 
    btnManualSoal.classList.remove('bg-slate-600', 'text-slate-400', 'cursor-not-allowed'); 
    btnManualSoal.classList.add('bg-sky-600', 'hover:bg-sky-500', 'text-white', 'shadow-lg');
}

function aktifkanTombolJawaban() {
    const btnJawaban = document.getElementById('btnJawaban'); 
    const adaJawaban = soalAktif && soalAktif.jawaban && soalAktif.jawaban.trim() !== '';

    if (!adaJawaban) {
        btnJawaban.disabled = true;
        btnJawaban.innerText = "Tidak Ada Kunci Jawaban";
        btnJawaban.classList.add('bg-slate-700', 'text-slate-500', 'cursor-not-allowed');
        btnJawaban.classList.remove('bg-amber-500', 'hover:bg-amber-400', 'text-slate-900', 'shadow-[0_0_20px_rgba(245,158,11,0.4)]');
        return;
    }

    btnJawaban.disabled = false; 
    btnJawaban.innerText = "Buka Kunci Jawaban"; 
    btnJawaban.classList.remove('bg-slate-700', 'text-slate-500', 'cursor-not-allowed'); 
    btnJawaban.classList.add('bg-amber-500', 'hover:bg-amber-400', 'text-slate-900', 'shadow-[0_0_20px_rgba(245,158,11,0.4)]');
}

function resetRiwayatSantri() {
    Swal.fire({ title: 'Reset Riwayat Santri?', text: 'Tanda sudah tampil pada semua santri akan dihapus.', icon: 'question', showCancelButton: true, confirmButtonText: 'Ya, Reset', cancelButtonText: 'Batal', ...swalConfig })
    .then((result) => {
        if (result.isConfirmed) {
            santriSudahTampil = []; 
            localStorage.removeItem('tajwid_santri_tampil'); 
            populateDropdowns();
        }
    });
}

function resetRiwayatSoal() {
    Swal.fire({ title: 'Reset Riwayat Soal?', text: 'Tanda sudah tampil pada semua soal akan dihapus.', icon: 'question', showCancelButton: true, confirmButtonText: 'Ya, Reset', cancelButtonText: 'Batal', ...swalConfig })
    .then((result) => {
        if (result.isConfirmed) {
            soalSudahTampil = []; 
            localStorage.removeItem('tajwid_soal_tampil'); 
            populateDropdowns();
        }
    });
}

function resetLayarProyektor() {
    sedangUndian = false;
    setKunciSoundboard(false);
    kirimPerintah({ type: 'RESET_LAYAR' });
    Swal.fire({
        icon: 'success',
        title: 'Layar Direset',
        text: 'Layar proyektor dikembalikan ke tampilan bersih.',
        timer: 1300,
        showConfirmButton: false,
        ...swalConfig
    });
}

function showSantri() {
    if (sedangUndian) return;
    if (globalSantri.length === 0) {
        Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Santri masih kosong!', ...swalConfig });
        return;
    }
    kirimPerintah({
        type: 'SHOW_SANTRI',
        sudahTampil: santriSudahTampil
    });
}

function tampilkanPapanSoal() {
    if (sedangUndian) return;
    if (globalSoal.length === 0) {
        Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Soal masih kosong!', ...swalConfig });
        return;
    }
    kirimPerintah({
        type: 'TAMPIL_PAPAN_SOAL',
        sudahTampil: soalSudahTampil
    });
}

function mulaiAcakSantri() {
    if (sedangUndian) return;
    if (globalSantri.length === 0) { Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Santri masih kosong!', ...swalConfig }); return; }

    let belumTampilIndices = [];
    globalSantri.forEach((_, idx) => {
        if (!santriSudahTampil.includes(idx)) belumTampilIndices.push(idx);
    });

    if (belumTampilIndices.length === 0) {
        Swal.fire({ icon: 'info', title: 'Selesai!', text: 'Semua santri sudah tampil dan tidak bisa diacak lagi. Klik "Reset Riwayat" untuk mengulang.', ...swalConfig });
        return;
    }

    const selSantriIdx = document.getElementById('pilihSantri').value;
    let targetSantriIdx;

    if (selSantriIdx !== "") {
        const chosenIdx = parseInt(selSantriIdx);
        if (santriSudahTampil.includes(chosenIdx)) {
            Swal.fire({
                icon: 'warning',
                title: 'Santri Sudah Tampil',
                text: `${globalSantri[chosenIdx].nama} sudah pernah tampil dan tidak bisa diacak lagi kecuali riwayat di-reset.`,
                ...swalConfig
            });
            return;
        }
        targetSantriIdx = chosenIdx;
    } else {
        const kandidatAktif = kandidatUndianSantri.filter(idx => belumTampilIndices.includes(idx));
        if (kandidatAktif.length > 0) {
            targetSantriIdx = kandidatAktif[Math.floor(Math.random() * kandidatAktif.length)];
        } else {
            targetSantriIdx = belumTampilIndices[Math.floor(Math.random() * belumTampilIndices.length)];
        }
    }

    sedangUndian = true;
    setKunciSoundboard(true);
    setKunciPanelSoal(true);
    
    const { speed, duration } = getSettings();
    kirimPerintah({
        type: 'ACAK_SANTRI',
        targetIdx: targetSantriIdx,
        nomorFinal: targetSantriIdx + 1,
        poolAcak: belumTampilIndices,
        speedMs: speed,
        durationMs: duration
    });
    
    const btnSantri = document.getElementById('btnAcakSantri'); 
    const btnManualSantri = document.getElementById('btnManualSantri');
    const btnShowSantri = document.getElementById('btnShowSantri');
    const btnToggleKandidat = document.getElementById('btnToggleKandidat');

    btnSantri.disabled = true; btnSantri.innerText = `Mengacak... (${duration/1000}s)`; 
    btnSantri.classList.add('bg-slate-600', 'cursor-not-allowed'); btnSantri.classList.remove('bg-indigo-600', 'hover:bg-indigo-500');
    if (btnManualSantri) btnManualSantri.disabled = true;
    if (btnShowSantri) btnShowSantri.disabled = true;
    if (btnToggleKandidat) btnToggleKandidat.disabled = true;
    
    setTimeout(() => { 
        sedangUndian = false;
        setKunciSoundboard(false);

        btnSantri.disabled = false; btnSantri.innerText = "Putar Undian"; 
        btnSantri.classList.remove('bg-slate-600', 'cursor-not-allowed'); btnSantri.classList.add('bg-indigo-600', 'hover:bg-indigo-500'); 
        if (btnManualSantri) btnManualSantri.disabled = false;
        if (btnShowSantri) btnShowSantri.disabled = false;
        if (btnToggleKandidat) btnToggleKandidat.disabled = false;
        aktifkanPanelSoal();
        
        if (!santriSudahTampil.includes(targetSantriIdx)) {
            santriSudahTampil.push(targetSantriIdx);
            localStorage.setItem('tajwid_santri_tampil', JSON.stringify(santriSudahTampil));
        }
        kandidatUndianSantri = kandidatUndianSantri.filter(idx => idx !== targetSantriIdx);
        simpanKandidatSantri();
        populateDropdowns();
    }, duration);
}

function tampilSantriManual() {
    if (sedangUndian) return;
    if (globalSantri.length === 0) { Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Santri masih kosong!', ...swalConfig }); return; }

    const selSantriIdx = document.getElementById('pilihSantri').value;
    if (selSantriIdx === "") {
        Swal.fire({ icon: 'warning', title: 'Pilih Santri Dulu', text: 'Silakan pilih nama santri pada daftar dropdown untuk menampilkan secara manual.', ...swalConfig });
        return;
    }

    const targetSantriIdx = parseInt(selSantriIdx);
    kirimPerintah({ type: 'TAMPIL_SANTRI_MANUAL', targetIdx: targetSantriIdx, nomorFinal: targetSantriIdx + 1 });
    aktifkanPanelSoal();

    if (!santriSudahTampil.includes(targetSantriIdx)) {
        santriSudahTampil.push(targetSantriIdx);
        localStorage.setItem('tajwid_santri_tampil', JSON.stringify(santriSudahTampil));
    }
    kandidatUndianSantri = kandidatUndianSantri.filter(idx => idx !== targetSantriIdx);
    simpanKandidatSantri();
    populateDropdowns();
}

function mulaiAcakSoal() {
    if (sedangUndian) return;
    if (globalSoal.length === 0) { Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Soal masih kosong!', ...swalConfig }); return; }

    let belumTampilIndices = [];
    globalSoal.forEach((_, idx) => {
        if (!soalSudahTampil.includes(idx)) belumTampilIndices.push(idx);
    });

    if (belumTampilIndices.length === 0) {
        Swal.fire({ icon: 'info', title: 'Selesai!', text: 'Semua soal sudah digunakan dan tidak bisa diacak lagi. Klik "Reset Riwayat" untuk mengulang.', ...swalConfig });
        return;
    }

    const selSoalIdx = document.getElementById('pilihSoal').value;
    let targetSoalIdx;

    if (selSoalIdx !== "") {
        const chosenIdx = parseInt(selSoalIdx);
        if (soalSudahTampil.includes(chosenIdx)) {
            Swal.fire({
                icon: 'warning',
                title: 'Soal Sudah Tampil',
                text: `Soal nomor ${chosenIdx + 1} sudah pernah digunakan dan tidak bisa diacak lagi kecuali riwayat di-reset.`,
                ...swalConfig
            });
            return;
        }
        targetSoalIdx = chosenIdx;
    } else {
        const kandidatAktif = kandidatUndianSoal.filter(idx => belumTampilIndices.includes(idx));
        if (kandidatAktif.length > 0) {
            targetSoalIdx = kandidatAktif[Math.floor(Math.random() * kandidatAktif.length)];
        } else {
            targetSoalIdx = belumTampilIndices[Math.floor(Math.random() * belumTampilIndices.length)];
        }
    }

    sedangUndian = true;
    setKunciSoundboard(true);

    const btnJawaban = document.getElementById('btnJawaban');
    if (btnJawaban) {
        btnJawaban.disabled = true;
        btnJawaban.classList.add('bg-slate-700', 'text-slate-500', 'cursor-not-allowed');
        btnJawaban.classList.remove('bg-amber-500', 'hover:bg-amber-400', 'text-slate-900', 'shadow-[0_0_20px_rgba(245,158,11,0.4)]');
    }

    const { speed, duration } = getSettings();
    soalAktif = globalSoal[targetSoalIdx];
    kirimPerintah({
        type: 'ACAK_SOAL',
        targetIdx: targetSoalIdx,
        poolAcak: belumTampilIndices,
        speedMs: speed,
        durationMs: duration
    });
    
    const btnSoal = document.getElementById('btnAcakSoal'); 
    const btnManualSoal = document.getElementById('btnManualSoal');
    const btnPapanSoal = document.getElementById('btnPapanSoal');
    const btnToggleKandidatSoal = document.getElementById('btnToggleKandidatSoal');

    btnSoal.disabled = true; btnSoal.innerText = `Mengacak... (${duration/1000}s)`; 
    btnSoal.classList.add('bg-slate-600', 'text-slate-400', 'cursor-not-allowed'); btnSoal.classList.remove('bg-emerald-600', 'hover:bg-emerald-500', 'text-white', 'shadow-lg');
    if (btnManualSoal) btnManualSoal.disabled = true;
    if (btnPapanSoal) btnPapanSoal.disabled = true;
    if (btnToggleKandidatSoal) btnToggleKandidatSoal.disabled = true;
    
    setTimeout(() => { 
        sedangUndian = false;
        setKunciSoundboard(false);

        btnSoal.disabled = false; btnSoal.innerText = "Putar Undian"; 
        btnSoal.classList.remove('bg-slate-600', 'text-slate-400', 'cursor-not-allowed'); btnSoal.classList.add('bg-emerald-600', 'hover:bg-emerald-500', 'text-white', 'shadow-lg'); 
        if (btnManualSoal) btnManualSoal.disabled = false;
        if (btnPapanSoal) btnPapanSoal.disabled = false;
        if (btnToggleKandidatSoal) btnToggleKandidatSoal.disabled = false;
        aktifkanTombolJawaban();

        if (!soalSudahTampil.includes(targetSoalIdx)) {
            soalSudahTampil.push(targetSoalIdx);
            localStorage.setItem('tajwid_soal_tampil', JSON.stringify(soalSudahTampil));
        }
        kandidatUndianSoal = kandidatUndianSoal.filter(idx => idx !== targetSoalIdx);
        simpanKandidatSoal();
        populateDropdowns();
    }, duration + 1350);
}

function tampilSoalManual() {
    if (sedangUndian) return;
    if (globalSoal.length === 0) { Swal.fire({ icon: 'error', title: 'Oops...', text: 'Data Soal masih kosong!', ...swalConfig }); return; }

    const selSoalIdx = document.getElementById('pilihSoal').value;
    if (selSoalIdx === "") {
        Swal.fire({ icon: 'warning', title: 'Pilih Soal Dulu', text: 'Silakan pilih soal pada daftar dropdown untuk menampilkan secara manual.', ...swalConfig });
        return;
    }

    const targetSoalIdx = parseInt(selSoalIdx);
    soalAktif = globalSoal[targetSoalIdx];
    kirimPerintah({ type: 'TAMPIL_SOAL_MANUAL', targetIdx: targetSoalIdx });
    aktifkanTombolJawaban();

    if (!soalSudahTampil.includes(targetSoalIdx)) {
        soalSudahTampil.push(targetSoalIdx);
        localStorage.setItem('tajwid_soal_tampil', JSON.stringify(soalSudahTampil));
    }
    kandidatUndianSoal = kandidatUndianSoal.filter(idx => idx !== targetSoalIdx);
    simpanKandidatSoal();
    populateDropdowns();
}

function bukaJawaban() {
    if (sedangUndian) return;
    if (!soalAktif || !soalAktif.jawaban || soalAktif.jawaban.trim() === '') return; 
    kirimPerintah({ type: 'BUKA_JAWABAN' });
    const btnJawaban = document.getElementById('btnJawaban'); 
    btnJawaban.disabled = true; btnJawaban.innerText = "Jawaban Terbuka"; 
    btnJawaban.classList.add('bg-slate-700', 'text-slate-500', 'cursor-not-allowed'); 
    btnJawaban.classList.remove('bg-amber-500', 'hover:bg-amber-400', 'text-slate-900', 'shadow-[0_0_20px_rgba(245,158,11,0.4)]');
}

async function postData(payload, showSuccessAlert = true) { 
    try { 
        const response = await fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }); 
        const result = await response.json(); 
        if (!result.success) { Swal.fire({ icon: 'error', title: 'Gagal', text: result.error, ...swalConfig }); } 
        else if (showSuccessAlert) { Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Data disinkronisasi ke Database!', timer: 2000, showConfirmButton: false, ...swalConfig }); }
    } catch (error) { console.error("Error posting data:", error); Swal.fire({ icon: 'error', title: 'Kesalahan Jaringan', text: 'Tidak dapat terhubung ke server.', ...swalConfig }); } 
}

function toggleLoading(show) {
    const loaderDesktop = document.getElementById('loadingStatus');
    const loaderMobile = document.getElementById('loadingStatusMobile');
    if (loaderDesktop) loaderDesktop.classList.toggle('hidden', !show);
    if (loaderMobile) loaderMobile.classList.toggle('hidden', !show);
}

const ICON_EYE_OPEN = `<svg class="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>`;

const ICON_EYE_CLOSED = `<svg class="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>`;

function renderIconMata(inputId) {
    const el = document.getElementById(inputId);
    const btn = document.getElementById(`btnToggle_${inputId}`);
    if (!el || !btn) return;
    const isVisible = el.type === 'text';
    btn.innerHTML = isVisible ? ICON_EYE_CLOSED : ICON_EYE_OPEN;
    const label = isVisible ? 'Sembunyikan Password' : 'Lihat Password';
    btn.title = label;
    btn.setAttribute('aria-label', label);
}

function toggleLihatPassword(inputId) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.type = el.type === 'password' ? 'text' : 'password';
    renderIconMata(inputId);
}

async function prosesLogin(e) {
    e.preventDefault();
    const inputPass = document.getElementById('inputLoginPassword');
    const btn = document.getElementById('btnLoginSubmit');
    const password = inputPass.value.trim();
    if (!password) return;

    btn.disabled = true;
    btn.innerText = 'Memeriksa...';

    try {
        const res = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'verifyPassword', password })
        });
        const result = await res.json();

        if (result.success) {
            sessionStorage.setItem('tajwid_admin_auth', 'true');
            document.getElementById('loginOverlay').classList.add('hidden');
            inputPass.value = '';
            inputPass.type = 'password';
            renderIconMata('inputLoginPassword');
            fetchData();
            loadDaftarSurah();
        } else {
            Swal.fire({ icon: 'error', title: 'Akses Ditolak', text: result.error || 'Password salah!', ...swalConfig });
            inputPass.select();
        }
    } catch (err) {
        Swal.fire({ icon: 'error', title: 'Kesalahan Jaringan', text: 'Gagal terhubung ke server Apps Script.', ...swalConfig });
    } finally {
        btn.disabled = false;
        btn.innerText = 'Masuk Dashboard';
    }
}

async function ubahPasswordAdmin() {
    const oldPassword = document.getElementById('inputPassLama').value.trim();
    const newPassword = document.getElementById('inputPassBaru').value.trim();
    const confirmPassword = document.getElementById('inputPassKonfirmasi').value.trim();
    const btn = document.getElementById('btnSimpanPassword');

    if (!oldPassword || !newPassword || !confirmPassword) {
        Swal.fire({ icon: 'warning', title: 'Belum Lengkap', text: 'Isi semua kolom password terlebih dahulu.', ...swalConfig });
        return;
    }
    if (newPassword.length < 4) {
        Swal.fire({ icon: 'warning', title: 'Terlalu Pendek', text: 'Password baru minimal 4 karakter.', ...swalConfig });
        return;
    }
    if (newPassword !== confirmPassword) {
        Swal.fire({ icon: 'error', title: 'Tidak Cocok', text: 'Konfirmasi password baru tidak sama.', ...swalConfig });
        return;
    }

    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    try {
        const res = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'changePassword', oldPassword, newPassword })
        });
        const result = await res.json();

        if (result.success) {
            const passLamaEl = document.getElementById('inputPassLama');
            passLamaEl.value = '';
            passLamaEl.type = 'password';
            renderIconMata('inputPassLama');
            document.getElementById('inputPassBaru').value = '';
            document.getElementById('inputPassKonfirmasi').value = '';
            Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Password admin berhasil diperbarui!', timer: 1800, showConfirmButton: false, ...swalConfig });
        } else {
            Swal.fire({ icon: 'error', title: 'Gagal', text: result.error || 'Password lama tidak sesuai.', ...swalConfig });
        }
    } catch (err) {
        Swal.fire({ icon: 'error', title: 'Kesalahan Jaringan', text: 'Tidak dapat terhubung ke server.', ...swalConfig });
    } finally {
        btn.disabled = false;
        btn.innerText = 'Ganti Password';
    }
}

function logoutAdmin() {
    sessionStorage.removeItem('tajwid_admin_auth');
    tutupModalPengaturan();
    const overlay = document.getElementById('loginOverlay');
    if (overlay) {
        overlay.classList.remove('hidden');
        const inputPass = document.getElementById('inputLoginPassword');
        if (inputPass) {
            inputPass.value = '';
            inputPass.type = 'password';
            renderIconMata('inputLoginPassword');
            inputPass.focus();
        }
    }
}

// === SOUNDBOARD EFEK SUARA INSTAN (DENGAN PENGAMAN) ===
function putarEfekSuara(jenis, btnEl) {
    if (sedangUndian || cooldownSuara) return;

    cooldownSuara = true;
    setTimeout(() => { cooldownSuara = false; }, 700);

    kirimPerintah({
        type: 'EFEK_SUARA',
        sound: jenis
    });

    if (btnEl) {
        btnEl.blur();
        btnEl.classList.add('ring-2', 'ring-white/80', 'scale-95');
        setTimeout(() => {
            btnEl.classList.remove('ring-2', 'ring-white/80', 'scale-95');
        }, 250);
    }
}