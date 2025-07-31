import { RequestParams } from './types';

export function parseRequestParams(searchParams: URLSearchParams): RequestParams {
  const selectedMeasure = searchParams.get("measure") || "base_explore.count";
  const originalDashboardId = "210";
  const currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
  const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
  const dashboardSavedStatus = searchParams.get("dashboard_save") === "true";
  const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
  const saveWorkStatus = searchParams.get("save_work_status") === "true";
  const chatStatus = searchParams.get("chat_status") === "true";
  const chatInput = searchParams.get("chat_input") || "";
  const selectedDashboardId = searchParams.get("selected_dashboard_id");
  const filtersFromRequest = Object.fromEntries(searchParams.entries());
  const targetFolderId = "30";
  const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
  const dateRangeStatusRaw = searchParams.get("date_range_status");
  
  return {
    selectedMeasure,
    originalDashboardId,
    currentDashboardId,
    dashboardUpdateStatus,
    dashboardSavedStatus,
    switchDashboardStatus,
    saveWorkStatus,
    chatStatus,
    chatInput,
    selectedDashboardId,
    filtersFromRequest,
    targetFolderId,
    selectedFilterDimensions,
    dateRangeStatusRaw,
    selectedColumns: [], // Will be populated later
  };
}

export function validateMeasure(selectedMeasure: string): void {
  const allowedMeasures = [
    "base_explore.count",
    "base_explore.total_amount",
    "base_explore.total_quantity",
    "base_explore.total_voucher_line_amount_exclude_freight",
  ];
  
  if (!allowedMeasures.includes(selectedMeasure)) {
    throw new Error(`Invalid measure: ${selectedMeasure}`);
  }
}
