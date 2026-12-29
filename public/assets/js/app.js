(() => {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const mobileBtn = document.getElementById('mobile-menu-btn');

  function closeSidebar() {
    sidebar?.classList.remove('open');
    backdrop?.classList.remove('open');
  }

  mobileBtn?.addEventListener('click', () => {
    sidebar?.classList.toggle('open');
    backdrop?.classList.toggle('open');
  });
  backdrop?.addEventListener('click', closeSidebar);

  // Toast helper
  function showToast(text) {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast-region';
      region.className = 'toast-region';
      document.body.appendChild(region);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = text;
    region.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  // Auto-dismiss server flash toasts
  document.querySelectorAll('.toast[data-autohide]').forEach((el) => {
    setTimeout(() => el.remove(), 3500);
  });

  // Clipboard copy buttons (data-copy-text or data-copy-target)
  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-copy-text], [data-copy-target]');
    if (!btn) return;
    let text = btn.getAttribute('data-copy-text') || '';
    const targetId = btn.getAttribute('data-copy-target');
    if (!text && targetId) {
      const target = document.getElementById(targetId);
      if (target) text = target.value !== undefined ? target.value : target.textContent || '';
    }
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(btn.getAttribute('data-copy-msg') || 'Disalin ke clipboard.');
  });

  // Modal open/close helpers
  document.addEventListener('click', (event) => {
    const openBtn = event.target.closest('[data-open-modal]');
    if (openBtn) {
      const modal = document.getElementById(openBtn.getAttribute('data-open-modal'));
      if (modal) {
        modal.style.display = 'flex';
        const input = modal.querySelector('input:not([type="hidden"])');
        if (input) setTimeout(() => input.focus(), 20);
      }
      return;
    }
    const closeBtn = event.target.closest('[data-close-modal]');
    if (closeBtn) {
      const target = document.getElementById(closeBtn.getAttribute('data-close-modal'));
      if (target) target.style.display = 'none';
      return;
    }
    if (event.target.classList?.contains('overlay') && event.target.hasAttribute('data-dismissible')) {
      event.target.style.display = 'none';
    }
  });

  // Ctrl+K Quick Search Palette
  const cmdOverlay = document.getElementById('cmd-palette');
  const cmdInput = document.getElementById('cmd-search-input');
  const cmdTrigger = document.getElementById('btn-quick-search');

  function openCmd() {
    if (!cmdOverlay) return;
    cmdOverlay.style.display = 'flex';
    if (cmdInput) {
      cmdInput.value = '';
      filterCmd('');
      setTimeout(() => cmdInput.focus(), 20);
    }
  }

  function closeCmd() {
    if (cmdOverlay) cmdOverlay.style.display = 'none';
  }

  function filterCmd(q) {
    const needle = q.trim().toLowerCase();
    document.querySelectorAll('#cmd-list [data-search]').forEach((item) => {
      const hay = (item.getAttribute('data-search') || '').toLowerCase();
      item.style.display = needle === '' || hay.includes(needle) ? 'flex' : 'none';
    });
  }

  cmdTrigger?.addEventListener('click', openCmd);
  cmdInput?.addEventListener('input', (e) => filterCmd(e.target.value));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdOverlay?.style.display === 'flex') closeCmd();
      else openCmd();
    } else if (e.key === 'Escape') {
      closeCmd();
    }
  });

  // Clickable table rows (data-href)
  document.addEventListener('click', (event) => {
    if (event.target.closest('a, button, input, select, form')) return;
    const row = event.target.closest('[data-href]');
    if (row) {
      window.location.href = row.getAttribute('data-href');
    }
  });

  // Dynamic row add/remove helpers for Calculator, CBM, Quotation
  document.addEventListener('click', (event) => {
    const rmBtn = event.target.closest('[data-remove-row]');
    if (rmBtn) {
      const selector = rmBtn.getAttribute('data-remove-row');
      const container = rmBtn.closest(selector);
      const list = container?.parentElement;
      if (container && list && list.querySelectorAll(selector).length > 1) {
        container.remove();
        window.dispatchEvent(new CustomEvent('pabean:rows-changed'));
      }
      return;
    }

    const addHsBtn = document.getElementById('btn-add-calc-item');
    if (event.target.closest('#btn-add-calc-item') && addHsBtn) {
      const list = document.getElementById('calc-items-list');
      if (!list) return;
      const cur = document.getElementById('calc-currency')?.value || 'USD';
      const idx = list.querySelectorAll('.item-editor-row').length + 1;
      const div = document.createElement('div');
      div.className = 'item-editor-row';
      div.innerHTML = `
        <div style="display:flex;gap:10px;align-items:end">
          <div class="field" style="width:132px;flex-shrink:0">
            <label class="field-label">HS Code #${idx}</label>
            <input name="item_hs[]" class="input input-sm mono" placeholder="8504.40.90">
          </div>
          <div class="field" style="flex:1;min-width:0">
            <label class="field-label">Uraian Barang</label>
            <input name="item_desc[]" class="input input-sm" value="Pos Barang Baru">
          </div>
          <button type="button" class="btn btn-ghost btn-icon" style="height:31px;width:31px;flex-shrink:0" data-remove-row=".item-editor-row" aria-label="Hapus pos">✕</button>
        </div>
        <div class="form-grid-4">
          <div class="field"><label class="field-label">Nilai (<span class="js-cur-label">${cur}</span>)</label><input name="item_val[]" type="number" step="0.01" min="0" class="input input-sm mono" value="5000"></div>
          <div class="field"><label class="field-label">BM MFN (%)</label><input name="item_mfn[]" type="number" step="0.5" min="0" class="input input-sm mono" value="5"></div>
          <div class="field"><label class="field-label">BM FTA (%)</label><input name="item_fta[]" type="number" step="0.5" min="0" class="input input-sm mono" value="0"></div>
          <div class="field"><label class="field-label">BMT (%)</label><input name="item_bmt[]" type="number" step="0.5" min="0" class="input input-sm mono" value="0"></div>
        </div>`;
      list.appendChild(div);
      window.dispatchEvent(new CustomEvent('pabean:rows-changed'));
      return;
    }

    if (event.target.closest('#btn-add-local-charge')) {
      const list = document.getElementById('local-charges-list');
      if (!list) return;
      const div = document.createElement('div');
      div.className = 'lc-row';
      div.style.cssText = 'display:flex;gap:10px;align-items:center';
      div.innerHTML = `
        <input name="lc_label[]" class="input input-sm" style="flex:1" value="Biaya Tambahan">
        <div class="input-prefix-wrap" style="width:170px">
          <span class="input-prefix">Rp</span>
          <input name="lc_amount[]" type="number" step="50000" min="0" class="input input-sm mono" value="0">
        </div>
        <button type="button" class="btn btn-ghost btn-icon" data-remove-row=".lc-row" aria-label="Hapus biaya">✕</button>`;
      list.appendChild(div);
      window.dispatchEvent(new CustomEvent('pabean:rows-changed'));
      return;
    }

    if (event.target.closest('#btn-add-cbm-row')) {
      const list = document.getElementById('cbm-rows-list');
      if (!list) return;
      const div = document.createElement('div');
      div.className = 'item-editor-row cbm-row';
      div.innerHTML = `
        <div style="display:flex;gap:10px;align-items:center">
          <input class="input input-sm cbm-label" style="flex:1;min-width:0" value="Karton Baru">
          <span class="badge badge-teal mono cbm-row-badge" style="flex-shrink:0">0.00&nbsp;m³</span>
          <button type="button" class="btn btn-ghost btn-icon" style="height:30px;width:30px;flex-shrink:0" data-remove-row=".cbm-row" aria-label="Hapus baris">✕</button>
        </div>
        <div class="form-grid-5">
          <div class="field"><label class="field-label">P (cm)</label><input type="number" min="0" class="input input-sm mono cbm-l" value="50"></div>
          <div class="field"><label class="field-label">L (cm)</label><input type="number" min="0" class="input input-sm mono cbm-w" value="40"></div>
          <div class="field"><label class="field-label">T (cm)</label><input type="number" min="0" class="input input-sm mono cbm-h" value="40"></div>
          <div class="field"><label class="field-label">Qty</label><input type="number" min="0" class="input input-sm mono cbm-qty" value="10"></div>
          <div class="field"><label class="field-label">Kg/Ktn</label><input type="number" min="0" step="0.1" class="input input-sm mono cbm-wt" value="15"></div>
        </div>`;
      list.appendChild(div);
      window.dispatchEvent(new CustomEvent('pabean:rows-changed'));
      return;
    }

    if (event.target.closest('#btn-add-quote-row')) {
      const list = document.getElementById('quote-items-list');
      if (!list) return;
      const idx = list.querySelectorAll('.quote-item-row').length;
      const div = document.createElement('div');
      div.className = 'item-editor-row quote-item-row';
      div.innerHTML = `
        <div style="display:flex;gap:10px;align-items:end;flex-wrap:wrap">
          <div class="field" style="flex:2 1 260px"><label class="field-label">Deskripsi Biaya</label><input name="q_desc[]" class="input input-sm" value="Biaya Jasa Tambahan"></div>
          <div class="field" style="width:84px"><label class="field-label">Qty</label><input name="q_qty[]" type="number" min="1" class="input input-sm mono" value="1"></div>
          <div class="field" style="width:120px"><label class="field-label">Satuan</label><input name="q_unit[]" class="input input-sm" value="shipment"></div>
          <div class="field" style="width:155px"><label class="field-label">Tarif (IDR)</label><input name="q_price[]" type="number" min="0" step="50000" class="input input-sm mono" value="500000"></div>
          <label class="text-xs text-secondary" style="display:flex;align-items:center;gap:6px;height:31px;white-space:nowrap;cursor:pointer">
            <input type="checkbox" name="q_taxable[]" value="${idx}" class="check-box" style="margin-top:0" checked> PPN
          </label>
          <button type="button" class="btn btn-ghost btn-icon" style="height:31px;width:31px" data-remove-row=".quote-item-row" aria-label="Hapus baris">✕</button>
        </div>`;
      list.appendChild(div);
      return;
    }
  });

  // Live currency NDPBM auto-fill + interactive Calculator preview
  const calcForm = document.getElementById('customs-calc-form');
  if (calcForm) {
    const rates = JSON.parse(calcForm.getAttribute('data-rates') || '{}');
    const fmtIdr = (n) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
    const roundUp1k = (n) => (n > 0 ? Math.ceil(n / 1000) * 1000 : 0);

    const curSelect = document.getElementById('calc-currency');
    const ndpbmInput = document.getElementById('calc-ndpbm');
    const incSelect = document.getElementById('calc-incoterm');
    const autoInsCheck = document.getElementById('calc-auto-ins');
    const insInput = document.getElementById('calc-ins');

    curSelect?.addEventListener('change', () => {
      const c = curSelect.value;
      if (rates[c]) ndpbmInput.value = rates[c];
      document.querySelectorAll('.js-cur-label').forEach((el) => { el.textContent = c; });
      recalcCustoms();
    });

    function toggleIncotermFields() {
      const inc = incSelect?.value || 'FOB';
      const inlandWrap = document.getElementById('wrap-inland');
      const freightWrap = document.getElementById('wrap-freight');
      const insRow = document.getElementById('wrap-logistics');
      if (insRow) insRow.style.display = ['EXW', 'FOB', 'CFR'].includes(inc) ? 'grid' : 'none';
      if (inlandWrap) inlandWrap.style.display = inc === 'EXW' ? 'flex' : 'none';
      if (freightWrap) freightWrap.style.display = ['EXW', 'FOB'].includes(inc) ? 'flex' : 'none';
    }

    function recalcCustoms() {
      const inc = incSelect?.value || 'FOB';
      const cur = curSelect?.value || 'USD';
      const ndpbm = Math.max(0, Number(ndpbmInput?.value) || 0);
      const inland = inc === 'EXW' ? Math.max(0, Number(document.getElementById('calc-inland')?.value) || 0) : 0;
      const freight = ['EXW', 'FOB'].includes(inc) ? Math.max(0, Number(document.getElementById('calc-freight')?.value) || 0) : 0;
      const autoIns = !!autoInsCheck?.checked;
      const ppnMode = document.getElementById('calc-ppn-mode')?.value || 'DPP_NILAI_LAIN';
      const pphMode = document.getElementById('calc-pph-mode')?.value || 'API_2_5';
      const useFta = (calcForm.querySelector('input[name="use_fta"]:checked')?.value || '1') === '1';
      const units = Math.max(1, Number(document.getElementById('calc-units')?.value) || 1);

      const vals = Array.from(calcForm.querySelectorAll('input[name="item_val[]"]')).map((i) => Math.max(0, Number(i.value) || 0));
      const mfns = Array.from(calcForm.querySelectorAll('input[name="item_mfn[]"]')).map((i) => Math.max(0, Number(i.value) || 0));
      const ftas = Array.from(calcForm.querySelectorAll('input[name="item_fta[]"]')).map((i) => Math.max(0, Number(i.value) || 0));
      const bmts = Array.from(calcForm.querySelectorAll('input[name="item_bmt[]"]')).map((i) => Math.max(0, Number(i.value) || 0));
      const totalGoods = vals.reduce((a, b) => a + b, 0);

      let effIns = 0;
      if (inc === 'EXW') effIns = autoIns ? (totalGoods + inland + freight) * 0.005 : Math.max(0, Number(insInput?.value) || 0);
      else if (inc === 'FOB') effIns = autoIns ? (totalGoods + freight) * 0.005 : Math.max(0, Number(insInput?.value) || 0);
      else if (inc === 'CFR') effIns = autoIns ? totalGoods * 0.005 : Math.max(0, Number(insInput?.value) || 0);
      if (insInput) {
        insInput.disabled = autoIns;
        if (autoIns) insInput.value = effIns.toFixed(2);
      }

      const cifForeign = totalGoods + inland + freight + effIns;
      const cifIdr = Math.round(cifForeign * ndpbm);

      const ppnRate = ppnMode === 'PPN_12' ? 0.12 : (ppnMode === 'BEBAS' ? 0 : 0.11);
      const pphRate = pphMode === 'NON_API_7_5' || pphMode === 'KHUSUS_7_5' ? 0.075 : (pphMode === 'KHUSUS_10' ? 0.10 : (pphMode === 'BEBAS_0' ? 0 : 0.025));

      function calcLine(cifLine, bmPct, bmtPct) {
        const bm = roundUp1k(cifLine * (bmPct / 100));
        const bmt = roundUp1k(cifLine * (bmtPct / 100));
        const dpp = cifLine + bm + bmt;
        const ppn = roundUp1k(dpp * ppnRate);
        const pph = roundUp1k(dpp * pphRate);
        return { bm, bmt, dpp, ppn, pph, total: bm + bmt + ppn + pph };
      }

      let mfn = { bm: 0, bmt: 0, dpp: 0, ppn: 0, pph: 0, total: 0 };
      let fta = { bm: 0, bmt: 0, dpp: 0, ppn: 0, pph: 0, total: 0 };
      vals.forEach((v, i) => {
        const share = totalGoods > 0 ? v / totalGoods : 0;
        const lineCif = Math.round((v + (inland + freight + effIns) * share) * ndpbm);
        const a = calcLine(lineCif, mfns[i] || 0, bmts[i] || 0);
        const b = calcLine(lineCif, ftas[i] || 0, bmts[i] || 0);
        Object.keys(mfn).forEach((k) => { mfn[k] += a[k]; fta[k] += b[k]; });
      });

      const act = useFta ? fta : mfn;
      const savings = Math.max(0, mfn.total - fta.total);
      const localTotal = Array.from(calcForm.querySelectorAll('input[name="lc_amount[]"]')).reduce((s, i) => s + Math.max(0, Number(i.value) || 0), 0);
      const landed = cifIdr + act.total + localTotal;

      const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setText('res-scheme-badge', useFta ? 'Skema SKA / FTA' : 'Skema Umum MFN');
      setText('res-meta', `${inc} • ${cur}`);
      setText('res-goods', `${cur} ${totalGoods.toLocaleString('id-ID', { minimumFractionDigits: cur === 'JPY' || cur === 'KRW' ? 0 : 2, maximumFractionDigits: 2 })}`);
      setText('res-cif-idr', fmtIdr(cifIdr));
      setText('res-bm', fmtIdr(act.bm));
      setText('res-bmt', fmtIdr(act.bmt));
      setText('res-dpp', fmtIdr(act.dpp));
      setText('res-ppn', fmtIdr(act.ppn));
      setText('res-pph', fmtIdr(act.pph));
      setText('res-billing', fmtIdr(act.total));
      setText('res-eff-pct', `${cifIdr > 0 ? ((act.total / cifIdr) * 100).toFixed(2) : '0.00'}%`);
      setText('res-local', fmtIdr(localTotal));
      setText('res-landed', fmtIdr(landed));
      setText('res-unit-cost', fmtIdr(landed / units));
      setText('res-mfn-total', fmtIdr(mfn.total));
      setText('res-fta-total', fmtIdr(fta.total));
      setText('res-savings', savings > 0 ? `Hemat ${fmtIdr(savings)}` : 'Selisih Rp 0');
      const ftaBar = document.getElementById('res-fta-bar');
      if (ftaBar) ftaBar.style.width = `${mfn.total > 0 ? Math.round((fta.total / mfn.total) * 100) : 0}%`;

      const bmtRow = document.getElementById('res-bmt-row');
      if (bmtRow) bmtRow.style.display = act.bmt > 0 ? 'flex' : 'none';

      const waBtn = document.getElementById('btn-copy-calc-wa');
      if (waBtn) {
        const title = document.getElementById('calc-title')?.value || '';
        const lines = [
          '*ESTIMASI BEA MASUK, PDRI & LANDED COST*',
          title ? `Ref: ${title}` : '',
          `Incoterm: ${inc} | Kurs NDPBM: ${fmtIdr(ndpbm)} / ${cur}`,
          `Skema: ${useFta ? 'Preferensi FTA / SKA' : 'Umum (MFN)'}`,
          '--------------------------------',
          `CIF (IDR): ${fmtIdr(cifIdr)}`,
          `Bea Masuk (BM): ${fmtIdr(act.bm)}`,
          act.bmt > 0 ? `BMT: ${fmtIdr(act.bmt)}` : '',
          `Nilai Impor (DPP): ${fmtIdr(act.dpp)}`,
          `PPN Impor: ${fmtIdr(act.ppn)}`,
          `PPh Pasal 22: ${fmtIdr(act.pph)}`,
          `*Total Billing DJBC: ${fmtIdr(act.total)}*`,
          `Biaya Lokal & PPJK: ${fmtIdr(localTotal)}`,
          `*Total Landed Cost: ${fmtIdr(landed)}*`,
          savings > 0 && useFta ? `Hemat dg SKA/FTA: ${fmtIdr(savings)}` : '',
          '_Wajib verifikasi HS Code & NDPBM mingguan di INSW/CEISA._',
        ].filter(Boolean).join('\n');
        waBtn.setAttribute('data-copy-text', lines);
      }
    }

    calcForm.addEventListener('input', recalcCustoms);
    calcForm.addEventListener('change', () => { toggleIncotermFields(); recalcCustoms(); });
    window.addEventListener('pabean:rows-changed', recalcCustoms);
    toggleIncotermFields();
    recalcCustoms();
  }

  // Live CBM Calculator
  const cbmPage = document.getElementById('cbm-page');
  if (cbmPage) {
    const specs = [
      { code: '20GP', practical: 28, payload: 21700 },
      { code: '40GP', practical: 58, payload: 26500 },
      { code: '40HC', practical: 68, payload: 26300 },
    ];

    function recalcCbm() {
      let totalCbm = 0, totalWt = 0, totalCtn = 0;
      document.querySelectorAll('.cbm-row').forEach((row) => {
        const l = Math.max(0, Number(row.querySelector('.cbm-l')?.value) || 0);
        const w = Math.max(0, Number(row.querySelector('.cbm-w')?.value) || 0);
        const h = Math.max(0, Number(row.querySelector('.cbm-h')?.value) || 0);
        const qty = Math.max(0, Number(row.querySelector('.cbm-qty')?.value) || 0);
        const wt = Math.max(0, Number(row.querySelector('.cbm-wt')?.value) || 0);
        const rCbm = ((l * w * h) / 1_000_000) * qty;
        totalCbm += rCbm;
        totalWt += wt * qty;
        totalCtn += qty;
        const badge = row.querySelector('.cbm-row-badge');
        if (badge) badge.textContent = `${rCbm.toFixed(2)}\u00A0m³`;
      });

      const airVol = (totalCbm * 1_000_000) / 6000;
      const airChg = Math.max(totalWt, airVol);
      const wm = totalCbm === 0 && totalWt === 0 ? 0 : Math.max(1, totalCbm, totalWt / 1000);

      const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setT('cbm-total', `${totalCbm.toFixed(2)} m³`);
      setT('cbm-cartons', `${totalCtn} total karton/palet`);
      setT('cbm-weight', `${Math.round(totalWt).toLocaleString('id-ID')} kg`);
      setT('cbm-tons', `${(totalWt / 1000).toFixed(2)} metrik ton`);
      setT('cbm-air', `${Math.round(airChg).toLocaleString('id-ID')} kg`);
      setT('cbm-air-vol', `Volumetrik: ${Math.round(airVol).toLocaleString('id-ID')} kg`);
      setT('cbm-lcl', `${wm.toFixed(2)} R/T`);

      let firstFit = '';
      specs.forEach((sp) => {
        const vf = (totalCbm / sp.practical) * 100;
        const wf = (totalWt / sp.payload) * 100;
        const needed = Math.max(Math.ceil(totalCbm / sp.practical), Math.ceil(totalWt / sp.payload), totalCbm > 0 || totalWt > 0 ? 1 : 0);
        const fits = totalCbm <= sp.practical && totalWt <= sp.payload;
        if (!firstFit && fits) firstFit = sp.code;

        setT(`cnt-${sp.code}-vol`, `${vf.toFixed(1)}%`);
        setT(`cnt-${sp.code}-wt`, `${wf.toFixed(1)}%`);
        setT(`cnt-${sp.code}-qty`, `${needed}× unit`);
        const vBar = document.getElementById(`cnt-${sp.code}-vbar`);
        const wBar = document.getElementById(`cnt-${sp.code}-wbar`);
        if (vBar) vBar.style.width = `${Math.min(100, vf)}%`;
        if (wBar) wBar.style.width = `${Math.min(100, wf)}%`;
        const card = document.getElementById(`cnt-${sp.code}-card`);
        if (card) card.classList.toggle('recommended', firstFit === sp.code && totalCbm > 14);
      });

      const rec = document.getElementById('cbm-recommendation');
      if (rec) {
        if (totalCbm === 0 && totalWt === 0) rec.textContent = 'Masukkan dimensi karton untuk melihat rekomendasi kontainer.';
        else if (totalCbm <= 14 && totalWt <= 10000) rec.textContent = `Rekomendasi: Sea LCL (${wm.toFixed(2)} R/T W/M)${airChg <= 150 ? ' atau Air Freight jika mendesak' : ''}.`;
        else if (firstFit) rec.textContent = `Rekomendasi: 1 × ${firstFit} (muat dalam 1 kontainer standar).`;
        else rec.textContent = `Rekomendasi: ${Math.max(Math.ceil(totalCbm / 68), Math.ceil(totalWt / 26300))} × 40' HC (melebihi 1 kontainer).`;
      }
    }

    cbmPage.addEventListener('input', recalcCbm);
    window.addEventListener('pabean:rows-changed', recalcCbm);
  }

  // Partner edit button hydration
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-edit-partner]');
    if (!btn) return;
    const data = JSON.parse(btn.getAttribute('data-edit-partner') || '{}');
    const modal = document.getElementById('partner-modal');
    if (!modal) return;
    document.getElementById('partner-modal-title').textContent = data.id ? 'Edit Relasi' : 'Tambah Relasi Baru';
    ['id', 'type', 'name', 'pic', 'phone', 'email', 'city', 'country', 'npwp', 'nib', 'api_type', 'status_tag', 'address', 'notes'].forEach((k) => {
      const el = document.getElementById(`prt-${k}`);
      if (el) el.value = data[k] ?? '';
    });
    modal.style.display = 'flex';
  });

  // Instant AJAX toggle for PIB document checklist checkboxes (persists to SQLite via CSRF-protected POST)
  document.addEventListener('change', async (event) => {
    const checkbox = event.target.closest('.js-checklist-checkbox');
    if (!checkbox) return;
    const form = checkbox.closest('.js-ajax-checklist-form');
    if (!form) return;

    const formData = new FormData(form);
    const labelSpan = form.querySelector('.js-checklist-text');
    const reqBadge = form.querySelector('.js-req-badge');
    const card = document.getElementById('project-checklist-card');
    const shipmentId = card?.getAttribute('data-shipment-id') || '';

    checkbox.disabled = true;
    try {
      const res = await fetch(form.getAttribute('action') || '/', {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data.ok) throw new Error('Gagal menyimpan');

      const isChecked = !!data.checked;
      checkbox.checked = isChecked;
      if (labelSpan) {
        labelSpan.style.textDecoration = isChecked ? 'line-through' : 'none';
        labelSpan.style.color = isChecked ? 'var(--text-muted)' : 'var(--text-primary)';
        labelSpan.style.fontWeight = isChecked ? '400' : '500';
      }
      if (reqBadge) {
        const isReq = reqBadge.getAttribute('data-required') === '1';
        if (isChecked) {
          reqBadge.style.display = 'inline-flex';
          reqBadge.textContent = 'Ada';
          reqBadge.classList.remove('badge-red', 'badge-slate');
          reqBadge.classList.add('badge-green');
        } else if (isReq) {
          reqBadge.style.display = 'inline-flex';
          reqBadge.textContent = 'Wajib';
          reqBadge.classList.remove('badge-green', 'badge-slate');
          reqBadge.classList.add('badge-red');
        } else {
          reqBadge.style.display = 'none';
          reqBadge.textContent = '';
          reqBadge.classList.remove('badge-green', 'badge-red');
        }
      }

      if (data.progress) {
        const { done, total, pct, missing_required: missingReq } = data.progress;
        const counter = document.getElementById('active-doc-counter');
        const hint = document.getElementById('active-doc-hint');
        const bar = document.getElementById('active-doc-bar');
        if (counter) {
          counter.textContent = `${done}/${total} (${pct}%)`;
          counter.classList.remove('badge-green', 'badge-amber', 'badge-teal');
          counter.classList.add(pct === 100 ? 'badge-green' : missingReq > 0 ? 'badge-amber' : 'badge-teal');
        }
        if (hint) {
          hint.textContent = missingReq > 0
            ? `${missingReq} dokumen wajib belum dicentang. Centang langsung jika dokumen sudah ada.`
            : 'Semua dokumen wajib sudah lengkap! Centang langsung jika dokumen sudah ada.';
        }
        if (bar) {
          bar.style.width = `${pct}%`;
          bar.classList.toggle('green', pct === 100);
        }
        if (shipmentId) {
          const listBadge = document.querySelector(`[data-list-badge="${shipmentId}"]`);
          const listBar = document.querySelector(`[data-list-bar="${shipmentId}"]`);
          if (listBadge) {
            listBadge.textContent = `${done}/${total} dok`;
            listBadge.classList.remove('badge-teal', 'badge-amber');
            listBadge.classList.add(missingReq === 0 ? 'badge-teal' : 'badge-amber');
          }
          if (listBar) {
            listBar.style.width = `${pct}%`;
            listBar.classList.toggle('green', pct === 100);
          }
        }
      }
      showToast(isChecked ? 'Dokumen ditandai sudah ada.' : 'Centang dokumen dibatalkan.');
    } catch {
      checkbox.checked = !checkbox.checked;
      showToast('Gagal menyimpan status dokumen.');
    } finally {
      checkbox.disabled = false;
    }
  });
})();
