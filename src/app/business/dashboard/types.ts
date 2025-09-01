export interface PresetPrompt {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

export interface DashboardElement {
  id: string;
  title: string;
  query_id?: string;
  result_maker?: {
    filterables?: Array<{
      listen?: Array<{
        dashboard_filter_name: string;
        field: string;
      }>;
    }>;
  };
}

export interface ParsedParams {
  apply_filters_status: boolean;
  filters: Record<string, string>;
}

export interface DashboardFilter {
  name: string;
  title: string;
  type: string;
  dimension: string | undefined;
  allow_multiple_values: boolean;
  required: boolean;
  default_value?: string;
}

export interface FilterValueMap {
  dimension: string;
  values: string[];
}

export interface DateRangeCount {
  dimension: string;
  counts: Record<string, number>;
}

export interface RunQueryParams {
  query_id: string;
  result_format: string;
  filters?: Record<string, string>;
}

export interface RequestParams {
  selectedMeasure: string;
  originalDashboardId: string;
  currentDashboardId: string;
  dashboardUpdateStatus: boolean;
  dashboardSavedStatus: boolean;
  switchDashboardStatus: boolean;
  saveWorkStatus: boolean;
  chatStatus: boolean;
  chatInput: string;
  selectedDashboardId: string | null;
  filtersFromRequest: Record<string, string>;
  targetFolderId: string;
  selectedFilterDimensions: string[];
  dateRangeStatusRaw: string | null;
  selectedColumns: string[];
}

export interface FilterWithValues extends DashboardFilter {
  values: string[];
  counts?: Record<string, number>;
}
