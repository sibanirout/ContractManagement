const { useMemo, useState, useEffect } = React;

const sampleContracts = [
  { id: crypto.randomUUID(), contract: "Cloud migration MSA", stakeholder: "Apex Health", owner: "Priya Shah", startDate: "2026-01-15", endDate: "2026-12-31", revenue: 720000, budget: 690000, cost: 432000, fte: 4.2, roleMix: "Architect, Engineer, PM", status: "Active" },
  { id: crypto.randomUUID(), contract: "Customer data platform", stakeholder: "Northwind Retail", owner: "Marcus Lee", startDate: "2026-03-01", endDate: "2026-10-31", revenue: 480000, budget: 450000, cost: 295000, fte: 3.1, roleMix: "Data Eng, QA, Analyst", status: "Active" },
  { id: crypto.randomUUID(), contract: "Renewals automation", stakeholder: "Summit Finance", owner: "Ana Gomez", startDate: "2026-07-01", endDate: "2027-03-31", revenue: 390000, budget: 360000, cost: 218000, fte: 2.2, roleMix: "Product, Engineer", status: "Draft" },
  { id: crypto.randomUUID(), contract: "Managed support retainer", stakeholder: "Harbor Logistics", owner: "Ethan Brooks", startDate: "2026-02-01", endDate: "2027-01-31", revenue: 300000, budget: 300000, cost: 174000, fte: 1.5, roleMix: "Support, CSM", status: "Active" },
  { id: crypto.randomUUID(), contract: "Legacy contract cleanup", stakeholder: "Civic Works", owner: "Leah Turner", startDate: "2025-08-01", endDate: "2026-02-28", revenue: 140000, budget: 150000, cost: 93000, fte: 1.0, roleMix: "Analyst", status: "Expired" }
];

const views = [
  ["dashboard", "Contract Dashboard"],
  ["contracts", "Contracts"],
  ["budget", "Budget"],
  ["forecast", "Forecast"],
  ["resources", "Resources"]
];

const columnAliases = {
  "contract": "contract",
  "contract name": "contract",
  "name": "contract",
  "stakeholder": "stakeholder",
  "stakeholder name": "stakeholder",
  "client": "stakeholder",
  "customer": "stakeholder",
  "owner": "owner",
  "contract owner": "owner",
  "account owner": "owner",
  "start": "startDate",
  "start date": "startDate",
  "contract start": "startDate",
  "end": "endDate",
  "end date": "endDate",
  "contract end": "endDate",
  "revenue": "revenue",
  "contract value": "revenue",
  "tcv": "revenue",
  "total contract value": "revenue",
  "budget": "budget",
  "planned revenue": "budget",
  "budget revenue": "budget",
  "cost": "cost",
  "expense": "cost",
  "delivery cost": "cost",
  "fte": "fte",
  "resources": "fte",
  "resource loading": "fte",
  "role mix": "roleMix",
  "roles": "roleMix",
  "resource roles": "roleMix",
  "status": "status"
};

function App() {
  const [contracts, setContracts] = useState(() => loadContracts());
  const [activeView, setActiveView] = useState("dashboard");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("2025-08");
  const [to, setTo] = useState("2027-03");
  const [grain, setGrain] = useState("Month");
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    localStorage.setItem("reactContractForecastData", JSON.stringify(contracts));
  }, [contracts]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const filtered = useMemo(() => filterContracts(contracts, query, status), [contracts, query, status]);
  const monthly = useMemo(() => buildMonthlyForecast(filtered, from, to), [filtered, from, to]);
  const summary = useMemo(() => rollupForecast(monthly, grain), [monthly, grain]);
  const metrics = useMemo(() => portfolioMetrics(filtered, monthly), [filtered, monthly]);
  const title = views.find(([key]) => key === activeView)?.[1] || "Contract Dashboard";

  async function handleImport(file) {
    try {
      const rows = await readWorkbookRows(file);
      const imported = normalizeRows(rows);
      if (!imported.length) throw new Error("No usable contract rows were found.");
      setContracts(imported);
      setToast(`Imported ${imported.length} contracts`);
    } catch (error) {
      setToast(`Import failed: ${error.message}`);
    }
  }

  function saveContract(contract) {
    setContracts(current => {
      const exists = current.some(item => item.id === contract.id);
      return exists ? current.map(item => item.id === contract.id ? contract : item) : [contract, ...current];
    });
    setEditing(null);
    setToast("Contract saved");
  }

  function deleteContract(id) {
    setContracts(current => current.filter(item => item.id !== id));
    setEditing(null);
    setToast("Contract deleted");
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">CF</div>
          <h1>Contract Forecast Manager</h1>
        </div>
        <div className="nav-label">Views</div>
        <nav className="nav">
          {views.map(([key, label]) => (
            <button key={key} className={activeView === key ? "active" : ""} onClick={() => setActiveView(key)}>{label}</button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h2>{title}</h2>
            <p>Modern React workspace for contracts, budget, revenue forecast, margin, and resource loading.</p>
          </div>
          <div className="actions">
            <label className="file-button">
              <button className="primary" type="button">Import Excel/CSV</button>
              <input type="file" accept=".xlsx,.xls,.csv,.tsv" onChange={e => e.target.files[0] && handleImport(e.target.files[0])} />
            </label>
            <button className="ghost" onClick={() => downloadCsv("contract_import_template.csv", templateCsv())}>Template</button>
            <button className="ghost" onClick={() => downloadCsv("contract_register_export.csv", toCsv(contracts))}>Export</button>
            <button className="primary" onClick={() => setEditing(emptyContract(from, to))}>Add Contract</button>
          </div>
        </header>

        <MetricStrip metrics={metrics} />

        <section className="filters">
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search contract, stakeholder, owner, roles" />
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option>All</option>
            <option>Active</option>
            <option>Draft</option>
            <option>Expired</option>
          </select>
          <input type="month" value={from} onChange={e => setFrom(e.target.value || from)} />
          <input type="month" value={to} onChange={e => setTo(e.target.value || to)} />
        </section>

        {activeView !== "contracts" && (
          <div className="tabs">
            {["Month", "Quarter", "Half Year", "Year"].map(item => (
              <button key={item} className={grain === item ? "active" : ""} onClick={() => setGrain(item)}>{item}</button>
            ))}
          </div>
        )}

        {activeView === "dashboard" && <Dashboard contracts={filtered} monthly={monthly} summary={summary} />}
        {activeView === "contracts" && <ContractsView contracts={contracts} onEdit={setEditing} />}
        {activeView === "budget" && <BudgetView summary={summary} />}
        {activeView === "forecast" && <ForecastView summary={summary} />}
        {activeView === "resources" && <ResourcesView contracts={filtered} monthly={monthly} />}
      </main>

      {editing && <ContractModal contract={editing} onSave={saveContract} onDelete={deleteContract} onClose={() => setEditing(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function MetricStrip({ metrics }) {
  return (
    <section className="metrics">
      <Metric label="Contracts" value={metrics.contracts.toLocaleString()} />
      <Metric label="Contract value" value={money(metrics.tcv)} />
      <Metric label="Forecast revenue" value={money(metrics.revenue)} />
      <Metric label="Forecast margin" value={money(metrics.margin)} />
      <Metric label="Peak resources" value={`${metrics.peakFte.toFixed(1)} FTE`} />
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function Dashboard({ contracts, monthly, summary }) {
  const statusRows = groupByStatus(contracts);
  const resourceRows = rollupForecast(monthly, "Month").sort((a, b) => b.fte - a.fte).slice(0, 8);
  return (
    <>
      <div className="split">
        <Panel title="Revenue forecast" aside={money(summary.reduce((sum, row) => sum + row.revenue, 0))}>
          <BarChart rows={summary} valueKey="revenue" />
        </Panel>
        <Panel title="Resource loading" aside={`${Math.max(0, ...resourceRows.map(row => row.fte)).toFixed(1)} FTE peak`}>
          <ResourceList rows={resourceRows} />
        </Panel>
      </div>
      <Panel title="Status mix">
        <Table columns={["Status", "Contracts", "Revenue"]} rows={statusRows.map(row => [row.status, row.count, money(row.revenue)])} />
      </Panel>
      <ContractDashboard contracts={contracts} />
    </>
  );
}

function ContractsView({ contracts, onEdit }) {
  return (
    <Panel title="Contract register" aside={`${contracts.length} contracts`}>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {["Contract", "Stakeholder", "Owner", "Start", "End", "Revenue", "Budget", "Cost", "Margin", "FTE", "Status", ""].map(header => <th key={header}>{header}</th>)}
            </tr>
          </thead>
          <tbody>
            {contracts.map(contract => {
              const margin = contract.revenue - contract.cost;
              return (
                <tr key={contract.id}>
                  <td><strong>{contract.contract}</strong></td>
                  <td>{contract.stakeholder}</td>
                  <td>{contract.owner}</td>
                  <td>{contract.startDate}</td>
                  <td>{contract.endDate}</td>
                  <td>{money(contract.revenue)}</td>
                  <td>{money(contract.budget)}</td>
                  <td>{money(contract.cost)}</td>
                  <td>{money(margin)} <span className="muted">({percent(contract.revenue ? margin / contract.revenue : 0)})</span></td>
                  <td>{Number(contract.fte || 0).toFixed(1)}</td>
                  <td><StatusBadge status={contract.status} /></td>
                  <td><button className="ghost" onClick={() => onEdit(contract)}>Edit</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function ContractDashboard({ contracts }) {
  const rows = contracts
    .slice()
    .sort((a, b) => b.revenue - a.revenue)
    .map(contract => [
      contract.contract,
      contract.stakeholder,
      contract.owner,
      money(contract.revenue),
      money(contract.budget),
      money(contract.cost),
      money(contract.revenue - contract.cost),
      percent(contract.revenue ? (contract.revenue - contract.cost) / contract.revenue : 0),
      `${Number(contract.fte || 0).toFixed(1)} FTE`,
      <StatusBadge status={contract.status} />
    ]);
  return <Panel title="Contract dashboard"><Table columns={["Contract", "Stakeholder", "Owner", "Revenue", "Budget", "Cost", "Margin", "Margin %", "FTE", "Status"]} rows={rows} /></Panel>;
}

function BudgetView({ summary }) {
  return (
    <Panel title="Budget summary" aside={`${summary.length} periods`}>
      <BarChart rows={summary} valueKey="budget" secondaryKey="revenue" />
      <SummaryTable rows={summary} />
    </Panel>
  );
}

function ForecastView({ summary }) {
  return (
    <Panel title="Revenue forecast" aside={`${summary.length} periods`}>
      <BarChart rows={summary} valueKey="revenue" secondaryKey="margin" />
      <SummaryTable rows={summary} />
    </Panel>
  );
}

function ResourcesView({ contracts, monthly }) {
  const rows = contractResourceRows(contracts, monthly);
  const monthlyRows = rollupForecast(monthly, "Month");
  return (
    <>
      <Panel title="Resource view contract wise" aside={`${rows.length} contracts`}>
        <BarChart rows={rows.map(row => ({ period: row.contract, fte: row.loadedFteMonths }))} valueKey="fte" />
        <Table
          columns={["Contract", "Stakeholder", "Owner", "Active Months", "Avg FTE", "Loaded FTE Months", "Revenue / FTE Month"]}
          rows={rows.map(row => [row.contract, row.stakeholder, row.owner, row.activeMonths, row.avgFte.toFixed(1), row.loadedFteMonths.toFixed(1), money(row.revenuePerFteMonth)])}
        />
      </Panel>
      <Panel title="Monthly resource loading">
        <BarChart rows={monthlyRows} valueKey="fte" />
      </Panel>
    </>
  );
}

function Panel({ title, aside, children }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{title}</h3>
        {aside && <strong>{aside}</strong>}
      </div>
      {children}
    </section>
  );
}

function BarChart({ rows, valueKey, secondaryKey }) {
  if (!rows.length) return <div className="empty">No data in the selected range.</div>;
  const max = Math.max(1, ...rows.flatMap(row => [row[valueKey] || 0, secondaryKey ? row[secondaryKey] || 0 : 0]));
  return (
    <div className="chart">
      {rows.map(row => (
        <div className="bar-row" key={row.period}>
          <strong>{row.period}</strong>
          <div>
            <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(2, (row[valueKey] / max) * 100)}%` }} /></div>
            {secondaryKey && <div className="bar-track" style={{ marginTop: 4 }}><div className="bar-fill budget" style={{ width: `${Math.max(2, (row[secondaryKey] / max) * 100)}%` }} /></div>}
          </div>
          <span>{valueKey === "fte" ? Number(row[valueKey] || 0).toFixed(1) : money(row[valueKey])}</span>
        </div>
      ))}
    </div>
  );
}

function ResourceList({ rows }) {
  if (!rows.length) return <div className="empty">No resource demand in the selected range.</div>;
  const max = Math.max(1, ...rows.map(row => row.fte));
  return (
    <div className="resource-list">
      {rows.map(row => (
        <div className="resource-line" key={row.period}>
          <strong>{row.period}</strong>
          <span>{row.fte.toFixed(1)} FTE</span>
          <div className="bar-track" style={{ gridColumn: "1 / -1", height: 10 }}>
            <div className="bar-fill resource" style={{ width: `${(row.fte / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function SummaryTable({ rows }) {
  return (
    <Table
      columns={["Period", "Revenue", "Budget", "Variance", "Cost", "Margin", "Margin %", "FTE", "Contracts"]}
      rows={rows.map(row => [row.period, money(row.revenue), money(row.budget), money(row.variance), money(row.cost), money(row.margin), percent(row.revenue ? row.margin / row.revenue : 0), row.fte.toFixed(1), row.contracts])}
    />
  );
}

function Table({ columns, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }) {
  return <span className={`status ${String(status || "").toLowerCase()}`}>{status}</span>;
}

function ContractModal({ contract, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(contract);
  const setField = (field, value) => setDraft(current => ({ ...current, [field]: value }));
  const numeric = ["revenue", "budget", "cost", "fte"];
  function save() {
    const cleaned = { ...draft };
    numeric.forEach(key => cleaned[key] = number(cleaned[key]));
    cleaned.budget = cleaned.budget || cleaned.revenue;
    onSave(cleaned);
  }
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="panel-head">
          <h3>{contract.id ? "Edit contract" : "Add contract"}</h3>
          <button className="ghost" onClick={onClose}>Close</button>
        </div>
        <div className="editor">
          <label className="wide">Contract<input value={draft.contract} onChange={e => setField("contract", e.target.value)} /></label>
          <label>Stakeholder<input value={draft.stakeholder} onChange={e => setField("stakeholder", e.target.value)} /></label>
          <label>Owner<input value={draft.owner} onChange={e => setField("owner", e.target.value)} /></label>
          <label>Start date<input type="date" value={draft.startDate} onChange={e => setField("startDate", e.target.value)} /></label>
          <label>End date<input type="date" value={draft.endDate} onChange={e => setField("endDate", e.target.value)} /></label>
          <label>Revenue<input type="number" value={draft.revenue} onChange={e => setField("revenue", e.target.value)} /></label>
          <label>Budget<input type="number" value={draft.budget} onChange={e => setField("budget", e.target.value)} /></label>
          <label>Cost<input type="number" value={draft.cost} onChange={e => setField("cost", e.target.value)} /></label>
          <label>FTE<input type="number" step=".1" value={draft.fte} onChange={e => setField("fte", e.target.value)} /></label>
          <label>Role mix<input value={draft.roleMix} onChange={e => setField("roleMix", e.target.value)} /></label>
          <label>Status<select value={draft.status} onChange={e => setField("status", e.target.value)}><option>Active</option><option>Draft</option><option>Expired</option></select></label>
        </div>
        <div className="modal-actions">
          {contract.id && <button className="danger" onClick={() => onDelete(contract.id)}>Delete</button>}
          <button className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" onClick={save}>Save</button>
        </div>
      </div>
    </div>
  );
}

function loadContracts() {
  try {
    const saved = JSON.parse(localStorage.getItem("reactContractForecastData") || "null");
    return Array.isArray(saved) && saved.length ? saved : sampleContracts;
  } catch {
    return sampleContracts;
  }
}

function emptyContract(from, to) {
  return { id: "", contract: "", stakeholder: "", owner: "", startDate: `${from}-01`, endDate: `${to}-28`, revenue: 0, budget: 0, cost: 0, fte: 0, roleMix: "", status: "Active" };
}

function filterContracts(contracts, query, status) {
  const needle = query.trim().toLowerCase();
  return contracts.filter(contract => {
    const statusOk = status === "All" || contract.status === status;
    const text = `${contract.contract} ${contract.stakeholder} ${contract.owner} ${contract.roleMix} ${contract.status}`.toLowerCase();
    return statusOk && (!needle || text.includes(needle));
  });
}

function portfolioMetrics(contracts, monthly) {
  const revenue = sum(monthly, "revenue");
  const cost = sum(monthly, "cost");
  const monthFte = rollupForecast(monthly, "Month").map(row => row.fte);
  return { contracts: contracts.length, tcv: sum(contracts, "revenue"), revenue, margin: revenue - cost, peakFte: Math.max(0, ...monthFte) };
}

function buildMonthlyForecast(contracts, from, to) {
  const range = monthsBetween(`${from}-01`, `${to}-01`);
  const rows = [];
  contracts.forEach(contract => {
    const activeMonths = monthsBetween(contract.startDate, contract.endDate);
    const count = Math.max(1, activeMonths.length);
    activeMonths.forEach(month => {
      if (!range.includes(month)) return;
      rows.push({
        period: month,
        contractId: contract.id,
        contract: contract.contract,
        stakeholder: contract.stakeholder,
        owner: contract.owner,
        revenue: number(contract.revenue) / count,
        budget: number(contract.budget || contract.revenue) / count,
        cost: number(contract.cost) / count,
        fte: number(contract.fte)
      });
    });
  });
  return rows.map(row => ({ ...row, variance: row.revenue - row.budget, margin: row.revenue - row.cost }));
}

function rollupForecast(rows, grain) {
  const map = new Map();
  rows.forEach(row => {
    const period = periodBucket(row.period, grain);
    const current = map.get(period.label) || { period: period.label, sortKey: period.sortKey, revenue: 0, budget: 0, variance: 0, cost: 0, margin: 0, fte: 0, contractsSet: new Set() };
    current.revenue += row.revenue;
    current.budget += row.budget;
    current.variance += row.variance;
    current.cost += row.cost;
    current.margin += row.margin;
    current.fte += row.fte;
    current.contractsSet.add(row.contractId);
    map.set(period.label, current);
  });
  return [...map.values()]
    .map(row => ({ ...row, contracts: row.contractsSet.size }))
    .sort((a, b) => a.sortKey - b.sortKey);
}

function contractResourceRows(contracts, monthly) {
  return contracts.map(contract => {
    const rows = monthly.filter(row => row.contractId === contract.id);
    const activeMonths = new Set(rows.map(row => row.period)).size;
    const loadedFteMonths = sum(rows, "fte");
    return {
      contract: contract.contract,
      stakeholder: contract.stakeholder,
      owner: contract.owner,
      activeMonths,
      avgFte: activeMonths ? loadedFteMonths / activeMonths : 0,
      loadedFteMonths,
      revenuePerFteMonth: loadedFteMonths ? sum(rows, "revenue") / loadedFteMonths : 0
    };
  }).sort((a, b) => b.loadedFteMonths - a.loadedFteMonths);
}

function groupByStatus(contracts) {
  const map = new Map();
  contracts.forEach(contract => {
    const row = map.get(contract.status) || { status: contract.status, count: 0, revenue: 0 };
    row.count += 1;
    row.revenue += number(contract.revenue);
    map.set(contract.status, row);
  });
  return [...map.values()];
}

function monthsBetween(start, end) {
  const from = new Date(`${monthKey(start)}-01T00:00:00`);
  const to = new Date(`${monthKey(end)}-01T00:00:00`);
  const months = [];
  for (const cursor = new Date(from); cursor <= to; cursor.setMonth(cursor.getMonth() + 1)) {
    months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

function periodBucket(month, grain) {
  const [year, monthNumber] = month.split("-").map(Number);
  const quarter = Math.floor((monthNumber - 1) / 3) + 1;
  const half = monthNumber <= 6 ? 1 : 2;
  if (grain === "Quarter") return { label: `${year} Q${quarter}`, sortKey: year * 10 + quarter };
  if (grain === "Half Year") return { label: `${year} H${half}`, sortKey: year * 10 + half };
  if (grain === "Year") return { label: String(year), sortKey: year };
  return { label: month, sortKey: year * 100 + monthNumber };
}

function monthKey(value) {
  return String(value || "").slice(0, 7);
}

async function readWorkbookRows(file) {
  if (file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls")) {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: "array", cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, dateNF: "yyyy-mm-dd" });
  }
  return parseDelimited(await file.text());
}

function normalizeRows(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map(header => columnAliases[normalizeHeader(header)] || normalizeHeader(header));
  return rows.slice(1).map(row => {
    const get = key => row[headers.indexOf(key)] ?? "";
    const contract = String(get("contract") || "").trim();
    const startDate = parseDate(get("startDate"));
    const endDate = parseDate(get("endDate"));
    if (!contract || !startDate || !endDate) return null;
    const revenue = number(get("revenue"));
    return {
      id: crypto.randomUUID(),
      contract,
      stakeholder: String(get("stakeholder") || ""),
      owner: String(get("owner") || ""),
      startDate,
      endDate,
      revenue,
      budget: number(get("budget")) || revenue,
      cost: number(get("cost")),
      fte: number(get("fte")),
      roleMix: String(get("roleMix") || ""),
      status: String(get("status") || inferStatus(startDate, endDate))
    };
  }).filter(Boolean);
}

function parseDelimited(text) {
  const delimiter = text.includes("\t") ? "\t" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i], next = text[i + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell);
      if (row.some(value => String(value).trim())) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  row.push(cell);
  if (row.some(value => String(value).trim())) rows.push(row);
  return rows;
}

function normalizeHeader(value) {
  return String(value || "").trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function parseDate(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function inferStatus(startDate, endDate) {
  const now = new Date();
  if (new Date(endDate) < now) return "Expired";
  if (new Date(startDate) > now) return "Draft";
  return "Active";
}

function toCsv(contracts) {
  const headers = ["contract", "stakeholder", "owner", "start date", "end date", "revenue", "budget", "cost", "fte", "role mix", "status"];
  const rows = contracts.map(contract => [contract.contract, contract.stakeholder, contract.owner, contract.startDate, contract.endDate, contract.revenue, contract.budget, contract.cost, contract.fte, contract.roleMix, contract.status]);
  return [headers, ...rows].map(row => row.map(value => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
}

function templateCsv() {
  return toCsv([{ contract: "Implementation SOW", stakeholder: "Example Client", owner: "Contract Owner", startDate: "2026-01-01", endDate: "2026-12-31", revenue: 250000, budget: 240000, cost: 150000, fte: 2.5, roleMix: "PM, Engineer", status: "Active" }]);
}

function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function number(value) {
  return Number(String(value ?? "").replace(/[$,%\s,]/g, "")) || 0;
}

function sum(rows, key) {
  return rows.reduce((total, row) => total + number(row[key]), 0);
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value || 0);
}

function percent(value) {
  return `${((value || 0) * 100).toFixed(1)}%`;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
