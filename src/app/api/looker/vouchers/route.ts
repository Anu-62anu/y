import { update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import dynamic from 'next/dynamic';
import { NextResponse } from 'next/server';
import { listenerCount } from 'process';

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
      this.sdk.search_folders({ name: "voucher", parent_id: parentFolderId })
    );
    if (existingFolders.length > 0) return existingFolders[0].id!;
    const newFolder = await this.sdk.ok(
      this.sdk.create_folder({ name: "voucher", parent_id: parentFolderId })
    );
    return newFolder.id!;
  }
 
  async ensureTileListeners(dashboardId: string, selectedFilterDimensions: string[], filterNameMap: Record<string, string>) {
    // const tileTitles = ["Voucher", "# Vouchers", "Total Amount"];
    const elements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(dashboardId));
    for (const element of elements) {
      // if (!tileTitles.includes(element.title)) continue;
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
  }>  {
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
        try {
          const query = await this.sdk.ok(
            this.sdk.create_query({
              model,
              view,
              fields: [dimension, selectedMeasure],
              sorts: [`${selectedMeasure} desc`],
              limit: "7",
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
    const explore = "all_vouchers_v1";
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
 
}
// ---------------------------------------------------------------------
export async function POST(request: Request){
  console.log('________________________________________________________________________________________________________________');
  try {
  // Authenticate SDK session
  await authenticate();
 
  const { searchParams } = new URL(request.url);
  console.log('Received Query Params:', Object.fromEntries(searchParams));
 
  const selectedMeasure = searchParams.get("measure") || "base_explore.count";  // select meaure
  const originalDashboardId = "4";  //  "hMQro4hbiF0oPJ6rckWtp0"; //"37"; // "5"; // "128"; // "37";  // give original dashboard id
  let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;  // if currentdashboard can be fetched from ui if it is null (this means user login first time), it will be sent back to ui
  const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";  // if  true,  this will  update dashboard with selected columns, selected filter columns
  const dashboardSavedStatus = searchParams.get("dashboard_save") === "true"; // saved the copy of current dashboard with the custom name
  const switchDashboardStatus = searchParams.get("switch_dashboard") === "true"; // if true, this will switch the dashboard to selectedDashboardId
  const saveWorkStatus = searchParams.get("save_work_status") === "true"; // if true, this will update current dashbaord before switching to selectedDashboardId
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
 
  if(dashboardUpdateStatus){
    await dashboardService.updateDashboard(currentDashboardId, originalDashboardId,selectedColumns,selectedFilterDimensions,filtersFromRequest, filterNameMap);
  }

  if (dashboardSavedStatus) {
    const customName = searchParams.get("dashboard_title");
    if (!customName) throw new Error("Missing 'name' parameter");
    currentDashboardId = await dashboardService.saveDashboardCopy(currentDashboardId, purchaseOrderFolderId, customName);
    await dashboardService.updateDashboard(currentDashboardId, originalDashboardId,selectedColumns,selectedFilterDimensions,filtersFromRequest, filterNameMap);
  }
 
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
   
   const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
     name: filter.name,
     title: filter.title,
     type: filter.type,
     dimension: filter.dimension,
     allow_multiple_values: filter.allow_multiple_values,
     required: filter.required,
     default_value: filter.default_value,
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
         
      return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI, default_columns: default_columns}, { status: 200 });
      } catch (error: any) {
          console.error("Error:", error);
          return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
    
