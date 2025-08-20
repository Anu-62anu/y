import { sdk, authenticate } from '../sdk-config';
import { generateDashboardSummary } from '../ai-summary';
import { 
  buildNameToDimensionMap, 
  createDimensionToNameMap, 
  getDefaultFilterValues,
  processCleanedFilters,
  buildFinalFilters,
  buildFilterParamsMap,
  buildEmbedUrl
} from '../filter-utils';
import { processDateFilters, extractDateFilterCounts} from '../date-utils';
import {
  handleDashboardOperations,
  validateMeasure,
  getDashboardFilters,
  getUniqueDimensions,
  getFilterDimensions,
  getDashboardListForUI
} from '../dashboard-manager';
import { parseCommonRequestParams, logRequestInfo } from '../request-parser';
import {
  buildSuccessResponse,
  buildErrorResponse,
  buildDashboardExperimentResponse
} from '../response-builder';
import { DashboardService } from '../dashboardservice';

function getDashboardConfig() {
  const configString = process.env.DASHBOARD_EXPERIMENT_CONFIG;
  console.log('configString ',configString);
  if (!configString) {
    throw new Error('VOUCHERS_CONFIG not found in environment variables');
  }
  return JSON.parse(configString);
}

export async function POST(request: Request) {
  try {
    // Authenticate SDK session
    await authenticate();
    
    const { searchParams } = new URL(request.url);
    logRequestInfo(searchParams, request.url);

    const config = getDashboardConfig();
    const dashboardService = new DashboardService(sdk, config);

    // const dashboard_check = await sdk.ok(sdk.dashboard("DH12Ff7RHYkX7Iu8PUhHd5"));
    // const originalDashboardId =  dashboard_check.id!;
    // console.log('original dashboard is ',originalDashboardId);
         
    // Get configuration from service
    const originalDashboardId = config.originalDashboardId;
    const targetFolderId =  await dashboardService.getPersonalFolderId();
    console.log('targetFolder id from the code is ', targetFolderId);
    // const targetFolderId = config.targetFolderId;
    const defaultMeasure = config.defaultMeasure;
    const allowedMeasures = config.allowedMeasures;

    // Parse request parameters
    const parsedRequest = parseCommonRequestParams(
      searchParams, 
      originalDashboardId, 
      defaultMeasure, 
      []
    );

    // Validate measure
    validateMeasure(parsedRequest.selectedMeasure, allowedMeasures);
   
    const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);

    // Get default columns and filter mappings
    const { default_columns: actualDefaultColumns, filterNameMap } = 
      await dashboardService.getDefaultColumnsAndFilterNameMap(
        originalDashboardId
      );

    const selectedColumns = parsedRequest.selectedColumns.length > 0 
      ? parsedRequest.selectedColumns 
      : actualDefaultColumns;

    // Get original dashboard filters for mapping
    const orig_defaultFilters = await getDashboardFilters(sdk, originalDashboardId);
    const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, actualDefaultColumns);
    const dimensionToNameMap = createDimensionToNameMap(nameToDimensionMap);

    // Handle dashboard operations (update, save, switch)
    let currentDashboardId = await handleDashboardOperations(
      dashboardService,
      parsedRequest.currentDashboardId,
      originalDashboardId,
      selectedColumns,
      parsedRequest.selectedFilterDimensions,
      parsedRequest.filtersFromRequest,
      dimensionToNameMap,
      purchaseOrderFolderId,
      {
        dashboardUpdateStatus: parsedRequest.dashboardUpdateStatus,
        dashboardSavedStatus: parsedRequest.dashboardSavedStatus,
        switchDashboardStatus: parsedRequest.switchDashboardStatus,
        selectedDashboardId: parsedRequest.selectedDashboardId,
        customName: parsedRequest.customName
      }
    );

    // Get current dashboard filters
    let defaultFilters = await getDashboardFilters(sdk, currentDashboardId);
    const allKnownDimensions = Object.keys(dimensionToNameMap);
    console.log('defaultFilers from sdk ',defaultFilters);
    console.log('allKnowndiemsions are ',allKnownDimensions);
    
    const uniqueDimensions = getUniqueDimensions(defaultFilters);
    // Get all dimensions from defaultFilters (all dashboard filters)
const allFilterDimensions = defaultFilters.map((f: { dimension: string }) => f.dimension);

// But only let user edit selected ones
const editableFilterDimensions = getFilterDimensions(
  parsedRequest.selectedFilterDimensions,
  uniqueDimensions
);

    // Process filters
    let defaultFilterValues = getDefaultFilterValues(defaultFilters);
    const baseFilters = config.baseFilters || {};

    defaultFilterValues = {
      ...defaultFilterValues,
      ...baseFilters
    };
    // defaultFilterValues = getDefaultFilterValues(defaultFilters);
    console.log('default filter values ',defaultFilterValues);
    console.log('filters dimensions ',allFilterDimensions, );
    
    
    // Get filter values
    const dimensionValuesMap = await dashboardService.getFilterValues(
      allFilterDimensions, 
      parsedRequest.selectedMeasure
    );
    const filtersWithValues = defaultFilters.map((filter: any) => {
      const match = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
      return {
        ...filter,
        values: match?.values || [],
      };
    });
    console.log('dimension map ', dimensionValuesMap);
// console.log('filters with values are ',filtersWithValues);

     const dateFilterCounts = extractDateFilterCounts(filtersWithValues);

    
    // Process date filters with enhanced handling
    const processedDateFilters = processDateFilters(
      parsedRequest.selectedFilterDimensions,
      parsedRequest.filtersFromRequest,
      filterNameMap
    );

    // Process all cleaned filters
    const cleanedFilters = processCleanedFilters(
      parsedRequest.selectedFilterDimensions,
      parsedRequest.filtersFromRequest,
      filterNameMap,
      nameToDimensionMap
    );

    // Merge processed date filters with cleaned filters
    const mergedFilters = {
      ...cleanedFilters,
      ...processedDateFilters,
     
    };

    // console.log('date filter counts ',dateFilterCounts, ' processedDateFilters ',processedDateFilters);

    // Build final filters
    
    const finalFilters = buildFinalFilters(defaultFilterValues, mergedFilters);
    
    console.log('Final filters applied:', finalFilters);
    // Extract date filter counts for charts
   

    // Build filter params map for embed URL
    const filterParamsMap = buildFilterParamsMap(finalFilters, dimensionToNameMap);

    // Build embed URL
    const embedUrl = buildEmbedUrl(
      process.env.LOOKER_EMBED_BASE_URL!,
      currentDashboardId,
      filterParamsMap
    );

    // Get dashboard list for UI
    const dashboardListForUI = await getDashboardListForUI(sdk, purchaseOrderFolderId);
    // Generate AI Summary
    const summary = await generateDashboardSummary(
      sdk, 
      currentDashboardId, 
      null, 
      'analyst', 
      finalFilters,
      filterNameMap
    );

    // Build and return response
    const responseData = buildDashboardExperimentResponse(
      embedUrl,
      filtersWithValues,
      currentDashboardId,
      dashboardListForUI,
      actualDefaultColumns,
      summary,
      dateFilterCounts,
      nameToDimensionMap
    );

    return buildSuccessResponse(responseData);

  } catch (error: any) {
    return buildErrorResponse(error);
  }
}
