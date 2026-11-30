/* ============================================================
   STATE & DEFAULTS
   ============================================================ */

let trips = JSON.parse(localStorage.getItem("trips")) || [];

let lists = JSON.parse(localStorage.getItem("lists")) || {
  transporter: ["Andal Logistics", "EFC Logistics", "Radha Krishna", "Cracker"],
  truckNumber: ["1982", "8218"],
  loadingPoint: ["Sanikpur", "RP Shaw", "Fe Grade"],
  unloadingPoint: ["Chiliyama", "Sinni", "Bokaro"]
};

let sortState = { key: "loadingDate", dir: "desc" };
let freightChart = null;
let activeChallanTripIndex = null;

/* ============================================================
   DOM REFS
   ============================================================ */

const tripForm = document.getElementById("tripForm");
const tripTableBody = document.querySelector("#tripTable tbody");

const weightLoaded = document.getElementById("weightLoaded");
const weightDelivered = document.getElementById("weightDelivered");
const ratePerTon = document.getElementById("ratePerTon");
const freightAmountField = document.getElementById("freightAmount");
const shortageRate = document.getElementById("shortageRate");
const shortageField = document.getElementById("shortage");
const shortageAmountField = document.getElementById("shortageAmount");
const editIndexField = document.getElementById("editIndex");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formHeading = document.getElementById("formHeading");

/* ============================================================
   SELECT LIST MANAGEMENT
   ============================================================ */

function saveLists(){
  localStorage.setItem("lists", JSON.stringify(lists));
}

function populateSelect(id, key){
  let select = document.getElementById(id);
  if(!select) return;
  let current = select.value;
  select.innerHTML = "";
  lists[key].forEach(val => {
    let opt = document.createElement("option");
    opt.value = val;
    opt.textContent = val;
    select.appendChild(opt);
  });
  if(current && lists[key].includes(current)) select.value = current;
}

function populateMonthFilter(){
  let monthFilter = document.getElementById("monthFilter");
  if(!monthFilter) return;

  let currentSelection = monthFilter.value;
  let monthsSet = new Set();

  trips.forEach(t => {
    if(t.loadingDate && t.loadingDate.length >= 7){
      monthsSet.add(t.loadingDate.substring(0, 7));
    }
  });

  const currentYear = new Date().getFullYear();
  [currentYear, currentYear - 1].forEach(yr => {
    for (let m = 1; m <= 12; m++) {
      let mm = m < 10 ? '0' + m : '' + m;
      monthsSet.add(`${yr}-${mm}`);
    }
  });

  let sortedMonths = Array.from(monthsSet).sort().reverse();

  monthFilter.innerHTML = '<option value="all">All Months</option>';
  
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  sortedMonths.forEach(m => {
    let parts = m.split("-");
    let yr = parts[0];
    let monthIndex = parseInt(parts[1], 10) - 1;
    let label = `${monthNames[monthIndex]} ${yr}`;

    let opt = document.createElement("option");
    opt.value = m;
    opt.textContent = label;
    monthFilter.appendChild(opt);
  });

  if(sortedMonths.includes(currentSelection)){
    monthFilter.value = currentSelection;
  } else {
    monthFilter.value = "all";
  }
}

function populateAllSelects(){
  populateSelect("transporter", "transporter");
  populateSelect("truckNumber", "truckNumber");
  populateSelect("loadingPoint", "loadingPoint");
  populateSelect("unloadingPoint", "unloadingPoint");
  populateMonthFilter();
}

function addOption(id){
  let key = id;
  let label = {
    transporter: "transporter name",
    truckNumber: "vehicle number",
    loadingPoint: "loading point",
    unloadingPoint: "unloading point"
  }[key];

  let value = prompt(`Add new ${label}:`);
  if(!value) return;
  value = value.trim();
  if(!value) return;

  if(!lists[key].includes(value)){
    lists[key].push(value);
    saveLists();
  }
  populateSelect(id, key);
  document.getElementById(id).value = value;
  showToast(`Added "${value}"`);
}

/* ============================================================
   LIVE CALCULATIONS
   ============================================================ */

function calculateShortage(){
  let loaded = parseFloat(weightLoaded.value) || 0;
  let delivered = parseFloat(weightDelivered.value) || 0;
  let rate = parseFloat(shortageRate.value) || 0;

  let shortage = loaded - delivered;
  if(shortage < 0) shortage = 0;

  let shortageAmount = shortage * rate;

  shortageField.value = shortage.toFixed(2);
  shortageAmountField.value = shortageAmount.toFixed(2);
}

function calculateFreight(){
  let delivered = parseFloat(weightDelivered.value) || 0;
  let rate = parseFloat(ratePerTon.value) || 0;
  // If weight is in KG, divide by 1000 for tonnage freight
  let freight = (delivered >= 1000 ? (delivered / 1000) : delivered) * rate;
  freightAmountField.value = freight.toFixed(2);
}

weightLoaded.addEventListener("input", calculateShortage);
weightDelivered.addEventListener("input", calculateShortage);
shortageRate.addEventListener("input", calculateShortage);
weightDelivered.addEventListener("input", calculateFreight);
ratePerTon.addEventListener("input", calculateFreight);

/* ============================================================
   ADD / UPDATE TRIP
   ============================================================ */

tripForm.addEventListener("submit", function(e){
  e.preventDefault();

  let trip = {
    loadingDate: document.getElementById("loadingDate").value,
    unloadingDate: document.getElementById("unloadingDate").value,
    transporter: document.getElementById("transporter").value,
    truck: document.getElementById("truckNumber").value,
    loading: document.getElementById("loadingPoint").value,
    unloading: document.getElementById("unloadingPoint").value,

    loaded: parseFloat(weightLoaded.value) || 0,
    delivered: parseFloat(weightDelivered.value) || 0,

    ratePerTon: parseFloat(ratePerTon.value) || 0,
    freight: parseFloat(freightAmountField.value) || 0,

    shortage: parseFloat(shortageField.value) || 0,
    shortageRate: parseFloat(shortageRate.value) || 0,
    shortageAmount: parseFloat(shortageAmountField.value) || 0,

    diesel: parseFloat(document.getElementById("diesel").value) || 0,
    driver: parseFloat(document.getElementById("driver").value) || 0,
    tollExpense: parseFloat(document.getElementById("tollExpense").value) || 0,
    miscExpense: parseFloat(document.getElementById("miscExpense").value) || 0,
    miscRemark: document.getElementById("miscRemark").value.trim(),
    tds: parseFloat(document.getElementById("tds").value) || 0,
    officeExpense: parseFloat(document.getElementById("officeExpense").value) || 0,

    payment: false
  };

  trip.totalExpense = trip.diesel + trip.driver + trip.tollExpense + trip.miscExpense + trip.shortageAmount + trip.tds + trip.officeExpense;
  trip.profit = trip.freight - trip.totalExpense;

  let editIndex = editIndexField.value;

  if(editIndex !== ""){
    trip.payment = trips[editIndex].payment;
    trips[editIndex] = trip;
    showToast("Trip updated");
  } else {
    trips.push(trip);
    showToast("Trip added");
  }

  localStorage.setItem("trips", JSON.stringify(trips));

  populateMonthFilter();
  resetForm();
  renderAll();
  showSection("tripData");
});

function resetForm(){
  tripForm.reset();
  shortageField.value = "";
  shortageAmountField.value = "";
  freightAmountField.value = "";
  editIndexField.value = "";
  submitBtn.textContent = "Add Trip";
  cancelEditBtn.style.display = "none";
  formHeading.textContent = "New Trip Entry";
  populateAllSelects();
}

function editTrip(index){
  let t = trips[index];

  document.getElementById("loadingDate").value = t.loadingDate || "";
  document.getElementById("unloadingDate").value = t.unloadingDate || "";
  document.getElementById("transporter").value = t.transporter || "";
  document.getElementById("truckNumber").value = t.truck || "";
  document.getElementById("loadingPoint").value = t.loading || "";
  document.getElementById("unloadingPoint").value = t.unloading || "";

  weightLoaded.value = t.loaded || "";
  weightDelivered.value = t.delivered || "";
  ratePerTon.value = t.ratePerTon || "";
  shortageRate.value = t.shortageRate || "";
  document.getElementById("diesel").value = t.diesel || 0;
  document.getElementById("driver").value = t.driver || 0;
  document.getElementById("tollExpense").value = t.tollExpense || 0;
  document.getElementById("miscExpense").value = t.miscExpense || 0;
  document.getElementById("miscRemark").value = t.miscRemark || "";
  document.getElementById("tds").value = t.tds || 0;
  document.getElementById("officeExpense").value = t.officeExpense || 0;

  calculateShortage();
  calculateFreight();

  editIndexField.value = index;
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.style.display = "inline-block";
  formHeading.textContent = `Editing Trip — ${t.truck}`;

  showSection("addTrip");
}

function cancelEdit(){
  resetForm();
  showSection("tripData");
}

function deleteTrip(index){
  if(!confirm("Delete this trip record? This cannot be undone.")) return;
  trips.splice(index, 1);
  localStorage.setItem("trips", JSON.stringify(trips));
  populateMonthFilter();
  renderAll();
  showToast("Trip deleted");
}

function togglePayment(index){
  trips[index].payment = !trips[index].payment;
  localStorage.setItem("trips", JSON.stringify(trips));
  renderAll();
  if(activeChallanTripIndex === index) {
    openTripChallan(index);
  }
}

/* ============================================================
   CHALLAN GENERATOR & PRINT
   ============================================================ */

function openTripChallan(index){
  let t = trips[index];
  if(!t) return;
  activeChallanTripIndex = index;

  let totalExpense = (t.diesel || 0) + (t.driver || 0) + (t.tollExpense || 0) + (t.miscExpense || 0) + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0);
  let netProfit = (t.freight || 0) - totalExpense;
  let marginPct = (t.freight && t.freight > 0) ? ((netProfit / t.freight) * 100).toFixed(1) : "0.0";
  let shortageKg = Math.max(0, (t.loaded || 0) - (t.delivered || 0));

  let html = `
    <div class="challan-header">
      <div class="challan-brand">
        <div class="challan-logo">SGR</div>
        <div>
          <h2 class="challan-name">SINGH GROUP ROADLINES (SGR)</h2>
          <p class="challan-sub">FLEET LEDGER & LOGISTICS SOLUTIONS • ALL INDIA TRANSPORT SERVICES</p>
        </div>
      </div>
      <div class="challan-badge">
        <div class="c-title">TRIP CHALLAN / SETTLEMENT</div>
        <div class="c-id mono">#SGR-${1000 + Number(index)}</div>
        <div class="c-date mono">${t.loadingDate || "—"}</div>
      </div>
    </div>

    <div class="challan-grid-2">
      <div class="challan-card">
        <div class="c-box-title">TRIP & CONSIGNMENT DETAILS</div>
        <table class="c-info-table">
          <tr><th>Transporter / Client:</th><td><strong>${t.transporter || "—"}</strong></td></tr>
          <tr><th>Vehicle Number:</th><td><span class="plate">${t.truck || "—"}</span></td></tr>
          <tr><th>Route:</th><td><strong>${t.loading || "—"} ➔ ${t.unloading || "—"}</strong></td></tr>
          <tr><th>Loading Date:</th><td>${t.loadingDate || "—"}</td></tr>
          <tr><th>Unloading Date:</th><td>${t.unloadingDate || "—"}</td></tr>
        </table>
      </div>

      <div class="challan-card">
        <div class="c-box-title">WEIGHT & FREIGHT AUDIT</div>
        <table class="c-info-table">
          <tr><th>Weight Loaded:</th><td class="mono">${t.loaded} KG</td></tr>
          <tr><th>Weight Delivered:</th><td class="mono">${t.delivered} KG</td></tr>
          <tr><th>Shortage:</th><td class="mono ${shortageKg > 0 ? 'text-rust' : ''}">${shortageKg} KG</td></tr>
          <tr><th>Freight Rate:</th><td class="mono">₹${t.ratePerTon || 0} / Ton</td></tr>
          <tr class="highlight-row"><th>Total Freight Billing:</th><td class="mono text-amber">₹${(t.freight || 0).toLocaleString("en-IN")}</td></tr>
        </table>
      </div>
    </div>

    <div class="c-section-title">TRIP OPERATING EXPENSES & CHARGES</div>
    
    <table class="challan-exp-table">
      <thead>
        <tr>
          <th>Expense Head</th>
          <th>Particulars / Remarks</th>
          <th style="text-align:right;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Diesel / Fuel Expense</strong></td>
          <td>Pump Slip / Direct Tanker</td>
          <td class="mono" style="text-align:right;">₹${(t.diesel || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>Driver Allowance & Expense</strong></td>
          <td>Trip Batta & Daily Wages</td>
          <td class="mono" style="text-align:right;">₹${(t.driver || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>Toll Tax / FASTag</strong></td>
          <td>
            <span class="no-print">
              <input type="number" id="inlineToll" class="inline-calc-input" value="${t.tollExpense || 0}" oninput="updateChallanLive(${index})">
            </span>
            <span class="print-only mono">₹${(t.tollExpense || 0).toLocaleString("en-IN")}</span>
          </td>
          <td class="mono" style="text-align:right;" id="cTollVal">₹${(t.tollExpense || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>Miscellaneous / Other</strong></td>
          <td>
            <span class="no-print">
              <input type="text" id="inlineMiscRemark" class="inline-calc-input" placeholder="Remark" value="${t.miscRemark || ''}" onchange="updateChallanLive(${index})" style="width:130px; margin-right:6px;">
              ₹<input type="number" id="inlineMisc" class="inline-calc-input" value="${t.miscExpense || 0}" oninput="updateChallanLive(${index})">
            </span>
            <span class="print-only">${t.miscRemark || "Miscellaneous"}</span>
          </td>
          <td class="mono" style="text-align:right;" id="cMiscVal">₹${(t.miscExpense || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>Shortage Penalty</strong></td>
          <td>${shortageKg} KG @ ₹${t.shortageRate || 0}/Kg</td>
          <td class="mono" style="text-align:right;">₹${(t.shortageAmount || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>TDS Deduction</strong></td>
          <td>Statutory TDS</td>
          <td class="mono" style="text-align:right;">₹${(t.tds || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td><strong>Office & Handling Expense</strong></td>
          <td>Stationery & Admin Overhead</td>
          <td class="mono" style="text-align:right;">₹${(t.officeExpense || 0).toLocaleString("en-IN")}</td>
        </tr>
        <tr class="c-total-row">
          <td colspan="2"><strong>TOTAL TRIP OPERATING EXPENSES</strong></td>
          <td class="mono" style="text-align:right;" id="cTotalExp">₹${totalExpense.toLocaleString("en-IN")}</td>
        </tr>
      </tbody>
    </table>

    <div class="challan-summary-grid">
      <div class="c-summary-box">
        <div class="c-sm-title">TOTAL FREIGHT</div>
        <div class="c-sm-val text-amber mono">₹${(t.freight || 0).toLocaleString("en-IN")}</div>
      </div>
      <div class="c-summary-box">
        <div class="c-sm-title">TOTAL EXPENSES</div>
        <div class="c-sm-val mono" id="cBoxExp">₹${totalExpense.toLocaleString("en-IN")}</div>
      </div>
      <div class="c-summary-box ${netProfit >= 0 ? 'box-teal' : 'box-rust'}">
        <div class="c-sm-title">NET TRIP PROFIT (${marginPct}%)</div>
        <div class="c-sm-val mono" id="cBoxProfit">₹${netProfit.toLocaleString("en-IN")}</div>
      </div>
      <div class="c-summary-box">
        <div class="c-sm-title">PAYMENT STATUS</div>
        <div class="c-sm-val">
          <span class="status-pill ${t.payment ? 'received' : 'due'}">${t.payment ? 'RECEIVED' : 'DUE / PENDING'}</span>
        </div>
      </div>
    </div>

    <div class="challan-signatures">
      <div class="c-sign">
        <div class="sign-line"></div>
        <div>Driver's Signature</div>
      </div>
      <div class="c-sign">
        <div class="sign-line"></div>
        <div>Weighbridge Incharge</div>
      </div>
      <div class="c-sign">
        <div class="sign-line"></div>
        <div>Authorized Signatory (SGR)</div>
      </div>
    </div>

    <div class="challan-foot">
      Singh Group Roadlines (SGR) • Computer Generated Trip Expense Ledger • Printed on ${new Date().toLocaleDateString("en-IN")}
    </div>
  `;

  document.getElementById("challanPrintContent").innerHTML = html;
  document.getElementById("challanModal").classList.add("active");
}

function updateChallanLive(index){
  let t = trips[index];
  if(!t) return;

  let newToll = parseFloat(document.getElementById("inlineToll").value) || 0;
  let newMisc = parseFloat(document.getElementById("inlineMisc").value) || 0;
  let newRemark = document.getElementById("inlineMiscRemark").value.trim();

  t.tollExpense = newToll;
  t.miscExpense = newMisc;
  t.miscRemark = newRemark;

  t.totalExpense = (t.diesel || 0) + (t.driver || 0) + t.tollExpense + t.miscExpense + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0);
  t.profit = (t.freight || 0) - t.totalExpense;

  localStorage.setItem("trips", JSON.stringify(trips));

  document.getElementById("cTollVal").textContent = "₹" + newToll.toLocaleString("en-IN");
  document.getElementById("cMiscVal").textContent = "₹" + newMisc.toLocaleString("en-IN");
  document.getElementById("cTotalExp").textContent = "₹" + t.totalExpense.toLocaleString("en-IN");
  document.getElementById("cBoxExp").textContent = "₹" + t.totalExpense.toLocaleString("en-IN");
  
  let profitEl = document.getElementById("cBoxProfit");
  profitEl.textContent = "₹" + t.profit.toLocaleString("en-IN");
  profitEl.style.color = t.profit >= 0 ? "var(--teal)" : "var(--rust)";

  renderAll();
}

function closeChallan(){
  document.getElementById("challanModal").classList.remove("active");
  activeChallanTripIndex = null;
}

/* ============================================================
   FILTER / SORT HELPERS
   ============================================================ */

function getFilteredTrips(){
  let search = (document.getElementById("searchInput")?.value || "").toLowerCase().trim();
  let status = document.getElementById("statusFilter")?.value || "all";
  let month = document.getElementById("monthFilter")?.value || "all";

  return trips
    .map((t, i) => {
      let freight = t.freight || 0;
      let totalExpense = t.totalExpense || ( (t.diesel || 0) + (t.driver || 0) + (t.tollExpense || 0) + (t.miscExpense || 0) + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0) );
      let profit = freight - totalExpense;
      return { ...t, _index: i, freight, totalExpense, profit };
    })
    .filter(t => {
      if(status === "received" && !t.payment) return false;
      if(status === "due" && t.payment) return false;
      if(month !== "all" && (!t.loadingDate || !t.loadingDate.startsWith(month))) return false;
      if(search){
        let haystack = `${t.transporter} ${t.truck} ${t.loading} ${t.unloading} ${t.miscRemark || ''}`.toLowerCase();
        if(!haystack.includes(search)) return false;
      }
      return true;
    });
}

function sortTrips(list){
  let { key, dir } = sortState;
  return list.slice().sort((a, b) => {
    let av = a[key], bv = b[key];
    if(typeof av === "string"){
      av = av.toLowerCase(); bv = (bv || "").toLowerCase();
      return dir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    av = av || 0; bv = bv || 0;
    return dir === "asc" ? av - bv : bv - av;
  });
}

document.querySelectorAll("#tripTable thead th[data-key]").forEach(th => {
  th.addEventListener("click", () => {
    let key = th.dataset.key;
    if(sortState.key === key){
      sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
    } else {
      sortState.key = key;
      sortState.dir = "asc";
    }
    renderTable();
  });
});

function updateSortArrows(){
  document.querySelectorAll("#tripTable thead th[data-key]").forEach(th => {
    let arrow = th.querySelector(".sort-arrow");
    if(th.dataset.key === sortState.key){
      arrow.textContent = sortState.dir === "asc" ? "▲" : "▼";
    } else {
      arrow.textContent = "";
    }
  });
}

/* ============================================================
   RENDER: MAIN TRIP TABLE & TOP SUMMARY BANNER
   ============================================================ */

function renderTable(){
  let filtered = sortTrips(getFilteredTrips());
  tripTableBody.innerHTML = "";

  let totalFilteredTrips = filtered.length;
  let totalFilteredFreight = filtered.reduce((s, t) => s + (t.freight || 0), 0);
  let totalFilteredExpense = filtered.reduce((s, t) => s + (t.totalExpense || 0), 0);
  let totalFilteredProfit = totalFilteredFreight - totalFilteredExpense;

  document.getElementById("tripDataCount").textContent = totalFilteredTrips;
  document.getElementById("tripDataFreight").textContent = "₹" + totalFilteredFreight.toLocaleString("en-IN");
  document.getElementById("tripDataExpense").textContent = "₹" + totalFilteredExpense.toLocaleString("en-IN");
  
  let profitBannerEl = document.getElementById("tripDataProfit");
  profitBannerEl.textContent = "₹" + totalFilteredProfit.toLocaleString("en-IN");
  profitBannerEl.style.color = totalFilteredProfit >= 0 ? "var(--teal)" : "var(--rust)";

  if(filtered.length === 0){
    tripTableBody.innerHTML = `<tr><td colspan="21">
      <div class="empty-state">
        <div class="glyph">🗂️</div>
        <div class="title">No matching trips</div>
        <div class="hint">Try clearing the search or filter above.</div>
      </div>
    </td></tr>`;
  } else {
    filtered.forEach(trip => {
      let row = `<tr>
        <td>${trip.loadingDate || "—"}</td>
        <td>${trip.unloadingDate || "—"}</td>
        <td class="text-cell">${trip.transporter}</td>
        <td class="text-cell"><strong>${trip.truck}</strong></td>
        <td class="text-cell">${trip.loading}</td>
        <td class="text-cell">${trip.unloading}</td>
        <td>${trip.loaded}</td>
        <td>${trip.delivered}</td>
        <td>${trip.shortage}</td>
        <td>₹${(trip.freight || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.shortageAmount || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.diesel || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.driver || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.tollExpense || 0).toLocaleString("en-IN")}</td>
        <td title="${trip.miscRemark || ''}">₹${(trip.miscExpense || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.tds || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.officeExpense || 0).toLocaleString("en-IN")}</td>
        <td>₹${(trip.totalExpense || 0).toLocaleString("en-IN")}</td>
        <td style="color:${trip.profit >= 0 ? 'var(--teal)' : 'var(--rust)'}; font-weight:700;">
          ₹${(trip.profit || 0).toLocaleString("en-IN")}
        </td>
        <td>
          <span class="status-pill ${trip.payment ? "received" : "due"}"
                style="cursor:pointer"
                onclick="togglePayment(${trip._index})"
                title="Click to toggle status">
            ${trip.payment ? "Received" : "Due"}
          </span>
        </td>
        <td>
          <div class="row-actions">
            <button class="icon-btn challan-btn" onclick="openTripChallan(${trip._index})" title="View / Print Challan">
              📄
            </button>
            <button class="icon-btn" onclick="editTrip(${trip._index})" title="Edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="icon-btn" onclick="deleteTrip(${trip._index})" title="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            </button>
          </div>
        </td>
      </tr>`;
      tripTableBody.innerHTML += row;
    });
  }

  updateSortArrows();
  renderReceivedTable();
  renderDueTable();
}

/* ============================================================
   RENDER: RECEIVED / DUE
   ============================================================ */

function renderReceivedTable(){
  let table = document.querySelector("#receivedTable tbody");
  let rows = trips.map((t, i) => ({ ...t, _index: i })).filter(t => t.payment);
  table.innerHTML = rows.length ? "" : `<tr><td colspan="5"><div class="empty-state"><div class="glyph">✅</div><div class="title">Nothing received yet</div></div></td></tr>`;
  rows.forEach(trip => {
    table.innerHTML += `<tr>
      <td class="text-cell"><strong>${trip.truck}</strong></td>
      <td class="text-cell">${trip.transporter}</td>
      <td class="text-cell">${trip.loading} → ${trip.unloading}</td>
      <td>₹${(trip.freight || 0).toLocaleString("en-IN")}</td>
      <td>
        <button class="btn btn-ghost btn-sm" onclick="openTripChallan(${trip._index})">📄 Challan</button>
      </td>
    </tr>`;
  });
}

function renderDueTable(){
  let table = document.querySelector("#dueTable tbody");
  let rows = trips.map((t, i) => ({ ...t, _index: i })).filter(t => !t.payment);
  table.innerHTML = rows.length ? "" : `<tr><td colspan="5"><div class="empty-state"><div class="glyph">🎉</div><div class="title">Nothing due</div></div></td></tr>`;
  rows.forEach(trip => {
    table.innerHTML += `<tr>
      <td class="text-cell"><strong>${trip.truck}</strong></td>
      <td class="text-cell">${trip.transporter}</td>
      <td class="text-cell">${trip.loading} → ${trip.unloading}</td>
      <td>₹${(trip.freight || 0).toLocaleString("en-IN")}</td>
      <td>
        <button class="btn btn-ghost btn-sm" onclick="openTripChallan(${trip._index})">📄 Challan</button>
      </td>
    </tr>`;
  });
}

/* ============================================================
   RENDER: DASHBOARD & MONTHLY PROFIT
   ============================================================ */

function renderDashboard(){
  let totalTrips = trips.length;
  let totalFreight = trips.reduce((s, t) => s + (t.freight || 0), 0);
  let totalReceived = trips.filter(t => t.payment).reduce((s, t) => s + (t.freight || 0), 0);
  let totalDue = trips.filter(t => !t.payment).reduce((s, t) => s + (t.freight || 0), 0);
  let totalExpense = trips.reduce((s, t) => s + (t.totalExpense || ( (t.diesel || 0) + (t.driver || 0) + (t.tollExpense || 0) + (t.miscExpense || 0) + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0) )), 0);
  let totalProfit = totalFreight - totalExpense;

  document.getElementById("statTrips").textContent = totalTrips;
  document.getElementById("statFreight").textContent = "₹" + totalFreight.toLocaleString("en-IN");
  document.getElementById("statProfit").textContent = "₹" + totalProfit.toLocaleString("en-IN");
  document.getElementById("statReceived").textContent = "₹" + totalReceived.toLocaleString("en-IN");
  document.getElementById("statDue").textContent = "₹" + totalDue.toLocaleString("en-IN");
  document.getElementById("statExpense").textContent = "₹" + totalExpense.toLocaleString("en-IN");

  renderMonthlyProfit();
  renderRecentTable();
  renderChart();
}

function renderMonthlyProfit(){
  let monthlyData = {};

  trips.forEach(t => {
    if(!t.loadingDate) return;
    let monthKey = t.loadingDate.substring(0, 7);
    if(!monthlyData[monthKey]){
      monthlyData[monthKey] = { count: 0, freight: 0, expense: 0 };
    }
    let totalExpense = t.totalExpense || ( (t.diesel || 0) + (t.driver || 0) + (t.tollExpense || 0) + (t.miscExpense || 0) + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0) );
    monthlyData[monthKey].count += 1;
    monthlyData[monthKey].freight += (t.freight || 0);
    monthlyData[monthKey].expense += totalExpense;
  });

  let sortedMonths = Object.keys(monthlyData).sort().reverse();
  let tbody = document.querySelector("#monthlyProfitTable tbody");
  tbody.innerHTML = "";

  if(sortedMonths.length === 0){
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="glyph">📊</div><div class="title">No monthly data available</div></div></td></tr>`;
    return;
  }

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  sortedMonths.forEach(m => {
    let d = monthlyData[m];
    let netProfit = d.freight - d.expense;
    let parts = m.split("-");
    let yr = parts[0];
    let monthIndex = parseInt(parts[1], 10) - 1;
    let monthLabel = `${monthNames[monthIndex]} ${yr}`;

    tbody.innerHTML += `<tr>
      <td class="text-cell"><strong>${monthLabel}</strong></td>
      <td>${d.count}</td>
      <td>₹${d.freight.toLocaleString("en-IN")}</td>
      <td>₹${d.expense.toLocaleString("en-IN")}</td>
      <td style="color: ${netProfit >= 0 ? 'var(--teal)' : 'var(--rust)'}; font-weight:700;">₹${netProfit.toLocaleString("en-IN")}</td>
    </tr>`;
  });
}

function renderRecentTable(){
  let table = document.querySelector("#recentTable tbody");
  let recent = trips.map((t, i) => ({ ...t, _index: i })).slice(-5).reverse();
  table.innerHTML = recent.length ? "" : `<tr><td colspan="7"><div class="empty-state"><div class="glyph">🚚</div><div class="title">No trips logged yet</div><div class="hint">Add your first trip to see it here.</div></div></td></tr>`;
  recent.forEach(trip => {
    let totalExpense = trip.totalExpense || ( (trip.diesel || 0) + (trip.driver || 0) + (trip.tollExpense || 0) + (trip.miscExpense || 0) + (trip.shortageAmount || 0) + (trip.tds || 0) + (trip.officeExpense || 0) );
    table.innerHTML += `<tr>
      <td>${trip.loadingDate || "—"}</td>
      <td class="text-cell"><strong>${trip.truck}</strong></td>
      <td class="text-cell">${trip.loading} → ${trip.unloading}</td>
      <td>₹${(trip.freight || 0).toLocaleString("en-IN")}</td>
      <td>₹${totalExpense.toLocaleString("en-IN")}</td>
      <td><span class="status-pill ${trip.payment ? "received" : "due"}">${trip.payment ? "Received" : "Due"}</span></td>
      <td><button class="icon-btn challan-btn" onclick="openTripChallan(${trip._index})">📄</button></td>
    </tr>`;
  });
}

function renderChart(){
  let ctx = document.getElementById("freightChart");
  if(!ctx) return;

  let groupedFreight = {};
  let groupedProfit = {};

  trips.forEach(t => {
    if(!t.loadingDate) return;
    let totalExpense = t.totalExpense || ( (t.diesel || 0) + (t.driver || 0) + (t.tollExpense || 0) + (t.miscExpense || 0) + (t.shortageAmount || 0) + (t.tds || 0) + (t.officeExpense || 0) );
    groupedFreight[t.loadingDate] = (groupedFreight[t.loadingDate] || 0) + (t.freight || 0);
    groupedProfit[t.loadingDate] = (groupedProfit[t.loadingDate] || 0) + ((t.freight || 0) - totalExpense);
  });

  let dates = Object.keys(groupedFreight).sort();
  let freightValues = dates.map(d => groupedFreight[d]);
  let profitValues = dates.map(d => groupedProfit[d]);

  if(freightChart) freightChart.destroy();
  if(dates.length === 0) return;

  freightChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: dates,
      datasets: [
        {
          label: "Freight (₹)",
          data: freightValues,
          borderColor: "#f2a63c",
          backgroundColor: "rgba(242,166,60,0.1)",
          borderWidth: 2,
          tension: 0.3,
          fill: true
        },
        {
          label: "Net Profit (₹)",
          data: profitValues,
          borderColor: "#2b7a6f",
          backgroundColor: "rgba(43,122,111,0.1)",
          borderWidth: 2,
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: "JetBrains Mono", size: 10 } } },
        y: { grid: { color: "#e8ebe8" }, ticks: { font: { family: "JetBrains Mono", size: 10 } } }
      }
    }
  });
}

/* ============================================================
   NAVIGATION
   ============================================================ */

const sectionTitles = {
  dashboard: "Dashboard",
  addTrip: "Add Trip",
  tripData: "Trip Data",
  received: "Received Payments",
  due: "Due Payments"
};

function showSection(section){
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.getElementById(section).classList.add("active");

  document.querySelectorAll(".navlist button").forEach(b => b.classList.remove("active"));
  let navBtn = document.querySelector(`.navlist button[data-section="${section}"]`);
  if(navBtn) navBtn.classList.add("active");

  document.getElementById("pageTitle").textContent = sectionTitles[section] || section;

  if(section === "addTrip" && editIndexField.value === ""){
    formHeading.textContent = "New Trip Entry";
  }
  if(section === "dashboard") renderDashboard();
  if(section === "tripData") {
    populateMonthFilter();
    renderTable();
  }
}

/* ============================================================
   EXCEL EXPORT
   ============================================================ */

function downloadExcel(){
  let exportData = getFilteredTrips();

  if(exportData.length === 0){
    showToast("No data to export");
    return;
  }

  let rows = exportData.map(t => ({
    "Loading Date": t.loadingDate,
    "Unloading Date": t.unloadingDate,
    "Transporter": t.transporter,
    "Vehicle": t.truck,
    "Loading Point": t.loading,
    "Unloading Point": t.unloading,
    "Weight Loaded (kg)": t.loaded,
    "Weight Delivered (kg)": t.delivered,
    "Shortage (kg)": t.shortage,
    "Rate/Ton (₹)": t.ratePerTon,
    "Freight (₹)": t.freight,
    "Shortage Amount (₹)": t.shortageAmount,
    "Diesel (₹)": t.diesel,
    "Driver (₹)": t.driver,
    "Toll Expense (₹)": t.tollExpense || 0,
    "Misc Expense (₹)": t.miscExpense || 0,
    "Misc Remark": t.miscRemark || "",
    "TDS (₹)": t.tds || 0,
    "Office Exp (₹)": t.officeExpense || 0,
    "Total Expense (₹)": t.totalExpense,
    "Net Profit (₹)": t.profit,
    "Status": t.payment ? "Received" : "Due"
  }));

  let ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = Object.keys(rows[0]).map(() => ({ wch: 16 }));

  let wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SGR_Trips");

  XLSX.writeFile(wb, "SinghGroupRoadlines_Trips.xlsx");
  showToast("Excel file downloaded");
}

/* ============================================================
   RESET
   ============================================================ */

function resetAllData(){
  if(!confirm("Delete ALL trip data? This cannot be undone.")) return;
  localStorage.removeItem("trips");
  trips = [];
  populateMonthFilter();
  renderAll();
  showToast("All trip data cleared");
}

/* ============================================================
   TOAST
   ============================================================ */

let toastTimer = null;
function showToast(msg){
  let toast = document.getElementById("toast");
  document.getElementById("toastMsg").textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* ============================================================
   INIT
   ============================================================ */

function renderAll(){
  renderTable();
  renderDashboard();
}

function setToday(){
  let el = document.getElementById("todayDate");
  let d = new Date();
  el.textContent = d.toLocaleDateString("en-IN", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

populateAllSelects();
setToday();
renderAll();
