# Contract Forecast Manager React App

Static React application for contract portfolio tracking, budget summaries, revenue forecasting, margin analysis, and contract-wise resource loading.

## Run

No npm install is required because React, ReactDOM, Babel Standalone, and SheetJS are vendored in `vendor/`.

```bash
python3 -m http.server 5173
```

Then open:

```text
http://127.0.0.1:5173
```

## Import

Upload `.xlsx`, `.xls`, `.csv`, or `.tsv` with columns such as:

- contract
- stakeholder
- owner
- start date
- end date
- revenue
- budget
- cost
- fte
- role mix
- status

Common aliases like `client`, `customer`, `contract value`, `tcv`, `resources`, and `delivery cost` are accepted.
