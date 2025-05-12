import { update_dashboard_layout } from '@looker/sdk';
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';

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
      console.log('now, the updated listens are ',updated_listens);

      // console.log(
      //   `Added listener "${dimension}" to tile "${element.title}"`
      // );
    }
  }
}


export async function POST(request: Request) {

    console.log('___________________________________________________________');
    try {
      const { searchParams } = new URL(request.url);
      console.log('Received Query Params:', Object.fromEntries(searchParams));
      const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";
      const originalDashboardId = "5";
      let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
      const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
      console.log('dashboardUpdateStatus is ',dashboardUpdateStatus);


      const filtersFromRequest = Object.fromEntries(searchParams.entries());
      console.log('filtersfromrequest are ',filtersFromRequest);

      const default_columns = [
        'base_explore.business_unit_po',
        'base_explore.po_id',
        'base_explore.po_line_nbr',
        'base_explore.po_dt_date',
        'base_explore.buyer_id',
        'base_explore.hold_status',
        'base_explore.po_status',
        'base_explore.cancel_status',
        'base_explore.disp_method',
        'base_explore.qty_po',
        'base_explore.recv_req',
        'base_explore.item_id',
        'base_explore.vendor_catalog',
        'base_explore.mfg_catalog',
        'base_explore.purchasing_uom',
        'category_info_class.category_cd',
        'base_explore.item_descr',
        'base_explore.price_po',
        'price_po_usd',
        'base_explore.vendor_id',
        'vendor_info.vendor_name',
        'base_explore.vndr_loc',
        'base_explore.req_id',
        'base_explore.requestor_id',
        'base_explore.deptid',
        'department_info.dept_description',
        'base_explore.account',
        'base_explore.product',
        'base_explore.project_id',
        'base_explore.shipto_id',
        'base_explore.business_unit_gl',
        'vendor_idname'
    ];
      const selectedColumns = searchParams.getAll("columns") || default_columns;
  
      // console.log('Selected Columns:', selectedColumns);

      const targetFolderId = "30";
      const copy_dashboard_title = "Purchase Order Yogesh";

      const searchResults = await sdk.ok(
        sdk.search_dashboards({
          title: copy_dashboard_title,
          folder_id: targetFolderId
        })
      );

      let copiedDashboardExist = false;
      let matchedDashboardId = undefined;

      if (searchResults.length === 0) {
        console.log('No dashboard found with that title in the folder.');
        // Dashboard does NOT exist — possibly proceed to copy/create
        matchedDashboardId = originalDashboardId; // assuming this is defined elsewhere
      } else {
        if (searchResults.length > 1) {
          console.warn('Multiple dashboards found with the same title. Choosing the first one.');
        }
        // Dashboard exists — get ID and mark as such
        matchedDashboardId = searchResults[0].id;
        copiedDashboardExist = true;
      }

      console.log('matchDashboard id is ',matchedDashboardId, ' and copiedDAshboardExist is ', copiedDashboardExist);
      
      
      if (dashboardUpdateStatus) {
        console.log('Starting dashboard duplication and customization');
           
        const tileToModifyTitle = "Purchase Orders";

        let copiedDashboardId = null;

        if(copiedDashboardExist){
          // 1. Copy the dashboard to the target folder
          copiedDashboardId = matchedDashboardId;
        }
      else{
        
        const copiedDashboard = await sdk.ok(
          sdk.copy_dashboard(originalDashboardId, targetFolderId)
        );
      
        if(copiedDashboard.id){ 
          const updatedDashboard = await sdk.ok(
          sdk.update_dashboard(copiedDashboard.id, {title: "Purchase Order Yogesh"})
        );
      }
        copiedDashboardId = copiedDashboard.id!;
        console.log(`Copied dashboard ID: ${copiedDashboardId}`);

      }

      if (!copiedDashboardId ) {
        throw new Error(`copiedDashboardId with ${copiedDashboardId} not found `);
      }
            
        // 2. Fetch the dashboard elements
        const dashboardElements = await sdk.ok(
          sdk.dashboard_dashboard_elements(copiedDashboardId)
        );

              
        // 3. Find the tile to modify
        const tileToModify = dashboardElements.find(e => e.title === tileToModifyTitle);
      
        if (!tileToModify || !tileToModify.id ) {
          throw new Error(`Tile with ${tileToModifyTitle} not found or has no query`);
        }
        
        // 4. Get the original query
        const originalQuery = await sdk.ok(sdk.query(tileToModify.query_id!));
      
        // 5. Create a new query with updated fields
        const { id, client_id, slug, ...restOfOriginalQuery } = originalQuery;
      
        const newQuery = await sdk.ok(
          sdk.create_query({
            ...restOfOriginalQuery,
            fields: selectedColumns, // Replace with your custom field list
            client_id: `custom_client_id_${Date.now()}`,
          })
        );
      

        // 6. Update the dashboard element to use the new query
        await sdk.ok(
          sdk.update_dashboard_element(tileToModify.id, {
            query_id: newQuery.id,
          })
        );
      
        console.log('Dashboard duplicated and modified successfully');
        console.log('New Dashboard ID:', copiedDashboardId);
      
      // Get filter columns from params
const selectedFilterDimensions = searchParams.getAll("filterDimensions") || [];
console.log('selectedfilters dim are ', selectedFilterDimensions);

// Fetch dashboard to get existing filters
const dashboard = await sdk.ok(sdk.dashboard(copiedDashboardId));
const existingFilters = dashboard.dashboard_filters || [];

// console.log('existingfilters are ', existingFilters);

// Step 1: Remove filters that are no longer selected
for (const existingFilter of existingFilters) {
  if (existingFilter.dimension && !selectedFilterDimensions.includes(existingFilter.dimension)) {
    await sdk.ok(sdk.delete_dashboard_filter(existingFilter.id!));
    // console.log(`Removed filter: ${existingFilter.name}`);
  }
}


const filterNameMap: Record<string, string> = {
  'base_explore.business_unit_gl': 'Business Unit GL',
  'base_explore.mfg_catalog': 'Mfg Catalog',
  'base_explore.vendor_catalog': 'Vendor Catalog',
  'base_explore.po_dt_date': 'Po Dt Date',
  'base_explore.vendor_id_name': 'Vendor ID/Name',
  'base_explore.po_id': 'PO ID',
  'base_explore.req_id': 'Req ID',
  'base_explore.item_id_descr': 'Item ID/Decription',
  'base_explore.dept_id_descr': 'Dept ID/Descr',
  'base_explore.shipto_id': 'Shipto ID'
};

// Step 2: Update or Create Filters for selected dimensions
for (const dimension of selectedFilterDimensions) {
  const match = existingFilters.find((f: any) => f.dimension === dimension);

  const filterName = filterNameMap[dimension] || dimension; // dimension.split(".").pop()?.replace(/_/g, " ");
  const filterDefaultValue = filterName ? (filtersFromRequest[filterName] || "") : "";
  const filterData = {
    dashboard_id: copiedDashboardId,
    title: filterName, // dimension.split(".").pop()?.replace(/_/g, " ") || dimension,
    type: "field_filter",
    model: "supply_chain",
    explore: "all_pos_v1",
    dimension,
    row: 0, // Adjust layout order as needed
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

  console.log('filter values are ',filterDefaultValue);

  let filterId;
  if (match && match.id) {
    // Update existing filter
    // console.log('match found,triel')
    const updated_filters = await sdk.ok(sdk.update_dashboard_filter(match.id!, filterData));
    // console.log(`Updated filter: ${updated_filters}`);
  } 
  else{
    const newFilter = await sdk.ok(sdk.create_dashboard_filter(filterData));
    filterId = newFilter.id;
    // console.log(`Created filter: ${dimension}`);
    // console.log('new filter is ',newFilter);
  }
  // createdOrUpdatedFilters.push({ dimension, id: filterId });
  }

  await ensureTileListeners(
    sdk,
    copiedDashboardId,
    selectedFilterDimensions,
    filterNameMap
  );

  await sdk.ok(sdk.update_dashboard(copiedDashboardId, { title: dashboard.title }));
  currentDashboardId = copiedDashboardId;

}
      

    console.log('********_______________________________________***************');
    console.log('now filter values part');
    
    if(copiedDashboardExist && matchedDashboardId){
      currentDashboardId = matchedDashboardId;
    }

    console.log('currentDashboardId is ', currentDashboardId);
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

    // const dashboardElements = dashboard.dashboard_elements;
    // const tileToModifyTitle = "Purchase Orders";
    // if(!dashboardElements){
    //   return;
    // }
    // const tileToModify = dashboardElements.find(e => e.title === tileToModifyTitle);
    // if(tileToModify && tileToModify.result_maker && tileToModify.result_maker.filterables){
    //   console.log('current dashboard filterables are ', tileToModify.result_maker.filterables[0].listen)
    // }


    const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
      name: filter.name,
      title: filter.title,
      type: filter.type,
      dimension: filter.dimension,
      allow_multiple_values: filter.allow_multiple_values,
      required: filter.required,
    })) || [];

    // console.log('default filters are ',dashboard.dashboard_filters);

    const model = "supply_chain";
    const view = "all_pos_v1";


        // Fetch distinct values for each unique filter dimension
        const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];

        let filterDimensions = searchParams.getAll("filterDimensions")|| uniqueDimensions;

        // console.log('Filter Dimensions to Fetch:', filterDimensions);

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
                    const allValues = parsedValues
                        .map((row: Record<string, any>) => ({
                            value: String(row[dimension]),
                            count: Number(row[selectedMeasure]) || 0,
                        }))
                        .filter(({ value }) => value !== null && value !== undefined);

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

// console.log('filterwith values are ',filtersWithValues);



// console.log('filtersfrom request ',filtersFromRequest);

// Convert to URLSearchParams
// const filterParams = new URLSearchParams(filtersFromRequest).toString();
const filterParams = Object.keys(filtersFromRequest).length > 0
            ? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`
            : '';

let queryParams = '';
queryParams = filterParams ? `?${filterParams}`: '';


// Final embed URL
const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${currentDashboardId}${queryParams}}`;

      console.log('embedUrl is ', embedUrl);
      return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId }, { status: 200 });
  
    } catch (error: any) {
      console.error("Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }
