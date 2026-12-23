/**
 * HANDOFF NOTES — APP.JS (V3 UI)
 * Tujuan: Koordinator utama UI:
 *         - Mengambil SEMUA karyawan di tab Kelola Karyawan (termasuk NONAKTIF),
 *           tapi dropdown input hanya menampilkan yang AKTIF.
 *         - Bagian otomatis attached dari karyawan yang dipilih.
 *         - Uppercase paksa kode/proyek, autocomplete filter, sort + reset tab.
 */
(() => {
  let currentModule = 'laporan';
  let currentRows = [];
  let employeesCache = [];
  let editingEmployeeName = '';
  let editingRow = null;
  let loadSeq = 0;

  function readLocalEmployees() {
    const key = window.APP_CONFIG.STORAGE_KEYS.EMPLOYEES;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [...window.APP_CONFIG.DEFAULT_EMPLOYEES];
  }

  function collectAllBagian() {
    const fromEmp = employeesCache.map((e) => e.bagian);
    const fromRows = currentRows.map((r) => r['BAGIAN']);
    return [...fromEmp, ...fromRows];
  }

  function writeLocalEmployees(list) {
    employeesCache = list;
    localStorage.setItem(window.APP_CONFIG.STORAGE_KEYS.EMPLOYEES, JSON.stringify(list));
    const currentFilterBagian = document.getElementById('filterBagian').value;
    window.Ui.renderBagianOptions(collectAllBagian(), currentFilterBagian);
    window.Ui.renderEmployeeSelect(employeesCache, getSelectedNamaKaryawan());
    window.Ui.renderEmployeeSettings(employeesCache, deleteEmployee, editEmployee);
  }

  async function syncEmployeesFromBackend() {
    const fallback = readLocalEmployees();
    employeesCache = fallback;
    window.Ui.renderBagianOptions(collectAllBagian(), document.getElementById('filterBagian').value);
    window.Ui.renderEmployeeSelect(employeesCache);
    window.Ui.renderEmployeeSettings(employeesCache, deleteEmployee, editEmployee);

    try {
      // Ambil includeInactive=true agar Admin tetap melihat karyawan NONAKTIF di Pengaturan
      const res = await window.Api.fetchEmployees(true);
      if (res.status === 'active' && Array.isArray(res.data)) {
        writeLocalEmployees(res.data);
      }
    } catch (_) {}
  }

  function getSelectedNamaKaryawan() {
    const sel = document.getElementById('fNama').value;
    if (sel === '__MANUAL__') return document.getElementById('fNamaManual').value.trim();
    return sel.trim();
  }

  function getAttachedBagianForForm() {
    const sel = document.getElementById('fNama').value;
    if (sel === '__MANUAL__') {
      return document.getElementById('fBagianManual').value.trim().toUpperCase() || '-';
    }
    const found = employeesCache.find((e) => e.name === sel);
    if (found && found.bagian) return String(found.bagian).trim().toUpperCase();
    const opt = sel ? document.getElementById('fNama').options[document.getElementById('fNama').selectedIndex] : null;
    return String((opt && opt.dataset && opt.dataset.bagian) || '').trim().toUpperCase();
  }

  function editEmployee(name) {
    const emp = employeesCache.find((e) => e.name === name);
    if (!emp) return;
    editingEmployeeName = emp.name;
    document.getElementById('empName').value = emp.name;
    document.getElementById('empPenempatan').value = emp.penempatan || '';
    document.getElementById('empBagian').value = emp.bagian || '';
    document.getElementById('empStatus').value = window.Ui.isEmployeeActive(emp) ? 'AKTIF' : 'NONAKTIF';
    document.getElementById('employeeForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function deleteEmployee(name) {
    if (!confirm(`Hapus ${name} dari daftar karyawan?`)) return;
    const next = employeesCache.filter((e) => e.name !== name);
    writeLocalEmployees(next);
    if (window.Auth.isAdmin()) {
      await window.Api.postAction('deleteEmployee', { payload: { name } });
      await syncEmployeesFromBackend();
    }
  }

  async function syncEmployeesFromRows() {
    const map = new Map(employeesCache.map((e) => [e.name.toLowerCase(), e]));
    const added = [];
    currentRows.forEach((r) => {
      const name = String(r['NAMA KARYAWAN'] || '').trim();
      const bagian = String(r['BAGIAN'] || '').trim().toUpperCase();
      if (!name) return;
      const k = name.toLowerCase();
      if (!map.has(k)) {
        const entry = { name, penempatan: 'WORKSHOP', bagian: bagian || 'EL1', status: 'AKTIF', active: true };
        map.set(k, entry);
        added.push(entry);
      }
    });

    const merged = Array.from(map.values());
    writeLocalEmployees(merged);
    if (window.Auth.isAdmin() && added.length) {
      for (const item of added) {
        await window.Api.postAction('upsertEmployee', { payload: item });
      }
      await syncEmployeesFromBackend();
    }
    alert('Daftar karyawan berhasil disinkronkan dari riwayat.');
  }

  function forceUpper(el) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    el.value = el.value.toUpperCase();
    if (typeof start === 'number' && typeof end === 'number') {
      el.setSelectionRange(start, end);
    }
  }

  function resetFilters() {
    document.getElementById('filterQ').value = '';
    document.getElementById('filterBagian').value = '';
    document.getElementById('filterKode').value = '';
    document.getElementById('filterStart').value = '';
    document.getElementById('filterEnd').value = '';
    document.getElementById('sortField').value = 'TANGGAL PENGERJAAN';
    document.getElementById('sortDir').value = 'desc';
    window.Ui.hideAllSuggestions();
  }

  function getFilters() {
    return {
      q: document.getElementById('filterQ').value.trim(),
      bagian: document.getElementById('filterBagian').value,
      kode: document.getElementById('filterKode').value.trim().toUpperCase(),
      startDate: document.getElementById('filterStart').value,
      endDate: document.getElementById('filterEnd').value,
    };
  }

  function getSortedRows() {
    return window.Ui.sortRows(
      currentRows,
      document.getElementById('sortField').value,
      document.getElementById('sortDir').value
    );
  }

  function renderCurrentView() {
    const isAdmin = window.Auth.isAdmin();
    const sorted = getSortedRows();
    document.getElementById('totalCount').textContent = `${sorted.length} data`;
    window.Ui.renderTable(currentModule, sorted, isAdmin, {
      onEdit: startEdit,
      onDelete: removeRow,
    });
  }

  function buildSuggestionsForQ(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const empItems = employeesCache
      .filter((e) => e.name.toLowerCase().includes(q))
      .map((e) => ({
        value: e.name,
        label: e.name,
        meta: `${window.Ui.isEmployeeActive(e) ? 'Aktif' : 'Nonaktif'} • ${e.bagian || '-'}`,
      }));

    const rowItems = currentRows
      .flatMap((r) => [
        { value: String(r['NAMA KARYAWAN'] || ''), meta: 'Karyawan' },
        { value: String(r['NAMA PROYEK'] || ''), meta: 'Proyek' },
      ])
      .filter((x) => x.value && x.value.toLowerCase().includes(q));

    const seen = new Set();
    return [...empItems, ...rowItems]
      .filter((x) => {
        const k = x.value.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .map((x) => ({ value: x.value, label: x.value, meta: x.meta }));
  }

  function buildSuggestionsForKode(query) {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    return Array.from(
      new Set(
        currentRows
          .map((r) => String(r['KODE PROYEK'] || '').trim().toUpperCase())
          .filter((c) => c && c !== '-' && c.includes(q))
      )
    ).map((c) => ({ value: c, label: c, meta: 'Kode Proyek' }));
  }

  async function loadModule(refresh = false) {
    const isAdmin = window.Auth.isAdmin();
    window.Ui.setRoleState(isAdmin);

    const isSettings = currentModule === 'settings' && isAdmin;
    document.getElementById('dataSection').classList.toggle('hidden', isSettings);
    document.getElementById('settingsPanel').classList.toggle('hidden', !isSettings);

    if (isSettings) {
      window.Ui.setModuleLabel('settings');
      await syncEmployeesFromBackend();
      return;
    }

    const seq = ++loadSeq;
    const targetModule = currentModule;

    document.getElementById('adminPanel').classList.toggle('hidden', !isAdmin);
    toggleModuleForm(targetModule);
    window.Ui.setLoading(targetModule);
    document.getElementById('totalCount').textContent = 'Memuat...';

    const statusEl = document.getElementById('statusMsg');
    statusEl.textContent = 'Memuat data...';

    try {
      const res = await window.Api.fetchRows(targetModule, getFilters(), refresh);
      if (seq !== loadSeq) return;

      const isPlaceholder = targetModule === 'sn' && res.status === 'placeholder';
      document.getElementById('placeholderBox').classList.toggle('hidden', !isPlaceholder);

      currentRows = res.data || [];
      window.Ui.renderBagianOptions(collectAllBagian(), document.getElementById('filterBagian').value);
      renderCurrentView();
      statusEl.textContent = '';
    } catch (err) {
      if (seq !== loadSeq) return;
      currentRows = [];
      document.getElementById('totalCount').textContent = '0 data';
      window.Ui.renderTable(targetModule, [], isAdmin, null);
      statusEl.textContent = err.message;
    }
  }

  function toggleModuleForm(mod) {
    document.getElementById('groupLaporan').classList.toggle('hidden', mod !== 'laporan');
    document.getElementById('groupArsip').classList.toggle('hidden', mod === 'laporan');
  }

  function startEdit(row) {
    editingRow = row;
    document.getElementById('formTitle').textContent = `✏️ Edit Data (#${row._rowNumber})`;
    document.getElementById('btnCancelEdit').classList.remove('hidden');
    document.getElementById('fTanggal').value = String(row['TANGGAL PENGERJAAN'] || '').slice(0, 10);

    const nama = String(row['NAMA KARYAWAN'] || '');
    const bagian = String(row['BAGIAN'] || '').toUpperCase();
    window.Ui.renderEmployeeSelect(employeesCache, nama);
    if (document.getElementById('fNama').value === '__MANUAL__') {
      document.getElementById('fBagianManual').value = bagian;
    }
    window.Ui.setAttachedBagianPreview(bagian);

    document.getElementById('fProyek').value = String(row['NAMA PROYEK'] || '').toUpperCase();
    document.getElementById('fKode').value =
      row['KODE PROYEK'] === '-' ? '' : String(row['KODE PROYEK'] || '').toUpperCase();

    if (currentModule === 'laporan') {
      document.getElementById('fLaporan').value = row['LAPORAN PEKERJAAN'] || '';
      document.getElementById('fKendala').value = row['KENDALA'] || '';
    } else {
      document.getElementById('fKeterangan').value = row['KETERANGAN'] || '';
    }
    document.getElementById('adminPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetEdit() {
    editingRow = null;
    document.getElementById('formTitle').textContent = '➕ Tambah Data Baru';
    document.getElementById('btnCancelEdit').classList.add('hidden');
    document.getElementById('entryForm').reset();
    document.getElementById('fNamaManual').classList.add('hidden');
    document.getElementById('fBagianManual').classList.add('hidden');
    window.Ui.setAttachedBagianPreview('');
  }

  async function removeRow(row) {
    if (!confirm(`Hapus baris #${row._rowNumber} di ${row._sourceSheet}?`)) return;
    await window.Api.postAction('deleteRow', { module: currentModule, rowNumber: row._rowNumber });
    await loadModule(true);
  }

  async function onSubmit(e) {
    e.preventDefault();
    const statusEl = document.getElementById('statusMsg');
    statusEl.textContent = 'Menyimpan data...';

    const namaKaryawan = getSelectedNamaKaryawan();
    const bagian = getAttachedBagianForForm();
    const namaProyek = document.getElementById('fProyek').value.trim().toUpperCase();
    const kodeProyek = document.getElementById('fKode').value.trim().toUpperCase();

    if (!namaKaryawan) {
      statusEl.textContent = 'Pilih atau ketik nama karyawan terlebih dahulu.';
      return;
    }

    try {
      if (editingRow) {
        const payload = {
          'TANGGAL PENGERJAAN': document.getElementById('fTanggal').value,
          'NAMA KARYAWAN': namaKaryawan,
          BAGIAN: bagian || String(editingRow['BAGIAN'] || '').toUpperCase(),
          'NAMA PROYEK': namaProyek,
          'KODE PROYEK': kodeProyek || '-',
        };
        if (currentModule === 'laporan') {
          payload['LAPORAN PEKERJAAN'] = document.getElementById('fLaporan').value;
          payload.KENDALA = document.getElementById('fKendala').value.trim();
        } else {
          payload.KETERANGAN = document.getElementById('fKeterangan').value.trim();
        }
        await window.Api.postAction('updateRow', {
          module: currentModule,
          rowNumber: editingRow._rowNumber,
          payload,
        });
        resetEdit();
      } else if (currentModule === 'laporan') {
        await window.Api.postAction('createLaporan', {
          tanggalPengerjaan: document.getElementById('fTanggal').value,
          namaKaryawan,
          bagian,
          namaProyek,
          kodeProyek,
          laporanPekerjaan: document.getElementById('fLaporan').value,
          kendala: document.getElementById('fKendala').value.trim(),
        });
        resetEdit();
      } else {
        const filesInput = Array.from(document.getElementById('fPhotos').files || []);
        const files = await Promise.all(filesInput.map((f) => window.Api.compressImageToBase64(f)));
        await window.Api.postAction(currentModule === 'sn' ? 'createSn' : 'createArsip', {
          tanggalPengerjaan: document.getElementById('fTanggal').value,
          namaKaryawan,
          bagian,
          namaProyek,
          kodeProyek,
          keterangan: document.getElementById('fKeterangan').value.trim(),
          files,
        });
        resetEdit();
      }
      statusEl.textContent = '✅ Data berhasil disimpan.';
      await loadModule(true);
    } catch (err) {
      statusEl.textContent = '❌ ' + err.message;
    }
  }

  ['fKode', 'fProyek', 'filterKode', 'empPenempatan', 'empBagian', 'fBagianManual'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => forceUpper(el));
  });

  document.getElementById('fBagianManual').addEventListener('input', (e) => {
    window.Ui.setAttachedBagianPreview(e.target.value);
  });

  document.getElementById('fNama').addEventListener('change', (e) => {
    const sel = e.target;
    const manual = document.getElementById('fNamaManual');
    const bagianManual = document.getElementById('fBagianManual');
    if (sel.value === '__MANUAL__') {
      manual.classList.remove('hidden');
      bagianManual.classList.remove('hidden');
      window.Ui.setAttachedBagianPreview(bagianManual.value || '-');
      manual.focus();
      return;
    }
    manual.classList.add('hidden');
    manual.value = '';
    bagianManual.classList.add('hidden');
    bagianManual.value = '';
    const opt = sel.options[sel.selectedIndex];
    const bagian = opt && opt.dataset ? opt.dataset.bagian : '';
    window.Ui.setAttachedBagianPreview(bagian);
  });

  const filterQ = document.getElementById('filterQ');
  filterQ.addEventListener('input', () => {
    const q = filterQ.value.trim();
    if (!q) return window.Ui.hideAllSuggestions();
    window.Ui.renderSuggestions('suggestQ', buildSuggestionsForQ(q), (val) => {
      filterQ.value = val;
      loadModule();
    });
  });

  const filterKode = document.getElementById('filterKode');
  filterKode.addEventListener('input', () => {
    const q = filterKode.value.trim();
    if (!q) return window.Ui.hideAllSuggestions();
    window.Ui.renderSuggestions('suggestKode', buildSuggestionsForKode(q), (val) => {
      filterKode.value = val;
      loadModule();
    });
  });

  document.getElementById('filterBagian').addEventListener('change', () => loadModule());
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.field-suggest')) window.Ui.hideAllSuggestions();
  });

  document.getElementById('employeeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('empName').value.trim();
    const penempatan = document.getElementById('empPenempatan').value.trim().toUpperCase();
    const bagian = document.getElementById('empBagian').value.trim().toUpperCase();
    const status = document.getElementById('empStatus').value || 'AKTIF';
    const payload = { name, penempatan, bagian, status, previousName: editingEmployeeName };

    const next = [...employeesCache];
    const idx = next.findIndex(
      (x) => x.name.toLowerCase() === name.toLowerCase() || (editingEmployeeName && x.name === editingEmployeeName)
    );
    const entry = { name, penempatan, bagian, status, active: status === 'AKTIF' };
    if (idx >= 0) next[idx] = entry;
    else next.push(entry);
    writeLocalEmployees(next);

    if (window.Auth.isAdmin()) {
      await window.Api.postAction('upsertEmployee', { payload });
      await syncEmployeesFromBackend();
    }
    editingEmployeeName = '';
    e.target.reset();
  });

  document.getElementById('btnSyncEmployeesFromData').addEventListener('click', syncEmployeesFromRows);
  document.getElementById('btnExportEmployees').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(employeesCache, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'employees_settings.json';
    a.click();
  });

  document.getElementById('importEmployeesFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    if (Array.isArray(data)) {
      writeLocalEmployees(data);
      if (window.Auth.isAdmin()) {
        for (const item of data) {
          await window.Api.postAction('upsertEmployee', { payload: item });
        }
        await syncEmployeesFromBackend();
      }
    }
    e.target.value = '';
  });

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentModule = tab.dataset.module;
      resetFilters();
      resetEdit();
      loadModule();
    });
  });

  document.getElementById('sortField').addEventListener('change', renderCurrentView);
  document.getElementById('sortDir').addEventListener('change', renderCurrentView);
  document.getElementById('btnApplyFilter').addEventListener('click', () => loadModule());
  document.getElementById('btnResetFilter').addEventListener('click', () => {
    resetFilters();
    loadModule();
  });
  document.getElementById('btnExportCsv').addEventListener('click', () =>
    window.Ui.exportCsv(currentModule, getSortedRows())
  );
  document.getElementById('entryForm').addEventListener('submit', onSubmit);
  document.getElementById('btnCancelEdit').addEventListener('click', resetEdit);

  const dialog = document.getElementById('loginDialog');
  document.getElementById('btnAdminLogin').addEventListener('click', () => dialog.showModal());
  document.getElementById('btnCloseDialog').addEventListener('click', () => dialog.close());
  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    window.Auth.setPin(document.getElementById('adminPinInput').value);
    document.getElementById('adminPinInput').value = '';
    dialog.close();
    loadModule();
  });

  document.getElementById('btnAdminLogout').addEventListener('click', () => {
    window.Auth.clearPin();
    editingEmployeeName = '';
    if (currentModule === 'settings') currentModule = 'laporan';
    resetEdit();
    loadModule();
  });

  document.getElementById('btnRefreshCache').addEventListener('click', async () => {
    await window.Api.postAction('refreshCache');
    await syncEmployeesFromBackend();
    await loadModule(true);
  });

  syncEmployeesFromBackend();
  loadModule();
})();