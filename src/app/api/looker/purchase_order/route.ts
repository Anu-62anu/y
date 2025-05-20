import { update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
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

// Helper Function: Ensure Listeners for Tiles
async function ensureTileListeners(
  sdk: any,
  dashboardId: string,
  selectedFilterDimensions: string[],
  filterNameMap: Record<string, string>
) {
  const tileTitlesToUpdate = ["Purchase Orders", "PO Count", "Total Spend"];
  const dashboardElements = await sdk.ok(
    sdk.dashboard_dashboard_elements(dashboardId)
  );

  for (const element of dashboardElements) {
    if (!tileTitlesToUpdate.includes(element.title)) continue;

    if (!element.result_maker?.filterables?.length) {
      console.warn(`No filterables found for tile "${element.title}"`);
      continue;
    }

    
    const filterable = element.result_maker.filterables[0];
    const currentListens = filterable.listen || [];

    for (const dimension of selectedFilterDimensions) {
      const alreadyListening = currentListens.some(
        (l: any) => l.field === dimension
      );
      if (alreadyListening) continue;

      const filterTitle = filterNameMap[dimension] || dimension;

      const updatedListens = [
        ...currentListens,
        { dashboard_filter_name: filterTitle, field: dimension }
      ];
      
      
      const updated_element = await sdk.ok(
        sdk.update_dashboard_element(element.id!, {
          result_maker: {
            filterables: [
              {
                ...filterable,
                listen: updatedListens
              }
            ]
          }
        })
      );
      const updated_listens = updated_element.result_maker.filterables[0].listen;
      // console.log('now, the updated listens are ',updated_listens);

    }
  }
}


async function getOrCreatePurchaseOrderFolder(sdk: any, parentFolderId: string): Promise<string> {
  const parentFolder = await sdk.ok(sdk.folder(parentFolderId));
  const existingFolders = await sdk.ok(
    sdk.search_folders({ name: "purchase order", parent_id: parentFolderId })
  );

  if (existingFolders.length > 0) {
    console.log('Found existing folder:', existingFolders[0].id);
    return existingFolders[0].id!;
  }
  try {
    const newFolder = await sdk.ok(
      sdk.create_folder({
        name: "purchase order",
        parent_id: parentFolderId
      })
    );
    console.log('New folder created with ID:', newFolder.id);
    return newFolder.id!;
  } catch (error: any) {
    console.error('Failed to create folder:', error.message);
    throw new Error(`Could not create "purchase order" folder under folder ${parentFolderId}`);
  }
}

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

/**
 * Updates the current dashboard with new columns and filters
 */
async function updateCurrentDashboard(
  sdk: any,
  currentDashboardId: string,
  originalDashboardId: string,
  selectedColumns: string[],
  selectedFilterDimensions: string[],
  filtersFromRequest: Record<string, string>,
  filterNameMap: Record<string, string>
): Promise<void> {
  console.log('Starting dashboard update with dashboard ID:', currentDashboardId);

  if (currentDashboardId === originalDashboardId) {
    throw new Error('Original dashboard cannot be updated');
  }

  const tileToModifyTitle = "Purchase Orders";

  const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
  const dashboardElements = dashboard.dashboard_elements as DashboardElement[] | undefined;

  if (!dashboardElements) {
    throw new Error("Missing dashboard elements in current dashboard");
  }

  // Find the tile to modify
  const tileToModify = dashboardElements?.find((e: DashboardElement) => e.title === tileToModifyTitle);

  if (!tileToModify || !tileToModify.id || !tileToModify.result_maker?.filterables?.length) {
    throw new Error(`Tile "${tileToModifyTitle}" not found or has no query`);
  }

  console.log('tile listen before update is ',tileToModify.result_maker.filterables[0].listen);


  // Get the original query
  try {
    const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));

    // Create a new query with updated fields
    const { id, client_id, slug, ...restOfOriginalQuery } = originalQuery;

    const newQuery = await sdk.ok(
      sdk.create_query({
        ...restOfOriginalQuery,
        fields: selectedColumns,
        client_id: `custom_client_id_${Date.now()}`
      })
    );

    // Update the dashboard element to use the new query
    const tile2 = await sdk.ok(
      sdk.update_dashboard_element(tileToModify.id, {
        query_id: newQuery.id,
      })
    );

    console.log('Dashboard table columns modified successfully');
    // console.log('tile result maker after dashboard columns update is ',tile2.result_maker);

    if (!tile2.result_maker?.filterables?.length) {
      console.warn(`No filterables found for tile "${tile2.title}"`);
      
    }
    console.log('after update columns, listens are ',tile2.result_maker.filterables[0].listen);

    // Remove filters that are no longer selected
    const existingFilters = dashboard.dashboard_filters || [];

    for (const existingFilter of existingFilters) {
      if (existingFilter.dimension && !selectedFilterDimensions.includes(existingFilter.dimension)) {
        await sdk.ok(sdk.delete_dashboard_filter(existingFilter.id!));
      }
    }

    // Update or create filters
    for (const dimension of selectedFilterDimensions) {
      const match = existingFilters.find((f: any) => f.dimension === dimension);
      const filterName = filterNameMap[dimension] || dimension;

      const filterDefaultValue = filterName ? (filtersFromRequest[filterName] || "") : "";

      const filterData = {
        dashboard_id: currentDashboardId,
        title: filterName,
        type: "field_filter",
        model: "supply_chain",
        explore: "all_pos_v1",
        dimension,
        row: 0,
        allow_multiple_values: true,
        required: false,
        name: filterName,
        default_value: filterDefaultValue,
        ui_config: {
          display: "popover",
          type: "advanced"
        },
        listens_to_filters: []
      };

      if (match && match.id) {
        // Update existing filter
        await sdk.ok(sdk.update_dashboard_filter(match.id!, filterData));
      } else {
        // Create new filter
        const newFilter = await sdk.ok(sdk.create_dashboard_filter(filterData));
      }
    }

    // Ensure tile listeners are added
    await ensureTileListeners(sdk, currentDashboardId, selectedFilterDimensions, filterNameMap);
    console.log('Updated filter columns and their default values');

    
  const dashboard1 = await sdk.ok(sdk.dashboard(currentDashboardId));
  const dashboardElements1 = dashboard1.dashboard_elements as DashboardElement[] | undefined;

  if (!dashboardElements1) {
    throw new Error("Missing dashboard elements in current dashboard");
  }

    const tileToModify1 = dashboardElements1?.find((e: DashboardElement) => e.title === tileToModifyTitle);

  if (!tileToModify1 || !tileToModify1.id || !tileToModify1.result_maker?.filterables?.length) {
    throw new Error(`Tile "${tileToModifyTitle}" not found or has no query`);
  }

  console.log('tile result maker after filter columns update is ',tileToModify1.result_maker);
  const liston1= tileToModify1.result_maker?.filterables[0].listen;

  console.log('listen after updating filters columms are ',liston1);

  } catch (error: any) {
    console.error('Error in updating dashboard table columns:', error.message);
    throw error;
  }
}

// *************************************************************************************************************************************

export async function POST(request: Request) {
    console.log('___________________________________________________________');
    try {
      const neworigdashboardslagid =  "0d78ePI9AxtGEJO3mtYli2";  // 'oEHg6t1r9UqSmqywyeySMS'; // 0d78ePI9AxtGEJO3mtYli2
      const newdashboard = await sdk.ok(sdk.dashboard(neworigdashboardslagid));
      console.log('new original dashboard is ',newdashboard.id);

      const { searchParams } = new URL(request.url);
      console.log('Received Query Params:', Object.fromEntries(searchParams));
      const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";
      const originalDashboardId = "37"; // "5"; // "128"; // "37";
      let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
      const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
      const dashboardSavedStatus = searchParams.get("dashboard_saved") === "true";
      const switchDashboardStatus = searchParams.get("switch_dashboard") === "true"; // save_work_status
      const saveWorkStatus = searchParams.get("save_work_status") === "true";
      console.log('dashboardUpdateStatus is ',dashboardUpdateStatus, ' dashboardSavedStatus ',dashboardSavedStatus, 'switchDashboardStatus ',switchDashboardStatus, 'saveWorkStatus ',saveWorkStatus);
      
      const selectedDashboardId = searchParams.get("selected_dashboard_id");
      
      const filtersFromRequest = Object.fromEntries(searchParams.entries());
      
      const targetFolderId = "30";
      
      const purchaseOrderFolderId = await getOrCreatePurchaseOrderFolder(sdk, targetFolderId);

    const {default_columns, filterNameMap}=     await getDefaultColumnsAndFilterNameMapFromDashboard(sdk, "37", "Purchase Orders");

    const selectedColumns = searchParams.getAll("columns") || default_columns;
      console.log('selected columns are ',selectedColumns);

      const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
        console.log('slectedfilter dimensions are ',selectedFilterDimensions);

      // saved a copy of current dashboard with custom name in the purchase order dashboard
      if (dashboardSavedStatus) {
        
        const customName = searchParams.get("name");
        if (!customName) throw new Error("Missing 'name' parameter");

        // Search for existing dashboard in folder
        const existingDashboards = await sdk.ok(
          sdk.search_dashboards({
            title: customName,
            folder_id: purchaseOrderFolderId
          })
        );

        if (existingDashboards.length > 0) {
          throw new Error(`A dashboard named "${customName}" already exists in the "purchase order" folder.`);
        }
  
        const copiedDashboard = await sdk.ok(sdk.copy_dashboard(currentDashboardId, purchaseOrderFolderId));
        await sdk.ok(sdk.update_dashboard(copiedDashboard.id!, {
          title: customName
        }));
  
        currentDashboardId = copiedDashboard.id!;
        console.log(`Dashboard saved as "${customName}" in folder ${purchaseOrderFolderId}`);
      }
       
      if (dashboardUpdateStatus) {
        await updateCurrentDashboard(
          sdk,
          currentDashboardId,
          originalDashboardId,
          selectedColumns,
          selectedFilterDimensions,
          filtersFromRequest,
          filterNameMap
        );
      }


    console.log('********_______________________________________***************');
    console.log('now filter values part');


    if(switchDashboardStatus && selectedDashboardId){
      console.log('before switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);

      // save existing work before switch
      if(saveWorkStatus){
        await updateCurrentDashboard(
          sdk,
          currentDashboardId,
          originalDashboardId,
          selectedColumns,
          selectedFilterDimensions,
          filtersFromRequest,
          filterNameMap
        );
      }

      currentDashboardId = selectedDashboardId;
      console.log('after switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
    }
    else {
      console.log('No valid dashboard ID provided for switching.');
    }

    // console.log('currentDashboardId is ', currentDashboardId);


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
    // console.log('current dashboard is ',dashboard);

    const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
      name: filter.name,
      title: filter.title,
      type: filter.type,
      dimension: filter.dimension,
      allow_multiple_values: filter.allow_multiple_values,
      required: filter.required,
    })) || [];

    const model = "supply_chain";
    const view = "all_pos_v1";
    // Fetch unique filter dimension
    const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];
    let filterDimensions;
    if(searchParams.getAll("filterDimensions").length >0){
      filterDimensions = searchParams.getAll("filterDimensions");
    }
    else{
      filterDimensions = uniqueDimensions;
    }

  // fetch filter values corresponding to selected filter dimensions
  const dimensionValuesMap = await Promise.all(
    filterDimensions.map(async (dimension) => {
      if (!dimension) return { dimension, values: [] };
      try {
          const queryPayload = {
            model,
            view,
            fields: [dimension, selectedMeasure], 
            sorts: [`${selectedMeasure} desc`], 
            limit: "5",
          };
          const query = await sdk.ok(sdk.create_query(queryPayload));
          if (!query.id) {
              throw new Error(`Query ID is undefined for dimension ${dimension}`);
          }

          const queryResult = await sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));
          const parsedValues = Array.isArray(queryResult) ? queryResult : [];
          const allValues = parsedValues.map((row: Record<string, any>) => ({
            value: String(row[dimension]),
            count: Number(row[selectedMeasure]) || 0,
            })).filter(({ value }) => value !== null && value !== undefined);

          const formattedValues = allValues.map(({ value, count }) => `${value} (${count})`);
          return { dimension, values: formattedValues };
      } catch (queryError) {
          console.error(`Error fetching values for dimension ${dimension}:`, queryError);
          return { dimension, values: [] };
      }
      })
  );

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
  // console.log('embedUrl is ', embedUrl);

  // After getting purchaseOrderFolderId
  const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
  const dashboardListForUI = dashboardsInFolder.map(d => ({id: d.id!, title: d.title! }));


  return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI }, { status: 200 });
    } catch (error: any) {
      console.error("Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
}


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

/**
 * Fetches default columns (as fields from query) and filter name map from a dashboard
 */
async function getDefaultColumnsAndFilterNameMapFromDashboard(
  sdk: any,
  dashboardId: string,
  tileTitle: string
): Promise<{
  default_columns: string[];
  filterNameMap: Record<string, string>;
}> {
  // 🔹 Fetch dashboard
  const dashboard = await sdk.ok(sdk.dashboard(dashboardId));
  // console.log('dashboard  ',dashboard);

  const dashboardElements = dashboard.dashboard_elements as DashboardElement[];

  if (!dashboardElements) {
    throw new Error(`No elements found for dashboard ${dashboardId}`);
  }

  // 🔹 Find tile by title
  const tileToModify = dashboardElements.find((element: DashboardElement) => element.title === tileTitle);

  if (!tileToModify) {
    throw new Error(`Tile "${tileTitle}" not found in dashboard`);
  }

  // console.log('tileToModify is ', tileToModify);

  // 🔹 Get default columns from query.fields of the tile
  const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));

  const default_columns = originalQuery.fields || [];

  // console.log("Default Columns (from query.fields):", default_columns);

  // 🔹 Get filterNameMap from tile.result_maker.filterables.listen
  const filterables = tileToModify.result_maker?.filterables;

  if (!filterables || filterables.length === 0 || !filterables[0].listen) {
    throw new Error(`No listeners found in tile "${tileTitle}"`);
  }

  const listens = filterables[0].listen || [];
  const filterNameMap: Record<string, string> = {};

  listens.forEach((listener: { dashboard_filter_name: string; field: string }) => {
    const { dashboard_filter_name, field } = listener;
    if (dashboard_filter_name && field) {
      filterNameMap[field] = dashboard_filter_name;
    }
  });

  // console.log('Filter Name Map:', filterNameMap);

  return {
    default_columns,
    filterNameMap
  };
}

// export async function POST(request: Request) {
//     console.log('___________________________________________________________');
//     try {
//       const neworigdashboardslagid = 'oEHg6t1r9UqSmqywyeySMS';
//       const newdashboard = await sdk.ok(sdk.dashboard(neworigdashboardslagid));
//       console.log('new original dashboard is ',newdashboard.id);

//       const { searchParams } = new URL(request.url);
//       console.log('Received Query Params:', Object.fromEntries(searchParams));
//       const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";
//       const originalDashboardId =   "5"; // "128"; // "37"
//       let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
//       const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
//       const dashboardSavedStatus = searchParams.get("dashboard_saved") === "true";
//       const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
//       console.log('dashboardUpdateStatus is ',dashboardUpdateStatus, ' dashboardSavedStatus ',dashboardSavedStatus, 'switchDashboardStatus ',switchDashboardStatus);
      
//       const selectedDashboardId = searchParams.get("selected_dashboard_id");
      
//       const filtersFromRequest = Object.fromEntries(searchParams.entries());
//       // console.log('filtersfromrequest are ',filtersFromRequest);
//       const targetFolderId = "30";
//       // const copy_dashboard_title = "Purchase Order Yogesh";

//       // get folderid, if not exist, then make it and saved a copy of original dashboard in it
//       const purchaseOrderFolderId = await getOrCreatePurchaseOrderFolder(sdk, targetFolderId);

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

//       const default_columns = [
//         'base_explore.business_unit_po',
//         'base_explore.po_id',
//         'base_explore.po_line_nbr',
//         'base_explore.po_dt_date',
//         'base_explore.buyer_id',
//         'base_explore.hold_status',
//         'base_explore.po_status',
//         'base_explore.cancel_status',
//         'base_explore.disp_method',
//         'base_explore.qty_po',
//         'base_explore.recv_req',
//         'base_explore.item_id',
//         'base_explore.vendor_catalog',
//         'base_explore.mfg_catalog',
//         'base_explore.purchasing_uom',
//         'category_info_class.category_cd',
//         'base_explore.item_descr',
//         'base_explore.price_po',
//         'price_po_usd',
//         'base_explore.vendor_id',
//         'vendor_info.vendor_name',
//         'base_explore.vndr_loc',
//         'base_explore.req_id',
//         'base_explore.requestor_id',
//         'base_explore.deptid',
//         'department_info.dept_description',
//         'base_explore.account',
//         'base_explore.product',
//         'base_explore.project_id',
//         'base_explore.shipto_id',
//         'base_explore.business_unit_gl',
//         'vendor_idname'
//     ];
//       const selectedColumns = searchParams.getAll("columns") || default_columns;
            
//       if (dashboardUpdateStatus) {
//         console.log('Starting dashboard update with dashboard it ',currentDashboardId);
//         if(currentDashboardId === originalDashboardId){ 
//           throw new Error('original dashboard can not be updated');
//           return;
//       }
           
//         const tileToModifyTitle = "Purchase Orders";

//         const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
//         const dashboardElements = dashboard.dashboard_elements;
//         if(!dashboardElements) throw new Error("Missing dashboard elements in current dashbaord");

//         // Find the tile to modify
//         const tileToModify = dashboardElements.find(e => e.title === tileToModifyTitle);
//         if (!tileToModify || !tileToModify.id ) {
//           throw new Error(`Tile with ${tileToModifyTitle} not found or has no query`);
//         }
//         // console.log('tileto modify is this ',tileToModify);
        
//         // Get the original query
//         try{
//           const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));
//           // Create a new query with updated fields
//           const { id, client_id, slug, ...restOfOriginalQuery } = originalQuery;
//           const newQuery = await sdk.ok(
//             sdk.create_query({
//               ...restOfOriginalQuery,
//               fields: selectedColumns, // Replace with your custom field list
//               client_id: `custom_client_id_${Date.now()}`,
//             })
//           );
      
//           // Update the dashboard element to use the new query
//           await sdk.ok(
//             sdk.update_dashboard_element(tileToModify.id, {
//               query_id: newQuery.id,
//             })
//           );
//         }
//         catch (error: any) {
//           console.log('error in updating dashboard table columns');
//           console.error("Error:", error);
//         }
        
//         console.log('Dashboard table columns  modified successfully');
      
//         // Get filter columns from params
//         const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
//         // Fetch dashboard to get existing filters
//         const existingFilters = dashboard.dashboard_filters || [];
//         // console.log('existingfilters are ', existingFilters);

//         // Remove filters that are no longer selected
//         for (const existingFilter of existingFilters) {
//           if (existingFilter.dimension && !selectedFilterDimensions.includes(existingFilter.dimension)) {
//             await sdk.ok(sdk.delete_dashboard_filter(existingFilter.id!));
//             // console.log(`Removed filter: ${existingFilter.name}`);
//           }
//         }

//         const filterNameMap: Record<string, string> = {
//           'base_explore.business_unit_gl': 'Business Unit GL',
//           'base_explore.mfg_catalog': 'Mfg Catalog',
//           'base_explore.vendor_catalog': 'Vendor Catalog',
//           'base_explore.po_dt_date': 'Po Dt Date',
//           'base_explore.vendor_id_name': 'Vendor ID/Name',
//           'base_explore.po_id': 'PO ID',
//           'base_explore.req_id': 'Req ID',
//           'base_explore.item_id_descr': 'Item ID/Decription',
//           'base_explore.dept_id_descr': 'Dept ID/Descr',
//           'base_explore.shipto_id': 'Shipto ID'
//         };

//         // Update or Create Filters for selected dimensions
//         for (const dimension of selectedFilterDimensions) {
//           const match = existingFilters.find((f: any) => f.dimension === dimension);
//           const filterName = filterNameMap[dimension] || dimension; // dimension.split(".").pop()?.replace(/_/g, " ");
//           const filterDefaultValue = filterName ? (filtersFromRequest[filterName] || "") : "";
//           const filterData = {
//             dashboard_id: currentDashboardId,
//             title: filterName, // dimension.split(".").pop()?.replace(/_/g, " ") || dimension,
//             type: "field_filter",
//             model: "supply_chain",
//             explore: "all_pos_v1",
//             dimension,
//             row: 0, 
//             allow_multiple_values: true,
//             required: false,
//             name: filterName,
//             default_value: filterDefaultValue,
//             ui_config: {
//               display: "popover",
//               type: "advanced"
//             },
//             listens_to_filters: []
//           };

//           let filterId;
//           if (match && match.id) {
//             // Update existing filter
//             const updated_filters = await sdk.ok(sdk.update_dashboard_filter(match.id!, filterData));
//           } 
//           else{
//             const newFilter = await sdk.ok(sdk.create_dashboard_filter(filterData));
//             filterId = newFilter.id;
//           }
//       }

//   // add listeners for tiles if listenes are not there for certain columns
//   await ensureTileListeners(sdk, currentDashboardId, selectedFilterDimensions, filterNameMap);
//   console.log('updated filter columns and their default value');
// }


//     console.log('********_______________________________________***************');
//     console.log('now filter values part');

//     if(switchDashboardStatus){
//       console.log('selectedDashboardId is ', selectedDashboardId)
//     }

//     if(switchDashboardStatus && selectedDashboardId){
//       console.log('before switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
//       currentDashboardId = selectedDashboardId;
//       console.log('after switch currentDashboardId is ', currentDashboardId, ' and selectedDashboardID is ',selectedDashboardId);
//     }
//     else {
//       console.log('No valid dashboard ID provided for switching.');
//     }

//     console.log('currentDashboardId is ', currentDashboardId);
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

//   console.log('dashbaordLIstforUI is ', dashboardListForUI);

//   return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId, dashboardList: dashboardListForUI }, { status: 200 });
//     } catch (error: any) {
//       console.error("Error:", error);
//       return NextResponse.json({ error: error.message }, { status: 500 });
//     }
//   }
