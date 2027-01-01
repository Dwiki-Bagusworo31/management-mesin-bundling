/* Supabase cloud-sync preview for Management Mesin Bundling.
   Uses only the public publishable key. Never put service_role/secret keys in browser code.
*/
(() => {
  'use strict';

  const SUPABASE_URL = 'https://xxtmhiycwjnhmtoawosq.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_oAIzPkjoVu0QOL3AoUcVpw_O6Xq0BB_';
  const TABLE = 'machine_records';
  const appBridge = window.__managementBundlingBridge;
  if (!appBridge) throw new Error('Jembatan aplikasi tidak ditemukan. Periksa urutan pemuatan script.');

  document.documentElement.classList.add('auth-locked');
  const style = document.createElement('style');
  style.textContent = `
    html.auth-locked .shell, html.auth-locked #partPhotoLightbox, html.auth-locked #toast{display:none!important}
    #cloudGate{position:fixed;inset:0;z-index:99999;background:#0b1724;display:grid;place-items:center;padding:20px}
    #cloudGate .gate-card{width:min(430px,100%);background:#fff;border-radius:16px;padding:30px;box-shadow:0 24px 80px #0004;color:#1c2d3f}
    #cloudGate h2{margin:0 0 8px;font-size:23px}#cloudGate p{color:#718096;line-height:1.55;font-size:13px}
    #cloudGate label{display:block;font-size:12px;font-weight:700;margin:16px 0 6px}
    #cloudGate input{width:100%;padding:12px;border:1px solid #d8e0e8;border-radius:8px;font:inherit}
    #cloudGate button{width:100%;margin-top:18px;padding:12px;border:0;border-radius:8px;background:#147d78;color:#fff;font-weight:800;cursor:pointer}
    #cloudGate button:disabled{opacity:.6;cursor:wait}#cloudGate .gate-error{color:#b42318;min-height:18px;font-size:12px}
    #cloudSyncStatus{position:fixed;left:18px;right:auto;bottom:16px;z-index:9998;background:#10263b;color:white;padding:10px 12px;border-radius:9px;font-size:11px;box-shadow:0 4px 18px #10263b30;display:flex;flex-direction:column;align-items:stretch;gap:8px;width:max-content;min-width:220px;max-width:min(96vw,320px)}
    #cloudSyncMessage{display:block;width:100%;min-width:0;text-align:center;overflow-wrap:anywhere;font-weight:700}.cloud-manual-actions{display:flex;justify-content:center;gap:7px;flex-shrink:0}.cloud-manual-actions button{border:1px solid #91a6b8;background:#fff;color:#10263b;border-radius:6px;padding:6px 9px;font-size:10px;font-weight:800;cursor:pointer}.cloud-manual-actions button:disabled{opacity:.55;cursor:wait}.cloud-manual-actions #cloudManualSave{background:#147d78;border-color:#147d78;color:#fff}
    .topbar .user{display:flex;align-items:center;gap:10px;flex-shrink:0;white-space:nowrap}.topbar .user #cloudSignOut{display:inline-flex!important;align-items:center;justify-content:center;position:static!important;inset:auto!important;transform:none!important;z-index:auto;border:1px solid #607487;background:transparent;color:inherit;padding:7px 11px;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;margin-left:4px}.topbar .user #cloudSignOut:hover{background:rgba(255,255,255,.08)}@media(max-width:620px){.topbar{padding:0 12px}.topbar .user{gap:6px}.topbar .user #cloudSignOut{padding:6px 8px}}
  `;
  document.head.appendChild(style);

  const gate = document.createElement('div');
  gate.id = 'cloudGate';
  gate.innerHTML = `
    <form class="gate-card" id="cloudLoginForm">
      <div style="font-size:10px;font-weight:800;letter-spacing:.15em;color:#147d78;margin-bottom:12px">PT ORSON INDONESIA</div>
      <h2>Management Mesin Bundling</h2>
      <p>Masuk menggunakan akun yang telah dibuat oleh administrator. Data aplikasi akan dimuat dari database bersama.</p>
      <label for="cloudEmail">Email</label>
      <input id="cloudEmail" type="email" autocomplete="username" required placeholder="nama@perusahaan.com">
      <label for="cloudPassword">Password</label>
      <input id="cloudPassword" type="password" autocomplete="current-password" required placeholder="Masukkan password">
      <div class="gate-error" id="cloudLoginError" role="alert"></div>
      <button id="cloudLoginButton" type="submit">Masuk ke aplikasi</button>
      <p style="font-size:11px;margin-bottom:0">Belum memiliki akun? Minta administrator membuat akun melalui Supabase Auth. Pendaftaran publik tidak dibuka.</p>
    </form>`;
  document.body.appendChild(gate);

  const status = document.createElement('div');
  status.id = 'cloudSyncStatus';
  status.innerHTML = '<span id="cloudSyncMessage">Menunggu autentikasi</span><span class="cloud-manual-actions"><button type="button" id="cloudManualRefresh" title="Muat data terbaru dari database">Muat Ulang</button><button type="button" id="cloudManualSave" title="Simpan perubahan mesin ke database">SIMPAN</button></span>';
  status.hidden = true;
  document.body.appendChild(status);

  const signOut = document.createElement('button');
  signOut.id = 'cloudSignOut';
  signOut.textContent = 'Keluar';
  signOut.hidden = true;
  document.body.appendChild(signOut);
  const topbarUser = document.querySelector('.topbar .user');
  if (topbarUser) topbarUser.appendChild(signOut);

  const client = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.sessionStorage
        }
      })
    : null;

  let activeSession = null;
  let productionHistorySnapshot = '[]';
  appBridge.loadAchievementThreshold = async () => { const {data,error}=await client.from('app_settings').select('setting_value').eq('setting_key','achievement_threshold').maybeSingle(); if(error) throw error; const value=Number(data?.setting_value?.percent ?? 60); appBridge.setAchievementThreshold(value); return value; };
  appBridge.saveAchievementThreshold = async (value) => { if(!activeSession) throw new Error('Sesi login tidak aktif.'); const {error}=await client.from('app_settings').upsert({setting_key:'achievement_threshold',setting_value:{percent:value},updated_at:new Date().toISOString()},{onConflict:'setting_key'}); if(error) throw error; appBridge.setAchievementThreshold(value); return true; };
  appBridge.saveBoxConfigurations = saveBoxConfigurations;

  async function fetchProductionPlans() {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    const [plansResult, periodsResult] = await Promise.all([
      client.from('production_plans')
        .select('id,planning_period_id,planning_target_id,machine_id,machine_code_snapshot,machine_name_snapshot,planned_start_date,duration_days,target_config_id,target_batch_id,batch_number_snapshot,target_ppic,target_year,product_name,product_weight,packaging,pcs,bundles_per_box,speed_bundles_per_minute,theoretical_boxes_per_hour,theoretical_boxes_per_5h,theoretical_boxes_per_4_5h,created_by,created_at')
        .order('created_at', { ascending: false }),
      client.from('planning_periods')
        .select('id,period_name,start_date,end_date,status,created_by,created_at')
        .order('start_date', { ascending: false })
    ]);
    if (plansResult.error) throw plansResult.error;
    if (periodsResult.error) throw periodsResult.error;
    const rows = Array.isArray(plansResult.data) ? plansResult.data : [];
    const periods = Array.isArray(periodsResult.data) ? periodsResult.data : [];
    appBridge.setProductionPlans(rows);
    appBridge.setPlanningPeriods(periods);
    return rows;
  }

  async function createPlanningPeriod(period) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    const name = String(period?.period_name || '').trim();
    const start = String(period?.start_date || '');
    const end = String(period?.end_date || '');
    if (!name || !/^\\d{4}-\\d{2}-\\d{2}$/.test(start) || !/^\\d{4}-\\d{2}-\\d{2}$/.test(end) || end < start) throw new Error('Nama atau tanggal periode tidak valid.');
    const { data, error } = await client.from('planning_periods')
      .insert({ period_name: name, start_date: start, end_date: end, created_by: activeSession.user.id })
      .select('id,period_name,start_date,end_date,status,created_by,created_at')
      .single();
    if (error) throw error;
    const current = appBridge.getPlanningPeriods();
    appBridge.setPlanningPeriods([data, ...(Array.isArray(current) ? current : [])]);
    appBridge.setActivePlanningPeriodId(data.id);
    return data;
  }
  async function saveProductionPlan(plan) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    if (!plan || !Number.isInteger(Number(plan.machine_id)) || !String(plan.product_name || '').trim() || !plan.planning_period_id) throw new Error('Data rencana produksi atau periode belum lengkap.');
    const targetPayload = {
      planning_period_id: String(plan.planning_period_id),
      target_config_id: String(plan.target_config_id || ''),
      target_batch_id: String(plan.target_batch_id || ''),
      batch_number_snapshot: String(plan.batch_number_snapshot || ''),
      target_year: Number(plan.target_year || new Date().getFullYear()),
      product_name: String(plan.product_name || '').trim(),
      target_ppic: Number(plan.target_ppic || 0),
      created_by: activeSession.user.id,
      updated_at: new Date().toISOString()
    };
    const { data: targetRow, error: targetError } = await client.from('planning_targets')
      .upsert(targetPayload, { onConflict: 'planning_period_id,target_config_id,batch_number_snapshot,target_year' })
      .select('id').single();
    if (targetError) throw targetError;
    const payload = {
      planning_period_id: String(plan.planning_period_id),
      planning_target_id: targetRow.id,
      machine_id: Number(plan.machine_id),
      machine_code_snapshot: String(plan.machine_code_snapshot || ''),
      machine_name_snapshot: String(plan.machine_name_snapshot || ''),
      planned_start_date: String(plan.planned_start_date || ''),
      duration_days: Number(plan.duration_days),
      target_config_id: String(plan.target_config_id || ''),
      target_batch_id: String(plan.target_batch_id || ''),
      batch_number_snapshot: String(plan.batch_number_snapshot || ''),
      target_ppic: Number(plan.target_ppic || 0),
      target_year: Number(plan.target_year || new Date().getFullYear()),
      product_name: String(plan.product_name || '').trim(),
      product_weight: Number(plan.product_weight),
      packaging: String(plan.packaging || ''),
      pcs: Number(plan.pcs),
      bundles_per_box: Number(plan.bundles_per_box),
      speed_bundles_per_minute: Number(plan.speed_bundles_per_minute),
      theoretical_boxes_per_hour: Number(plan.theoretical_boxes_per_hour),
      theoretical_boxes_per_5h: Number(plan.theoretical_boxes_per_5h),
      theoretical_boxes_per_4_5h: Number(plan.theoretical_boxes_per_4_5h),
      created_by: activeSession.user.id
    };
    const { data, error } = await client.from('production_plans').insert(payload)
      .select('id,planning_period_id,planning_target_id,machine_id,machine_code_snapshot,machine_name_snapshot,planned_start_date,duration_days,target_config_id,target_batch_id,batch_number_snapshot,target_ppic,target_year,product_name,product_weight,packaging,pcs,bundles_per_box,speed_bundles_per_minute,theoretical_boxes_per_hour,theoretical_boxes_per_5h,theoretical_boxes_per_4_5h,created_by,created_at')
      .single();
    if (error) throw error;
    const current = appBridge.getProductionPlans();
    appBridge.setProductionPlans([data, ...(Array.isArray(current) ? current.filter(row => String(row.id) !== String(data.id)) : [])]);
    setStatus('Rencana produksi tersimpan di database');
    return data;
  }

  async function updateProductionPlan(id, patch) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    if (!id || !patch || !/^\\d{4}-\\d{2}-\\d{2}$/.test(String(patch.planned_start_date || ''))) throw new Error('Tanggal rencana produksi tidak valid.');
    const duration = Number(patch.duration_days);
    if (!Number.isInteger(duration) || duration < 1 || duration > 365) throw new Error('Durasi harus 1 sampai 365 hari.');
    const { data, error } = await client.from('production_plans')
      .update({ planned_start_date: String(patch.planned_start_date), duration_days: duration })
      .eq('id', id)
      .select('id,machine_id,machine_code_snapshot,machine_name_snapshot,planned_start_date,duration_days,target_config_id,target_batch_id,batch_number_snapshot,target_ppic,target_year,product_name,packaging,pcs,bundles_per_box,speed_bundles_per_minute,theoretical_boxes_per_hour,theoretical_boxes_per_5h,theoretical_boxes_per_4_5h,created_by,created_at')
      .single();
    if (error) throw error;
    const current = appBridge.getProductionPlans();
    appBridge.setProductionPlans((Array.isArray(current) ? current : []).map(row => String(row.id) === String(id) ? data : row));
    setStatus('Rencana produksi diperbarui');
    return data;
  }

  async function deleteProductionPlan(id) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    if (!id) throw new Error('ID rencana produksi tidak valid.');
    const { error } = await client.from('production_plans').delete().eq('id', id);
    if (error) throw error;
    const current = appBridge.getProductionPlans();
    appBridge.setProductionPlans((Array.isArray(current) ? current : []).filter(row => String(row.id) !== String(id)));
    setStatus('Rencana produksi dihapus');
    return true;
  }

  appBridge.refreshProductionPlans = fetchProductionPlans;
  appBridge.createPlanningPeriod = createPlanningPeriod;
  appBridge.saveProductionPlan = saveProductionPlan;
  appBridge.updateProductionPlan = updateProductionPlan;
  appBridge.deleteProductionPlan = deleteProductionPlan;

  async function fetchProductionHistory() {
    const rows = [];
    const pageSize = 1000;
    for (let from = 0; from < 10000; from += pageSize) {
      const { data, error } = await client.from('production_records')
        .select('id,machine_id,machine_code_snapshot,machine_name_snapshot,production_date,shift,start_time,end_time,product_name,product_weight,packaging,pcs,target_boxes,output_boxes,manpower_snapshot,manpower_snapshot_available,source_entry_key,source_payload,recorded_at,created_at,updated_at')
        .order('production_date', { ascending: false })
        .order('machine_code_snapshot', { ascending: true })
        .order('shift', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) throw error;
      const batch = Array.isArray(data) ? data : [];
      rows.push(...batch);
      if (batch.length < pageSize) break;
    }
    if (rows.length >= 10000) throw new Error('Riwayat melebihi batas muat 10.000 catatan. Gunakan filter periode.');
    appBridge.setProductionHistoryRecords(rows);
    productionHistorySnapshot = JSON.stringify(rows);
    return rows;
  }

  async function refreshProductionHistory() {
    if (!activeSession || hydrating) return;
    const previous = productionHistorySnapshot;
    const rows = await fetchProductionHistory();
    if (JSON.stringify(rows) !== previous && typeof appBridge.getView === 'function' && appBridge.getView().view === 'production-history') appBridge.render();
    return rows;
  }

  async function updateProductionRecord(id, patch) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    const allowed = ['target_boxes', 'output_boxes', 'product_name', 'start_time', 'end_time', 'manpower_snapshot', 'manpower_snapshot_available', 'source_payload'];
    const payload = {};
    for (const key of allowed) if (Object.prototype.hasOwnProperty.call(patch, key)) payload[key] = patch[key];
    payload.updated_at = new Date().toISOString();
    const { data, error } = await client.from('production_records')
      .update(payload)
      .eq('id', id)
      .select('id,machine_id,machine_code_snapshot,machine_name_snapshot,production_date,shift,start_time,end_time,product_name,product_weight,packaging,pcs,target_boxes,output_boxes,manpower_snapshot,manpower_snapshot_available,source_entry_key,source_payload,recorded_at,created_at,updated_at')
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteProductionRecord(id) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    if (!id) throw new Error('ID catatan produksi tidak valid.');
    // Remove the source entry first. Otherwise the machine_records trigger can recreate
    // a history row that was deleted only from production_records.
    const { data: history, error: historyError } = await client.from('production_records')
      .select('id,machine_id,shift,source_entry_key')
      .eq('id', id).single();
    if (historyError) throw new Error('Gagal membaca sumber catatan: ' + historyError.message);
    const { data: machineRow, error: machineError } = await client.from(TABLE)
      .select('machine_id,machine_code,data,updated_at')
      .eq('machine_id', history.machine_id).single();
    if (machineError) throw new Error('Gagal membaca data mesin: ' + machineError.message);
    const machineData = parseMachineData(machineRow.data);
    if (!machineData || !machineData.shiftProduction || typeof machineData.shiftProduction !== 'object') {
      throw new Error('Struktur sumber produksi pada data mesin tidak valid. Riwayat tidak dihapus.');
    }
    const shiftRows = machineData.shiftProduction[String(history.shift)];
    if (shiftRows !== undefined && !Array.isArray(shiftRows)) {
      throw new Error('Data Shift sumber tidak valid. Riwayat tidak dihapus.');
    }
    const sourceRows = Array.isArray(shiftRows) ? shiftRows : [];
    const sourceIndex = sourceRows.findIndex(row => String(row?.id || '') === String(history.source_entry_key || id));
    let savedMachine = null;
    // Some legacy/orphaned history rows no longer have a matching source entry.
    // In that case there is nothing to remove from machine_records; delete the orphaned
    // history and its audit below instead of blocking the user forever.
    if (sourceIndex >= 0) {
      sourceRows.splice(sourceIndex, 1);
      const updatedAt = new Date().toISOString();
      const { data: savedRows, error: saveMachineError } = await client.from(TABLE)
        .update({ data: machineData, updated_at: updatedAt })
        .eq('machine_id', history.machine_id)
        .eq('updated_at', machineRow.updated_at)
        .select('machine_id,machine_code,data,updated_at');
      if (saveMachineError) throw new Error('Gagal menghapus sumber dari data mesin: ' + saveMachineError.message);
      if (!savedRows || savedRows.length !== 1) throw new Error('Data mesin berubah di perangkat lain. Muat ulang sebelum menghapus.');
      savedMachine = savedRows[0];
      const localMachines = appBridge.getMachines();
      const localMachine = Array.isArray(localMachines) ? localMachines.find(m => Number(m.id) === Number(history.machine_id)) : null;
      if (localMachine?.shiftProduction?.[String(history.shift)]) {
        localMachine.shiftProduction[String(history.shift)] = localMachine.shiftProduction[String(history.shift)].filter(row => String(row?.id || '') !== String(history.source_entry_key || id));
        appBridge.setMachines(localMachines);
        localStorage.setItem('orson_bundling_machines_v1', JSON.stringify(localMachines));
      }
      if (localMachine && typeof lastCloudSnapshot !== 'undefined') {
        lastCloudSnapshot.set(Number(history.machine_id), { serialized: JSON.stringify(localMachine), updatedAt: savedMachine.updated_at });
      }
    }
    // Trigger syncs remaining source entries; now delete the selected history row and audit.
    const { error: auditError } = await client.from('production_record_audit')
      .delete().eq('production_record_id', id);
    if (auditError) throw new Error('Sumber sudah dihapus, tetapi log riwayat gagal dihapus: ' + auditError.message);
    const { data: deleted, error: deleteError } = await client.from('production_records')
      .delete().eq('id', id).select('id');
    if (deleteError) throw new Error('Sumber sudah dihapus, tetapi riwayat gagal dihapus: ' + deleteError.message);
    if (!deleted || deleted.length !== 1) throw new Error('Sumber sudah dihapus, tetapi baris riwayat tidak ditemukan.');
    return true;
  }

  async function fetchProductionRecordAudit(id) {
    if (!activeSession) throw new Error('Sesi login tidak aktif.');
    const { data, error } = await client.from('production_record_audit')
      .select('id,production_record_id,changed_at,changed_by,old_values,new_values')
      .eq('production_record_id', id)
      .order('changed_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  }

  appBridge.refreshProductionHistory = refreshProductionHistory;
  appBridge.updateProductionRecord = updateProductionRecord;
  window.__managementBundlingCloud = { refreshProductionHistory, updateProductionRecord, deleteProductionRecord, fetchProductionRecordAudit };
  let syncing = false;
  let syncTimer = null;
  let hydrating = false;
  let queuedSync = false;
  let remoteRefreshTimer = null;
  const lastCloudSnapshot = new Map();
  let boxConfigSnapshot = '[]';
  let boxConfigSyncing = false;

  function setStatus(message) {
    const label = document.getElementById('cloudSyncMessage');
    if (label) label.textContent = message;
    status.hidden = !activeSession;
  }

  function parseMachineData(value) {
    if (typeof value === 'string') return JSON.parse(value);
    return value && typeof value === 'object' ? value : null;
  }

  function hasOperationalData(list) {
    return Array.isArray(list) && list.some(m => {
      const basic = ['brand','model','capacity','year','description'].some(k => String(m[k] || '').trim())
        || (m.name && m.name !== 'Mesin Bundling ' + m.id)
        || (m.location && m.location !== 'Area Bundling')
        || (m.status && !['Ready','Standby'].includes(m.status));
      const partData = (m.parts || []).some(p => String(p.spec || p.note || p.photo || '').trim());
      const manpower = [1,2,3].some(s => (m.shifts?.[s] || []).some(p => String(p.name || '').trim()));
      const production = [1,2,3].some(s => (m.shiftProduction?.[s] || []).some(p =>
        String(p.output ?? '').trim() || String(p.product || '').trim() || p.startTime || p.endTime
      ));
      return basic || partData || manpower || production;
    });
  }

  function normalizeMachines(list) {
    const normalized = list.map((m, i) => ({
      ...m,
      id: Number(m.id) || i + 1,
      code: m.code || m.machine_code || 'MB-' + String(i + 1).padStart(3, '0'),
      name: m.name || 'Mesin Bundling ' + (i + 1),
      status: m.status === 'Running' ? 'Running' : 'Stop',
      stopCategory: m.stopCategory || (m.status === 'On Maintenance' ? 'On Maintenance' : (m.status === 'Standby' || m.status === 'Ready' ? 'Standby' : '')),
      stopReason: m.stopReason || (m.status === 'On Maintenance' ? 'Mechanical' : (m.status === 'Standby' || m.status === 'Ready' ? 'No part WH' : '')),
      parts: Array.isArray(m.parts) ? m.parts : [],
      shifts: m.shifts || {1:[],2:[],3:[]},
      shiftProduction: m.shiftProduction || {1:[],2:[],3:[]},
      productCompatibility: (() => { const p = m.productCompatibility && typeof m.productCompatibility === 'object' ? m.productCompatibility : {}; return { ...p, weights: Array.isArray(p.weights) ? p.weights : [], packaging: Array.isArray(p.packaging) ? p.packaging : [], pcs: Array.isArray(p.pcs) ? p.pcs : [], allowedVariants: Array.isArray(p.allowedVariants) ? p.allowedVariants : [], speed: p.speed ?? null }; })()
    }));
    normalized.forEach(m => {
      if (typeof appBridge.ensureShiftEntryTemplate === 'function') appBridge.ensureShiftEntryTemplate(m);
      const requiredParts = ['BALL BEARING','BEARING LINEAR GUIDE RAIL','CUTTER','ROLL','BELT PLASTIK','HEATER'];
      const existing = new Set(m.parts.map(p => String(p.name || '').trim().toUpperCase()));
      requiredParts.forEach(name => {
        if (!existing.has(name)) m.parts.push({name, spec:'', note:'', photo:''});
      });
    });
    return normalized;
  }

  async function syncNormalizedManpowerTeams(currentMachines, onlyMachineId = null) {
    for (let i = 0; i < currentMachines.length; i++) {
      const machine = currentMachines[i];
      if (onlyMachineId !== null && Number(machine.id) !== Number(onlyMachineId)) continue;
      const machineId = Number(machine.id) || i + 1;
      const teams = Array.isArray(machine.manpowerTeams) ? machine.manpowerTeams : [];
      if (!teams.length) continue;
      const teamRows = teams
        .filter(team => team && String(team.leaderName || '').trim())
        .map(team => ({
          id: team.id || undefined,
          machine_id: machineId,
          leader_name: String(team.leaderName).trim(),
          leader_role: 'Leader'
        }));
      if (!teamRows.length) continue;
      const { data: savedTeams, error: teamError } = await client
        .from('machine_manpower_teams')
        .upsert(teamRows, { onConflict: 'machine_id,leader_name' })
        .select('id,leader_name');
      if (teamError) throw teamError;
      const teamIds = (savedTeams || []).map(team => team.id);
      if (!teamIds.length) continue;
      const { error: memberDeleteError } = await client
        .from('machine_manpower_team_members')
        .delete()
        .in('team_id', teamIds);
      if (memberDeleteError) throw memberDeleteError;
      const members = [];
      for (const team of teams) {
        const saved = (savedTeams || []).find(row => row.leader_name.toUpperCase() === String(team.leaderName || '').trim().toUpperCase());
        if (!saved) continue;
        (Array.isArray(team.members) ? team.members : []).forEach((person, index) => {
          if (!String(person.name || '').trim()) return;
          members.push({
            id: person.id || undefined,
            team_id: saved.id,
            person_name: String(person.name).trim(),
            role: String(person.role || 'Operator').trim() || 'Operator',
            position_order: Number(person.positionOrder) || index + 1
          });
        });
      }
      if (members.length) {
        const { error: memberInsertError } = await client
          .from('machine_manpower_team_members')
          .insert(members);
        if (memberInsertError) throw memberInsertError;
      }
      const { error: assignmentDeleteError } = await client
        .from('machine_manpower_team_assignments')
        .delete()
        .eq('machine_id', machineId);
      if (assignmentDeleteError) throw assignmentDeleteError;
      const assignments = [];
      for (const shift of [1, 2, 3]) {
        const leaderName = String(machine.shiftLeaders?.[shift] || '').trim();
        if (!leaderName) continue;
        const team = (savedTeams || []).find(row => row.leader_name.toUpperCase() === leaderName.toUpperCase());
        if (team) assignments.push({ machine_id: machineId, team_id: team.id, shift });
      }
      if (assignments.length) {
        const { error: assignmentInsertError } = await client
          .from('machine_manpower_team_assignments')
          .insert(assignments);
        if (assignmentInsertError) throw assignmentInsertError;
      }
    }
  }

  async function writeCloud(onlyMachineId = null) {
    const currentMachines = appBridge.getMachines();
    if (!activeSession || !Array.isArray(currentMachines) || currentMachines.length !== 15) return false;
    if (syncing) { appBridge.toast('Penyimpanan sedang berjalan. Tunggu sampai selesai sebelum menyimpan lagi.'); return false; }
    syncing = true;
    setStatus('Menyimpan perubahan ke database…');
    try {
      const changedMachines = [];
      for (let i = 0; i < currentMachines.length; i++) {
        const m = currentMachines[i];
        if (onlyMachineId !== null && Number(m.id) !== Number(onlyMachineId)) continue;
        const machineId = Number(m.id) || i + 1;
        const machineCode = m.code || 'MB-' + String(i + 1).padStart(3, '0');
        const previous = lastCloudSnapshot.get(machineId);
        const serialized = JSON.stringify(m);
        if (previous && previous.serialized === serialized) continue;

        const updatedAt = new Date().toISOString();
        if (previous) {
          // Optimistic concurrency: only update this machine if its cloud version
          // is still the version this browser last loaded/saved.
          const { data, error } = await client.from(TABLE)
            .update({ machine_code: machineCode, data: m, updated_at: updatedAt })
            .eq('machine_id', machineId)
            .eq('updated_at', previous.updatedAt)
            .select('machine_id,updated_at');
          if (error) throw error;
          if (!data || data.length !== 1) {
            throw new Error('Konflik edit pada ' + machineCode + '. Muat ulang data terbaru sebelum menyimpan lagi.');
          }
          lastCloudSnapshot.set(machineId, { serialized, updatedAt: data[0].updated_at });
          changedMachines.push(m);
        } else {
          const { data, error } = await client.from(TABLE)
            .insert({ machine_id: machineId, machine_code: machineCode, data: m, updated_at: updatedAt })
            .select('machine_id,updated_at');
          if (error) throw error;
          lastCloudSnapshot.set(machineId, { serialized, updatedAt: data[0].updated_at });
          changedMachines.push(m);
        }
      }
      if (changedMachines.length) await syncNormalizedManpowerTeams(changedMachines, null);
      setStatus('Tersimpan di database');
      return true;
    } catch (error) {
      console.error('Cloud sync failed:', error);
      setStatus('Sinkronisasi gagal — ' + (error.message || 'periksa koneksi'));
      appBridge.toast('Penyimpanan gagal. Draft lokal tetap dipertahankan. Periksa konflik/koneksi, lalu coba SIMPAN kembali.');
      return false;
    } finally {
      syncing = false;
      queuedSync = false;
    }
  }

  appBridge.saveMachineChanges = (machineId) => writeCloud(machineId);
  appBridge.saveAllMachineChanges = () => writeCloud();

  async function refreshRemoteChanges() {
    if (!activeSession || syncing || queuedSync || hydrating) return;
    try {
      const { data, error } = await client.from(TABLE)
        .select('machine_id,machine_code,data,updated_at')
        .order('machine_id', { ascending: true });
      if (error) throw error;
      if (!Array.isArray(data) || data.length > 15) throw new Error('Jumlah data mesin dari database tidak sesuai.');
      const current = appBridge.getMachines();
      if (!Array.isArray(current) || current.length !== 15) return;
      const next = current.slice();
      let changed = false;
      let hasLocalEdits = false;

      for (const row of data) {
        const id = Number(row.machine_id);
        const previous = lastCloudSnapshot.get(id);
        if (!previous || previous.updatedAt === row.updated_at) continue;
        const index = next.findIndex(m => Number(m.id) === id);
        if (index < 0) continue;
        if (JSON.stringify(next[index]) !== previous.serialized) {
          hasLocalEdits = true;
          continue;
        }
        const parsed = parseMachineData(row.data);
        if (!parsed) throw new Error('Format data mesin dari database tidak valid.');
        const normalized = normalizeMachines([{...parsed, id, code: row.machine_code}])[0];
        next[index] = normalized;
        lastCloudSnapshot.set(id, {serialized: JSON.stringify(normalized), updatedAt: row.updated_at});
        changed = true;
      }

      if (changed) {
        appBridge.setMachines(next);
        localStorage.setItem('orson_bundling_machines_v1', JSON.stringify(next));
        appBridge.render();
        setStatus('Data terbaru dari perangkat lain sudah dimuat');
      } else if (hasLocalEdits) {
        setStatus('Ada perubahan lokal belum tersimpan; perubahan perangkat lain menunggu');
      }
    } catch (error) {
      console.error('Remote refresh failed:', error);
      setStatus('Pemeriksaan pembaruan gagal — ' + (error.message || 'periksa koneksi'));
    }
  }

  let boxConfigRefreshTimer = null;
  function startRemoteRefresh() {
    // Tidak ada polling otomatis. Data diperbarui saat login atau saat pengguna menekan MUAT ULANG.
    clearInterval(remoteRefreshTimer);
    clearInterval(boxConfigRefreshTimer);
    remoteRefreshTimer = null;
    boxConfigRefreshTimer = null;
  }

  async function fetchProductSkuMaster() {
    const { data, error } = await client.from('product_sku_master')
      .select('sku_code,product_name')
      .order('sku_code', { ascending: true });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    appBridge.setSkuMasterRows(rows);
    return rows;
  }

  async function fetchBoxConfigurations() {
    const { data, error } = await client.from('box_configurations')
      .select('id,product_weight,packaging,pcs,bundles_per_box,description,batch_number,batch_number_locked,batch_targets,manual_target_ppic,annual_target_ppic,is_active,created_at,updated_at')
      .order('product_weight', { ascending: true })
      .order('packaging', { ascending: true })
      .order('pcs', { ascending: true })
      .order('bundles_per_box', { ascending: true });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    appBridge.setBoxConfigurations(rows);
    boxConfigSnapshot = JSON.stringify(rows);
    return rows;
  }

  async function saveBoxConfigurations(rows) {
    if (!activeSession || boxConfigSyncing) {
      appBridge.toast('Database belum siap atau penyimpanan sedang berjalan.');
      return false;
    }
    boxConfigSyncing = true;
    setStatus('Menyimpan perubahan konfigurasi BOX…');
    try {
      const wanted = Array.isArray(rows) ? rows : [];
      const previousRows = JSON.parse(boxConfigSnapshot || '[]');
      const previousById = new Map(previousRows.map(row => [String(row.id), row]));
      const wantedIds = new Set(wanted.filter(row => /^[0-9a-f-]{36}$/i.test(String(row.id))).map(row => String(row.id)));
      const inserts = [];
      let updatedCount = 0;

      // Hanya kirim baris yang benar-benar berubah. Baris lain tidak disentuh.
      for (const row of wanted) {
        const payload = {
          product_weight: Number(row.product_weight),
          packaging: String(row.packaging || ''),
          pcs: Number(row.pcs),
          bundles_per_box: Number(row.bundles_per_box),
          description: String(row.description || ''),
          batch_number: String(row.batch_number || '').trim(),
          batch_number_locked: Boolean(row.batch_number_locked),
          batch_targets: Array.isArray(row.batch_targets) ? row.batch_targets : [],
          manual_target_ppic: 0,
          annual_target_ppic: row.annual_target_ppic && typeof row.annual_target_ppic === 'object' ? row.annual_target_ppic : {},
          is_active: row.is_active !== false
        };
        if (!/^[0-9a-f-]{36}$/i.test(String(row.id))) {
          inserts.push(payload);
          continue;
        }
        const previous = previousById.get(String(row.id));
        if (!previous) {
          inserts.push(payload);
          continue;
        }
        const unchanged = Number(previous.product_weight) === payload.product_weight
          && previous.packaging === payload.packaging
          && Number(previous.pcs) === payload.pcs
          && Number(previous.bundles_per_box) === payload.bundles_per_box
          && String(previous.description || '') === payload.description
          && String(previous.batch_number || '') === payload.batch_number
          && JSON.stringify(previous.annual_target_ppic || {}) === JSON.stringify(payload.annual_target_ppic)
          && Boolean(previous.batch_number_locked) === payload.batch_number_locked
          && JSON.stringify(previous.batch_targets || []) === JSON.stringify(payload.batch_targets)
          && Boolean(previous.is_active) === payload.is_active;
        if (unchanged) continue;
        const { error } = await client.from('box_configurations')
          .update({...payload, updated_at: new Date().toISOString()})
          .eq('id', row.id);
        if (error) throw error;
        updatedCount++;
      }

      if (inserts.length) {
        const { error } = await client.from('box_configurations').insert(inserts);
        if (error) throw error;
      }

      // Hapus hanya ID server yang memang dihilangkan dari daftar oleh aksi Hapus pengguna.
      const removedIds = previousRows.filter(row => !wantedIds.has(String(row.id))).map(row => row.id);
      if (removedIds.length) {
        const { error } = await client.from('box_configurations').delete().in('id', removedIds);
        if (error) throw error;
      }

      await fetchBoxConfigurations();
      setStatus('Konfigurasi BOX berhasil disimpan');
      appBridge.toast('Perubahan konfigurasi BOX berhasil disimpan.');
      return true;
    } catch (error) {
      console.error('BOX configuration sync failed:', error);
      setStatus('Gagal menyimpan konfigurasi BOX — ' + (error.message || 'periksa koneksi'));
      appBridge.toast('Gagal menyimpan. Data database tidak dianggap berhasil diperbarui.');
      return false;
    } finally {
      boxConfigSyncing = false;
    }
  }

  async function refreshBoxConfigurations() {
    if (!activeSession || boxConfigSyncing || syncing || hydrating) return;
    try {
      const { data, error } = await client.from('box_configurations')
        .select('id,product_weight,packaging,pcs,bundles_per_box,description,batch_number,batch_number_locked,batch_targets,manual_target_ppic,annual_target_ppic,is_active,created_at,updated_at')
        .order('product_weight', { ascending: true })
        .order('packaging', { ascending: true })
        .order('pcs', { ascending: true })
        .order('bundles_per_box', { ascending: true });
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      const serialized = JSON.stringify(rows);
      if (serialized !== boxConfigSnapshot) {
        boxConfigSnapshot = serialized;
        appBridge.setBoxConfigurations(rows);
        const activeView = typeof appBridge.getView === 'function' ? appBridge.getView() : {};
        const boxDraftFields = ['boxWeight', 'boxPcs', 'boxBundles', 'boxDescription'];
        const boxDraftInProgress = activeView.view === 'box-config' && boxDraftFields.some(id => {
          const field = document.getElementById(id);
          return !!field && (field.value.trim() !== '' || field === document.activeElement);
        });
        // Jangan render ulang halaman saat pengguna sedang mengisi draft BOX.
        // Penyegaran hanya memperbarui data di memori; draft form tetap utuh.
        if (!boxDraftInProgress && typeof appBridge.render === 'function' && (activeView.view === 'box-config' || (activeView.view === 'detail' && activeView.activeTab === 'product'))) appBridge.render();
        setStatus(boxDraftInProgress ? 'Draft konfigurasi BOX tetap aman; data database diperbarui di latar belakang' : 'Konfigurasi BOX terbaru dimuat dari database');
      }
    } catch (error) {
      console.error('BOX configuration refresh failed:', error);
      setStatus('Pembaruan konfigurasi BOX gagal — ' + (error.message || 'periksa koneksi'));
    }
  }

  async function loadCloud() {
    setStatus('Memuat data mesin…');
    const { data, error } = await client.from(TABLE)
      .select('machine_id,machine_code,data,updated_at')
      .order('machine_id', { ascending: true });
    if (error) throw error;
    if (!Array.isArray(data) || data.length > 15) {
      throw new Error('Database berisi jumlah record mesin yang tidak sesuai (maksimal 15). Data tidak diubah.');
    }
    lastCloudSnapshot.clear();
    const cloudRows = data.map(row => {
      const parsed = parseMachineData(row.data);
      if (!parsed) throw new Error('Format data mesin di database tidak valid.');
      lastCloudSnapshot.set(Number(row.machine_id), {
        serialized: JSON.stringify(parsed),
        updatedAt: row.updated_at
      });
      return {...parsed, id: row.machine_id, code: row.machine_code};
    });
    // Tambahkan kerangka kosong hanya untuk ID mesin yang belum ada di database.
    // Data master/riwayat dari record yang sudah ada tidak disentuh.
    const existingIds = new Set(cloudRows.map(m => Number(m.id)));
    const missingRows = Array.from({ length: 15 }, (_, i) => {
      const id = i + 1;
      return {
        id,
        code: 'MB-' + String(id).padStart(3, '0'),
        name: 'Mesin Bundling ' + id,
        brand: '', model: '', capacity: '', year: '',
        location: 'Area Bundling', description: '', status: 'Standby',
        parts: [],
        shifts: { 1: [{name:'',role:''},{name:'',role:''},{name:'',role:''}], 2: [{name:'',role:''},{name:'',role:''},{name:'',role:''}], 3: [{name:'',role:''},{name:'',role:''},{name:'',role:''}] },
        shiftProduction: { 1: [], 2: [], 3: [] }
      };
    }).filter(m => !existingIds.has(Number(m.id)));
    const cloudMachines = normalizeMachines([...cloudRows, ...missingRows]);
    cloudMachines.forEach(machine => {
      const row = data.find(item => Number(item.machine_id) === Number(machine.id));
      if (row) lastCloudSnapshot.set(Number(machine.id), {
        serialized: JSON.stringify(machine),
        updatedAt: row.updated_at
      });
    });

    let localMachines = null;
    try {
      const raw = localStorage.getItem('orson_bundling_machines_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 15) localMachines = normalizeMachines(parsed);
      }
    } catch (e) {
      console.warn('Local cache could not be read:', e);
    }

    if (!hasOperationalData(cloudMachines) && hasOperationalData(localMachines || [])) {
      const importLocal = window.confirm(
        'Database pusat masih kosong, tetapi browser ini memiliki catatan lokal. Pilih OK untuk mengimpor catatan lokal ke database pusat. Jika memilih Batal, aplikasi akan mengunduh file backup lokal terlebih dahulu sebelum memakai database pusat yang masih kosong.'
      );
      if (importLocal) {
        appBridge.setMachines(localMachines);
        localStorage.setItem('orson_bundling_machines_v1', JSON.stringify(localMachines));
        setStatus('Draft lokal siap. Tekan SIMPAN untuk mengirimnya ke database.');
        return;
      } else {
        // Preserve the old browser-only data before the cloud snapshot replaces the active cache.
        appBridge.setMachines(localMachines);
        appBridge.exportMachineBackup();
      }
    }

    appBridge.setMachines(cloudMachines);
    localStorage.setItem('orson_bundling_machines_v1', JSON.stringify(cloudMachines));
    // Database kosong tidak boleh diinisialisasi dengan penulisan otomatis.
    // Pengguna harus mengubah data lalu menekan SIMPAN secara eksplisit.
  }

  // window.save hanya menyimpan draft lokal. Sinkronisasi cloud hanya lewat tombol SIMPAN.

  async function enterApp(session) {
    activeSession = session;
    gate.style.display = 'none';
    signOut.hidden = false;
    status.hidden = false;
    hydrating = true;
    try {
      await loadCloud();
      await fetchBoxConfigurations();
      await fetchProductSkuMaster();
      await fetchProductionHistory();
      await fetchProductionPlans();
      await appBridge.loadAchievementThreshold();
      appBridge.render();
      startRemoteRefresh();
      document.documentElement.classList.remove('auth-locked');
      setStatus('Terhubung ke database');
    } catch (error) {
      console.error('Cloud initialization failed:', error);
      activeSession = null;
      document.documentElement.classList.add('auth-locked');
      gate.style.display = 'grid';
      signOut.hidden = true;
      setStatus('Gagal memuat database');
      document.getElementById('cloudLoginError').textContent = error.message || 'Tidak dapat memuat data dari database.';
    } finally {
      hydrating = false;
    }
  }

  document.getElementById('cloudManualSave').addEventListener('click', async () => {
    if (!activeSession || hydrating) return;
    const button = document.getElementById('cloudManualSave');
    button.disabled = true; button.textContent = 'MENYIMPAN…';
    try { await writeCloud(); }
    finally { button.disabled = false; button.textContent = 'SIMPAN'; }
  });
  document.getElementById('cloudManualRefresh').addEventListener('click', async () => {
    if (!activeSession || hydrating) return;
    const button = document.getElementById('cloudManualRefresh');
    button.disabled = true; button.textContent = 'MEMUAT…';
    try {
      await refreshRemoteChanges();
      await refreshBoxConfigurations();
      await refreshProductionHistory();
      await fetchProductionPlans();
      setStatus('Pemeriksaan database selesai.');
    } finally { button.disabled = false; button.textContent = 'Muat Ulang'; }
  });

  document.getElementById('cloudLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = document.getElementById('cloudLoginButton');
    const errorBox = document.getElementById('cloudLoginError');
    button.disabled = true;
    button.textContent = 'Memeriksa akun…';
    errorBox.textContent = '';
    if (!client) {
      errorBox.textContent = 'Library Supabase gagal dimuat. Periksa koneksi internet lalu muat ulang.';
      button.disabled = false;
      button.textContent = 'Masuk ke aplikasi';
      return;
    }
    try {
      const email = document.getElementById('cloudEmail').value.trim();
      const password = document.getElementById('cloudPassword').value;
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await enterApp(data.session);
    } catch (error) {
      errorBox.textContent = error.message || 'Email atau password tidak sesuai.';
    } finally {
      button.disabled = false;
      button.textContent = 'Masuk ke aplikasi';
    }
  });

  signOut.addEventListener('click', async () => {
    if (!window.confirm('Keluar dari aplikasi? Pastikan status sinkronisasi sudah menunjukkan Tersimpan di database.')) return;
    clearTimeout(syncTimer);
    clearInterval(remoteRefreshTimer);
    clearInterval(boxConfigRefreshTimer);
    await client.auth.signOut();
    activeSession = null;
    signOut.hidden = true;
    gate.style.display = 'grid';
    setStatus('Menunggu autentikasi');
    document.getElementById('cloudPassword').value = '';
  });

  (async () => {
    if (!client) {
      document.getElementById('cloudLoginError').textContent = 'Library Supabase gagal dimuat. Periksa koneksi internet lalu muat ulang.';
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      document.getElementById('cloudLoginError').textContent = error.message;
      return;
    }
    if (data.session) await enterApp(data.session);
  })();
})();
