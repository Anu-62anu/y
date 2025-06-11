import { update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import dynamic from 'next/dynamic';
import { NextResponse } from 'next/server';
import { listenerCount } from 'process';
import OpenAI from 'openai';

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

// Looker SDK Config
class EnvConfig extends NodeSettings {
  constructor(settings: IApiSettings) {
    super('', settings)
  }

  readConfig(): IApiSection {
    return {
      client_id: process.env.LOOKERSDK_CLIENT_ID!,
      client_secret: process.env.LOOKERSDK_CLIENT_SECRET!,
    }
  }
}

const sdk = LookerNodeSDK.init40(
  new EnvConfig({
    base_url: process.env.LOOKERSDK_BASE_URL!,
    verify_ssl: process.env.LOOKERSDK_VERIFY_SSL === 'true',
    timeout: Number(process.env.LOOKERSDK_TIMEOUT) || 60,
  } as IApiSettings)
)

async function authenticate() {
  try {
    const session = await sdk.authSession.login()
    console.log('Looker SDK authenticated successfully!')
  } catch (error) {
    console.error('Looker Authentication Failed:', error)
    throw error
  }
}


type PresetPrompt = {
  id: string
  title: string
  description: string
  prompt: string
}

// services/DashboardService.ts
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
// -----------------------------------------------------------------------------------

export class DashboardService {
  constructor(private sdk: any) {}

  async getOrCreatePurchaseOrderFolder(parentFolderId: string): Promise<string> {
    const existingFolders = await this.sdk.ok(
      this.sdk.search_folders({ name: "purchase order", parent_id: parentFolderId })
    );
    if (existingFolders.length > 0) return existingFolders[0].id!;
    const newFolder = await this.sdk.ok(
      this.sdk.create_folder({ name: "purchase order", parent_id: parentFolderId })
    );
    return newFolder.id!;
  }

  async ensureTileListeners(dashboardId: string, selectedFilterDimensions: string[], filterNameMap: Record<string, string>) {
    const tileTitles = ["Purchase Orders", "PO Count", "Total Spend"];
    const elements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(dashboardId));
    for (const element of elements) {
      if (!tileTitles.includes(element.title)) continue;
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
    const tile = dashboard.dashboard_elements.find((e: any) => e.title === "Purchase Orders");
    // console.log('tile which to be updated, have result maker is  ', tile.result_maker);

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
        client_id: `custom_client_id_${Date.now()}`,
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
      const defaultValue = title? (filtersFromRequest[title] || "") : "";
      const filterData = {
        dashboard_id: currentDashboardId,
        title,
        type: "field_filter",
        model: "supply_chain",
        explore: "all_pos_v1",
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
  }>  {
    const dashboard = await this.sdk.ok(this.sdk.dashboard(dashboardId));
    const tile = dashboard.dashboard_elements.find((el: any) => el.title === tileTitle);
    const originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id!));
    const listens = tile.result_maker?.filterables?.[0]?.listen || [];

    const filterNameMap: Record<string, string> = {};
    listens.forEach(({ field, dashboard_filter_name }: any) => {
      if (field && dashboard_filter_name) filterNameMap[field] = dashboard_filter_name;
    });

    return {
      default_columns: originalQuery.fields || [],
      filterNameMap,
    };
  }

  async getFilterValues(dimensions: string[], selectedMeasure: string) {
    const model = "supply_chain";
    const view = "all_pos_v1";

    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, values: [] };
        try {
          const query = await this.sdk.ok(
            this.sdk.create_query({
              model,
              view,
              fields: [dimension, selectedMeasure],
              sorts: [`${selectedMeasure} desc`],
              limit: "5",
            })
          );
          
          const queryResult = await sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));
          const parsedValues = Array.isArray(queryResult) ? queryResult : [];
          const allValues = parsedValues.map((row: Record<string, any>) => ({
            value: String(row[dimension]),
            count: Number(row[selectedMeasure]) || 0,
            })).filter(({ value }) => value !== null && value !== undefined);

          const formattedValues = allValues.map(({ value, count }) => `${value} (${count})`);
          return { dimension, values: formattedValues };
        } catch (error) {
          console.error(`Error fetching values for ${dimension}:`, error);
          return { dimension, values: [] };
        }
      })
    );
  }

  // this should be outside from the class
  async fetchingDefaultFilters() {
    const model = "supply_chain";
    const explore = "all_pos_v1";
    const lookml = await this.sdk.ok(this.sdk.lookml_model_explore({ lookml_model_name: model, explore_name: explore }));
    const default_columns = lookml.fields?.dimensions?.map((d: any) => d.name) || [];
    const measures_list = lookml.fields?.measures?.map((m: any) => m.name) || [];
    return { default_columns1: default_columns, measures_list };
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

  async copyAndUpdateDashboardElement(
    qid: string,
    originalDashboardId: string,
    folderId: string,
    elementTitle: string
  ): Promise<string> {
    try {
      // Step 1: Copy the dashboard into the target folder
      console.log('qid ', qid, ' originaldashboardid ', originalDashboardId, ' folder id ', folderId, ' elementTitle is ', elementTitle);
      const dashboardTitle = 'new dashboard created using explore url';
      const existingDashboards = await this.sdk.ok(
        this.sdk.search_dashboards({ title: dashboardTitle, folder_id: folderId })
      );
      let newDashboardId;
      if (existingDashboards.length === 0) {
        console.log(`A dashboard named "${dashboardTitle}" do not exist in the folder.`);
        const copiedDashboard = await this.sdk.ok(this.sdk.copy_dashboard(originalDashboardId, folderId));
        await this.sdk.ok(this.sdk.update_dashboard(copiedDashboard.id, { title: dashboardTitle }));
        newDashboardId = copiedDashboard.id;
      } else {
        newDashboardId = existingDashboards[0].id;
      }

      console.log('Dashboard copied with ID:', newDashboardId);

      // Step 2: Get the query from the Explore URL
      const exploreQuery = await this.sdk.ok(this.sdk.query(qid));

      // Override elementTitle if the query is single_value
      const visType = exploreQuery.vis_config?.type || 'table';
      let effectiveElementTitle = elementTitle;

      if (visType === 'single_value') {
        effectiveElementTitle = 'PO Count';
        console.log(`Overriding element title to '${effectiveElementTitle}' due to single_value visualization`);
      }

      const dashboardElements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(newDashboardId));
      const tile = dashboardElements.find((el: any) => el.title === effectiveElementTitle);

      if (!tile || !tile.id || !tile.query_id) {
        throw new Error(`Dashboard element "${elementTitle}" not found or missing query_id`);
      }
      console.log('Found dashboard element of title ', tile.title);

      const updatedQuery = await this.sdk.ok(
        this.sdk.create_query({
          model: exploreQuery.model,
          view: exploreQuery.view,
          fields: exploreQuery.fields,
          filters: exploreQuery.filters,
          sorts: exploreQuery.sorts,
          limit: exploreQuery.limit,
          column_limit: exploreQuery.column_limit,
          pivots: exploreQuery.pivots,
          total: exploreQuery.total,
          row_total: exploreQuery.row_total,
          dynamic_fields: exploreQuery.dynamic_fields,
          filter_expression: exploreQuery.filter_expression,
          vis_config: exploreQuery.vis_config
        })
      );
      console.log('New query created with id:', updatedQuery.id);
      // Step 5: Update the dashboard element with the new query
      await this.sdk.ok(
        this.sdk.update_dashboard_element(tile.id, {
          query_id: updatedQuery.id,
        })
      );
      console.log('Dashboard element updated successfully with id ', newDashboardId);
      return newDashboardId;
    } catch (error: any) {
      console.error('Error copying/updating dashboard:', error.message);
      throw error;
    }
  }
}
// ---------------------------------------------------------------------
export async function POST(request: Request){
  console.log('________________________________________________________________________________________________________________');
  try {
  // Authenticate SDK session
  await authenticate();

  const { searchParams } = new URL(request.url);
  console.log('Received Query Params:', Object.fromEntries(searchParams));

  const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";  // select meaure
  const originalDashboardId = "37"; // "5"; // "128"; // "37";  // give original dashboard id
  let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;  // if currentdashboard can be fetched from ui if it is null (this means user login first time), it will be sent back to ui
  const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";  // if  true,  this will  update dashboard with selected columns, selected filter columns
  const dashboardSavedStatus = searchParams.get("dashboard_saved") === "true"; // saved the copy of current dashboard with the custom name
  const switchDashboardStatus = searchParams.get("switch_dashboard") === "true"; // if true, this will switch the dashboard to selectedDashboardId
  const saveWorkStatus = searchParams.get("save_work_status") === "true"; // if true, this will update current dashbaord before switching to selectedDashboardId
  console.log('dashboardUpdateStatus is ',dashboardUpdateStatus, ' dashboardSavedStatus ',dashboardSavedStatus, 'switchDashboardStatus ',switchDashboardStatus, 'saveWorkStatus ',saveWorkStatus);
  
  const selectedDashboardId = searchParams.get("selected_dashboard_id"); // this will help in switching dashboard to selectedDashboardID from currentdashboard id
  const filtersFromRequest = Object.fromEntries(searchParams.entries()); // given filters
  const targetFolderId = "30"; //this is folder id of myuser folder in looker
  const selectedFilterDimensions = searchParams.getAll("filterDimensions") || []; // user wants that only these filter columns/dimension should be there for dashboard table
  console.log('selectedfilter dimensions are ',selectedFilterDimensions);

  // Instantiate Dashboard Service class
  const dashboardService = new DashboardService(sdk); 

  const purchaseOrderFolderId = await dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId); // this will search Purchase order folder in my user folder. If the folder is not there, it will create a new folder
  console.log('purchaseorderfolder is ', purchaseOrderFolderId);
  const {default_columns, filterNameMap} = await  dashboardService.getDefaultColumnsAndFilterNameMap("37", "Purchase Orders"); // for now, we are taking default_columns(all columns) from the look/dashboard table. In future we will replace it with the default_columns1

  const selectedColumns = searchParams.getAll("columns") || default_columns; // user selected some columns from default columns in ui. Only these columns should be in dashboard table
  console.log('selected columns are ',selectedColumns);

  // saved a copy of current dashboard with custom name in the purchase order dashboard
  if (dashboardSavedStatus) {
    const customName = searchParams.get("name");
    if (!customName) throw new Error("Missing 'name' parameter");
    currentDashboardId = await dashboardService.saveDashboardCopy(currentDashboardId, purchaseOrderFolderId, customName);
  }

   // if dashboardUpdatestatus == true, then update the current dashboard (update dashboard table columns-> slectedcolumns, filter columns-> selectedfiltercolumns, defaultvalue-> filtersFromRequest )
  if(dashboardUpdateStatus){
    await dashboardService.updateDashboard(currentDashboardId, originalDashboardId,selectedColumns,selectedFilterDimensions,filtersFromRequest, filterNameMap);
  }

  console.log('********_______________________________________***************');
  console.log('now filter values part');

  // switch current dashboard to selectedDashboardID, but if saveWorkStatus is true,then user wants to save currentdashboard first
  if(switchDashboardStatus && selectedDashboardId){
    console.log('before switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
    // save existing work before switch
    // if(saveWorkStatus){
    //   await dashboardService.updateDashboard(currentDashboardId, originalDashboardId,selectedColumns,selectedFilterDimensions,filtersFromRequest, filterNameMap);
    // }
    currentDashboardId = selectedDashboardId;
    console.log('after switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
  }

  const allowedMeasures = [
    "base_explore.po_count",
    "base_explore.total_spend",
    "base_explore.volume",
    "base_explore.po_last_dispatched",
  ];

  if (!allowedMeasures.includes(selectedMeasure)) {
    throw new Error(`Invalid measure: ${selectedMeasure}`);
  }

  const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
  
  const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
    name: filter.name,
    title: filter.title,
    type: filter.type,
    dimension: filter.dimension,
    allow_multiple_values: filter.allow_multiple_values,
    required: filter.required,
  })) || [];

  // Fetch unique filter dimension
  const uniqueDimensions = [...new Set(
    defaultFilters
      .map(filter => filter.dimension)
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
  // After getting filtersWithValues
  const filtersWithValues = defaultFilters
  .map(filter => {
    const match = dimensionValuesMap.find(d => d.dimension === filter.dimension);
    return {
      ...filter,
      values: match?.values || [],
    };
  });

  const filterParams = Object.keys(filtersFromRequest).length > 0? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`: '';
  let queryParams = '';
  queryParams = filterParams ? `?${filterParams}`: '';

  // Final embed URL
  const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${currentDashboardId}${queryParams}}`;
  console.log('embedUrl is ', embedUrl);

  // After getting purchaseOrderFolderId
  const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
  const dashboardListForUI = dashboardsInFolder.map(d => ({id: d.id!, title: d.title! }));

  // testing explore to dashboard element 
  // getQueryFromExploreUrl(sdk, 'FqH9rEbvbu3OVEYgiYw8AW', currentDashboardId, 'Purchase Orders');

//  // // this function copy the current dashboard in my folder and update dashboard element based on explore qid
//   await dashboardService.copyAndUpdateDashboardElement('e7RUabANkS6XbCiJgSzsnp', currentDashboardId,"30", 'Purchase Orders'); // 1lKje5XYmUVyD3wKBQn4b7 //wvDTCdTlhwItAp2LyT5N86 //FqH9rEbvbu3OVEYgiYw8AW
   

if (originalDashboardId) {
  const originaldashboard = await sdk.ok(sdk.dashboard(originalDashboardId));

  if (originaldashboard) {
    const tile = originaldashboard.dashboard_elements?.find(
      (el: any) => el.title === "Purchase Orders" // Replace with actual title
    );

    if (tile && tile.query_id) {
      const originalQuery = await sdk.ok(sdk.query(tile.query_id));
      const listens = tile.result_maker?.filterables?.[0]?.listen || [];

      // Do something with originalQuery and listens
    } else {
      console.error("Tile not found or missing query_id");
    }
  } else {
    console.error("Dashboard not found");
  }
}

if(originalDashboardId!=currentDashboardId){
  const summary = await generateDashboardSummary(sdk, currentDashboardId, null, 'executive');
  // const summary = 'summary testing is goint on';
  console.log('summary of current dashbaords is ',summary);
  // createOrUpdateSummaryTile(sdk, currentDashboardId, summary);
}


  return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI, default_columns: default_columns }, { status: 200 });
  } catch (error: any) {
      console.error("Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
  }
}


async function createOrUpdateSummaryTile(sdk: any,dashboardId: string, summary: string): Promise<void> {
  const SUMMARY_TILE_TITLE = "AI-Generated Summary"

  // Get all existing elements in the dashboard
  const elements = await sdk.ok(sdk.dashboard_dashboard_elements(dashboardId))

  // Check if summary tile already exists
  const existingSummaryTile = elements.find((el: any) => el.title === SUMMARY_TILE_TITLE)

  // Prepare updated tile data
  const updatedTileData = {
    title: SUMMARY_TILE_TITLE,
    type: 'text',
    body_text: `<div style="padding: 1rem; font-size: 14px; white-space: pre-wrap;">${summary}</div>`,
    row: 0,
    col: 0,
    width: 24,
    height: 6,
  }

  if (existingSummaryTile && existingSummaryTile.id) {
    //Update existing tile
    await sdk.ok(
    sdk.update_dashboard_element(existingSummaryTile.id, updatedTileData)
    )
    console.log('Updated existing summary tile')
  } else {
    // Create new tile
    const newTile = {
      ...updatedTileData,
      dashboard_id: dashboardId,
    }
    console.log('new tile data is ',newTile);

    await sdk.ok(sdk.create_dashboard_element(newTile))
    console.log('Created new summary tile')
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
]


async function generateDashboardSummary(
  sdk: any,
  dashboardId: string | null,
  slug: string | null,
  promptType: string = 'executive' // <-- New parameter for prompt type
): Promise<string> {
  let dashboard: any

  if (slug) {
    const dashboards = await sdk.ok(sdk.search_dashboards({ slug }))
    if (!dashboards.length) throw new Error(`No dashboard found with slug: ${slug}`)
    dashboard = dashboards[0]
  } else if (dashboardId) {
    const response = await sdk.dashboard(dashboardId)
    if (!response.ok) throw new Error(`Dashboard not found: ${dashboardId}`)
    dashboard = response.value
  } else {
    throw new Error('Either dashboard_id or slug is required')
  }

  // Fetch tile data
  const tilesWithResults = []
  for (const tile of dashboard.dashboard_elements || []) {
    if (!tile.query_id) continue
    try {
      const queryResult = await sdk.runQuery(tile.query_id, sdk)
      tilesWithResults.push({
        title: tile.title,
        data: queryResult.slice(0, 5),
      })
    } catch (err) {
      console.warn(`Failed to fetch data for tile "${tile.title}"`)
    }
  }

  // Find selected prompt
  const selectedPrompt = PRESET_PROMPTS.find(p => p.id === promptType) || PRESET_PROMPTS[0]

  // Build final prompt
  const systemPrompt = selectedPrompt.prompt

  const userPrompt = `
You are summarizing a Looker dashboard titled "${dashboard.title}"

Your task:
- Extract key metrics and top performers
- Highlight trends and outliers
- Use concrete values — do NOT summarize generically

Dashboard Overview:
Title: ${dashboard.title}
Description: ${dashboard.description || 'No description provided'}

Tiles:
${tilesWithResults.map((tile) => {
    return `Tile: ${tile.title}\nData:\n${JSON.stringify(tile.data, null, 2)}`
  }).join('\n\n')}

Please include:
- Top 5–10 vendors/items/categories by spend or count
- Outliers or unexpected values
- Summary of total spend, unique vendors, active items
- Trends over time (if applicable)

Be precise. Avoid vague statements like "provides insights".
  `

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: systemPrompt, //  Now uses the prompt from PRESET_PROMPTS
        },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 500,
      temperature: 0.3,
    })

    return (
      completion.choices[0]?.message?.content?.trim() ||
      'No summary generated.'
    )
  } catch (error) {
    console.error('OpenAI API Error:', error)
    return 'Failed to generate summary'
  }
}

