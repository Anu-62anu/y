
import { query, update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { parseNaturalLanguageWithAI } from '../ParseWithAI';
import { DashboardService } from '../dashboardservice';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

class EnvConfig extends NodeSettings {
  constructor(settings: IApiSettings) {
    super('', settings);
  }
  readConfig(): IApiSection {
    return {
      client_id: process.env.LOOKERSDK_CLIENT_ID!,
      client_secret: process.env.LOOKERSDK_CLIENT_SECRET!,
    };
  }
}

const sdk = LookerNodeSDK.init40(
  new EnvConfig({
    base_url: process.env.LOOKER_EMBED_BASE_URL!,
    verify_ssl: process.env.LOOKERSDK_VERIFY_SSL === 'true',
    timeout: Number(process.env.LOOKERSDK_TIMEOUT) || 60,
  } as IApiSettings)
);

async function authenticate() {
  try {
    const session = await sdk.authSession.login();
    console.log('Looker SDK authenticated successfully!');
  } catch (error) {
    console.error('Looker Authentication Failed:', error);
    throw error;
  }
}

type PresetPrompt = {
  id: string;
  title: string;
  description: string;
  prompt: string;
};

interface DashboardElement {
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

interface ParsedParams {
  apply_filters_status: boolean;
  filters: Record<string, string>;
}

function buildNameToDimensionMap(defaultFilters: any[], defaultColumns: string[]) {
  const nameToDimensionMap: Record<string, string> = {};
  defaultFilters.forEach((filter) => {
    if (filter.title && filter.dimension) {
      nameToDimensionMap[filter.title] = filter.dimension;
    }
  });
  defaultColumns.forEach((col) => {
    if (!Object.values(nameToDimensionMap).includes(col)) {
      nameToDimensionMap[col] = col;
    }
  });
  return nameToDimensionMap;
}



interface DashboardFilter {
  name: string;
  title: string;
  type: string;
  dimension: string | undefined;
  allow_multiple_values: boolean;
  required: boolean;
}

interface FilterValueMap {
  dimension: string;
  values: string[];
}

interface DateRangeCount {
  dimension: string;
  counts: Record<string, number>;
}

function getRelativeDateRangeDays(days: number, latestDate: string): { start: string; end: string } {
  const now = new Date(latestDate);
  const start = new Date(now);
  start.setDate(now.getDate() - days);
  return {
    start: start.toISOString().split('T')[0],
    end: now.toISOString().split('T')[0],
  };
}



interface RunQueryParams {
  query_id: string;
  result_format: string;
  filters?: Record<string, string>;
}

export async function POST(request: Request) {
  console.log('________________________________________________________________________________________________________________');
  try {
    await authenticate();
    const { searchParams } = new URL(request.url);
    console.log('Received Query Params:', Object.fromEntries(searchParams));
    const selectedMeasure = searchParams.get("measure") || "base_explore.count";
    const originalDashboardId = "210" //  "15"; //'8';
    let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
    const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
    const dashboardSavedStatus = searchParams.get("dashboard_save") === "true";
    const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
    const saveWorkStatus = searchParams.get("save_work_status") === "true";
    const chatStatus = searchParams.get("chat_status") === "true";
    const chatInput = searchParams.get("chat_input") || "";
    const selectedDashboardId = searchParams.get("selected_dashboard_id");
    let filtersFromRequest = Object.fromEntries(searchParams.entries());
    const targetFolderId = "30" // "17";
    const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
    const dateRangeStatusRaw = searchParams.get("date_range_status");

    const dashboardService = new DashboardService(sdk, 'vouchers');
    const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);
    const { default_columns, filterNameMap } = await dashboardService.getDefaultColumnsAndFilterNameMap(originalDashboardId, "Voucher");
    const selectedColumns = searchParams.getAll("columns") || default_columns;
    const orig_dashboard = await sdk.ok(sdk.dashboard(originalDashboardId)); // virGuc2Ibr64MPqoFfzBWW
    const orig_defaultFilters = orig_dashboard.dashboard_filters?.map((filter: any) => ({
      name: filter.name,
      title: filter.title,
      type: filter.type,
      dimension: filter.dimension,
      allow_multiple_values: filter.allow_multiple_values,
      required: filter.required,
      default_value: filter.default_value,
    })) || [];
    const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, default_columns);
    const dimensionToNameMap = Object.entries(nameToDimensionMap).reduce((acc, [name, dimension]) => {
      acc[dimension] = name;
      return acc;
    }, {} as Record<string, string>);
    let parsedParams: ParsedParams = {
      apply_filters_status: false,
      filters: {},
    };
    if (chatStatus && chatInput) {
      parsedParams = await parseNaturalLanguageWithAI(chatInput, nameToDimensionMap);
      console.log('parsedParams are ', parsedParams);
      if (parsedParams.apply_filters_status) {
        if (parsedParams.filters) {
          filtersFromRequest = { ...filtersFromRequest, ...parsedParams.filters };
        }
      }
    }
    if (dashboardUpdateStatus) {
      await dashboardService.updateDashboard(
        currentDashboardId,
        originalDashboardId,
        selectedColumns,
        selectedFilterDimensions,
        filtersFromRequest,
        dimensionToNameMap
      );
    }
    if (dashboardSavedStatus) {
      const customName = searchParams.get("dashboard_title");
      if (!customName) throw new Error("Missing 'name' parameter");
      currentDashboardId = await dashboardService.saveDashboardCopy(
        currentDashboardId,
        purchaseOrderFolderId,
        customName
      );
      await dashboardService.updateDashboard(
        currentDashboardId,
        originalDashboardId,
        selectedColumns,
        selectedFilterDimensions,
        filtersFromRequest,
        dimensionToNameMap
      );
    }
    if (switchDashboardStatus && selectedDashboardId) {
      currentDashboardId = selectedDashboardId;
    }
    const allowedMeasures = [
      "base_explore.count",
      "base_explore.total_amount",
      "base_explore.total_quantity",
      "base_explore.total_voucher_line_amount_exclude_freight",
    ];
    if (!allowedMeasures.includes(selectedMeasure)) {
      throw new Error(`Invalid measure: ${selectedMeasure}`);
    }
    
    const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
// console.log(' original dashboard is ', dashboard); // Still good to see the full dashboard object

// console.log("--- Printing Result Maker for 'Voucher' element ---");

if (dashboard && dashboard.dashboard_elements) {
  // Find the element with the title 'Voucher'
  const voucherElement = dashboard.dashboard_elements.find(
    (element) => element.title === 'Voucher'
  );

  if (voucherElement) {
    console.log(`\nFound element: '${voucherElement.title}' (ID: ${voucherElement.id || 'N/A'})`);
    if (voucherElement.result_maker) {
      // console.log('listeners are ');
      // console.log(voucherElement.result_maker.filterables?.[0]?.listen);
    } else {
      console.log("The 'Voucher' element has no result_maker.");
    }
  } else {
    console.log("No dashboard element with title 'Voucher' found.");
  }
} else {
  console.log("Dashboard object or dashboard_elements array not found.");
}


    // console.log('embed dashboard is ',dashboard);
    const defaultFilters = dashboard.dashboard_filters?.map((filter: any) => ({
      name: filter.name,
      title: filter.title,
      type: filter.type,
      dimension: filter.dimension,
      allow_multiple_values: filter.allow_multiple_values,
      required: filter.required,
      default_value: filter.default_value,
    })) || [];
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

    const dimensionValuesMap = await dashboardService.getFilterValues(filterDimensions, selectedMeasure);
    const dateRangeCountsMap = await dashboardService.getDateRangeCounts(filterDimensions, selectedMeasure);

    const filtersWithValues = defaultFilters
      .map((filter) => {
        const valueMatch = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
        const countMatch = dateRangeCountsMap.find((d) => d.dimension === filter.dimension);
        return {
          ...filter,
          values: valueMatch?.values || [],
          ...(countMatch?.counts && { counts: countMatch.counts }),
        };
      });

    function getDefaultFilterValues(dashboardFilters: any[]) {
      const defaults: Record<string, string> = {};
      dashboardFilters.forEach((filter) => {
        if (filter.default_value && filter.dimension) {
          defaults[filter.dimension] = filter.default_value;
        }
      });
      return defaults;
    }

    // console.log('filterwith values are  ',filtersWithValues);

    const defaultFilterValues = getDefaultFilterValues(defaultFilters);
    const cleanedFilters: Record<string, string> = {};

    for (const dimension of selectedFilterDimensions) {
      const title = filterNameMap[dimension] || dimension;
      let value = filtersFromRequest[title] || '';

      if (value !== '') {
        cleanedFilters[dimension] = value;
      }
    }

    for (const [key, value] of Object.entries(filtersFromRequest)) {
      if (nameToDimensionMap[key]) {
        const dimension = nameToDimensionMap[key];
        if (!cleanedFilters[dimension]) {
          cleanedFilters[dimension] = value;
        }
      } else {
        console.log(`No mapping found for filter: ${key}`);
      }
    }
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

    // console.log('filters value counts are ',filtersWithValues);
    

    const filterParamsMap: Record<string, string> = {};
    for (const [dimension, value] of Object.entries(finalFilters)) {
      const filterName = dimensionToNameMap[dimension] || dimension;
      if (value) {
        if (chatStatus && dimension === 'base_explore.dept_id_descr') {
          filterParamsMap[filterName] = `%${value}%`;
        } else {
          filterParamsMap[filterName] = value;
        }
      } else {
        filterParamsMap[filterName] = "";
      }
    }
    console.log('fitlerParamsMap ', filterParamsMap);
    const filterParams = Object.keys(filterParamsMap).length > 0
      ? `${new URLSearchParams(filterParamsMap).toString().replace(/%2B/g, '+')}`
      : '';
    const queryParams = filterParams ? `?${filterParams}` : '';
    console.log('queryParams ', queryParams);

    const embedUrl = `https://lookerdev-embed.northwell.edu/embed/dashboards/${currentDashboardId}/${queryParams}`;
    console.log('embedUrl is ', embedUrl);
    const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
    const dashboardListForUI = dashboardsInFolder.map((d: any) => ({ id: d.id!, title: d.title! }));
     // await generateDashboardSummary(sdk, currentDashboardId, null, 'analyst', finalFilters, filterNameMap);

    //  console.log('filterNamemap is ',nameToDimensionMap);

    return NextResponse.json({
      embedUrl,
      filters: filtersWithValues || {},
      dashboardId: currentDashboardId,
      dashboardList: dashboardListForUI,
      default_columns: default_columns || [],
      date_filter_counts: filtersWithValues.reduce((acc, filter) => {
        if (filter.counts) acc[filter.dimension!] = filter.counts;
        return acc;
      }, {} as Record<string, Record<string, number>>),
      filterNameMap: nameToDimensionMap,
    }, { status: 200 });

    
  } catch (error: any) {
    console.error("Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
