
import { query, update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
 
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
 
// Looker SDK Config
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
 
  // Map filter titles to their Looker dimensions
  defaultFilters.forEach((filter) => {
    if (filter.title && filter.dimension) {
      nameToDimensionMap[filter.title] = filter.dimension;
    }
  });
 
  // Add columns that are not yet in the map as col → col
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
    } 
    else if (title === 'Voucher ID') {
      return `${title} → ${dimension} use when voucher and id both given together or similar variants)`;
    }else {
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

    // Clean up potential markdown or artifacts
    response = response
      .replace(/```(?:json)?\s*/g, "")
      .replace(/```\s*$/g, "")
      .replace(/^[\s\n\r]+|[\s\n\r]+$/g, "");

    let parsed;
    try {
      parsed = JSON.parse(response);

      // Validate structure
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
 
// Helper function to convert slider index to relative date string
function getRelativeDateFromIndex(index: string | number): string {
  const relativeDateOptions = [
    'Last 1 month',
    'Last 4 months',
    'Last 1 year',
    'Last 2 years',
    'Last 5 years'
  ];
 
  const numIndex = typeof index === 'string' ? parseInt(index) : index;
  return relativeDateOptions[numIndex] || relativeDateOptions[2]; // default to "Last 1 year"
}
 
// Enhanced helper function to convert relative date ranges to actual date filters
function convertRelativeDateToFilter(relativeDate: string): string {
  const now = new Date();
  let startDate: Date;
 
  // Handle both direct values and slider index values
  const normalizedValue = relativeDate.toLowerCase().trim();
 
  switch (normalizedValue) {
    case 'last 1 month':
    case '0': // slider index 0
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      break;
    case 'last 4 months':
    case '1': // slider index 1
      startDate = new Date(now.getFullYear(), now.getMonth() - 4, now.getDate());
      break;
    case 'last 1 year':
    case '2': // slider index 2
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    case 'last 2 years':
    case '3': // slider index 3
      startDate = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
      break;
    case 'last 5 years':
    case '4': // slider index 4
      startDate = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
      break;
    default:
      return relativeDate; // Return as-is if not a relative date
  }
 
  // Format dates as YYYY-MM-DD
  const formatDate = (date: Date) => date.toISOString().split('T')[0];
  return `${formatDate(startDate)} to ${formatDate(now)}`;
}
 
// Helper function to get actual date range for querying
function getDateRangeForQuery(relativeDate: string): string {
  const now = new Date();
  let startDate: Date;
 
  switch (relativeDate.toLowerCase()) {
    case 'last 1 month':
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      break;
    case 'last 4 months':
      startDate = new Date(now.getFullYear(), now.getMonth() - 4, now.getDate());
      break;
    case 'last 1 year':
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    case 'last 2 years':
      startDate = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
      break;
    case 'last 5 years':
      startDate = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
      break;
    default:
      // Default to last 1 year
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  }
 
  // Format dates as YYYY-MM-DD for Looker query
  const formatDate = (date: Date) => date.toISOString().split('T')[0];
  return `${formatDate(startDate)} to ${formatDate(now)}`;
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
      console.log('title ', title, ' defaultValue is ', defaultValue);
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
    // console.log('original query is ',originalQuery);
 
    const listens = tile.result_maker?.filterables?.[0]?.listen || [];
    // console.log('listens are ', listens);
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
 
 
  // Enhanced getFilterValues method with fixed filters applied
 
  async getFilterValues(dimensions: string[], selectedMeasure: string) {
    const model = "supply_chain";
    const view = "all_vouchers_v1";
    // Common filters to apply to every query
 
    // 
    const baseFilters = {
      // "base_explore.open_po": "Yes",
      // "base_explore.po_status": "DISPATCHED",
      // "base_explore.cancel_status": "A"
 
    };
 
    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, values: [] };
 
        const isDateField =
          dimension.toLowerCase().includes("date") ||
          dimension.toLowerCase().includes("time") ||
          dimension === "base_explore.po_date";
 
        if (isDateField) {
          const relativeDateOptions = [
            "Last 1 month",
            "Last 4 months",
            "Last 1 year",
            "Last 2 years",
            "Last 5 years"
          ];
 
          const valuesWithCounts = await Promise.all(
 
            relativeDateOptions.map(async (relativeDate) => {
              try {
                const dateRange = getDateRangeForQuery(relativeDate);
                const query = await this.sdk.ok(
 
                  this.sdk.create_query({
                    model,
                    view,
                    fields: ["count_distinct(base_explore.po_id)", selectedMeasure],
                    filters: {
                      ...baseFilters,
                      [dimension]: dateRange
                    },
                    limit: "1"
                  })
                );
 
                const queryResult = await this.sdk.ok(
                  this.sdk.run_query({
                    query_id: query.id,
                    result_format: "json"
                  })
                );
 
                const parsedResult = Array.isArray(queryResult) ? queryResult : [];
 
                const count =
                  parsedResult.length > 0
                    ? Number(parsedResult[0][selectedMeasure]) || 0
                    : 0;
                return `${relativeDate} (${count})`;
 
              } catch (error) {
                console.error(`Error fetching count for ${relativeDate}:`, error);
                return `${relativeDate} (0)`;
              }
            })
          );
 
          return {
            dimension,
            values: valuesWithCounts
          };
 
        }
 
        try {
          const query = await this.sdk.ok(
            this.sdk.create_query({
              model,
              view,
              fields: [dimension, selectedMeasure],
              filters: baseFilters,
              sorts: [`${selectedMeasure} desc`],
              limit: "7"
            })
          );
 
          const queryResult = await this.sdk.ok(
            this.sdk.run_query({
              query_id: query.id,
              result_format: "json"
            })
 
          );
 
          const parsedValues = Array.isArray(queryResult) ? queryResult : [];
 
          const allValues = parsedValues
            .map((row: Record<string, any>) => ({
              value: String(row[dimension]),
              count: Number(row[selectedMeasure]) || 0
 
            }))
 
            .filter(({ value }) => value !== null && value !== undefined);
          const formattedValues = allValues.map(
            ({ value, count }) => `${value} (${count})`
          );
 
          return { dimension, values: formattedValues };
        } catch (error) {
          console.error(`Error fetching values for ${dimension}:`, error);
          return { dimension, values: [] };
 
        }
 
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
 
/**
 * Generates a summary of a Looker dashboard using Gemini AI, applying UI filters.
 *
 * @param sdk - Authenticated Looker SDK instance
 * @param dashboardId - Optional dashboard ID
 * @param slug - Optional dashboard slug
 * @param promptType - Type of summary style ('executive', 'analyst', etc.)
 * @param filtersFromRequest - Filters applied in the UI (from filtersFromRequest)
 * @returns Summary generated by Gemini as a string
 */
async function generateDashboardSummary(
  sdk: any,
  dashboardId: string | null,
  slug: string | null,
  promptType: string = 'executive',
  filtersFromRequest?: Record<string, string>,
  filterNameMap: Record<string, string> = {}
): Promise<string> {
  let dashboard: any;
 
  // Fetch dashboard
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
 
  // Process each tile
  for (const tile of dashboard.dashboard_elements || []) {
    const visConfigType =
      tile.query?.vis_config?.type || tile.result_maker?.vis_config?.type;
 
    if (!tile.query_id || visConfigType === 'looker_grid' || visConfigType === 'table') {
      console.log(`Skipping tile: ${tile.title}`);
      continue;
    }
 
    try {
      const originalQuery = await sdk.ok(sdk.query(tile.query_id));
 
      // console.log('original filters are ', originalQuery.filters);
 
      // Create new query with filters applied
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
 
      // Run query
      const queryResult = await sdk.ok(
        sdk.run_query({
          query_id: newQuery.id,
          result_format: 'json'
        })
      );
      // console.log(`Raw data for tile "${tile.title}":`, JSON.stringify(queryResult.slice(0, 5), null, 2));
      // Store results
      tilesWithResults.push({
        title: tile.title,
        query_id: tile.query_id,
        data: queryResult
      });
 
    } catch (err) {
      console.warn(`Failed to fetch data for tile "${tile.title}"`, err);
    }
  }
 
  // Generate summary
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
      return `Tile: ${tile.title}\nData:\n${JSON.stringify(tile.data.slice(0, 5), null, 2)}\n`;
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

// ---------------------------------------------------------------------
export async function POST(request: Request){
  console.log('________________________________________________________________________________________________________________');
  try {
  // Authenticate SDK session
  await authenticate();
 
  const { searchParams } = new URL(request.url);
  console.log('Received Query Params:', Object.fromEntries(searchParams));
 
  const selectedMeasure = searchParams.get("measure") || "base_explore.count";  // select meaure
  const originalDashboardId = '210'; // "4";  //  "hMQro4hbiF0oPJ6rckWtp0"; //"37"; // "5"; // "128"; // "37";  // give original dashboard id
  let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;  // if currentdashboard can be fetched from ui if it is null (this means user login first time), it will be sent back to ui
  const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";  // if  true,  this will  update dashboard with selected columns, selected filter columns
  const dashboardSavedStatus = searchParams.get("dashboard_save") === "true"; // saved the copy of current dashboard with the custom name
  const switchDashboardStatus = searchParams.get("switch_dashboard") === "true"; // if true, this will switch the dashboard to selectedDashboardId
  const saveWorkStatus = searchParams.get("save_work_status") === "true"; // if true, this will update current dashbaord before switching to selectedDashboardId
  const chatStatus = searchParams.get("chat_status") === "true";
  const chatInput = searchParams.get("chat_input") || "";
  console.log('chat status ', chatStatus, ' chat input ', chatInput);
  console.log('dashboardUpdateStatus is ',dashboardUpdateStatus, ' dashboardSavedStatus ',dashboardSavedStatus, 'switchDashboardStatus ',switchDashboardStatus, 'saveWorkStatus ',saveWorkStatus);
 
  const selectedDashboardId = searchParams.get("selected_dashboard_id"); // this will help in switching dashboard to selectedDashboardID from currentdashboard id
  let filtersFromRequest = Object.fromEntries(searchParams.entries()); // given filters
  const targetFolderId = "30"; //this is folder id of myuser folder in looker
  const selectedFilterDimensions = searchParams.getAll("filterDimensions") || []; // user wants that only these filter columns/dimension should be there for dashboard table
  // console.log('selectedfilter dimensions are ',selectedFilterDimensions);
 
  // Instantiate Dashboard Service class
  const dashboardService = new DashboardService(sdk);
 
  const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId); // this will search Purchase order folder in my user folder. If the folder is not there, it will create a new folder

  const {default_columns, filterNameMap} = await  dashboardService.getDefaultColumnsAndFilterNameMap(originalDashboardId, "Voucher"); // for now, we are taking default_columns(all columns) from the look/dashboard table. In future we will replace it with the default_columns1
 
  const selectedColumns = searchParams.getAll("columns") || default_columns; // user selected some columns from default columns in ui. Only these columns should be in dashboard table
 
  const orig_dashboad = await sdk.ok(sdk.dashboard(originalDashboardId));
  const orig_defaultFilters = orig_dashboad.dashboard_filters?.map((filter: any) => ({
    name: filter.name,
    title: filter.title,
    type: filter.type,
    dimension: filter.dimension,
    allow_multiple_values: filter.allow_multiple_values,
    required: filter.required,
    default_value: filter.default_value,
  })) || [];

  const nameToDimensionMap = buildNameToDimensionMap(orig_defaultFilters, default_columns);
  // Create reverse map
  const dimensionToNameMap = Object.entries(nameToDimensionMap).reduce((acc, [name, dimension]) => {
    acc[dimension] = name;
    return acc;
  }, {} as Record<string, string>);

  // Handle chat input if present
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
 
  // console.log('nametodimenion is ',nameToDimensionMap);
  console.log('********_______________________________________***************');
  console.log('now filter values part');
 
  // switch current dashboard to selectedDashboardID, but if saveWorkStatus is true,then user wants to save currentdashboard first
  if(switchDashboardStatus && selectedDashboardId){
    console.log('before switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
 
    currentDashboardId = selectedDashboardId;
    console.log('after switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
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
  // const orig_dashboard = await sdk.ok(sdk.dashboard('virGuc2Ibr64MPqoFfzBWW'));
  // console.log('orig_dashboard id  ',orig_dashboard.id);
   
  const defaultFilters = dashboard.dashboard_filters?.map((filter: any) => ({
    name: filter.name,
    title: filter.title,
    type: filter.type,
    dimension: filter.dimension,
    allow_multiple_values: filter.allow_multiple_values,
    required: filter.required,
    default_value: filter.default_value,
  })) || [];

  // console.log('defaultFilters ', defaultFilters);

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

  const filtersWithValues = defaultFilters
    .map((filter) => {
      const match = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
      return {
        ...filter,
        values: match?.values || [],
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

  const defaultFilterValues = getDefaultFilterValues(defaultFilters);

  // Combined filter processing - includes both approaches
  const cleanedFilters: Record<string, string> = {};
 
  // First approach: Using selectedFilterDimensions with enhanced date handling (from file 1)
  for (const dimension of selectedFilterDimensions) {
    const title = filterNameMap[dimension] || dimension;
    let value = filtersFromRequest[title] || '';
   
    // Check if this is a date field
    const isDateField = dimension.toLowerCase().includes('date') ||
                       dimension.toLowerCase().includes('time') ||
                       dimension === 'base_explore.po_date';
   
    if (isDateField && value) {
      // Handle slider index values (0, 1, 2, 3, 4)
      if (/^\d+$/.test(value) && parseInt(value) >= 0 && parseInt(value) <= 4) {
        value = getRelativeDateFromIndex(value);
      }
     
      // Convert relative date to actual date range if it's not already in date format
      if (!value.includes('to') && !value.match(/\d{4}-\d{2}-\d{2}/)) {
        value = convertRelativeDateToFilter(value);
      }
    }
   
    if (value !== '') {
      cleanedFilters[dimension] = value;
    }
  }

  // Second approach: Using nameToDimensionMap (from file 2)
  for (const [key, value] of Object.entries(filtersFromRequest)) {
    if (nameToDimensionMap[key]) {
      const dimension = nameToDimensionMap[key];
      // Only add if not already processed by first approach
      if (!cleanedFilters[dimension]) {
        cleanedFilters[dimension] = value;
      }
    } else {
      console.log(`No mapping found for filter: ${key}`);
    }
  }

  console.log('cleanedFilters:', cleanedFilters);

  // Merge user filters + default filters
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

  console.log('Final filters applied:', finalFilters);

  const filterParamsMap: Record<string, string> = {};
    for (const [dimension, value] of Object.entries(finalFilters)) {
      const filterName = dimensionToNameMap[dimension] || dimension;
      if (value) {
        if (chatStatus && dimension === 'base_explore.dept_id_descr') {
          // Apply "contains" filter for base_explore.dept_id_descr when from chat
          filterParamsMap[filterName] = `%${value}%`;
        } else {
          filterParamsMap[filterName] = value;
        }
      }
    }

  const filterParams = Object.keys(filterParamsMap).length > 0
    ? `${new URLSearchParams(filterParamsMap).toString().replace(/%2B/g, '+')}`
    : '';
  const queryParams = filterParams ? `?${filterParams}` : '';
  console.log('queryParams ', queryParams);

  const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${currentDashboardId}${queryParams}`;
  // console.log('embedUrl is ', embedUrl);

  const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
  const dashboardListForUI = dashboardsInFolder.map((d: any) => ({ id: d.id!, title: d.title! }));

  // Generate AI Summary
  const summary = ""; // await generateDashboardSummary(sdk, currentDashboardId, null, 'analyst', finalFilters, filterNameMap);
  // console.log('summary of current dashboard is ', summary);

  return NextResponse.json({
    embedUrl,
    filters: filtersWithValues,
    dashboardId: currentDashboardId,
    dashboardList: dashboardListForUI,
    default_columns: default_columns,
    ai_summary: summary
  }, { status: 200 });

} catch (error: any) {
  console.error("Error:", error);
  return NextResponse.json({ error: error.message }, { status: 500 });
}
}
