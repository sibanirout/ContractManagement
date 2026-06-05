# Contract Forecast Manager

A Streamlit application for contract portfolio tracking, budget summaries, revenue forecasting, margin analysis, and contract-wise resource loading.

## Run

```bash
pip install -r requirements.txt
streamlit run app.py
```

## Import Columns

The app accepts `.xlsx`, `.xls`, `.csv`, and `.tsv` files. Supported columns:

- `contract`
- `stakeholder`
- `owner`
- `start date`
- `end date`
- `revenue`
- `budget`
- `cost`
- `fte`
- `role mix`
- `status`

Common aliases such as `client`, `customer`, `contract value`, `tcv`, `resources`, and `delivery cost` are also accepted.

## Views

- Contract Dashboard
- Contracts
- Budget
- Forecast
- Resources
