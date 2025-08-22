import { NextResponse } from 'next/server';
import { sdk, authenticate } from '../sdk-config';
import { generateDashboardSummary } from '../ai-summary';
import { DashboardService } from '../dashboardservice';
import {
  buildNameToDimensionMap,
  createDimensionToNameMap,
  getDefaultFilterValues,
  processCleanedFilters,
  buildFinalFilters,
  buildFilterParamsMap,
  buildEmbedUrl
} from '../filter-utils';
import { processDateFilters, extractDateFilterCounts } from '../date-utils';
import { processChatInput } from '../chat-handler';
import {
  handleDashboardOperations,
  validateMeasure,
  getDashboardFilters,
  getUniqueDimensions,
  getFilterDimensions,
  getDashboardListForUI
} from '../dashboard-manager';
import {
  parseCommonRequestParams,
  parseVouchersSpecificParams,
  logRequestInfo
} from '../request-parser';
import {
  buildSuccessResponse,
  buildErrorResponse,
  buildVouchersResponse
} from '../response-builder';

function getDashboardConfig() {
  const configString = process.env.PURCHASE_ORDER_CONFIG;
  if (!configString) {
    throw new Error('VOUCHERS_CONFIG not found in environment variables');
  }
  return JSON.parse(configString);
}

export async function POST(request: Request) {
  try {
    await authenticate();
    
    const { searchParams } = new URL(request.url);
    logRequestInfo(searchParams, request.url);

    const config = getDashboardConfig();
    console.log('config is ', config);
    const dashboardService = new DashboardService(sdk, config);
    
    // const dashboard_check = await sdk.ok(sdk.dashboard("BaIKCoHyHZMPTGbvXxD7KP"));
    // const originalDashboardId =  dashboard_check.id!;
    // console.log('original dashboard is ',originalDashboardId);
    
    // Get configuration from service
    const originalDashboardId = await dashboardService.findDashboardInNestedPath(config.masterDashboardPath,config.originalDashboardName);
    console.log('original dashboard from the code is  ',originalDashboardId);
    const targetFolderId =  await dashboardService.getPersonalFolderId();
    console.log('targetFolder id from the code is ', targetFolderId);

    // const targetFolderId = config.targetFolderId;
    const defaultMeasure = config.defaultMeasure;
    const allowedMeasures = config.allowedMeasures;
    // Parse request parameters
    const commonParams = parseCommonRequestParams(
      searchParams,
      originalDashboardId,
      defaultMeasure,
      []
    );
    
    const voucherParams = parseVouchersSpecificParams(searchParams);
    // Validate measure
    validateMeasure(commonParams.selectedMeasure, allowedMeasures);
    // Initialize services
    const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);
    // Get default configuration
    const { default_columns, filterNameMap } = await dashboardService.getDefaultColumnsAndFilterNameMap(
      originalDashboardId
    );
    // console.log('default columns ',default_columns, ' filterNamp map is ',filterNameMap);
    
    const selectedColumns = commonParams.selectedColumns.length > 0 
      ? commonParams.selectedColumns 
      : default_columns;

    // Get original dashboard filters for mapping
    const orig_defaultFilters = await getDashboardFilters(sdk, originalDashboardId);
    const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, default_columns);
    const dimensionToNameMap = createDimensionToNameMap(nameToDimensionMap);

    // Process chat input if present
    const { parsedParams, updatedFilters } = await processChatInput(
      voucherParams.chatStatus,
      voucherParams.chatInput,
      nameToDimensionMap,
      commonParams.filtersFromRequest
    );

    // Handle dashboard operations (update, save, switch)
    let currentDashboardId = await handleDashboardOperations(
      dashboardService,
      commonParams.currentDashboardId,
      originalDashboardId,
      selectedColumns,
      commonParams.selectedFilterDimensions,
      updatedFilters,
      dimensionToNameMap,
      purchaseOrderFolderId,
      {
        dashboardUpdateStatus: commonParams.dashboardUpdateStatus,
        dashboardSavedStatus: commonParams.dashboardSavedStatus,
        switchDashboardStatus: commonParams.switchDashboardStatus,
        selectedDashboardId: commonParams.selectedDashboardId,
        customName: commonParams.customName
      }
    );

    // Get current dashboard filters
    const defaultFilters = await getDashboardFilters(sdk, currentDashboardId);
    const uniqueDimensions = getUniqueDimensions(defaultFilters);
    // const filterDimensions = getFilterDimensions(commonParams.selectedFilterDimensions, uniqueDimensions);
    let filterDimensions: string[];
    const rawParams = searchParams.getAll("filterDimensions");
    if (rawParams.length > 0) {
      filterDimensions = rawParams.filter((dim): dim is string => dim !== null && dim !== undefined);
    } else {
      filterDimensions = uniqueDimensions;
    }
    // Get filter values and date range counts
    const dimensionValuesMap = await dashboardService.getFilterValues(filterDimensions, commonParams.selectedMeasure);
    const dateRangeCountsMap = await dashboardService.getDateRangeCounts(filterDimensions, commonParams.selectedMeasure);

    // Build filters with values
    const filtersWithValues = defaultFilters
      .filter((filter: any) => filterDimensions.includes(filter.dimension)) // Only include selected dimensions
      .map((filter: any) => {
        const valueMatch = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
        const countMatch = dateRangeCountsMap.find((d) => d.dimension === filter.dimension);
        return {
          ...filter,
          title: filter.name || filter.title || filter.dimension,
          values: valueMatch?.values || [],
          ...(countMatch?.counts && { counts: countMatch.counts }),
        };
      })
      .sort((a: any, b : any) => {
        // Sort according to the order in filterDimensions array
        const indexA = filterDimensions.indexOf(a.dimension);
        const indexB = filterDimensions.indexOf(b.dimension);
        return indexA - indexB;
    });

    // Process filters
    const defaultFilterValues = getDefaultFilterValues(defaultFilters);
    
    // Process date filters first
    const processedDateFilters = processDateFilters(
      commonParams.selectedFilterDimensions,
      updatedFilters,
      filterNameMap
    );

    // Process all other filters
    const cleanedFilters = processCleanedFilters(
      commonParams.selectedFilterDimensions,
      updatedFilters,
      filterNameMap,
      nameToDimensionMap
    );

    // Merge date filters with other filters
    const allCleanedFilters = { ...cleanedFilters, ...processedDateFilters };

    // Build final filters
    const finalFilters = buildFinalFilters(
      defaultFilterValues,
      allCleanedFilters,
      parsedParams
    );

    console.log('Final filters:', finalFilters);

    // Build filter params map for embed URL
    const filterParamsMap = buildFilterParamsMap(
      finalFilters,
      dimensionToNameMap,
      voucherParams.chatStatus
    );

    console.log('Filter params map:', filterParamsMap);

    // Build embed URL
    const embedUrl = buildEmbedUrl(
      process.env.LOOKER_EMBED_BASE_URL!,
      currentDashboardId,
      filterParamsMap
    );

    console.log('Embed URL:', embedUrl);

    // Get dashboard list for UI
    const dashboardListForUI = await getDashboardListForUI(sdk, purchaseOrderFolderId);

    // Extract date filter counts for UI
    const dateFilterCounts = extractDateFilterCounts(filtersWithValues);

    // Generate AI Summary
    const summary = await generateDashboardSummary(
      sdk, 
      currentDashboardId, 
      null, 
      'analyst', 
      finalFilters,
      filterNameMap
    );

    // Build response data
    const responseData = buildVouchersResponse(
      embedUrl,
      filtersWithValues,
      currentDashboardId,
      dashboardListForUI,
      default_columns,
      dateFilterCounts,
      nameToDimensionMap,
      summary,
    );

    return buildSuccessResponse(responseData);

  } catch (error: any) {
    return buildErrorResponse(error);
  }
}
