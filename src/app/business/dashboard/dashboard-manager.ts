// common/dashboard-operations.ts
import { DashboardService } from './dashboardservice';

export interface DashboardOperationParams {
  dashboardUpdateStatus: boolean;
  dashboardSavedStatus: boolean;
  switchDashboardStatus: boolean;
  selectedDashboardId: string | null;
  customName?: string | null;
}

export async function handleDashboardOperations(
  dashboardService: DashboardService,
  currentDashboardId: string,
  originalDashboardId: string,
  selectedColumns: string[],
  selectedFilterDimensions: string[],
  filtersFromRequest: Record<string, string>,
  dimensionToNameMap: Record<string, string>,
  purchaseOrderFolderId: string,
  params: DashboardOperationParams
): Promise<string> {
  let updatedDashboardId = currentDashboardId;

  if (params.dashboardUpdateStatus) {
    await dashboardService.updateDashboard(
      updatedDashboardId,
      originalDashboardId,
      selectedColumns,
      selectedFilterDimensions,
      filtersFromRequest,
      dimensionToNameMap
    );
  }

  if (params.dashboardSavedStatus) {
    if (!params.customName) throw new Error("Missing 'name' parameter");
    updatedDashboardId = await dashboardService.saveDashboardCopy(
      updatedDashboardId,
      purchaseOrderFolderId,
      params.customName
    );
    await dashboardService.updateDashboard(
      updatedDashboardId,
      originalDashboardId,
      selectedColumns,
      selectedFilterDimensions,
      filtersFromRequest,
      dimensionToNameMap
    );
  }

  if (params.switchDashboardStatus && params.selectedDashboardId) {
    console.log(
      'before switch currentDashboardId is ',
      updatedDashboardId,
      ' and selectedDashboardID is ',
      params.selectedDashboardId
    );
    updatedDashboardId = params.selectedDashboardId;
    console.log(
      'after switch currentDashboardId is ',
      updatedDashboardId,
      ' and selectedDashboardID is ',
      params.selectedDashboardId
    );
  }

  return updatedDashboardId;
}

export function validateMeasure(selectedMeasure: string, allowedMeasures: string[]): void {
  if (!allowedMeasures.includes(selectedMeasure)) {
    throw new Error(`Invalid measure: ${selectedMeasure}`);
  }
}

export async function getDashboardFilters(sdk: any, dashboardId: string) {
  const dashboard = await sdk.ok(sdk.dashboard(dashboardId));
  return dashboard.dashboard_filters?.map((filter: any) => ({
    name: filter.name,
    title: filter.title,
    type: filter.type,
    dimension: filter.dimension,
    allow_multiple_values: filter.allow_multiple_values,
    required: filter.required,
    default_value: filter.default_value,
  })) || [];
}

export function getUniqueDimensions(defaultFilters: any[]): string[] {
  return [...new Set(
    defaultFilters
      .map((filter) => filter.dimension)
      .filter((dim): dim is string => dim !== null && dim !== undefined)
  )];
}

export function getFilterDimensions(rawParams: string[], uniqueDimensions: string[]): string[] {
  if (rawParams.length > 0) {
    return rawParams.filter((dim): dim is string => dim !== null && dim !== undefined);
  } else {
    return uniqueDimensions;
  }
}

export async function getDashboardListForUI(sdk: any, folderId: string) {
  const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: folderId }));
  return dashboardsInFolder.map((d: any) => ({ id: d.id!, title: d.title! }));
}
