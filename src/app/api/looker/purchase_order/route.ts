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
      const selectedColumns = searchParams.getAll("columns") || [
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
  
      console.log('Selected Columns:', selectedColumns);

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

        const updatedTitle = {
          title: 'Purchase Order Yogesh', // give name to copied dashboard
        };
      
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

        // Fetch distinct values for each unique filter dimension
        const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];
        const dimensionValuesMap = await Promise.all(
            uniqueDimensions.map(async (dimension) => {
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

const filtersFromRequest = Object.fromEntries(searchParams.entries());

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


// export async function POST(request: Request) {

//     console.log('___________________________________________________________');
//     try {
//       const { searchParams } = new URL(request.url);
//       console.log('Received Query Params:', Object.fromEntries(searchParams));
//       const selectedMeasure = searchParams.get("measure") || "base_explore.po_count";
//       const originalDashboardId = "5";
//       let currentDashboardId = searchParams.get("dashboard_id") || originalDashboardId;
//       const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
//       console.log('dashboardUpdateStatus is ',dashboardUpdateStatus);
//       const selectedColumns = searchParams.getAll("columns") || [
//           'base_explore.business_unit_po',
//           'base_explore.po_id',
//           'base_explore.po_line_nbr',
//           'base_explore.po_dt_date',
//           'base_explore.buyer_id',
//           'base_explore.hold_status',
//           'base_explore.po_status',
//           'base_explore.cancel_status',
//           'base_explore.disp_method',
//           'base_explore.qty_po',
//           'base_explore.recv_req',
//           'base_explore.item_id',
//           'base_explore.vendor_catalog',
//           'base_explore.mfg_catalog',
//           'base_explore.purchasing_uom',
//           'category_info_class.category_cd',
//           'base_explore.item_descr',
//           'base_explore.price_po',
//           'price_po_usd',
//           'base_explore.vendor_id',
//           'vendor_info.vendor_name',
//           'base_explore.vndr_loc',
//           'base_explore.req_id',
//           'base_explore.requestor_id',
//           'base_explore.deptid',
//           'department_info.dept_description',
//           'base_explore.account',
//           'base_explore.product',
//           'base_explore.project_id',
//           'base_explore.shipto_id',
//           'base_explore.business_unit_gl',
//           'vendor_idname'
//       ];
  
//       console.log('Selected Columns:', selectedColumns);
  
  
//       // CASE 1: Create a new dashboard if original OR user clicked "Update Dashboard"
//       if (dashboardUpdateStatus) {
//         console.log('dashboardUpdateStatus is true. So creating it');
//         const targetFolderId = "30";
//         const tileToModifyId = "69";
  
//         // 1. Fetch original dashboard and tiles
//         const originalDashboard = await sdk.ok(sdk.dashboard(originalDashboardId));
//         // console.log('original dashboard is ',originalDashboard);
//         const originalDashboardElements = await sdk.ok(sdk.dashboard_dashboard_elements(originalDashboardId));
        
  
//         // 2. Create new dashboard
//         const newDashboard = await sdk.ok(sdk.create_dashboard({
//               title: `${originalDashboard.title} (Custom Copy)_${Date.now()}`,
//               description: originalDashboard.description,
//               folder_id: targetFolderId,
              
//           }));

//           const originalDashboardFilters = originalDashboard.dashboard_filters;
//           // console.log('original dashboard filters are ',originalDashboardFilters);
       
//           // Ensure originalDashboardFilters is an array before looping
// if (!originalDashboardFilters || !Array.isArray(originalDashboardFilters)) {
//   throw new Error("No filters found on original dashboard or filters are invalid");
// }

//           for (const filter of originalDashboardFilters) {
//             await sdk.ok(
//               sdk.create_dashboard_filter({
//                 dashboard_id: newDashboard.id,
//                 name: filter.name,
//                 title: filter.title,
//                 type: filter.type,
//                 explore: filter.explore,
//                 dimension: filter.dimension,
//                 model: filter.model,
//                 allow_multiple_values: filter.allow_multiple_values,
//                 required: filter.required,
//                 default_value: filter.default_value,
//                 ui_config: filter.ui_config
//               })
//             );
//           }

//         for (const element of originalDashboardElements) {
//           console.log('element id is ',element.id);
//           let queryIdToUse = element.query_id;

//               // If this is the tile you want to modify
//               if (element.id === tileToModifyId) {
//                   const originalQuery = await sdk.ok(sdk.query(element.query_id!));
                  
//                   const {
//                       id,           
//                       client_id,    
//                       slug,         
//                       ...restOfOriginalQuery
//                   } = originalQuery;
                  
//                   const newQuery = await sdk.ok(
//                       sdk.create_query({
//                           ...restOfOriginalQuery,
//                           fields: selectedColumns,   // your modified columns
//                           client_id: `custom_client_id_${Date.now()}`,  
                          
//                       })
//                   );
                  
//                   queryIdToUse = newQuery.id!;
//               }
//               const originalResultMaker =element.result_maker;

//               let resultMakerConfig = {};

//               if (element.result_maker) {
//                 // Use element.result_maker if available
//                 const originalResultMaker = element.result_maker;

//                 resultMakerConfig = {
//                   ...originalResultMaker,
//                   id: undefined, // Let Looker auto-generate new ID
//                   filterables: originalResultMaker.filterables?.map(f => ({
//                     ...f,
//                     listen: f.listen || [],
//                   })) || [],
//                 };
//               } 

//               const dashboardElementBody = {
//                 dashboard_id: newDashboard.id,
//                 type: element.type,
//                 title: element.title,
//                 subtitle_text: element.subtitle_text,
//                 body_text: element.body_text,
//                 query_id: queryIdToUse,
//                 look_id: element.id === tileToModifyId ? undefined : element.look_id,
//                 merge_result_id: element.merge_result_id,
//                 result_maker: resultMakerConfig,
//               };
//               // Create the dashboard element
//                await sdk.ok(
//                   sdk.create_dashboard_element({
//                     body: dashboardElementBody
//                   } )
//                 );
//             }
  
//         currentDashboardId = newDashboard.id!;
//         console.log('dashboard is created');
//       }
      
//     console.log('********_______________________________________***************');
//     console.log('now filter values part');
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

//     // Get dashboard filters from current dashboard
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

//         // Fetch distinct values for each unique filter dimension
//         const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];
//         const dimensionValuesMap = await Promise.all(
//             uniqueDimensions.map(async (dimension) => {
//                 if (!dimension) return { dimension, values: [] };

//                 try {
//                     const queryPayload = {
//                         model,
//                         view,
//                         fields: [dimension, selectedMeasure], 
//                         sorts: [`${selectedMeasure} desc`], 
//                         limit: "5",
//                     };

//                     const query = await sdk.ok(sdk.create_query(queryPayload));
//                     if (!query.id) {
//                         throw new Error(`Query ID is undefined for dimension ${dimension}`);
//                     }

//                     const queryResult = await sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));

//                     const parsedValues = Array.isArray(queryResult) ? queryResult : [];
//                     const allValues = parsedValues
//                         .map((row: Record<string, any>) => ({
//                             value: String(row[dimension]),
//                             count: Number(row[selectedMeasure]) || 0,
//                         }))
//                         .filter(({ value }) => value !== null && value !== undefined);

//                     const formattedValues = allValues.map(({ value, count }) => `${value} (${count})`);
//                     return { dimension, values: formattedValues };
//                 } catch (queryError) {
//                     console.error(`Error fetching values for dimension ${dimension}:`, queryError);
//                     return { dimension, values: [] };
//                 }
//             })
//         );

//         // After getting filtersWithValues
// const filtersWithValues = defaultFilters
// //.filter(filter => typeof filter.dimension === 'string' && selectedColumns.includes(filter.dimension))
// .map(filter => {
//   const match = dimensionValuesMap.find(d => d.dimension === filter.dimension);
//   return {
//     ...filter,
//     values: match?.values || [],
//   };
// });

// const filtersFromRequest = Object.fromEntries(searchParams.entries());

// console.log('filters from request are ',filtersFromRequest);

// const filterParams = Object.keys(filtersFromRequest).length > 0
//             ? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`
//             : '';
// console.log('filterParams are ',filterParams);


// let queryParams = '';
// queryParams = filterParams ? `?${filterParams}`: '';

// // const queryString = queryParams ? `?${queryParams}` : '';

// // Final embed URL
// const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${currentDashboardId}${queryParams}}`;

//       console.log('embedUrl is ', embedUrl);
//       return NextResponse.json({ embedUrl, filters: filtersWithValues, dashboardId: currentDashboardId }, { status: 200 });
  
//     } catch (error: any) {
//       console.error("Error:", error);
//       return NextResponse.json({ error: error.message }, { status: 500 });
//     }
//   }
    
