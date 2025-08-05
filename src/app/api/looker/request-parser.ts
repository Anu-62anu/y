// common/request-parser.ts

export interface ParsedRequest {
  selectedMeasure: string;
  currentDashboardId: string;
  dashboardUpdateStatus: boolean;
  dashboardSavedStatus: boolean;
  switchDashboardStatus: boolean;
  saveWorkStatus: boolean;
  selectedDashboardId: string | null;
  filtersFromRequest: Record<string, string>;
  selectedFilterDimensions: string[];
  selectedColumns: string[];
  customName?: string | null;
  // Vouchers specific
  chatStatus?: boolean;
  chatInput?: string;
  dateRangeStatusRaw?: string | null;
}

export function parseCommonRequestParams(
  searchParams: URLSearchParams,
  originalDashboardId: string,
  defaultMeasure: string,
  default_columns: string[]
): ParsedRequest {
  const selectedMeasure = searchParams.get("measure") || defaultMeasure;
  const currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
  const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
  const dashboardSavedStatus = searchParams.get("dashboard_save") === "true";
  const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
  const saveWorkStatus = searchParams.get("save_work_status") === "true";
  const selectedDashboardId = searchParams.get("selected_dashboard_id");
  const filtersFromRequest = Object.fromEntries(searchParams.entries());
  const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
  const selectedColumns = searchParams.getAll("columns") || default_columns;
  const customName = searchParams.get("dashboard_title");

  return {
    selectedMeasure,
    currentDashboardId,
    dashboardUpdateStatus,
    dashboardSavedStatus,
    switchDashboardStatus,
    saveWorkStatus,
    selectedDashboardId,
    filtersFromRequest,
    selectedFilterDimensions,
    selectedColumns,
    customName
  };
}

export function parseVouchersSpecificParams(searchParams: URLSearchParams): {
  chatStatus: boolean;
  chatInput: string;
  dateRangeStatusRaw: string | null;
} {
  const chatStatus = searchParams.get("chat_status") === "true";
  const chatInput = searchParams.get("chat_input") || "";
  const dateRangeStatusRaw = searchParams.get("date_range_status");

  return {
    chatStatus,
    chatInput,
    dateRangeStatusRaw
  };
}

export function logRequestInfo(searchParams: URLSearchParams, url: string) {
  console.log('________________________________________________________________________________________________________________');
  console.log('request url is ', url);
  console.log('Received Query Params:', Object.fromEntries(searchParams.entries()));
}
