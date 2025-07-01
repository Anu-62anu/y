import { query, update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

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
    base_url: process.env.LOOKERSDK_BASE_URL!,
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

export async function parseNaturalLanguageWithAI(
  query: string,
  nameToDimensionMap: Record<string, string>
): Promise<{
  apply_filters_status: boolean;
  filters: Record<string, string>;
}> {
  const prompt = `
You are a data assistant working with Looker dashboards.
Your job is to extract:
- Whether the user wants to apply filters (determine from context, including synonyms like "show", "view", "filter", "apply", "list", "find", "display", etc.)
- Which column/dimension they're referring to (handle misspellings by matching to the closest available column name)
- What value should be applied as a filter
- Process the input as a cumulative sequence of instructions. Combine all filter requests into a single set of filters.

Available Column Mappings:
${Object.entries(nameToDimensionMap)
  .map(([title, dimension]) => {
    if (title === 'Dept ID/Descr') {
      return `${title} → ${dimension} Always use "Dept ID/Descr" when the user mentions "department", "dept", "departement", "deprt", or similar variants `;
    } else if (title === 'department_info.dept_description') {
      return `${title} → ${dimension} (DO NOT USE this unless explicitly asked for "department_info.department description" and not related to filtering)`;
    } else if (title === 'Voucher ID') {
      return `${title} → ${dimension} use when voucher and id both given together or similar variants)`;
    } else {
      return `${title} → ${dimension}`;
    }
  })
  .join("\n")}
User Query: "${query}"
Respond in strict JSON only, with no explanations or markdown, like this:
{
  "apply_filters_status": true,
  "filters": {
    "<looker_dimension>": "<filter_value>"
  }
}
`;

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    let response = result.response.text().trim();
    response = response
      .replace(/```(?:json)?\s*/g, "")
      .replace(/```\s*$/g, "")
      .replace(/^[\s\n]+|[\s\n]+$/g, "");

    let parsed;
    try {
      parsed = JSON.parse(response);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        typeof parsed.apply_filters_status === "boolean" &&
        (parsed.filters === undefined || typeof parsed.filters === "object")
      ) {
        return {
          apply_filters_status: parsed.apply_filters_status,
          filters: parsed.filters || {},
        };
      } else {
        console.error("Invalid AI response structure:", response);
        return { apply_filters_status: false, filters: {} };
      }
    } catch (e) {
      console.error("Failed to parse AI response:", response, "Error:", e);
      return { apply_filters_status: false, filters: {} };
    }
  } catch (err) {
    console.error("Gemini API Error:", err);
    return { apply_filters_status: false, filters: {} };
  }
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

export class DashboardService {
  constructor(private sdk: any) {}

  async getOrCreatePurchaseOrderFolder(parentFolderId: string): Promise<string> {
    const existingFolders = await this.sdk.ok(
      this.sdk.search_folders({ name: "voucher", parent_id: parentFolderId })
    );
    if (existingFolders.length > 0) return existingFolders[0].id!;
    const newFolder = await this.sdk.ok(
      this.sdk.create_folder({ name: "voucher", parent_id: parentFolderId })
    );
    return newFolder.id!;
  }

  async ensureTileListeners(dashboardId: string, selectedFilterDimensions: string[], filterNameMap: Record<string, string>) {
    const elements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(dashboardId));
    for (const element of elements) {
      const filterable = element.result_maker?.filterables?.[0];
      if (!filterable) continue;
      const currentListens = filterable.listen || [];
      for (const dimension of selectedFilterDimensions) {
        const alreadyListening = currentListens.some((l: any) => l.field === dimension);
        if (alreadyListening) continue;
        const updatedListens = [
          ...currentListens,
          {
            dashboard_filter_name: filterNameMap[dimension] || dimension,
            field: dimension,
          },
        ];
        await this.sdk.ok(
          this.sdk.update_dashboard_element(element.id!, {
            result_maker: {
              filterables: [{ ...filterable, listen: updatedListens }],
            },
          })
        );
      }
    }
  }

  async updateDashboard(
    currentDashboardId: string,
    originalDashboardId: string,
    selectedColumns: string[],
    selectedFilterDimensions: string[],
    filtersFromRequest: Record<string, string>,
    filterNameMap: Record<string, string>
  ) {
    if (currentDashboardId === originalDashboardId) throw new Error("Original dashboard cannot be updated");
    const dashboard = await this.sdk.ok(this.sdk.dashboard(currentDashboardId));
    const tile = dashboard.dashboard_elements.find((e: any) => e.title === "Voucher");
    if (!tile || !tile.id || !tile.query_id) throw new Error("Tile or query not found");
    const originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id));
    const { id, client_id, slug, ...rest } = originalQuery;
    const newQuery = await this.sdk.ok(
      this.sdk.create_query({
        ...rest,
        fields: selectedColumns,
        vis_config: {
          ...(rest.vis_config || {}),
          type: 'table',
          column_order: selectedColumns,
          show_row_numbers: true,
          table_theme: 'editable'
        },
        client_id: `custom_client_id_${Date.now()}`
      })
    );
    await this.sdk.ok(this.sdk.update_dashboard_element(tile.id, { query_id: newQuery.id }));
    const existingFilters = dashboard.dashboard_filters || [];
    for (const filter of existingFilters) {
      if (filter.dimension && !selectedFilterDimensions.includes(filter.dimension)) {
        await this.sdk.ok(this.sdk.delete_dashboard_filter(filter.id!));
      }
    }
    for (const dimension of selectedFilterDimensions) {
      const title = filterNameMap[dimension] || dimension;
      const defaultValue = title ? (filtersFromRequest[title] || "") : "";
      const filterData = {
        dashboard_id: currentDashboardId,
        title,
        type: "field_filter",
        model: "supply_chain",
        explore: "all_vouchers_v1",
        dimension,
        row: 0,
        allow_multiple_values: true,
        required: false,
        name: title,
        default_value: defaultValue,
        ui_config: { display: "popover", type: "advanced" },
        listens_to_filters: [],
      };
      const match = existingFilters.find((f: any) => f.dimension === dimension);
      if (match) {
        await this.sdk.ok(this.sdk.update_dashboard_filter(match.id!, filterData));
      } else {
        await this.sdk.ok(this.sdk.create_dashboard_filter(filterData));
      }
    }
    await this.ensureTileListeners(currentDashboardId, selectedFilterDimensions, filterNameMap);
  }

  async getDefaultColumnsAndFilterNameMap(dashboardId: string, tileTitle: string): Promise<{
    default_columns: string[];
    filterNameMap: Record<string, string>;
  }> {
    const dashboard = await this.sdk.ok(this.sdk.dashboard(dashboardId));
    const tile = dashboard.dashboard_elements.find((el: any) => el.title === tileTitle);
    const originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id!));
    const listens = tile.result_maker?.filterables?.[0]?.listen || [];
    const filterNameMap: Record<string, string> = {};
    listens.forEach(({ field, dashboard_filter_name }: any) => {
      if (field && dashboard_filter_name) filterNameMap[field] = dashboard_filter_name;
    });
    const uniqueColumns = [...new Set(originalQuery.fields || [])];
    return {
      default_columns: uniqueColumns as string[],
      filterNameMap,
    };
  }

  async getFilterValues(dimensions: string[], selectedMeasure: string) {
    const model = "supply_chain";
    const view = "all_vouchers_v1";

    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, values: [] };

        // Fetch top 5 most frequent values
        const query = await this.sdk.ok(
          this.sdk.create_query({
            model,
            view,
            fields: [dimension, selectedMeasure],
            sorts: [`${selectedMeasure} desc`],
            limit: "5",
          })
        );
        const queryResult = await this.sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));
        const parsedValues = Array.isArray(queryResult) ? queryResult : [];
        const values = parsedValues
          .map((row: Record<string, any>) => {
            const value = String(row[dimension]);
            const count = Number(row[selectedMeasure]) || 0;
            return `${value} (${count})`;
          })
          .filter(val => val !== 'null (0)');

        return { dimension, values };
      })
    );
  }

  async getDateRangeCounts(dimensions: string[], selectedMeasure: string) {
    const model = "supply_chain";
    const view = "all_vouchers_v1";

    // Fetch the latest date from the dataset
    const latestDateQuery = await this.sdk.ok(
      this.sdk.create_query({
        model,
        view,
        fields: ["base_explore.invoice_dt_date"],
        sorts: ["base_explore.invoice_dt_date desc"],
        limit: "1",
      })
    );
    const latestDateResult = await this.sdk.ok(sdk.run_query({ query_id: latestDateQuery.id, result_format: "json" }));
    const latestDate = latestDateResult[0]?.["base_explore.invoice_dt_date"] || new Date().toISOString().split('T')[0];

    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, counts: {} };

        const isDateField = dimension.toLowerCase().includes("date");
        if (!isDateField) return { dimension, counts: {} };

        const counts: Record<string, number> = {};
        const rangeOptions = [
          "last 1 month",
          "last 4 months",
          "last 1 year",
          "last 2 years",
          "last 5 years",
        ];

        for (const range of rangeOptions) {
          try {
            console.log(`Querying ${dimension} for ${range}`);
            const query = await this.sdk.ok(
              this.sdk.create_query({
                model,
                view,
                fields: [selectedMeasure],
                filters: {
                  [dimension]: range,
                },
                limit: "1",
              })
            );
            const queryResult = await this.sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));
            const count = queryResult[0]?.[selectedMeasure] || 0;
            counts[range] = Number(count);
            console.log(`Computed count for ${range}: ${counts[range]}`);
          } catch (error) {
            console.error(`Error fetching count for ${dimension} with range ${range}:`, error);
            counts[range] = 0;
          }
        }

        return { dimension, counts };
      })
    );
  }

  async saveDashboardCopy(currentDashboardId: string, folderId: string, customName: string): Promise<string> {
    const existingDashboards = await this.sdk.ok(
      this.sdk.search_dashboards({ title: customName, folder_id: folderId })
    );
    if (existingDashboards.length > 0) {
      throw new Error(`A dashboard named "${customName}" already exists in the folder.`);
    }
    const copiedDashboard = await this.sdk.ok(this.sdk.copy_dashboard(currentDashboardId, folderId));
    await this.sdk.ok(this.sdk.update_dashboard(copiedDashboard.id!, { title: customName }));
    return copiedDashboard.id!;
  }
}

interface RunQueryParams {
  query_id: string;
  result_format: string;
  filters?: Record<string, string>;
}

async function generateDashboardSummary(
  sdk: any,
  dashboardId: string | null,
  slug: string | null,
  promptType: string = 'executive',
  filtersFromRequest?: Record<string, string>,
  filterNameMap: Record<string, string> = {}
): Promise<string> {
  let dashboard: any;
  if (slug) {
    const dashboards = await sdk.ok(sdk.search_dashboards({ slug }));
    if (!dashboards.length) throw new Error(`No dashboard found with slug: ${slug}`);
    dashboard = dashboards[0];
  } else if (dashboardId) {
    const response = await sdk.dashboard(dashboardId);
    if (!response.ok) throw new Error(`Dashboard not found: ID: ${dashboardId}`);
    dashboard = response.value;
  } else {
    throw new Error('Either dashboard_id or slug is required');
  }

  const tilesWithResults: Array<{ title: string; query_id: string; data: any[] }> = [];

  for (const tile of dashboard.dashboard_elements || []) {
    const visConfigType =
      tile.query?.vis_config?.type || tile.result_maker?.vis_config?.type;
    if (!tile.query_id || visConfigType === 'looker_grid' || visConfigType === 'table') {
      console.log(`Skipping tile: ${tile.title}`);
      continue;
    }
    try {
      const originalQuery = await sdk.ok(sdk.query(tile.query_id));
      const newQuery = await sdk.ok(
        sdk.create_query({
          model: originalQuery.model,
          view: originalQuery.view,
          fields: originalQuery.fields,
          filters: {
            ...originalQuery.filters,
            ...filtersFromRequest,
          },
          sorts: originalQuery.sorts,
          limit: originalQuery.limit,
          column_limit: originalQuery.column_limit,
          pivots: originalQuery.pivots,
          total: originalQuery.total,
          row_total: originalQuery.row_total,
          dynamic_fields: originalQuery.dynamic_fields,
          filter_expression: originalQuery.filter_expression,
          vis_config: originalQuery.vis_config
        })
      );
      const queryResult = await sdk.ok(
        sdk.run_query({
          query_id: newQuery.id,
          result_format: 'json'
        })
      );
      tilesWithResults.push({
        title: tile.title,
        query_id: tile.query_id,
        data: queryResult
      });
    } catch (err) {
      console.warn(`Failed to fetch data for tile "${tile.title}"`, err);
    }
  }

  const selectedPrompt =
    PRESET_PROMPTS.find((p) => p.id === promptType) || PRESET_PROMPTS[0];

  const userPrompt = `
You are summarizing a Looker dashboard titled "${dashboard.title}".
Your task:
- Extract key metrics and top performers directly from the provided tile data
- Highlight trends and outliers
- Use concrete values — do NOT summarize generically
- For tiles that display a single aggregated value (e.g., total spend, total count), use that value directly without re-aggregating
- For tiles with row-level data, aggregate as specified (e.g., sum for spend, count for unique items)

Dashboard Overview:
Title: ${dashboard.title}
Description: ${dashboard.description || 'No description provided'}

Tiles:
${tilesWithResults
    .map((tile) => {
      return `Tile: ${tile.title}
Data:
${JSON.stringify(tile.data.slice(0, 5), null, 2)}
`;
    })
    .join('\n')}
`;

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(userPrompt);
    const summary = result.response.text() || 'No summary generated.';
    return summary;
  } catch (error) {
    console.error('Gemini API Error:', error);
    throw new Error('Failed to generate summary.');
  }
}

const PRESET_PROMPTS: PresetPrompt[] = [
  {
    id: 'executive',
    title: 'Executive Style',
    description: 'High-level insights focused on business impact',
    prompt:
      'Analyze this dashboard with an executive mindset. Focus on key business metrics, strategic implications, and actionable insights.',
  },
  {
    id: 'analyst',
    title: 'Analyst Style',
    description: 'Detailed analysis with statistical context',
    prompt:
      'Provide a detailed analytical breakdown of this dashboard. Include statistical significance where relevant, highlight correlations, and provide data-driven recommendations.',
  },
];

export async function POST(request: Request) {
  console.log('________________________________________________________________________________________________________________');
  try {
    await authenticate();
    const { searchParams } = new URL(request.url);
    console.log('Received Query Params:', Object.fromEntries(searchParams));
    const selectedMeasure = searchParams.get("measure") || "base_explore.count";
    const originalDashboardId = '210';
    let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
    const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
    const dashboardSavedStatus = searchParams.get("dashboard_save") === "true";
    const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
    const saveWorkStatus = searchParams.get("save_work_status") === "true";
    const chatStatus = searchParams.get("chat_status") === "true";
    const chatInput = searchParams.get("chat_input") || "";
    const selectedDashboardId = searchParams.get("selected_dashboard_id");
    let filtersFromRequest = Object.fromEntries(searchParams.entries());
    const targetFolderId = "30";
    const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
    const dateRangeStatusRaw = searchParams.get("date_range_status");

    const dashboardService = new DashboardService(sdk);
    const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);
    const { default_columns, filterNameMap } = await dashboardService.getDefaultColumnsAndFilterNameMap(originalDashboardId, "Voucher");
    const selectedColumns = searchParams.getAll("columns") || default_columns;
    const orig_dashboard = await sdk.ok(sdk.dashboard(originalDashboardId));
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

    console.log('filterwith values are  ',filtersWithValues);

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

    console.log('filters value counts are ',filtersWithValues);
    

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

    const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/ ${currentDashboardId}${queryParams}`;
    console.log('embedUrl is ', embedUrl);
    const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
    const dashboardListForUI = dashboardsInFolder.map((d: any) => ({ id: d.id!, title: d.title! }));
    const summary = ""; // await generateDashboardSummary(sdk, currentDashboardId, null, 'analyst', finalFilters, filterNameMap);
    return NextResponse.json({
      embedUrl,
      filters: filtersWithValues,
      dashboardId: currentDashboardId,
      dashboardList: dashboardListForUI,
      default_columns: default_columns,
      date_filter_counts: filtersWithValues.reduce((acc, filter) => {
        if (filter.counts) acc[filter.dimension!] = filter.counts;
        return acc;
      }, {} as Record<string, Record<string, number>>),
      ai_summary: summary
    }, { status: 200 });
  } catch (error: any) {
    console.error("Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
