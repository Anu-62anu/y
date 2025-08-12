// import { sdk, authenticate } from '../sdk-config';
// import { generateDashboardSummary } from '../ai-summary';
// import { 
//   buildNameToDimensionMap, 
//   createDimensionToNameMap, 
//   getDefaultFilterValues,
//   processCleanedFilters,
//   buildFinalFilters,
//   buildFilterParamsMap,
//   buildEmbedUrl
// } from '../filter-utils';
// import { processDateFilters, extractDateFilterCounts} from '../date-utils';
// import {
//   handleDashboardOperations,
//   validateMeasure,
//   getDashboardFilters,
//   getUniqueDimensions,
//   getFilterDimensions,
//   getDashboardListForUI
// } from '../dashboard-manager';
// import { parseCommonRequestParams, logRequestInfo } from '../request-parser';
// import {
//   buildSuccessResponse,
//   buildErrorResponse,
//   buildDashboardExperimentResponse
// } from '../response-builder';
// import { DashboardService } from '../dashboardservice';

// export async function POST(request: Request) {
//   try {
//     // Authenticate SDK session
//     await authenticate();
    
//     const { searchParams } = new URL(request.url);
//     logRequestInfo(searchParams, request.url);

//     // Configuration constants
//     const originalDashboardId = "237";
//     const targetFolderId = "30";
//     const defaultMeasure = "base_explore.po_count";
//     const default_columns: string[] = []; // Will be populated from dashboardService
//     const allowedMeasures = [
//       "base_explore.po_count",
//       "base_explore.total_spend", 
//       "base_explore.volume",
//       "base_explore.po_last_dispatched",
//     ];

//     // Parse request parameters
//     const parsedRequest = parseCommonRequestParams(
//       searchParams, 
//       originalDashboardId, 
//       defaultMeasure, 
//       default_columns
//     );

//     // Validate measure
//     validateMeasure(parsedRequest.selectedMeasure, allowedMeasures);

//     // Initialize dashboard service
//     const dashboardService = new DashboardService(sdk, 'open_po');
//     const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);

//     // Get default columns and filter mappings
//     const { default_columns: actualDefaultColumns, filterNameMap } = 
//       await dashboardService.getDefaultColumnsAndFilterNameMap(
//         originalDashboardId,
//         "Open PO Details"
//       );

//     const selectedColumns = parsedRequest.selectedColumns.length > 0 
//       ? parsedRequest.selectedColumns 
//       : actualDefaultColumns;

//     // Get original dashboard filters for mapping
//     const orig_defaultFilters = await getDashboardFilters(sdk, originalDashboardId);
//     const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, actualDefaultColumns);
//     const dimensionToNameMap = createDimensionToNameMap(nameToDimensionMap);

//     // Handle dashboard operations (update, save, switch)
//     let currentDashboardId = await handleDashboardOperations(
//       dashboardService,
//       parsedRequest.currentDashboardId,
//       originalDashboardId,
//       selectedColumns,
//       parsedRequest.selectedFilterDimensions,
//       parsedRequest.filtersFromRequest,
//       dimensionToNameMap,
//       purchaseOrderFolderId,
//       {
//         dashboardUpdateStatus: parsedRequest.dashboardUpdateStatus,
//         dashboardSavedStatus: parsedRequest.dashboardSavedStatus,
//         switchDashboardStatus: parsedRequest.switchDashboardStatus,
//         selectedDashboardId: parsedRequest.selectedDashboardId,
//         customName: parsedRequest.customName
//       }
//     );

//     // Get current dashboard filters
//     const defaultFilters = await getDashboardFilters(sdk, currentDashboardId);
//     const uniqueDimensions = getUniqueDimensions(defaultFilters);
//     const filterDimensions = getFilterDimensions(
//       parsedRequest.selectedFilterDimensions, 
//       uniqueDimensions
//     );

//     // Get filter values
//     const dimensionValuesMap = await dashboardService.getFilterValues(
//       filterDimensions, 
//       parsedRequest.selectedMeasure
//     );

//     const filtersWithValues = defaultFilters.map((filter: any) => {
//       const match = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
//       return {
//         ...filter,
//         values: match?.values || [],
//       };
//     });

//     // Extract date filter counts for charts
//     const dateFilterCounts = extractDateFilterCounts(filtersWithValues);

//     // Process filters
//     const defaultFilterValues = getDefaultFilterValues(defaultFilters);
    
//     // Process date filters with enhanced handling
//     const processedDateFilters = processDateFilters(
//       parsedRequest.selectedFilterDimensions,
//       parsedRequest.filtersFromRequest,
//       filterNameMap
//     );

//     // Process all cleaned filters
//     const cleanedFilters = processCleanedFilters(
//       parsedRequest.selectedFilterDimensions,
//       parsedRequest.filtersFromRequest,
//       filterNameMap,
//       nameToDimensionMap
//     );

//     // Merge processed date filters with cleaned filters
//     const mergedFilters = {
//       ...cleanedFilters,
//       ...processedDateFilters
//     };

//     // Build final filters
//     const finalFilters = buildFinalFilters(defaultFilterValues, mergedFilters);
    
//     console.log('Final filters applied:', finalFilters);

//     // Build filter params map for embed URL
//     const filterParamsMap = buildFilterParamsMap(finalFilters, dimensionToNameMap);

//     // Build embed URL
//     const embedUrl = buildEmbedUrl(
//       process.env.LOOKER_EMBED_BASE_URL!,
//       currentDashboardId,
//       filterParamsMap
//     );

//     // Get dashboard list for UI
//     const dashboardListForUI = await getDashboardListForUI(sdk, purchaseOrderFolderId);

    
//     // Generate AI Summary
//     const summary = await generateDashboardSummary(
//       sdk, 
//       currentDashboardId, 
//       null, 
//       'analyst', 
//       finalFilters,
//       filterNameMap
//     );

//     // Build and return response
//     const responseData = buildDashboardExperimentResponse(
//       embedUrl,
//       filtersWithValues,
//       currentDashboardId,
//       dashboardListForUI,
//       actualDefaultColumns,
//       summary,
//       dateFilterCounts,
//       nameToDimensionMap
//     );

//     return buildSuccessResponse(responseData);

//   } catch (error: any) {
//     return buildErrorResponse(error);
//   }
// }
