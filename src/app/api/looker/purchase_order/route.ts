import { update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import dynamic from 'next/dynamic';
import { NextResponse } from 'next/server';
import { listenerCount } from 'process';

// Custom Configuration for Looker SDK
class CustomConfigReader extends NodeSettings {
    constructor(settings: IApiSettings) {
        super('', settings);
    }

    readConfig(): IApiSection {
        return {
            client_id: 'CRW4K2tTnY5NKNxQc9Cb', 
            client_secret: 'G4k5hjMggDT6TdC3V5W66xSj', 
        };
    }
}

// Initialize Looker SDK
const sdk = LookerNodeSDK.init40(
    new CustomConfigReader({
        base_url: 'https://lookerdev.northwell.edu', 
        verify_ssl: false, // Optional: Disable SSL verification if needed
        timeout: 60,
    } as IApiSettings)
);

// Authenticate before making API calls
async function authenticate() {
    try {
        const session = await sdk.authSession.login();

        console.log("Looker SDK authenticated successfully!");
    } catch (error) {
        console.error("Looker Authentication Failed:", error);
        throw error; // Stop execution if authentication fails
    }
};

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

    if (!tile || !tile.id || !tile.query_id) throw new Error("Tile or query not found");

    const originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id));
    const { id, client_id, slug, ...rest } = originalQuery;

    console.log('original element vis config is ',originalQuery.vis_config);
    const newQuery = await this.sdk.ok(
      this.sdk.create_query({
        ...rest,
        fields: selectedColumns,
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
  // console.log('default columns from tile are ',default_columns, ' and filterNameMap is ',filterNameMap);
  // const {default_columns1, measures_list} = await dashboardService.fetchingDefaultFilters(); //fetching_defaultfilters(sdk, originalDashboardId,);
  // console.log('default_columns from model explore is  ',default_columns1, ' and measure list is ',measures_list);

  const selectedColumns = searchParams.getAll("columns") || default_columns; // user selected some columns from default columns in ui. Only these columns should be in dashboard table
  // console.log('selected columns are ',selectedColumns);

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
    if(saveWorkStatus){
      await dashboardService.updateDashboard(currentDashboardId, originalDashboardId,selectedColumns,selectedFilterDimensions,filtersFromRequest, filterNameMap);
    }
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

 // // this function copy the current dashboard in my folder and update dashboard element based on explore qid
  await dashboardService.copyAndUpdateDashboardElement('e7RUabANkS6XbCiJgSzsnp', currentDashboardId,"30", 'Purchase Orders'); // 1lKje5XYmUVyD3wKBQn4b7 //wvDTCdTlhwItAp2LyT5N86 //FqH9rEbvbu3OVEYgiYw8AW
      
  return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI, default_columns: default_columns }, { status: 200 });
  } catch (error: any) {
      console.error("Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// async function getQueryFromExploreUrl(sdk: any, qid: string, currentDashboardId: string, elementTitle: string) {

//   const dashboardElements = await sdk.ok(sdk.dashboard_dashboard_elements(currentDashboardId));
//   const tile = dashboardElements.find((el: any) => el.title === elementTitle);
//   // console.log('current dashboard element is ',tile);

//   const originalQuery = await sdk.ok(sdk.query(tile.query_id));

//   // const qid = '4W88ga2xQmftHy3zGFSUJX'; // Query slug

//   // const dashboard = await sdk.ok( sdk.create_dashboard({folder_id: "30", title: 'dashboard testing 1'}) );
//   // console.log('dashboard created ',dashboard.id);
  
//   const dashboardId = "181"; // dashboard.id; 
//   // let dashboard = await sdk.ok(sdk.dashboard(dashboardId));
//   // console.log('newly created dashbaord is ',dashboard);

//   // try {
//     // Step 1: Get the original query from slug
//     const exploreQuery = await sdk.ok(sdk.query(qid));
//     // console.log('explore query is ',exploreQuery);

//     // Step 2: Create a new query with the same config
//     const createdQuery = await sdk.ok(
//       sdk.create_query({
//         model: exploreQuery.model,
//         view: exploreQuery.view,
//         fields: exploreQuery.fields,
//         filters: exploreQuery.filters,
//         sorts: exploreQuery.sorts,
//         limit: exploreQuery.limit,
//         column_limit: exploreQuery.column_limit,
//         // vis_config: {
//         //   type: 'table', 
//         // },
//         vis_config: originalQuery.vis_config, // exploreQuery.vis_config,
        
//       })
//     );
//     const queryId = createdQuery.id; // You can also use fullQuery.id
//     console.log('New Query ID:', queryId);

//     // Step 3: Define and log the dashboard element payload
//     const visConfigToUse = exploreQuery.vis_config || { type: 'table' };
//     const dashboardElementPayload = {
//       dashboard_id: String(dashboardId),
//       type: 'vis',
//       query_id: queryId!,
//       title: 'Purchase Orders Table',
//       title_hidden: false,
//       result_maker: {
//         filterables: [], // You can copy from existing tile if needed
//         sorts: exploreQuery.sorts || [],
//         limit: exploreQuery.limit || "500",
//         query_id: queryId!,
//         vis_config: {
//           ...exploreQuery.vis_config,
//           defaults_version: 1 // important for rendering
//         }
//       }
//     };

//     console.log('Dashboard Element Payload:', dashboardElementPayload);

//     // Step 4: Create the dashboard element
//     const element = await sdk.ok(
//       sdk.create_dashboard_element(dashboardElementPayload)
//     );

//     console.log('Dashboard element added with ID:', element.id);
//   } 
//   // catch (error) {
//   //   console.error('Error creating query or dashboard element:', error);
//   // }
// // }




// // Helper Function: Ensure Listeners for Tiles
// async function ensureTileListeners(
//   sdk: any,
//   dashboardId: string,
//   selectedFilterDimensions: string[],
//   filterNameMap: Record<string, string>
// ) {
//   const tileTitlesToUpdate = ["Purchase Orders", "PO Count", "Total Spend"];
//   const dashboardElements = await sdk.ok(
//     sdk.dashboard_dashboard_elements(dashboardId)
//   );

//   for (const element of dashboardElements) {
//     if (!tileTitlesToUpdate.includes(element.title)) continue;

//     if (!element.result_maker?.filterables?.length) {
//       console.warn(`No filterables found for tile "${element.title}"`);
//       continue;
//     }

    
//     const filterable = element.result_maker.filterables[0];
//     const currentListens = filterable.listen || [];

//     for (const dimension of selectedFilterDimensions) {
//       const alreadyListening = currentListens.some(
//         (l: any) => l.field === dimension
//       );
//       if (alreadyListening) continue;

//       const filterTitle = filterNameMap[dimension] || dimension;

//       const updatedListens = [
//         ...currentListens,
//         { dashboard_filter_name: filterTitle, field: dimension }
//       ];
      
      
//       const updated_element = await sdk.ok(
//         sdk.update_dashboard_element(element.id!, {
//           result_maker: {
//             filterables: [
//               {
//                 ...filterable,
//                 listen: updatedListens
//               }
//             ]
//           }
//         })
//       );
//       const updated_listens = updated_element.result_maker.filterables[0].listen;
//       // console.log('now, the updated listens are ',updated_listens);

//     }
//   }
// }


// async function getOrCreatePurchaseOrderFolder(sdk: any, parentFolderId: string): Promise<string> {
//   const parentFolder = await sdk.ok(sdk.folder(parentFolderId));
//   const existingFolders = await sdk.ok(
//     sdk.search_folders({ name: "purchase order", parent_id: parentFolderId })
//   );

//   if (existingFolders.length > 0) {
//     console.log('Found existing folder:', existingFolders[0].id);
//     return existingFolders[0].id!;
//   }
//   try {
//     const newFolder = await sdk.ok(
//       sdk.create_folder({
//         name: "purchase order",
//         parent_id: parentFolderId
//       })
//     );
//     console.log('New folder created with ID:', newFolder.id);
//     return newFolder.id!;
//   } catch (error: any) {
//     console.error('Failed to create folder:', error.message);
//     throw new Error(`Could not create "purchase order" folder under folder ${parentFolderId}`);
//   }
// }

// interface DashboardElement {
//   id: string;
//   title: string;
//   query_id?: string;
//   result_maker?: {
//     filterables?: Array<{
//       listen?: Array<{
//         dashboard_filter_name: string;
//         field: string;
//       }>;
//     }>;
//   };
// }

// /**
//  * Updates the current dashboard with new columns and filters
//  */
// async function updateCurrentDashboard(
//   sdk: any,
//   currentDashboardId: string,
//   originalDashboardId: string,
//   selectedColumns: string[],
//   selectedFilterDimensions: string[],
//   filtersFromRequest: Record<string, string>,
//   filterNameMap: Record<string, string>
// ): Promise<void> {
//   console.log('Starting dashboard update with dashboard ID:', currentDashboardId);

//   if (currentDashboardId === originalDashboardId) {
//     throw new Error('Original dashboard cannot be updated');
//   }

//   const tileToModifyTitle = "Purchase Orders";

//   const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
//   const dashboardElements = dashboard.dashboard_elements as DashboardElement[] | undefined;

//   if (!dashboardElements) {
//     throw new Error("Missing dashboard elements in current dashboard");
//   }

//   // Find the tile to modify
//   const tileToModify = dashboardElements?.find((e: DashboardElement) => e.title === tileToModifyTitle);

//   if (!tileToModify || !tileToModify.id || !tileToModify.result_maker?.filterables?.length) {
//     throw new Error(`Tile "${tileToModifyTitle}" not found or has no query`);
//   }

//   // console.log('tile listen before update is ',tileToModify.result_maker.filterables[0].listen);


//   // Get the original query
//   try {
//     const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));

//     // Create a new query with updated fields
//     const { id, client_id, slug, ...restOfOriginalQuery } = originalQuery;

//     const newQuery = await sdk.ok(
//       sdk.create_query({
//         ...restOfOriginalQuery,
//         fields: selectedColumns,
//         client_id: `custom_client_id_${Date.now()}`
//       })
//     );

//     // Update the dashboard element to use the new query
//     const tile2 = await sdk.ok(
//       sdk.update_dashboard_element(tileToModify.id, {
//         query_id: newQuery.id,
//       })
//     );

//     console.log('Dashboard table columns modified successfully');
//     // console.log('tile result maker after dashboard columns update is ',tile2.result_maker);

//     if (!tile2.result_maker?.filterables?.length) {
//       console.warn(`No filterables found for tile "${tile2.title}"`);
      
//     }
//     // console.log('after update columns, listens are ',tile2.result_maker.filterables[0].listen);

//     // Remove filters that are no longer selected
//     const existingFilters = dashboard.dashboard_filters || [];

//     for (const existingFilter of existingFilters) {
//       if (existingFilter.dimension && !selectedFilterDimensions.includes(existingFilter.dimension)) {
//         await sdk.ok(sdk.delete_dashboard_filter(existingFilter.id!));
//       }
//     }

//     // Update or create filters
//     for (const dimension of selectedFilterDimensions) {
//       const match = existingFilters.find((f: any) => f.dimension === dimension);
//       const filterName = filterNameMap[dimension] || dimension;

//       const filterDefaultValue = filterName ? (filtersFromRequest[filterName] || "") : "";

//       const filterData = {
//         dashboard_id: currentDashboardId,
//         title: filterName,
//         type: "field_filter",
//         model: "supply_chain",
//         explore: "all_pos_v1",
//         dimension,
//         row: 0,
//         allow_multiple_values: true,
//         required: false,
//         name: filterName,
//         default_value: filterDefaultValue,
//         ui_config: {
//           display: "popover",
//           type: "advanced"
//         },
//         listens_to_filters: []
//       };

//       if (match && match.id) {
//         // Update existing filter
//         await sdk.ok(sdk.update_dashboard_filter(match.id!, filterData));
//       } else {
//         // Create new filter
//         const newFilter = await sdk.ok(sdk.create_dashboard_filter(filterData));
//       }
//     }

//     // Ensure tile listeners are added
//     await ensureTileListeners(sdk, currentDashboardId, selectedFilterDimensions, filterNameMap);
//     console.log('Updated filter columns and their default values');

    
//   const dashboard1 = await sdk.ok(sdk.dashboard(currentDashboardId));
//   const dashboardElements1 = dashboard1.dashboard_elements as DashboardElement[] | undefined;

//   if (!dashboardElements1) {
//     throw new Error("Missing dashboard elements in current dashboard");
//   }

//     const tileToModify1 = dashboardElements1?.find((e: DashboardElement) => e.title === tileToModifyTitle);

//   if (!tileToModify1 || !tileToModify1.id || !tileToModify1.result_maker?.filterables?.length) {
//     throw new Error(`Tile "${tileToModifyTitle}" not found or has no query`);
//   }

//   // console.log('tile result maker after filter columns update is ',tileToModify1.result_maker);
//   const liston1= tileToModify1.result_maker?.filterables[0].listen;

//   // console.log('listen after updating filters columms are ',liston1);

//   } catch (error: any) {
//     console.error('Error in updating dashboard table columns:', error.message);
//     throw error;
//   }
// }

// // *************************************************************************************************************************************

// export async function POST(request: Request) {
//     console.log('___________________________________________________________');
//     try {
//       const neworigdashboardslagid =  "0d78ePI9AxtGEJO3mtYli2";  // 'oEHg6t1r9UqSmqywyeySMS'; // 0d78ePI9AxtGEJO3mtYli2
//       const newdashboard = await sdk.ok(sdk.dashboard(neworigdashboardslagid));
//       // console.log('new original dashboard is ',newdashboard.id);

//       const { searchParams } = new URL(request.url);
//       console.log('Received Query Params:', Object.fromEntries(searchParams));
//       const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";
//       const originalDashboardId = "37"; // "5"; // "128"; // "37";
//       let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
//       const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
//       const dashboardSavedStatus = searchParams.get("dashboard_saved") === "true";
//       const switchDashboardStatus = searchParams.get("switch_dashboard") === "true"; // save_work_status
//       const saveWorkStatus = searchParams.get("save_work_status") === "true";
//       console.log('dashboardUpdateStatus is ',dashboardUpdateStatus, ' dashboardSavedStatus ',dashboardSavedStatus, 'switchDashboardStatus ',switchDashboardStatus, 'saveWorkStatus ',saveWorkStatus);
      
//       const selectedDashboardId = searchParams.get("selected_dashboard_id");
      
//       const filtersFromRequest = Object.fromEntries(searchParams.entries());
      
//       const targetFolderId = "30";
      
//       const purchaseOrderFolderId = await getOrCreatePurchaseOrderFolder(sdk, targetFolderId);

//     const {default_columns, filterNameMap}=     await getDefaultColumnsAndFilterNameMapFromDashboard(sdk, "37", "Purchase Orders");
//     const {default_columns1, measures_list} = await fetching_defaultfilters(sdk, originalDashboardId,);
//     console.log('default_columns from model explore is  ',default_columns1, ' and measure list is ',measures_list);

//     const selectedColumns = searchParams.getAll("columns") || default_columns;
//       console.log('selected columns are ',selectedColumns);

//       const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
//         console.log('slectedfilter dimensions are ',selectedFilterDimensions);

//       // saved a copy of current dashboard with custom name in the purchase order dashboard
//       if (dashboardSavedStatus) {
        
//         const customName = searchParams.get("name");
//         if (!customName) throw new Error("Missing 'name' parameter");

//         // Search for existing dashboard in folder
//         const existingDashboards = await sdk.ok(
//           sdk.search_dashboards({
//             title: customName,
//             folder_id: purchaseOrderFolderId
//           })
//         );

//         if (existingDashboards.length > 0) {
//           throw new Error(`A dashboard named "${customName}" already exists in the "purchase order" folder.`);
//         }
  
//         const copiedDashboard = await sdk.ok(sdk.copy_dashboard(currentDashboardId, purchaseOrderFolderId));
//         await sdk.ok(sdk.update_dashboard(copiedDashboard.id!, {
//           title: customName
//         }));
  
//         currentDashboardId = copiedDashboard.id!;
//         console.log(`Dashboard saved as "${customName}" in folder ${purchaseOrderFolderId}`);
//       }
       
//       if (dashboardUpdateStatus) {
//         await updateCurrentDashboard(
//           sdk,
//           currentDashboardId,
//           originalDashboardId,
//           selectedColumns,
//           selectedFilterDimensions,
//           filtersFromRequest,
//           filterNameMap
//         );
//       }


//     console.log('********_______________________________________***************');
//     console.log('now filter values part');

    
//     if(switchDashboardStatus && selectedDashboardId){
//       console.log('before switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);

//       // save existing work before switch
//       if(saveWorkStatus){
//         await updateCurrentDashboard(
//           sdk,
//           currentDashboardId,
//           originalDashboardId,
//           selectedColumns,
//           selectedFilterDimensions,
//           filtersFromRequest,
//           filterNameMap
//         );
//       }

//       currentDashboardId = selectedDashboardId;
//       console.log('after switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
//     }
//     else {
//       console.log('No valid dashboard ID provided for switching.');
//     }

//     // console.log('currentDashboardId is ', currentDashboardId);


//     const allowedMeasures = [
//       "base_explore.po_count",
//       "base_explore.total_spend",
//       "base_explore.volume",
//       "base_explore.po_last_dispatched",
//     ];

//     if (!allowedMeasures.includes(selectedMeasure)) {
//       throw new Error(`Invalid measure: ${selectedMeasure}`);
//     }
//     const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
//     // console.log('current dashboard is ',dashboard);

//     const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
//       name: filter.name,
//       title: filter.title,
//       type: filter.type,
//       dimension: filter.dimension,
//       allow_multiple_values: filter.allow_multiple_values,
//       required: filter.required,
//     })) || [];

//     const model = "supply_chain";
//     const view = "all_pos_v1";
//     // Fetch unique filter dimension
//     const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];
//     let filterDimensions;
//     if(searchParams.getAll("filterDimensions").length >0){
//       filterDimensions = searchParams.getAll("filterDimensions");
//     }
//     else{
//       filterDimensions = uniqueDimensions;
//     }

//   // fetch filter values corresponding to selected filter dimensions
//   const dimensionValuesMap = await Promise.all(
//     filterDimensions.map(async (dimension) => {
//       if (!dimension) return { dimension, values: [] };
//       try {
//           const queryPayload = {
//             model,
//             view,
//             fields: [dimension, selectedMeasure], 
//             sorts: [`${selectedMeasure} desc`], 
//             limit: "5",
//           };
//           const query = await sdk.ok(sdk.create_query(queryPayload));
//           if (!query.id) {
//               throw new Error(`Query ID is undefined for dimension ${dimension}`);
//           }

//           const queryResult = await sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));
//           const parsedValues = Array.isArray(queryResult) ? queryResult : [];
//           const allValues = parsedValues.map((row: Record<string, any>) => ({
//             value: String(row[dimension]),
//             count: Number(row[selectedMeasure]) || 0,
//             })).filter(({ value }) => value !== null && value !== undefined);

//           const formattedValues = allValues.map(({ value, count }) => `${value} (${count})`);
//           return { dimension, values: formattedValues };
//       } catch (queryError) {
//           console.error(`Error fetching values for dimension ${dimension}:`, queryError);
//           return { dimension, values: [] };
//       }
//       })
//   );

//   // After getting filtersWithValues
//   const filtersWithValues = defaultFilters
//   .map(filter => {
//     const match = dimensionValuesMap.find(d => d.dimension === filter.dimension);
//     return {
//       ...filter,
//       values: match?.values || [],
//     };
//   });

//   const filterParams = Object.keys(filtersFromRequest).length > 0? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`: '';

//   let queryParams = '';
//   queryParams = filterParams ? `?${filterParams}`: '';

//   // Final embed URL
//   const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${currentDashboardId}${queryParams}}`;
//   // console.log('embedUrl is ', embedUrl);

//   // After getting purchaseOrderFolderId
//   const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
//   const dashboardListForUI = dashboardsInFolder.map(d => ({id: d.id!, title: d.title! }));

//   console.log('default columns from tile are ',default_columns);
//   console.log('testing fetching explore ');
  


//   return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI, default_columns: default_columns }, { status: 200 });
//     } catch (error: any) {
//       console.error("Error:", error);
//       return NextResponse.json({ error: error.message }, { status: 500 });
//     }
// }


// interface DashboardElement {
//   id: string;
//   title: string;
//   query_id?: string;
//   result_maker?: {
//     filterables?: Array<{
//       listen?: Array<{
//         dashboard_filter_name: string;
//         field: string;
//       }>;
//     }>;
//   };
// }

// interface DashboardFilter {
//   name: string;
//   title: string;
//   type: string;
//   dimension: string | undefined;
//   allow_multiple_values: boolean;
//   required: boolean;
// }

// /**
//  * Fetches default columns (as fields from query) and filter name map from a dashboard
//  */
// async function getDefaultColumnsAndFilterNameMapFromDashboard(
//   sdk: any,
//   dashboardId: string,
//   tileTitle: string
// ): Promise<{
//   default_columns: string[];
//   filterNameMap: Record<string, string>;
// }> {
//   // 🔹 Fetch dashboard
//   const dashboard = await sdk.ok(sdk.dashboard(dashboardId));
//   // console.log('dashboard  ',dashboard);

//   const dashboardElements = dashboard.dashboard_elements as DashboardElement[];

//   if (!dashboardElements) {
//     throw new Error(`No elements found for dashboard ${dashboardId}`);
//   }

//   // 🔹 Find tile by title
//   const tileToModify = dashboardElements.find((element: DashboardElement) => element.title === tileTitle);

//   if (!tileToModify) {
//     throw new Error(`Tile "${tileTitle}" not found in dashboard`);
//   }

//   // console.log('element model is ',dashboardElements.query)

//   // console.log('tileToModify is ', tileToModify);

//   // 🔹 Get default columns from query.fields of the tile
//   const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));

//   const default_columns = originalQuery.fields || [];

//   // console.log("Default Columns (from query.fields):", default_columns);

//   // 🔹 Get filterNameMap from tile.result_maker.filterables.listen
//   const filterables = tileToModify.result_maker?.filterables;

//   if (!filterables || filterables.length === 0 || !filterables[0].listen) {
//     throw new Error(`No listeners found in tile "${tileTitle}"`);
//   }

//   const listens = filterables[0].listen || [];
//   const filterNameMap: Record<string, string> = {};

//   listens.forEach((listener: { dashboard_filter_name: string; field: string }) => {
//     const { dashboard_filter_name, field } = listener;
//     if (dashboard_filter_name && field) {
//       filterNameMap[field] = dashboard_filter_name;
//     }
//   });

//   // console.log('Filter Name Map:', filterNameMap);

//   return {
//     default_columns,
//     filterNameMap
//   };
// }



// async function fetching_defaultfilters(sdk: any, dashboardId: string, ) {
//   // const dashboard = await sdk.ok(sdk.dashboard(dashboardId)); 
//   // const explore = dashboard.dashboard_filters?.explore;       
//   // console.log('explore is', explore);
//   const model_name = "supply_chain"; // "ps_po"; //  
//   const explore_name =  "all_pos_v1";  //"ps_po";

//   // const lookmlData1 = await sdk.ok(
//   //   sdk.lookml_models()
//   // );

//   // console.log('all lookml models are ',lookmlData1);

//   const lookmlData = await sdk.ok(
//       sdk.lookml_model_explore({
//         lookml_model_name: model_name,
//         explore_name: explore_name
//       })
//     );

//     // // Step 4: Print fields
//     // if (lookmlData.fields) {
//     //   console.log("Dimensions:");
//     //   lookmlData.fields.dimensions?.forEach((dim: any) => {
//     //     console.log(` - ${dim.name}`);
//     //   });

//     //   console.log("Measures:");
//     //   lookmlData.fields.measures?.forEach((measure: any) => {
//     //     console.log(` - ${measure.name}`);
//     //   });
//     // } else {
//     //   console.log("No fields found in LookML explore.");
//     // }

//     const default_columns1: string[] = lookmlData.fields?.dimensions?.map((dim: any) => dim.name) || [];
//     const measures_list: string[] = lookmlData.fields?.measures?.map((measure: any) => measure.name) || [];

//     return { default_columns1, measures_list };
// }
