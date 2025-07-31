import { authenticate } from '../sdk-config';
import { parseRequestParams, validateMeasure } from '../request-parser';
import { processChatInput } from '../chat-handler';
import { DashboardManager } from '../dashboard-manager';
import {
  buildNameToDimensionMap,
  buildDimensionToNameMap,
  getDefaultFilterValues,
  buildFiltersWithValues,
  processFilters,
  buildFilterParamsMap,
  buildQueryParams
} from '../filter-utils';
import { buildEmbedUrl, buildSuccessResponse, buildErrorResponse } from '../response-builder';
 
export async function POST(request: Request) {
  console.log('________________________________________________________________________________________________________________');
 
  try {
    await authenticate();
   
    const { searchParams } = new URL(request.url);
    console.log('Received Query Params:', Object.fromEntries(searchParams));
   
    // Parse request parameters
    const params = parseRequestParams(searchParams);
    validateMeasure(params.selectedMeasure);
   
    // Initialize dashboard manager
    const dashboardManager = new DashboardManager();
   
    // Setup dashboard and get initial data
    const { purchaseOrderFolderId, default_columns, filterNameMap } = await dashboardManager.setupDashboard(
      params.targetFolderId,
      params.originalDashboardId
    );
    params.selectedColumns = searchParams.getAll("columns") || default_columns;
   
    // Get original dashboard filters and build mappings
    const orig_defaultFilters = await dashboardManager.getDashboardFilters(params.originalDashboardId);
    const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, default_columns);
    const dimensionToNameMap = buildDimensionToNameMap(nameToDimensionMap);
   
    // Process chat input if needed
    const parsedParams = await processChatInput(params.chatStatus, params.chatInput, nameToDimensionMap);
   
    // Apply chat filters if available
    if (parsedParams.apply_filters_status && parsedParams.filters) {
      params.filtersFromRequest = { ...params.filtersFromRequest, ...parsedParams.filters };
    }
   
    // Handle dashboard operations
    let currentDashboardId = params.currentDashboardId;
   
    if (params.dashboardUpdateStatus) {
      await dashboardManager.updateDashboard(
        currentDashboardId,
        params.originalDashboardId,
        params.selectedColumns,
        params.selectedFilterDimensions,
        params.filtersFromRequest,
        dimensionToNameMap
      );
    }
   
    if (params.dashboardSavedStatus) {
      const customName = searchParams.get("dashboard_title");
      if (!customName) throw new Error("Missing 'name' parameter");
     
      currentDashboardId = await dashboardManager.saveDashboardCopy(
        currentDashboardId,
        purchaseOrderFolderId,
        customName
      );
     
      await dashboardManager.updateDashboard(
        currentDashboardId,
        params.originalDashboardId,
        params.selectedColumns,
        params.selectedFilterDimensions,
        params.filtersFromRequest,
        dimensionToNameMap
      );
    }
   
    if (params.switchDashboardStatus && params.selectedDashboardId) {
      currentDashboardId = params.selectedDashboardId;
    }
   
    // Log dashboard elements for debugging
    await dashboardManager.logDashboardElements(currentDashboardId);
   
    // Get current dashboard filters and process them
    const defaultFilters = await dashboardManager.getDashboardFilters(currentDashboardId);
    const uniqueDimensions = [...new Set(
      defaultFilters
        .map((filter) => filter.dimension)
        .filter((dim): dim is string => dim !== null && dim !== undefined)
    )];
   
    let filterDimensions: string[];
    const rawParams = searchParams.getAll("filterDimensions");
    if (rawParams.length > 0) {
      filterDimensions = rawParams.filter((dim): dim is string => dim !== null && dim !== undefined);
    } else {
      filterDimensions = uniqueDimensions;
    }
   
    // Get filter values and date range counts
    const dimensionValuesMap = await dashboardManager.getFilterValues(filterDimensions, params.selectedMeasure);
    const dateRangeCountsMap = await dashboardManager.getDateRangeCounts(filterDimensions, params.selectedMeasure);
   
    const filtersWithValues = buildFiltersWithValues(defaultFilters, dimensionValuesMap, dateRangeCountsMap);
   
    // Process and build final filters
    const defaultFilterValues = getDefaultFilterValues(defaultFilters);
    const cleanedFilters = processFilters(
      params.selectedFilterDimensions,
      params.filtersFromRequest,
      filterNameMap,
      nameToDimensionMap
    );
   
    console.log('default filter values ', defaultFilterValues);
    console.log('cleanedFilters:', cleanedFilters);
   
    let finalFilters = {
      ...defaultFilterValues,
      ...cleanedFilters
    };
   
    if (
      parsedParams &&
      parsedParams.apply_filters_status &&
      parsedParams.filters &&
      Object.keys(parsedParams.filters).length > 0
    ) {
      finalFilters = {
        ...defaultFilterValues,
        ...cleanedFilters,
        ...parsedParams.filters,
      };
    }
   
    // Build query parameters and embed URL
    const filterParamsMap = buildFilterParamsMap(finalFilters, dimensionToNameMap, params.chatStatus);
    console.log('fitlerParamsMap ', filterParamsMap);
   
    const queryParams = buildQueryParams(filterParamsMap);
    console.log('queryParams ', queryParams);
   
    const embedUrl = buildEmbedUrl(currentDashboardId, queryParams);
    console.log('embedUrl is ', embedUrl);
   
    // Get dashboard list for UI
    const dashboardListForUI = await dashboardManager.getDashboardsInFolder(purchaseOrderFolderId);
   
    // Build and return response
    return buildSuccessResponse(
      embedUrl,
      filtersWithValues,
      currentDashboardId,
      dashboardListForUI,
      default_columns,
      nameToDimensionMap
    );
   
  } catch (error: any) {
    return buildErrorResponse(error);
  }
}
 
