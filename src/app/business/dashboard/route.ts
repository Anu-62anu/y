import { NextResponse } from 'next/server';
import { sdk, authenticate } from '../login/sdk-config';
import { generateDashboardSummary } from '../AI/ai-summary';
import { DashboardService } from './dashboardservice';
import {
  buildNameToDimensionMap,
  createDimensionToNameMap,
  getDefaultFilterValues,
  processCleanedFilters,
  buildFinalFilters,
  buildFilterParamsMap,
} from './filter-utils';

import { processDateFilters, extractDateFilterCounts } from './date-utils';
import { processChatInput } from '../AI/chat-handler';
import {
  handleDashboardOperations,
  validateMeasure,
  getDashboardFilters,
  getUniqueDimensions,
  getFilterDimensions,
  getDashboardListForUI,
} from './dashboard-manager';
import {
  parseCommonRequestParams,
  parseVouchersSpecificParams,
  logRequestInfo,
} from './request-parser';
import {
  buildSuccessResponse,
  buildErrorResponse,
  buildVouchersResponse,
} from './response-builder';
import crypto from 'crypto';

function getDashboardConfig(type: string) {
  const map: Record<string, string | undefined> = {
    vouchers: process.env.VOUCHERS_CONFIG,
    purchase_order: process.env.PURCHASE_ORDER_CONFIG,
    match_exceptions: process.env.MATCH_EXCEPTIONS_CONFIG,
    item: process.env.ITEM_CONFIG,
    dashboard_experiment: process.env.DASHBOARD_EXPERIMENT_CONFIG,
  };
  const configString = map[type];
  if (!configString) {
    throw new Error(`${type.toUpperCase()}_CONFIG not found in environment variables`);
  }
  console.log('Using config for ', type, ': ', configString);
  return JSON.parse(configString);
}

interface SSOParams {
  nonce: string;
  time: number;
  session_length: number;
  external_user_id: string;
  permissions: string[];
  models: string[];
  group_ids?: number[];
  external_group_id?: string;
  user_attributes?: Record<string, any>;
  access_filters: Record<string, any>;
}

// Function to generate Looker SSO embed URL
function generateSSOEmbedUrl(
  dashboardId: string,
  filterParams: Record<string, string>,
  userId: string = process.env.LOOKER_EMBED_USER_ID || 'default_user',
): string {
  const host = process.env.LOOKER_EMBED_HOST;
  const secret = process.env.LOOKER_EMBED_SECRET;
  const embedDomain = process.env.EMBED_DOMAIN!;
  if (!host || !secret) {
    throw new Error('Missing LOOKER_EMBED_HOST or LOOKER_EMBED_SECRET environment variables');
  }


  const nonce = crypto.randomBytes(16).toString('base64');
  const time = Math.floor(Date.now() / 1000);
  const session_length = 3600; // 1 hour session

  const ssoParams: SSOParams = {
    nonce,
    time,
    session_length,
    external_user_id: userId,
    permissions: ['access_data', 'see_looks', 'see_user_dashboards'],
    models: ['supply_chain'], // Updated to match your working URL
    group_ids: [], // Optional: Add group IDs if needed
    external_group_id: 'group1', // Optional: External group ID
    user_attributes: {}, // Optional: Add user attributes
    access_filters: {}, // Optional: Add access filters
  };

  const path = `/embed/dashboards/${dashboardId}`;
  const urlParams = new URLSearchParams({
    nonce: encodeURIComponent(ssoParams.nonce),
    time: ssoParams.time.toString(),
    session_length: ssoParams.session_length.toString(),
    external_user_id: encodeURIComponent(ssoParams.external_user_id),
    permissions: encodeURIComponent(ssoParams.permissions.join(',')),
    models: encodeURIComponent(ssoParams.models.join(',')),
    access_filters: encodeURIComponent(JSON.stringify(ssoParams.access_filters)),
    embed_domain: encodeURIComponent(embedDomain), // Add embed_domain explicitly
    allow_login_screen: 'true',
  });

  if (ssoParams.group_ids?.length) {
    urlParams.set('group_ids', encodeURIComponent(ssoParams.group_ids.join(',')));
  }
  if (ssoParams.external_group_id) {
    urlParams.set('external_group_id', encodeURIComponent(ssoParams.external_group_id));
  }
  if (ssoParams.user_attributes && Object.keys(ssoParams.user_attributes).length) {
    urlParams.set('user_attributes', encodeURIComponent(JSON.stringify(ssoParams.user_attributes)));
  }
  if (Object.keys(filterParams).length) {
    Object.entries(filterParams).forEach(([key, value]) => {
      urlParams.set(key, value);
    });
  }

  const stringToSign = [
    host,
    path,
    ssoParams.nonce,
    ssoParams.time.toString(),
    ssoParams.session_length.toString(),
    ssoParams.external_user_id,
    ssoParams.permissions.join(','),
    ssoParams.models.join(','),
    ssoParams.group_ids?.join(',') || '',
    ssoParams.external_group_id || '',
    JSON.stringify(ssoParams.user_attributes || {}),
    JSON.stringify(ssoParams.access_filters),
  ].join('\n');

  const signature = crypto
    .createHmac('sha1', secret)
    .update(stringToSign)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  urlParams.set('signature', encodeURIComponent(signature));
 

  return `https://${host}${path}?${urlParams.toString()}`;
}

export async function POST(request: Request) {
  try {
    await authenticate();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("dashboard") || "vouchers";
    searchParams.delete("dashboard");
    logRequestInfo(searchParams, request.url);

    // Configuration constants
    const config = getDashboardConfig(type);
    const dashboardService = new DashboardService(sdk, config);
   
    //const dashboard_check = await sdk.ok(sdk.dashboard("ZzTOqHg25BcG9jQwMbOqjC"));
    //const originalDashboardId =  dashboard_check.id!;
    //console.log('original dashboard is ',originalDashboardId);
   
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
      [],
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
      commonParams.filtersFromRequest,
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
        customName: commonParams.customName,
      },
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
      filterNameMap,
    );

    // Process all other filters
    const cleanedFilters = processCleanedFilters(
      commonParams.selectedFilterDimensions,
      updatedFilters,
      filterNameMap,
      nameToDimensionMap,
    );

    // Merge date filters with other filters
    const allCleanedFilters = { ...cleanedFilters, ...processedDateFilters };

    // Build final filters
    const finalFilters = buildFinalFilters(
      defaultFilterValues,
      allCleanedFilters,
      parsedParams,
    );

    console.log('Final filters:', finalFilters);

    // Build filter params map for embed URL
    const filterParamsMap = buildFilterParamsMap(
      finalFilters,
      dimensionToNameMap,
      voucherParams.chatStatus,
    );

    console.log('Filter params map:', filterParamsMap);

    // Build SSO embed URL
    const embedUrl = generateSSOEmbedUrl(currentDashboardId, filterParamsMap);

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