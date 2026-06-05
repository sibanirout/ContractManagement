from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import pandas as pd
import streamlit as st


st.set_page_config(
    page_title="Contract Forecast Manager",
    page_icon="CF",
    layout="wide",
    initial_sidebar_state="expanded",
)


REQUIRED_COLUMNS = [
    "contract",
    "stakeholder",
    "owner",
    "start_date",
    "end_date",
    "revenue",
    "budget",
    "cost",
    "fte",
    "role_mix",
    "status",
]


HEADER_ALIASES = {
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
    "start": "start_date",
    "start date": "start_date",
    "contract start": "start_date",
    "end": "end_date",
    "end date": "end_date",
    "contract end": "end_date",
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
    "role mix": "role_mix",
    "roles": "role_mix",
    "resource roles": "role_mix",
    "status": "status",
}


@dataclass
class FilterState:
    statuses: list[str]
    start_month: pd.Period
    end_month: pd.Period
    search: str


def sample_contracts() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "contract": "Cloud migration MSA",
                "stakeholder": "Apex Health",
                "owner": "Priya Shah",
                "start_date": "2026-01-15",
                "end_date": "2026-12-31",
                "revenue": 720000,
                "budget": 690000,
                "cost": 432000,
                "fte": 4.2,
                "role_mix": "Architect, Engineer, PM",
                "status": "Active",
            },
            {
                "contract": "Customer data platform",
                "stakeholder": "Northwind Retail",
                "owner": "Marcus Lee",
                "start_date": "2026-03-01",
                "end_date": "2026-10-31",
                "revenue": 480000,
                "budget": 450000,
                "cost": 295000,
                "fte": 3.1,
                "role_mix": "Data Eng, QA, Analyst",
                "status": "Active",
            },
            {
                "contract": "Renewals automation",
                "stakeholder": "Summit Finance",
                "owner": "Ana Gomez",
                "start_date": "2026-07-01",
                "end_date": "2027-03-31",
                "revenue": 390000,
                "budget": 360000,
                "cost": 218000,
                "fte": 2.2,
                "role_mix": "Product, Engineer",
                "status": "Draft",
            },
            {
                "contract": "Managed support retainer",
                "stakeholder": "Harbor Logistics",
                "owner": "Ethan Brooks",
                "start_date": "2026-02-01",
                "end_date": "2027-01-31",
                "revenue": 300000,
                "budget": 300000,
                "cost": 174000,
                "fte": 1.5,
                "role_mix": "Support, CSM",
                "status": "Active",
            },
            {
                "contract": "Legacy contract cleanup",
                "stakeholder": "Civic Works",
                "owner": "Leah Turner",
                "start_date": "2025-08-01",
                "end_date": "2026-02-28",
                "revenue": 140000,
                "budget": 150000,
                "cost": 93000,
                "fte": 1.0,
                "role_mix": "Analyst",
                "status": "Expired",
            },
        ]
    )


def normalize_header(value: object) -> str:
    return " ".join(str(value).strip().lower().replace("_", " ").replace("-", " ").split())


def normalize_contracts(raw: pd.DataFrame) -> pd.DataFrame:
    renamed = {}
    for column in raw.columns:
        normalized = normalize_header(column)
        renamed[column] = HEADER_ALIASES.get(normalized, normalized.replace(" ", "_"))

    df = raw.rename(columns=renamed).copy()
    for column in REQUIRED_COLUMNS:
        if column not in df.columns:
            df[column] = 0 if column in {"revenue", "budget", "cost", "fte"} else ""

    df = df[REQUIRED_COLUMNS]
    df["contract"] = df["contract"].astype(str).str.strip()
    df = df[df["contract"].ne("")]

    for column in ["start_date", "end_date"]:
        df[column] = pd.to_datetime(df[column], errors="coerce")
    df = df[df["start_date"].notna() & df["end_date"].notna()]

    for column in ["revenue", "budget", "cost", "fte"]:
        df[column] = (
            df[column]
            .astype(str)
            .str.replace(r"[$,%\s,]", "", regex=True)
            .replace({"": "0", "nan": "0", "None": "0"})
        )
        df[column] = pd.to_numeric(df[column], errors="coerce").fillna(0)

    df["budget"] = df["budget"].where(df["budget"].gt(0), df["revenue"])
    df["status"] = df["status"].astype(str).str.strip().replace({"": pd.NA})
    today = pd.Timestamp.today().normalize()
    inferred = pd.Series("Active", index=df.index)
    inferred[df["end_date"] < today] = "Expired"
    inferred[df["start_date"] > today] = "Draft"
    df["status"] = df["status"].fillna(inferred)
    df["role_mix"] = df["role_mix"].astype(str).replace({"nan": ""})
    df["owner"] = df["owner"].astype(str).replace({"nan": ""})
    df["stakeholder"] = df["stakeholder"].astype(str).replace({"nan": ""})
    df["margin"] = df["revenue"] - df["cost"]
    df["margin_pct"] = (df["margin"] / df["revenue"]).where(df["revenue"].ne(0), 0)
    return df.reset_index(drop=True)


def read_uploaded_file(uploaded_file) -> pd.DataFrame:
    name = uploaded_file.name.lower()
    if name.endswith(".xlsx") or name.endswith(".xls"):
        return pd.read_excel(uploaded_file)
    if name.endswith(".tsv"):
        return pd.read_csv(uploaded_file, sep="\t")
    return pd.read_csv(uploaded_file)


def month_range(start: pd.Period, end: pd.Period) -> pd.PeriodIndex:
    return pd.period_range(start=start, end=end, freq="M")


def build_monthly_forecast(contracts: pd.DataFrame, start: pd.Period, end: pd.Period) -> pd.DataFrame:
    months = month_range(start, end)
    rows = []

    for idx, contract in contracts.iterrows():
        active_months = pd.period_range(
            start=contract["start_date"].to_period("M"),
            end=contract["end_date"].to_period("M"),
            freq="M",
        )
        active_count = max(len(active_months), 1)
        for month in active_months:
            if month not in months:
                continue
            rows.append(
                {
                    "period": month,
                    "contract": contract["contract"],
                    "stakeholder": contract["stakeholder"],
                    "owner": contract["owner"],
                    "status": contract["status"],
                    "revenue": contract["revenue"] / active_count,
                    "budget": contract["budget"] / active_count,
                    "cost": contract["cost"] / active_count,
                    "fte": contract["fte"],
                    "contract_id": idx,
                }
            )

    if not rows:
        return pd.DataFrame(
            columns=[
                "period",
                "contract",
                "stakeholder",
                "owner",
                "status",
                "revenue",
                "budget",
                "cost",
                "fte",
                "contract_id",
            ]
        )

    monthly = pd.DataFrame(rows)
    monthly["margin"] = monthly["revenue"] - monthly["cost"]
    monthly["variance"] = monthly["revenue"] - monthly["budget"]
    monthly["margin_pct"] = (monthly["margin"] / monthly["revenue"]).where(monthly["revenue"].ne(0), 0)
    return monthly


def rollup_forecast(monthly: pd.DataFrame, grain: str) -> pd.DataFrame:
    if monthly.empty:
        return pd.DataFrame(columns=["period", "revenue", "budget", "variance", "cost", "margin", "margin_pct", "fte"])

    df = monthly.copy()
    if grain == "Quarter":
        df["period"] = df["period"].dt.to_timestamp().dt.to_period("Q").astype(str)
    elif grain == "Half Year":
        timestamps = df["period"].dt.to_timestamp()
        df["period"] = timestamps.dt.year.astype(str) + " H" + timestamps.dt.month.le(6).map({True: "1", False: "2"})
    elif grain == "Year":
        df["period"] = df["period"].dt.year.astype(str)
    else:
        df["period"] = df["period"].astype(str)

    grouped = (
        df.groupby("period", as_index=False)
        .agg(
            revenue=("revenue", "sum"),
            budget=("budget", "sum"),
            cost=("cost", "sum"),
            margin=("margin", "sum"),
            variance=("variance", "sum"),
            fte=("fte", "sum"),
            contracts=("contract_id", "nunique"),
        )
        .sort_values("period")
    )
    grouped["margin_pct"] = (grouped["margin"] / grouped["revenue"]).where(grouped["revenue"].ne(0), 0)
    return grouped


def format_currency(value: float) -> str:
    return f"${value:,.0f}"


def format_percent(value: float) -> str:
    return f"{value * 100:.1f}%"


def currency_columns(df: pd.DataFrame, columns: list[str]) -> pd.DataFrame:
    display = df.copy()
    for column in columns:
        if column in display.columns:
            display[column] = display[column].map(format_currency)
    if "margin_pct" in display.columns:
        display["margin_pct"] = display["margin_pct"].map(format_percent)
    return display


def make_download(df: pd.DataFrame, filename: str, label: str) -> None:
    st.download_button(
        label=label,
        data=df.to_csv(index=False).encode("utf-8"),
        file_name=filename,
        mime="text/csv",
        use_container_width=True,
    )


def sidebar_filters(contracts: pd.DataFrame) -> FilterState:
    min_month = contracts["start_date"].min().to_period("M")
    max_month = contracts["end_date"].max().to_period("M")
    statuses = sorted(contracts["status"].dropna().astype(str).unique())

    st.sidebar.header("Controls")
    uploaded_file = st.sidebar.file_uploader("Import Excel or CSV", type=["xlsx", "xls", "csv", "tsv"])
    if uploaded_file:
        try:
            st.session_state["contracts"] = normalize_contracts(read_uploaded_file(uploaded_file))
            st.sidebar.success(f"Imported {len(st.session_state['contracts'])} contracts")
            st.rerun()
        except Exception as exc:
            st.sidebar.error(f"Import failed: {exc}")

    selected_statuses = st.sidebar.multiselect("Status", statuses, default=statuses)
    search = st.sidebar.text_input("Search")

    start_date = st.sidebar.date_input("Forecast start", value=min_month.to_timestamp())
    end_date = st.sidebar.date_input("Forecast end", value=max_month.to_timestamp())
    start_month = pd.Timestamp(start_date).to_period("M")
    end_month = pd.Timestamp(end_date).to_period("M")
    if end_month < start_month:
        st.sidebar.warning("End month was before start month, so the range was adjusted.")
        end_month = start_month

    if st.sidebar.button("Reset sample data", use_container_width=True):
        st.session_state["contracts"] = normalize_contracts(sample_contracts())
        st.rerun()

    make_download(template_dataframe(), "contract_import_template.csv", "Download import template")
    return FilterState(selected_statuses, start_month, end_month, search)


def apply_filters(contracts: pd.DataFrame, filters: FilterState) -> pd.DataFrame:
    df = contracts[contracts["status"].isin(filters.statuses)].copy()
    if filters.search.strip():
        search = filters.search.lower()
        haystack = (
            df["contract"].astype(str)
            + " "
            + df["stakeholder"].astype(str)
            + " "
            + df["owner"].astype(str)
            + " "
            + df["role_mix"].astype(str)
        ).str.lower()
        df = df[haystack.str.contains(search, regex=False)]
    return df


def template_dataframe() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "contract": "Implementation SOW",
                "stakeholder": "Example Client",
                "owner": "Contract Owner",
                "start date": "2026-01-01",
                "end date": "2026-12-31",
                "revenue": 250000,
                "budget": 240000,
                "cost": 150000,
                "fte": 2.5,
                "role mix": "PM, Engineer",
                "status": "Active",
            }
        ]
    )


def show_dashboard(contracts: pd.DataFrame, forecast: pd.DataFrame) -> None:
    total_revenue = forecast["revenue"].sum() if not forecast.empty else 0
    total_cost = forecast["cost"].sum() if not forecast.empty else 0
    total_margin = total_revenue - total_cost
    peak_fte = forecast.groupby("period")["fte"].sum().max() if not forecast.empty else 0

    col1, col2, col3, col4, col5 = st.columns(5)
    col1.metric("Contracts", f"{len(contracts):,}")
    col2.metric("Contract value", format_currency(contracts["revenue"].sum()))
    col3.metric("Forecast revenue", format_currency(total_revenue))
    col4.metric("Forecast margin", format_currency(total_margin), format_percent(total_margin / total_revenue) if total_revenue else "0.0%")
    col5.metric("Peak resources", f"{peak_fte:.1f} FTE")

    left, right = st.columns([1.4, 1])
    with left:
        st.subheader("Monthly revenue forecast")
        chart_df = rollup_forecast(forecast, "Month")
        if chart_df.empty:
            st.info("No forecast rows in the selected range.")
        else:
            st.bar_chart(chart_df.set_index("period")[["revenue", "budget"]])

    with right:
        st.subheader("Status mix")
        status_df = contracts.groupby("status", as_index=False).agg(contracts=("contract", "count"), revenue=("revenue", "sum"))
        st.dataframe(currency_columns(status_df, ["revenue"]), use_container_width=True, hide_index=True)

    st.subheader("Contract dashboard")
    dashboard = contracts[
        [
            "contract",
            "stakeholder",
            "owner",
            "start_date",
            "end_date",
            "revenue",
            "budget",
            "cost",
            "margin",
            "margin_pct",
            "fte",
            "status",
        ]
    ].sort_values("revenue", ascending=False)
    st.dataframe(currency_columns(dashboard, ["revenue", "budget", "cost", "margin"]), use_container_width=True, hide_index=True)


def show_contracts(contracts: pd.DataFrame) -> None:
    st.subheader("Contract register")
    edited = st.data_editor(
        contracts,
        use_container_width=True,
        hide_index=True,
        num_rows="dynamic",
        column_config={
            "start_date": st.column_config.DateColumn("start_date"),
            "end_date": st.column_config.DateColumn("end_date"),
            "revenue": st.column_config.NumberColumn("revenue", format="$%d"),
            "budget": st.column_config.NumberColumn("budget", format="$%d"),
            "cost": st.column_config.NumberColumn("cost", format="$%d"),
            "fte": st.column_config.NumberColumn("fte", format="%.1f"),
            "margin": None,
            "margin_pct": None,
        },
    )
    if st.button("Save edited contracts", type="primary"):
        st.session_state["contracts"] = normalize_contracts(edited)
        st.success("Contracts saved.")
        st.rerun()

    make_download(contracts, "contract_register_export.csv", "Export current contract register")


def show_budget(forecast: pd.DataFrame) -> None:
    st.subheader("Budget summary")
    grain = st.radio("Budget view", ["Month", "Quarter", "Half Year", "Year"], horizontal=True, key="budget_grain")
    budget = rollup_forecast(forecast, grain)
    if budget.empty:
        st.info("No budget data in the selected range.")
        return

    st.line_chart(budget.set_index("period")[["revenue", "budget", "variance"]])
    st.dataframe(
        currency_columns(budget, ["revenue", "budget", "variance", "cost", "margin"]),
        use_container_width=True,
        hide_index=True,
    )
    make_download(budget, "budget_summary.csv", "Export budget summary")


def show_forecast(forecast: pd.DataFrame) -> None:
    st.subheader("Revenue forecast")
    grain = st.radio("Forecast view", ["Month", "Quarter", "Half Year", "Year"], horizontal=True, key="forecast_grain")
    summary = rollup_forecast(forecast, grain)
    if summary.empty:
        st.info("No forecast data in the selected range.")
        return

    st.area_chart(summary.set_index("period")[["revenue", "margin"]])
    st.dataframe(
        currency_columns(summary, ["revenue", "budget", "variance", "cost", "margin"]),
        use_container_width=True,
        hide_index=True,
    )
    make_download(summary, "revenue_forecast.csv", "Export revenue forecast")


def show_resources(contracts: pd.DataFrame, forecast: pd.DataFrame) -> None:
    st.subheader("Resource view contract wise")
    if forecast.empty:
        st.info("No resource loading in the selected range.")
        return

    resource_summary = (
        forecast.groupby(["contract", "stakeholder", "owner"], as_index=False)
        .agg(
            active_months=("period", "nunique"),
            total_revenue=("revenue", "sum"),
            total_cost=("cost", "sum"),
            avg_fte=("fte", "mean"),
            loaded_fte_months=("fte", "sum"),
        )
        .sort_values("loaded_fte_months", ascending=False)
    )
    resource_summary["monthly_revenue_per_fte"] = (
        resource_summary["total_revenue"] / resource_summary["loaded_fte_months"]
    ).where(resource_summary["loaded_fte_months"].ne(0), 0)

    st.bar_chart(resource_summary.set_index("contract")[["loaded_fte_months"]])
    st.dataframe(
        currency_columns(resource_summary, ["total_revenue", "total_cost", "monthly_revenue_per_fte"]),
        use_container_width=True,
        hide_index=True,
    )

    st.subheader("Monthly resource loading")
    monthly_loading = forecast.groupby("period", as_index=False).agg(fte=("fte", "sum"), revenue=("revenue", "sum"))
    monthly_loading["period"] = monthly_loading["period"].astype(str)
    st.line_chart(monthly_loading.set_index("period")[["fte"]])
    make_download(resource_summary, "resource_loading_contract_wise.csv", "Export resource summary")


def main() -> None:
    st.title("Contract Forecast Manager")
    st.caption("Portfolio dashboard, budget, forecast, and contract-wise resource loading from Excel or CSV contract data.")

    if "contracts" not in st.session_state:
        st.session_state["contracts"] = normalize_contracts(sample_contracts())

    contracts = st.session_state["contracts"]
    filters = sidebar_filters(contracts)
    filtered = apply_filters(contracts, filters)
    forecast = build_monthly_forecast(filtered, filters.start_month, filters.end_month)

    tab_dashboard, tab_contracts, tab_budget, tab_forecast, tab_resources = st.tabs(
        ["Contract Dashboard", "Contracts", "Budget", "Forecast", "Resources"]
    )

    with tab_dashboard:
        show_dashboard(filtered, forecast)
    with tab_contracts:
        show_contracts(contracts)
    with tab_budget:
        show_budget(forecast)
    with tab_forecast:
        show_forecast(forecast)
    with tab_resources:
        show_resources(filtered, forecast)


if __name__ == "__main__":
    main()
