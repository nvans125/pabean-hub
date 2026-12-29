(function () {
  'use strict';

  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

  // Mobile sidebar toggle
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const menuBtn = document.getElementById('btnMobileMenu');
  if (menuBtn && sidebar && backdrop) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.add('open');
      backdrop.classList.add('open');
    });
    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });
  }

  // Toast helper
  function showToast(message, tone) {
    let region = document.getElementById('jsToastRegion');
    if (!region) {
      region = document.createElement('div');
      region.id = 'jsToastRegion';
      region.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      region.style.zIndex = '1090';
      document.body.appendChild(region);
    }
    const el = document.createElement('div');
    const bg = tone === 'danger' ? 'text-bg-danger' : tone === 'warning' ? 'text-bg-warning' : 'text-bg-dark';
    el.className = `toast align-items-center ${bg} border-0 show mb-2`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="d-flex"><div class="toast-body small"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Tutup"></button></div>`;
    el.querySelector('.toast-body').textContent = message;
    el.querySelector('.btn-close').addEventListener('click', () => el.remove());
    region.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  // Copy WhatsApp / text buttons
  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text') || '';
      const msg = btn.getAttribute('data-copy-msg') || 'Teks disalin ke clipboard.';
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(msg);
    });
  });

  // Checklist filter helper
  let activeDocFilter = 'all';
  function applyDocFilter(filter) {
    activeDocFilter = filter || activeDocFilter;
    const rows = Array.from(document.querySelectorAll('#docChecklistRows .doc-item-row'));
    let visible = 0;
    let totalAll = 0;
    let totalPending = 0;
    let totalDone = 0;
    rows.forEach((row) => {
      const checked = row.getAttribute('data-doc-checked') === '1';
      const needed = row.getAttribute('data-doc-needed') !== '0';
      totalAll++;
      if (checked) totalDone++;
      if (needed && !checked) totalPending++;
      const show =
        activeDocFilter === 'done'
          ? checked
          : activeDocFilter === 'pending'
            ? needed && !checked
            : true;
      row.classList.toggle('d-none', !show);
      if (show) visible++;
    });
    const setCount = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = String(n); };
    setCount('docCountAll', totalAll);
    setCount('docCountPending', totalPending);
    setCount('docCountDone', totalDone);
    const emptyEl = document.getElementById('docFilterEmpty');
    if (emptyEl) emptyEl.classList.toggle('d-none', visible > 0 || totalAll === 0);
    document.querySelectorAll('[data-doc-filter]').forEach((btn) => {
      const isAct = btn.getAttribute('data-doc-filter') === activeDocFilter;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }

  document.querySelectorAll('[data-doc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyDocFilter(btn.getAttribute('data-doc-filter') || 'all');
    });
  });

  // Update progress UI after AJAX toggle
  function applyDocProgress(prog) {
    if (!prog) return;
    const badge = document.getElementById('docProgressBadge');
    const missingChip = document.getElementById('docMissingChip');
    const bar = document.getElementById('docProgressBar');
    const summary = document.getElementById('docProgressSummary');
    if (badge) {
      badge.textContent = `${prog.done}/${prog.total} (${prog.pct}%)`;
      badge.className = `badge mono ${prog.missing_required === 0 && prog.total > 0 ? 'text-bg-success' : 'text-bg-warning'}`;
    }
    if (missingChip) {
      missingChip.textContent = prog.missing_required > 0 ? `Kurang ${prog.missing_required} Wajib` : 'Lengkap';
      missingChip.className = `badge ${prog.missing_required > 0 ? 'text-bg-danger' : 'text-bg-success'}`;
    }
    if (bar) {
      bar.style.width = `${prog.pct}%`;
      bar.className = `progress-bar ${prog.missing_required === 0 && prog.total > 0 ? 'bg-success' : 'bg-info'}`;
    }
    if (summary) {
      summary.textContent = prog.missing_required > 0
        ? `${prog.missing_required} dokumen wajib belum lengkap — centang kotak untuk menandai.`
        : 'Semua dokumen wajib sudah lengkap dan siap diproses!';
    }
    const closingBtn = document.getElementById('btnClosingProject');
    if (closingBtn) {
      closingBtn.setAttribute('data-missing-required', String(prog.missing_required));
    }
    applyDocFilter(activeDocFilter);
  }

  // Real-time AJAX checkbox toggle for PIB/BC documents
  document.querySelectorAll('.js-doc-toggle').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const docId = chk.getAttribute('data-doc-id');
      const row = chk.closest('.doc-item-row');
      const label = row?.querySelector('.js-doc-label');
      const statusBadge = row?.querySelector('.js-doc-status');
      const isReq = chk.getAttribute('data-required') !== '0';
      const fd = new FormData();
      fd.append('_csrf', csrfToken);
      fd.append('action', 'toggle_doc');
      fd.append('doc_id', docId);
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
          body: fd,
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.message || 'Gagal memperbarui status.');
        if (row) {
          row.setAttribute('data-doc-checked', chk.checked ? '1' : '0');
          row.classList.toggle('is-checked', chk.checked);
          row.classList.toggle('is-missing-req', !chk.checked && isReq);
        }
        if (label) {
          label.classList.toggle('text-decoration-line-through', chk.checked);
          label.classList.toggle('text-muted', chk.checked);
          label.classList.toggle('fw-normal', chk.checked);
          label.classList.toggle('fw-semibold', !chk.checked);
        }
        if (statusBadge) {
          if (chk.checked) {
            statusBadge.textContent = 'Ada';
            statusBadge.className = 'badge text-bg-success js-doc-status';
          } else if (isReq) {
            statusBadge.textContent = 'Wajib';
            statusBadge.className = 'badge text-bg-danger js-doc-status';
          } else {
            statusBadge.textContent = 'Opsional';
            statusBadge.className = 'badge text-bg-light border text-secondary js-doc-status';
          }
          statusBadge.style.fontSize = '0.65rem';
        }
        applyDocProgress(data.progress);
        showToast(chk.checked ? 'Dokumen ditandai Ada.' : 'Tanda centang dokumen dibatalkan.');
      } catch (err) {
        chk.checked = !chk.checked;
        showToast(err.message || 'Gagal menyimpan.', 'danger');
      }
    });
  });

  // Real-time AJAX toggle for optional document "Dibutuhkan" (e.g. LARTAS DI on SIM)
  document.querySelectorAll('.js-doc-needed-toggle').forEach((sw) => {
    sw.addEventListener('change', async () => {
      const docId = sw.getAttribute('data-doc-id');
      const fd = new FormData();
      fd.append('_csrf', csrfToken);
      fd.append('action', 'toggle_doc_needed');
      fd.append('doc_id', docId);
      fd.append('is_needed', sw.checked ? '1' : '0');
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
          body: fd,
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.message || 'Gagal mengubah status dokumen.');
        window.location.reload();
      } catch (err) {
        sw.checked = !sw.checked;
        showToast(err.message || 'Gagal menyimpan.', 'danger');
      }
    });
  });

  // Save document reference number via AJAX
  document.querySelectorAll('.js-doc-ref-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
          body: fd,
        });
        const data = await res.json();
        showToast(data.ok ? 'Nomor referensi tersimpan.' : (data.message || 'Gagal.'), data.ok ? 'dark' : 'danger');
      } catch {
        showToast('Gagal menyimpan referensi.', 'danger');
      }
    });
  });

  // Closing guard confirmation
  const closingBtn = document.getElementById('btnClosingProject');
  if (closingBtn) {
    closingBtn.closest('form')?.addEventListener('submit', (e) => {
      const missing = Number(closingBtn.getAttribute('data-missing-required') || '0');
      if (missing > 0) {
        const ok = window.confirm(`PERINGATAN: Masih ada ${missing} dokumen wajib yang belum dicentang! Tetap tandai project ini Closing / Selesai?`);
        if (!ok) e.preventDefault();
      }
    });
  }

  // Dynamic New Project modal (company -> option -> auto-document preview)
  const rulesEl = document.getElementById('companyRulesData');
  if (rulesEl) {
    let rules = {};
    try {
      rules = JSON.parse(rulesEl.textContent || '{}');
    } catch {
      rules = {};
    }
    const compSel = document.getElementById('npCompany');
    const optSel = document.getElementById('npOption');
    const aaWrap = document.getElementById('npAaWrap');
    const simWrap = document.getElementById('npSimWrap');
    const bc25Chk = document.getElementById('npHasBc25');
    const lartasDiChk = document.getElementById('npNeedsLartasDi');
    const preview = document.getElementById('npDocPreview');
    const hint = document.getElementById('npOptionHint');

    function renderDocPreview() {
      const optCode = optSel?.value || '';
      const opt = rules.options?.[optCode];
      if (!opt || !preview) return;
      if (hint) hint.textContent = opt.hint || '';
      const items = (opt.docs || []).map((d) => {
        if (opt.company_code === 'AA' && d.code === 'LS') {
          const active = bc25Chk?.checked;
          return `<span class="badge ${active ? 'text-bg-warning' : 'text-bg-light border'}">${d.label}${active ? ' (Aktif)' : ' (Nanti saat BC 2.5)'}</span>`;
        }
        if (opt.company_code === 'SIM' && d.code === 'LARTAS_DI') {
          const active = lartasDiChk?.checked;
          return `<span class="badge ${active ? 'text-bg-warning' : 'text-bg-light border'}">${d.label}${active ? ' (Wajib)' : ' (Opsional)'}</span>`;
        }
        if (d.auto === 1) {
          return `<span class="badge text-bg-success"><i class="bi bi-check-circle-fill me-1"></i>${d.label} (Otomatis Terisi)</span>`;
        }
        return `<span class="badge text-bg-secondary">${d.label}</span>`;
      });
      preview.innerHTML = items.join(' ');
    }

    function syncCompanyOptions() {
      const c = compSel?.value || 'AA';
      if (optSel) {
        optSel.innerHTML = '';
        Object.entries(rules.options || {}).forEach(([code, spec]) => {
          if (spec.company_code === c) {
            const o = document.createElement('option');
            o.value = code;
            o.textContent = spec.label;
            optSel.appendChild(o);
          }
        });
      }
      if (aaWrap) aaWrap.classList.toggle('d-none', c !== 'AA');
      if (simWrap) simWrap.classList.toggle('d-none', c !== 'SIM');
      renderDocPreview();
    }

    if (compSel) {
      compSel.addEventListener('change', syncCompanyOptions);
      optSel?.addEventListener('change', renderDocPreview);
      bc25Chk?.addEventListener('change', renderDocPreview);
      lartasDiChk?.addEventListener('change', renderDocPreview);
      syncCompanyOptions();
    }
  }

  // Live Duty Calculator
  const calcForm = document.getElementById('dutyCalcForm');
  if (calcForm) {
    const rateMapEl = document.getElementById('liveRatesJson');
    const rates = rateMapEl ? JSON.parse(rateMapEl.textContent || '{}') : {};
    const curSel = document.getElementById('calcCurrency');
    const ndpbmInput = document.getElementById('calcNdpbm');

    curSel?.addEventListener('change', () => {
      const code = curSel.value;
      if (rates[code] && ndpbmInput) {
        ndpbmInput.value = Number(rates[code]).toFixed(code === 'JPY' || code === 'KRW' ? 4 : 2);
      }
      recalcDuty();
    });

    function ceil1000(v) {
      return v <= 0 ? 0 : Math.ceil(v / 1000) * 1000;
    }

    function fmtIdr(v) {
      return 'Rp ' + Math.round(v).toLocaleString('id-ID');
    }

    function recalcDuty() {
      const inc = document.getElementById('calcIncoterm')?.value || 'FOB';
      const ndpbm = Math.max(0, Number(ndpbmInput?.value) || 0);
      const inland = Math.max(0, Number(document.getElementById('calcInland')?.value) || 0);
      const freight = Math.max(0, Number(document.getElementById('calcFreight')?.value) || 0);
      const insIn = Math.max(0, Number(document.getElementById('calcInsurance')?.value) || 0);
      const autoIns = document.getElementById('calcAutoIns')?.checked;
      const useFta = document.getElementById('calcUseFta')?.checked;
      const ppnMode = document.getElementById('calcPpnMode')?.value || 'DPP_NILAI_LAIN';
      const pphMode = document.getElementById('calcPphMode')?.value || 'API_2_5';
      const ppnRate = ppnMode === 'PPN_11' ? 11 : ppnMode === 'DPP_NILAI_LAIN' ? 11 : ppnMode === 'PPN_12' ? 12 : 0;
      const pphRate = pphMode === 'API_2_5' ? 2.5 : (pphMode === 'NON_API_7_5' || pphMode === 'KHUSUS_7_5') ? 7.5 : pphMode === 'KHUSUS_10' ? 10 : 0;

      const rows = Array.from(calcForm.querySelectorAll('.calc-hs-row'));
      const goodsTotal = rows.reduce((s, r) => s + Math.max(0, Number(r.querySelector('.hs-val')?.value) || 0), 0);
      const effIn = inc === 'EXW' ? inland : 0;
      const effFr = (inc === 'EXW' || inc === 'FOB') ? freight : 0;
      const effIns = (inc === 'EXW' || inc === 'FOB' || inc === 'CFR')
        ? (autoIns ? (goodsTotal + effIn + effFr) * 0.005 : insIn)
        : 0;

      const cifFx = goodsTotal + effIn + effFr + effIns;
      const cifIdr = cifFx * ndpbm;

      let bm = 0, bmt = 0, ppn = 0, pph = 0, mfnTotal = 0;
      rows.forEach((r) => {
        const g = Math.max(0, Number(r.querySelector('.hs-val')?.value) || 0);
        const mfnR = Math.max(0, Number(r.querySelector('.hs-mfn')?.value) || 0);
        const ftaR = Math.max(0, Number(r.querySelector('.hs-fta')?.value) || 0);
        const bmtR = Math.max(0, Number(r.querySelector('.hs-bmt')?.value) || 0);
        const share = goodsTotal > 0 ? g / goodsTotal : 0;
        const itemCif = (g + (effIn + effFr + effIns) * share) * ndpbm;
        const rBm = ceil1000(itemCif * ((useFta ? ftaR : mfnR) / 100));
        const rBmMfn = ceil1000(itemCif * (mfnR / 100));
        const rBmt = ceil1000(itemCif * (bmtR / 100));
        const ni = itemCif + rBm + rBmt;
        const niMfn = itemCif + rBmMfn + rBmt;
        const rPpn = ceil1000(ni * (ppnRate / 100));
        const rPph = ceil1000(ni * (pphRate / 100));
        bm += rBm; bmt += rBmt; ppn += rPpn; pph += rPph;
        mfnTotal += rBmMfn + rBmt + ceil1000(niMfn * (ppnRate / 100)) + ceil1000(niMfn * (pphRate / 100));
      });

      const localTotal = Array.from(calcForm.querySelectorAll('.lc-amt'))
        .reduce((s, el) => s + Math.max(0, Number(el.value) || 0), 0);
      const billing = bm + bmt + ppn + pph;
      const landed = cifIdr + billing + localTotal;
      const units = Math.max(1, Number(document.getElementById('calcUnits')?.value) || 1);
      const savings = Math.max(0, mfnTotal - billing);

      const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      setTxt('resCifFx', `${curSel?.value || 'USD'} ${cifFx.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`);
      setTxt('resCifIdr', fmtIdr(cifIdr));
      setTxt('resBm', fmtIdr(bm));
      setTxt('resBmt', fmtIdr(bmt));
      setTxt('resPpn', fmtIdr(ppn));
      setTxt('resPph', fmtIdr(pph));
      setTxt('resBilling', fmtIdr(billing));
      setTxt('resLocal', fmtIdr(localTotal));
      setTxt('resLanded', fmtIdr(landed));
      setTxt('resPerUnit', fmtIdr(landed / units));
      setTxt('resSavings', fmtIdr(savings));
    }

    calcForm.addEventListener('input', recalcDuty);
    calcForm.addEventListener('change', recalcDuty);
    document.getElementById('btnAddHsRow')?.addEventListener('click', () => {
      const container = document.getElementById('hsRowsContainer');
      const tpl = container?.querySelector('.calc-hs-row');
      if (!container || !tpl) return;
      const clone = tpl.cloneNode(true);
      clone.querySelectorAll('input').forEach((inp) => {
        if (inp.classList.contains('hs-val')) inp.value = '0';
        else if (!inp.type || inp.type === 'text') inp.value = '';
      });
      clone.querySelector('.btn-remove-hs')?.addEventListener('click', () => {
        if (container.querySelectorAll('.calc-hs-row').length > 1) {
          clone.remove();
          recalcDuty();
        }
      });
      container.appendChild(clone);
    });
    calcForm.querySelectorAll('.btn-remove-hs').forEach((btn) => {
      btn.addEventListener('click', () => {
        const container = document.getElementById('hsRowsContainer');
        if (container && container.querySelectorAll('.calc-hs-row').length > 1) {
          btn.closest('.calc-hs-row')?.remove();
          recalcDuty();
        }
      });
    });
    recalcDuty();
  }

  // Live CBM Calculator
  const cbmWrap = document.getElementById('cbmCalculator');
  if (cbmWrap) {
    function recalcCbm() {
      let cbm = 0, kg = 0, qty = 0;
      cbmWrap.querySelectorAll('.cbm-row').forEach((row) => {
        const p = Math.max(0, Number(row.querySelector('.cbm-p')?.value) || 0);
        const l = Math.max(0, Number(row.querySelector('.cbm-l')?.value) || 0);
        const t = Math.max(0, Number(row.querySelector('.cbm-t')?.value) || 0);
        const q = Math.max(0, Number(row.querySelector('.cbm-q')?.value) || 0);
        const w = Math.max(0, Number(row.querySelector('.cbm-w')?.value) || 0);
        const rCbm = (p * l * t * q) / 1000000;
        const badge = row.querySelector('.cbm-row-val');
        if (badge) badge.textContent = `${rCbm.toFixed(2)} m³`;
        cbm += rCbm;
        kg += w * q;
        qty += q;
      });
      const airVol = (cbm * 1000000) / 6000;
      const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      setTxt('cbmTotal', `${cbm.toFixed(2)} m³`);
      setTxt('cbmQty', `${qty} karton/palet`);
      setTxt('cbmKg', `${kg.toLocaleString('id-ID')} kg`);
      setTxt('cbmAir', `${Math.max(kg, airVol).toFixed(1)} kg`);
      setTxt('cbmLcl', `${Math.max(cbm, kg / 1000).toFixed(2)} R/T`);

      let rec = 'Rekomendasi: Sea LCL (volume kecil)';
      if (cbm >= 15 && cbm <= 28 && kg <= 21700) rec = "Rekomendasi: 1 × 20' GP FCL";
      else if (cbm > 28 && cbm <= 58 && kg <= 26700) rec = "Rekomendasi: 1 × 40' GP FCL";
      else if (cbm > 58 && cbm <= 68 && kg <= 26500) rec = "Rekomendasi: 1 × 40' HC FCL";
      else if (cbm > 68 || kg > 26500) {
        const n = Math.max(Math.ceil(cbm / 68), Math.ceil(kg / 26500));
        rec = `Rekomendasi: ${n} × 40' HC FCL`;
      }
      setTxt('cbmRec', rec);

      [['20GP', 28, 21700], ['40GP', 58, 26700], ['40HC', 68, 26500]].forEach(([k, vc, wc]) => {
        const vp = Math.min(100, (cbm / vc) * 100);
        const wp = Math.min(100, (kg / wc) * 100);
        const bv = document.getElementById(`barCbm${k}`);
        const bw = document.getElementById(`barKg${k}`);
        if (bv) bv.style.width = `${vp}%`;
        if (bw) bw.style.width = `${wp}%`;
        setTxt(`txtCbm${k}`, `${((cbm / vc) * 100).toFixed(1)}%`);
        setTxt(`txtKg${k}`, `${((kg / wc) * 100).toFixed(1)}%`);
      });
    }

    cbmWrap.addEventListener('input', recalcCbm);
    document.getElementById('btnAddCbmRow')?.addEventListener('click', () => {
      const list = document.getElementById('cbmRows');
      const tpl = list?.querySelector('.cbm-row');
      if (!list || !tpl) return;
      const clone = tpl.cloneNode(true);
      clone.querySelector('.btn-remove-cbm')?.addEventListener('click', () => {
        if (list.querySelectorAll('.cbm-row').length > 1) {
          clone.remove();
          recalcCbm();
        }
      });
      list.appendChild(clone);
      recalcCbm();
    });
    cbmWrap.querySelectorAll('.btn-remove-cbm').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = document.getElementById('cbmRows');
        if (list && list.querySelectorAll('.cbm-row').length > 1) {
          btn.closest('.cbm-row')?.remove();
          recalcCbm();
        }
      });
    });
    recalcCbm();
  }
})();
