/**
 * HANDOFF NOTES — UI.JS (V3 UI)
 * Tujuan: Render UI ramah pemula, filter karyawan AKTIF di dropdown input (#fNama),
 *         tampilkan badge AKTIF/NONAKTIF di Kelola Karyawan, autocomplete filter,
 *         sort klien, mobile cards, desktop table, dan export CSV.
 */
window.Ui = (() => {
  function setRoleState(isAdmin) {
    const badge = document.getElementById('roleBadge');
    badge.textContent = isAdmin ? 'Mode: Admin (Bisa Edit)' : 'Mode: Viewer (Lihat Saja)';
    badge.className = `badge ${isAdmin ? 'badge-admin' : 'badge-viewer'}`;
    document.getElementById('tabSettings').classList.toggle('hidden', !isAdmin);
    document.getElementById('btnAdminLogin').classList.toggle('hidden', isAdmin);
    document.getElementById('btnAdminLogout').classList.toggle('hidden', !isAdmin);
    document.getElementById('btnRefreshCache').classList.toggle('hidden', !isAdmin);
  }

  function setModuleLabel(moduleName) {
    const labels = {
      laporan: 'Modul: Laporan Harian',
      arsip: 'Modul: Arsip Foto',
      sn: 'Modul: Serial Number',
      settings: 'Modul: Kelola Karyawan',
    };
    const el = document.getElementById('activeModuleLabel');
    if (el) el.textContent = labels[moduleName] || `Modul: ${moduleName}`;
  }

  function isEmployeeActive(emp) {
    if (!emp) return false;
    if (emp.active === false) return false;
    const st = String(emp.status || 'AKTIF').trim().toUpperCase();
    return st !== 'NONAKTIF' && st !== 'RESIGN' && st !== 'TIDAK AKTIF' && st !== 'FALSE';
  }

  function renderBagianOptions(bagianList = [], selectedFilter = '') {
    const filterSel = document.getElementById('filterBagian');
    const datalist = document.getElementById('bagianSuggestions');
    const unique = Array.from(
      new Set(
        ['EL1', 'EL2', 'EL3', ...bagianList]
          .map((b) => String(b || '').trim().toUpperCase())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, 'id'));

    if (filterSel) {
      filterSel.innerHTML = [
        `<option value="">Semua Bagian</option>`,
        ...unique.map((b) => `<option value="${escapeAttr(b)}">${escapeHtml(b)}</option>`),
      ].join('');
      if (selectedFilter) filterSel.value = selectedFilter;
    }

    if (datalist) {
      datalist.innerHTML = unique.map((b) => `<option value="${escapeAttr(b)}"></option>`).join('');
    }
  }

  function setAttachedBagianPreview(bagian) {
    const el = document.getElementById('fBagianPreview');
    if (el) el.textContent = String(bagian || '').trim().toUpperCase() || 'Belum dipilih';
  }

  function renderEmployeeSelect(employees, selectedValue = '') {
    const sel = document.getElementById('fNama');
    if (!sel) return;

    // Hanya karyawan AKTIF yang boleh dipilih saat input baru
    const activeOnly = [...employees]
      .filter((e) => isEmployeeActive(e))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));

    sel.innerHTML = [
      `<option value="">-- Pilih Nama Karyawan --</option>`,
      ...activeOnly.map(
        (e) =>
          `<option value="${escapeAttr(e.name)}" data-bagian="${escapeAttr(e.bagian || '')}">${escapeHtml(e.name)} (${escapeHtml(e.bagian || '-')})</option>`
      ),
      `<option value="__MANUAL__">+ Nama Lain (Ketik Manual)</option>`,
    ].join('');

    const manual = document.getElementById('fNamaManual');
    const bagianManual = document.getElementById('fBagianManual');

    if (selectedValue && activeOnly.some((e) => e.name === selectedValue)) {
      sel.value = selectedValue;
      manual.classList.add('hidden');
      manual.value = '';
      bagianManual.classList.add('hidden');
      bagianManual.value = '';
      const found = activeOnly.find((e) => e.name === selectedValue);
      setAttachedBagianPreview(found ? found.bagian : '');
    } else if (selectedValue) {
      // Saat edit data lama milik karyawan yang sekarang NONAKTIF, tetap isi ke kolom manual
      sel.value = '__MANUAL__';
      manual.classList.remove('hidden');
      manual.value = selectedValue;
      bagianManual.classList.remove('hidden');
    } else {
      setAttachedBagianPreview('');
    }
  }

  function renderEmployeeSettings(employees, onDelete, onEdit) {
    const summary = document.getElementById('empSummary');
    const listEl = document.getElementById('employeeList');

    const activeCount = employees.filter(isEmployeeActive).length;
    const inactiveCount = employees.length - activeCount;

    const countByBagian = employees.filter(isEmployeeActive).reduce((acc, e) => {
      const b = String(e.bagian || '-').toUpperCase();
      acc[b] = (acc[b] || 0) + 1;
      return acc;
    }, {});
    const breakdown = Object.entries(countByBagian).map(([k, v]) => `${k}: ${v}`).join(' • ');

    summary.textContent = `Total: ${employees.length} karyawan (${activeCount} aktif, ${inactiveCount} nonaktif)${breakdown ? ` — ${breakdown}` : ''}`;

    if (!employees.length) {
      listEl.innerHTML = `<p class="muted">Belum ada karyawan terdaftar. Tambahkan melalui form di atas.</p>`;
      return;
    }

    const sorted = [...employees].sort((a, b) => {
      const diff = Number(isEmployeeActive(b)) - Number(isEmployeeActive(a));
      return diff !== 0 ? diff : a.name.localeCompare(b.name, 'id');
    });

    listEl.innerHTML = sorted
      .map((e) => {
        const aktif = isEmployeeActive(e);
        return `
          <div class="emp-item ${aktif ? '' : 'inactive'}">
            <div>
              <div class="emp-head">
                <strong>${escapeHtml(e.name)}</strong>
                <span class="status-chip ${aktif ? 'aktif' : 'nonaktif'}">${aktif ? 'AKTIF' : 'NONAKTIF'}</span>
              </div>
              <div class="muted">
                Penempatan: ${escapeHtml(e.penempatan || '-')} • Bagian: ${escapeHtml(e.bagian || '-')}
              </div>
            </div>
            <div class="actions">
              <button class="btn-mini" type="button" data-emp-edit="${escapeAttr(e.name)}">Edit</button>
              <button class="btn-mini danger" type="button" data-emp-del="${escapeAttr(e.name)}">Hapus</button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-emp-edit]').forEach((btn) =>
      btn.addEventListener('click', () => onEdit(btn.dataset.empEdit))
    );
    listEl.querySelectorAll('[data-emp-del]').forEach((btn) =>
      btn.addEventListener('click', () => onDelete(btn.dataset.empDel))
    );
  }

  function renderSuggestions(boxId, items, onPick) {
    const box = document.getElementById(boxId);
    if (!box) return;
    if (!items.length) {
      box.innerHTML = `<div class="suggest-empty">Tidak ada kecocokan</div>`;
      box.classList.remove('hidden');
      return;
    }
    box.innerHTML = items
      .slice(0, 8)
      .map(
        (item) => `
        <button type="button" class="suggest-item" data-val="${escapeAttr(item.value)}">
          <span>${escapeHtml(item.label)}</span>
          ${item.meta ? `<small class="muted">${escapeHtml(item.meta)}</small>` : ''}
        </button>
      `
      )
      .join('');
    box.classList.remove('hidden');

    box.querySelectorAll('.suggest-item').forEach((btn) =>
      btn.addEventListener('click', () => {
        onPick(btn.dataset.val);
        box.classList.add('hidden');
      })
    );
  }

  function hideAllSuggestions() {
    document.querySelectorAll('.suggest-box').forEach((b) => b.classList.add('hidden'));
  }

  function setLoading(moduleName) {
    setModuleLabel(moduleName);
    const cardsEl = document.getElementById('mobileCards');
    const tbody = document.getElementById('tableBody');
    const thead = document.getElementById('tableHead');
    const cols = window.APP_CONFIG.COLUMNS[moduleName] || [];

    if (thead) thead.innerHTML = `<tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>`;
    if (cardsEl) cardsEl.innerHTML = `<p class="muted">Memuat data ${escapeHtml(moduleName)}...</p>`;
    if (tbody) tbody.innerHTML = `<tr><td colspan="${Math.max(1, cols.length)}">Memuat data ${escapeHtml(moduleName)}...</td></tr>`;
  }

  function formatCellValue(col, val) {
    if (val === null || val === undefined || val === '') return '';
    if (col === 'TANGGAL PENGERJAAN') return String(val).slice(0, 10);
    return String(val);
  }

  function parseSortDate(val) {
    if (!val) return 0;
    const t = Date.parse(String(val).slice(0, 10));
    return Number.isNaN(t) ? 0 : t;
  }

  function sortRows(rows, field = 'TANGGAL PENGERJAAN', dir = 'desc') {
    const factor = dir === 'asc' ? 1 : -1;
    const isDate = field === 'TANGGAL PENGERJAAN';

    return [...rows].sort((a, b) => {
      const av = a[field] ?? '';
      const bv = b[field] ?? '';
      if (isDate) {
        const diff = parseSortDate(av) - parseSortDate(bv);
        if (diff !== 0) return diff * factor;
      } else {
        const cmp = String(av).localeCompare(String(bv), 'id', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * factor;
      }
      return (Number(a._rowNumber || 0) - Number(b._rowNumber || 0)) * factor;
    });
  }

  function renderTable(moduleName, rows, isAdmin, handlers) {
    setModuleLabel(moduleName);
    const cols = window.APP_CONFIG.COLUMNS[moduleName] || [];
    const thead = document.getElementById('tableHead');
    const tbody = document.getElementById('tableBody');
    const cardsEl = document.getElementById('mobileCards');

    if (thead) {
      thead.innerHTML = `<tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}${isAdmin ? '<th>Aksi</th>' : ''}</tr>`;
    }

    if (!rows.length) {
      if (cardsEl) cardsEl.innerHTML = `<p class="muted">Belum ada data yang cocok dengan filter.</p>`;
      if (tbody) tbody.innerHTML = `<tr><td colspan="${cols.length + (isAdmin ? 1 : 0)}">Belum ada data yang cocok dengan filter.</td></tr>`;
      return;
    }

    if (tbody) {
      tbody.innerHTML = rows
        .map((row, idx) => {
          const cells = cols.map((col) => {
            const val = formatCellValue(col, row[col]);
            if (col === 'LINK PHOTO' && val) {
              return `<td><a href="${escapeAttr(val)}" target="_blank" rel="noopener">📂 Buka Folder</a></td>`;
            }
            return `<td class="pre">${escapeHtml(val)}</td>`;
          });
          const actionCell = isAdmin
            ? row._editable
              ? `<td><button class="btn-mini" data-edit="${idx}">Edit</button> <button class="btn-mini danger" data-del="${idx}">Hapus</button></td>`
              : `<td><span class="muted">Arsip</span></td>`
            : '';
          return `<tr>${cells.join('')}${actionCell}</tr>`;
        })
        .join('');
    }

    if (cardsEl) {
      cardsEl.innerHTML = rows
        .map((row, idx) => {
          const tgl = escapeHtml(formatCellValue('TANGGAL PENGERJAAN', row['TANGGAL PENGERJAAN']) || '-');
          const bagian = escapeHtml(String(row['BAGIAN'] || '-'));
          const proyek = escapeHtml(String(row['NAMA PROYEK'] || '-'));
          const kode = escapeHtml(String(row['KODE PROYEK'] || '-'));

          const bodyFields = cols
            .filter((c) => !['TANGGAL PENGERJAAN', 'BAGIAN', 'NAMA PROYEK', 'KODE PROYEK'].includes(c))
            .map((col) => {
              const val = formatCellValue(col, row[col]);
              if (!val) return '';
              const content =
                col === 'LINK PHOTO'
                  ? `<a href="${escapeAttr(val)}" target="_blank" rel="noopener">📂 Buka Folder Foto</a>`
                  : `<div class="data-value pre">${escapeHtml(val)}</div>`;
              return `<div class="data-row"><span class="data-label">${escapeHtml(col)}</span>${content}</div>`;
            })
            .join('');

          const actionHtml = isAdmin
            ? row._editable
              ? `<div class="data-actions"><button class="btn-mini" data-edit="${idx}">Edit</button><button class="btn-mini danger" data-del="${idx}">Hapus</button></div>`
              : `<div class="data-actions"><span class="muted">Arsip Lama (Tidak bisa diedit)</span></div>`
            : '';

          return `
            <article class="data-card">
              <div class="data-card-top">
                <span>${tgl}</span>
                <span class="pill-bagian">${bagian}</span>
              </div>
              <div class="data-card-title">${proyek}</div>
              ${kode !== '-' ? `<div class="pill-kode">Kode: ${kode}</div>` : ''}
              ${bodyFields}
              ${actionHtml}
            </article>
          `;
        })
        .join('');
    }

    if (isAdmin && handlers) {
      document.querySelectorAll('[data-edit]').forEach((btn) =>
        btn.addEventListener('click', () => handlers.onEdit(rows[Number(btn.dataset.edit)]))
      );
      document.querySelectorAll('[data-del]').forEach((btn) =>
        btn.addEventListener('click', () => handlers.onDelete(rows[Number(btn.dataset.del)]))
      );
    }
  }

  function exportCsv(moduleName, rows) {
    const cols = window.APP_CONFIG.COLUMNS[moduleName] || [];
    const lines = [cols.map(csvCell).join(',')];
    rows.forEach((r) => lines.push(cols.map((c) => csvCell(formatCellValue(c, r[c]))).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${moduleName}_export.csv`;
    a.click();
  }

  function csvCell(v) { return `"${String(v).replace(/"/g, '""')}"`; }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
  function escapeAttr(s) { return escapeHtml(s); }

  return {
    setRoleState,
    setModuleLabel,
    isEmployeeActive,
    renderBagianOptions,
    setAttachedBagianPreview,
    renderEmployeeSelect,
    renderEmployeeSettings,
    renderSuggestions,
    hideAllSuggestions,
    setLoading,
    sortRows,
    renderTable,
    exportCsv,
  };
})();