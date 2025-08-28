/* FINAL fixed version (names included + working password popup)
   - Password: 0081312798
   - 6 months (Juli - Desember), each month 4 weeks * 2 payments => 8 slots
   - 38 students included (no yang keluar)
   - Stored in localStorage
*/

const PASSWORD = "0081312798";
const STORAGE_KEY = "kas_xi_tkj2_final_fixed_v1";
const months = ["Juli","Agustus","September","Oktober","November","Desember", "Januari","Februari","Maret","April","Mei","Juni"];
const paymentsPerMonth = 8; // 4 weeks * 2
let amtPerPaymentDefault = 2000;

// 38 siswa aktif (dari screenshot; nomor merah/keluar dihapus)
const students = [
  "ACHMAD SUHADA","ADE SYARIF H.","ADLY MULYA R.","AFFRAYNA MARTHA A.","AHMAD AJI SUKMA",
  "ARIF KURNIAWAN","ARYA MALIK S.","ASEP SAEPULLAH","CORNELIA AGUSTINA S.","DERIKO ADITYA W.",
  "DIMAS FATIH M.","FEBRIANA WULANDARI","FERNANDO RIZKY F.","HIKMATIAR UMAM","IAN KURNIAWAN",
  "JAYUS HERMAWAN","KASYA PUTRA","MICHAEL ADRIAN M.","MOHAMAD SARIPUDIN","MUALIF IKHSAN R.",
  "MUFID","MUHAMAD ADITYA G.","MUHAMAD RIZKY A.","MUHAMMAD FATHUROHMAN","MUHAMMAD FIJAR R.",
  "MUHAMMAD IRWANSYAH","MUHAMMAD RIFAL","NABILA SAVINA","NIHA LASNATI","NOVAL AL AYUBI",
  "NURIL FAJRI AL-FARUQ","RAHMAWATI","RIZKYA PRATAMA","ROLISTA SARI","RONI ARGA PRATAMA",
  "SADAR SOHMO SIHOTANG","YUNITA SARIDEVI","ZAHRA DESITA"
];

// state
let state = { transactions: [] }; // transactions: {id, type:'in'|'out', kind:'auto'|'manual', student|null, monthIndex, slot|null, amount, desc, date}
let editMode = false;

// DOM refs
const tabs = document.querySelectorAll(".tab-btn");
const panels = { data: document.getElementById("tab-data"), saldo: document.getElementById("tab-saldo"), rincian: document.getElementById("tab-rincian") };
const modeLabel = document.getElementById("modeLabel");
const btnEditToggle = document.getElementById("btnEditToggle");
const btnLock = document.getElementById("btnLock");
const pwBox = document.getElementById("pwBox");
const pwInput = document.getElementById("pwInput");
const pwOk = document.getElementById("pwOk");
const pwCancel = document.getElementById("pwCancel");

const monthView = document.getElementById("monthView");
const kasTable = document.getElementById("kasTable");
const amtPerPayment = document.getElementById("amtPerPayment");
const thresholdInput = document.getElementById("threshold");
const resetMonthBtn = document.getElementById("resetMonth");
const resetAll = document.getElementById("resetAll");
const exportCSVAll = document.getElementById("exportCSVAll");
const downloadProjectBtn = document.getElementById("downloadProject");

const saldoTotalEl = document.getElementById("saldoTotal");
const totalInEl = document.getElementById("totalIn");
const totalOutEl = document.getElementById("totalOut");
const saldoTableBody = document.querySelector("#saldoTable tbody");

const expDesc = document.getElementById("expDesc");
const expAmount = document.getElementById("expAmount");
const expDate = document.getElementById("expDate");
const addExpenseBtn = document.getElementById("addExpense");
const rincianTableBody = document.querySelector("#rincianTable tbody");
const exportCSVBtn = document.getElementById("exportCSV");

// helpers
const fmt = n => "Rp" + Number(n||0).toLocaleString("id-ID");
const uid = ()=> "id_"+Math.random().toString(36).slice(2,9);

function loadState(){ try{ const raw = localStorage.getItem(STORAGE_KEY); if(raw) state = JSON.parse(raw); }catch(e){ state = { transactions: [] }; } }
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

// init months select
function initMonths(){
  months.forEach((m,i)=>{ const opt=document.createElement("option"); opt.value=i; opt.textContent=m; monthView.appendChild(opt); });
  monthView.value = 0;
}

// build kas table (full months across)
function buildKasTable(){
  kasTable.innerHTML = "";
  const thead = document.createElement("thead");
  const tr1 = document.createElement("tr");
  const thName = document.createElement("th"); thName.rowSpan = 2; thName.textContent = "NO / NAMA SISWA"; tr1.appendChild(thName);
  months.forEach((m,mi)=>{ const th=document.createElement("th"); th.colSpan=paymentsPerMonth; th.className="month"; th.textContent=m; tr1.appendChild(th); });
  thead.appendChild(tr1);

  const tr2 = document.createElement("tr");
  months.forEach(()=>{ for(let w=1; w<=4; w++){ const a=document.createElement("th"); a.textContent=`W${w}a`; const b=document.createElement("th"); b.textContent=`W${w}b`; tr2.appendChild(a); tr2.appendChild(b);} });
  thead.appendChild(tr2);
  kasTable.appendChild(thead);

  const tbody = document.createElement("tbody");
  const selectedMonth = Number(monthView.value);
  const threshold = Number(thresholdInput.value);

  students.forEach((name,si)=>{
    const tr=document.createElement("tr");
    const tdName=document.createElement("td"); tdName.className="name"; tdName.innerHTML=`<strong>${si+1}</strong> ${name}`; tr.appendChild(tdName);

    months.forEach((m,mi)=>{
      for(let slot=0; slot<paymentsPerMonth; slot++){
        const td=document.createElement("td"); td.className="week-cell";
        const wrap=document.createElement("div"); wrap.className="checkbox-center";
        const chk=document.createElement("input"); chk.type="checkbox";
        chk.dataset.student=name; chk.dataset.month=mi; chk.dataset.slot=slot;

        const exists = state.transactions.some(t=> t.kind==='auto' && t.student===name && t.monthIndex===mi && t.slot===slot);
        chk.checked = !!exists;
        chk.disabled = !editMode;
        chk.addEventListener("change", onToggleAuto);
        wrap.appendChild(chk); td.appendChild(wrap); tr.appendChild(td);
      }
    });

    const paidThisMonth = state.transactions.filter(t=> t.kind==='auto' && t.student===name && t.monthIndex===selectedMonth).length;
    if(paidThisMonth < threshold) tr.classList.add("row-low");
    tbody.appendChild(tr);
  });

  kasTable.appendChild(tbody);
}

// toggle checkbox => add/remove auto transaction
function onToggleAuto(e){
  const chk = e.target;
  const student = chk.dataset.student;
  const monthIndex = Number(chk.dataset.month);
  const slot = Number(chk.dataset.slot);
  const amount = Number(amtPerPayment.value) || amtPerPaymentDefault;

  if(chk.checked){
    const tx = { id: uid(), type: "in", kind: "auto", student, monthIndex, slot, amount, desc: `${months[monthIndex]} slot ${slot+1} - setor ${student}`, date: new Date().toISOString() };
    state.transactions.push(tx);
  } else {
    state.transactions = state.transactions.filter(t => !(t.kind==='auto' && t.student===student && t.monthIndex===monthIndex && t.slot===slot));
  }
  saveState();
  renderSaldo();
  buildKasTable();
}

// render saldo & running balance
function renderSaldo(){
  const txs = state.transactions.slice().sort((a,b)=> new Date(a.date) - new Date(b.date));
  let totalIn=0, totalOut=0, running=0;
  saldoTableBody.innerHTML = "";
  txs.forEach((t,i)=>{
    let masuk="", keluar="";
    if(t.type==='in'){ masuk=t.amount; totalIn+=t.amount; running+=t.amount; }
    else { keluar=t.amount; totalOut+=t.amount; running-=t.amount; }
    const tr=document.createElement("tr");
    tr.innerHTML = `<td>${i+1}</td><td>${new Date(t.date).toLocaleString()}</td><td>${escapeHtml(t.desc||'')}</td><td>${masuk?fmt(masuk):''}</td><td>${keluar?fmt(keluar):''}</td><td>${fmt(running)}</td>`;
    saldoTableBody.appendChild(tr);
  });
  totalInEl.textContent = fmt(totalIn);
  totalOutEl.textContent = fmt(totalOut);
  saldoTotalEl.textContent = fmt(totalIn - totalOut);
}

// render rincian pengeluaran
function renderRincian(){
  const rows = state.transactions.filter(t=> t.type==='out' && t.kind==='manual').slice().sort((a,b)=> new Date(b.date) - new Date(a.date));
  rincianTableBody.innerHTML = "";
  rows.forEach((r,i)=>{
    const tr=document.createElement("tr");
    tr.innerHTML = `<td>${i+1}</td><td>${new Date(r.date).toLocaleDateString()}</td><td>${escapeHtml(r.desc)}</td><td>${fmt(r.amount)}</td>`;
    rincianTableBody.appendChild(tr);
  });
}

// add manual expense
addExpenseBtn.addEventListener("click", ()=>{
  if(!editMode){ alert("Butuh mode edit — klik '🔒 Edit Mode' dan masukkan password."); return; }
  const desc = expDesc.value.trim(); const amount = Number(expAmount.value) || 0; const date = expDate.value ? new Date(expDate.value).toISOString() : new Date().toISOString();
  if(!desc || !amount){ alert("Isi keterangan dan jumlah pengeluaran."); return; }
  const tx = { id: uid(), type: "out", kind: "manual", student:null, monthIndex: Number(monthView.value), slot:null, amount, desc, date };
  state.transactions.push(tx);
  expDesc.value=''; expAmount.value=''; expDate.value='';
  saveState(); renderRincian(); renderSaldo(); buildKasTable(); activateTab("rincian");
});

// reset month
resetMonthBtn.addEventListener("click", ()=>{
  const mi = Number(monthView.value);
  if(!confirm(`Hapus semua transaksi pada bulan ${months[mi]}? (termasuk setor & pengeluaran bulan itu)`)) return;
  state.transactions = state.transactions.filter(t => t.monthIndex !== mi);
  saveState(); buildKasTable(); renderRincian(); renderSaldo();
});

// reset all
resetAll.addEventListener("click", ()=>{
  if(!confirm("Reset semua data? (akan menghapus semua transaksi dan centang)")) return;
  state = { transactions: [] }; saveState(); buildKasTable(); renderRincian(); renderSaldo();
});

// export csv
function exportCSV(list){
  const rows = ["type,date,desc,student,month,slot,amount"];
  list.forEach(t=> rows.push(`${t.type},${t.date},"${(t.desc||'').replace(/\"/g,'""')}",${t.student?`\"${t.student}\"`:''},${t.monthIndex!=null?months[t.monthIndex]:''},${t.slot!=null?t.slot:''},${t.amount}`));
  const blob = new Blob([rows.join("\n")], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = "transactions_kas.csv"; a.click();
}
exportCSVBtn.addEventListener("click", ()=> exportCSV(state.transactions.filter(t=> t.type==='out' && t.kind==='manual')));
exportCSVAll.addEventListener("click", ()=> exportCSV(state.transactions));

// download project - attempts to fetch local files and download; if not available, downloads placeholders
downloadProjectBtn.addEventListener("click", ()=>{
  downloadFile("index.html", generateIndexHtml());
  fetchInline("style.css").then(css => downloadFile("style.css", css));
  fetchInline("script.js").then(js => downloadFile("script.js", js));
});
function downloadFile(name, content){ const blob=new Blob([content],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); }
function fetchInline(path){ return fetch(path).then(r=> r.ok? r.text(): Promise.resolve('/* not available */')).catch(_=> Promise.resolve('/* not available */')); }
function generateIndexHtml(){
  // minimal safe index content so download works even without server files
  return `<!doctype html><html><head><meta charset="utf-8"/><title>index</title></head><body>Index placeholder</body></html>`;
}

// password box flow
btnEditToggle.addEventListener("click", ()=>{ pwBox.classList.toggle("hide"); if(!pwBox.classList.contains("hide")) pwInput.focus(); });
pwCancel.addEventListener("click", ()=>{ pwBox.classList.add("hide"); pwInput.value=''; });

pwOk.addEventListener("click", ()=>{ const v = pwInput.value.trim(); if(v===PASSWORD){ pwBox.classList.add("hide"); pwInput.value=''; enterEditMode(); alert("✅ Mode Edit aktif — sekarang bisa centang & tambah pengeluaran."); } else { alert("❌ Password salah"); } });

// lock (kunci lagi)
btnLock.addEventListener("click", ()=> exitEditMode());

// ...existing code...

function enterEditMode(){
  editMode = true; modeLabel.textContent = "Edit (Admin)";
  btnEditToggle.classList.add("hide"); btnLock.classList.remove("hide");
  document.querySelectorAll("#kasTable input[type=checkbox]").forEach(cb=> cb.disabled = false);
  amtPerPayment.disabled = false; // Aktifkan input harga
  thresholdInput.disabled = false; // Aktifkan input threshold
  resetMonthBtn.disabled = false; // Aktifkan tombol reset bulan
  resetAll.disabled = false; // Aktifkan tombol reset semua
}

function exitEditMode(){
  editMode = false; modeLabel.textContent = "Lihat saja";
  btnEditToggle.classList.remove("hide"); btnLock.classList.add("hide");
  document.querySelectorAll("#kasTable input[type=checkbox]").forEach(cb=> cb.disabled = true);
  amtPerPayment.disabled = true; // Kunci input harga
  thresholdInput.disabled = true; // Kunci input threshold
  resetMonthBtn.disabled = true; // Kunci tombol reset bulan
  resetAll.disabled = true; // Kunci tombol reset semua
}

// ...existing code...

// BOOT
function boot(){
  loadState();
  initMonths();
  amtPerPaymentDefault = Number(amtPerPayment.value) || 2000;
  buildKasTable();
  renderRincian();
  renderSaldo();
  exitEditMode();
  expDate.value = new Date().toISOString().slice(0,10);
  monthView.addEventListener("change", ()=> { buildKasTable(); });
  thresholdInput.addEventListener("change", ()=> { buildKasTable(); });
  // Kunci input & tombol di awal
  amtPerPayment.disabled = true;
  thresholdInput.disabled = true;
  resetMonthBtn.disabled = true;
  resetAll.disabled = true;
}
boot();
// ...existing code...

// tabs
tabs.forEach(b=> b.addEventListener("click", ()=> { tabs.forEach(x=>x.classList.remove("active")); b.classList.add("active"); showPanel(b.dataset.tab); }));
function showPanel(name){
  Object.keys(panels).forEach(k=> panels[k].classList.toggle("hide", k!==name));
  if(name==="saldo") renderSaldo();
  if(name==="rincian") renderRincian();
}
function activateTab(name){ tabs.forEach(b=> b.classList.toggle("active", b.dataset.tab===name)); showPanel(name); }

// util
function escapeHtml(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
