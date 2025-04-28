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


export async function PUT(request: Request) {
    try {

        console.log('_______________________________________________________________________________________');
        const { searchParams } = new URL(request.url);
        const body = await request.json(); // Parse the JSON body for selected columns and measure

        const dashboardId = "5"; // ID of the dashboard containing the tile
        const tileIdToUpdate = "69"; // ID of the tile to update
        const selectedMeasure = body.measure || "base_explore.po_count"; // Default measure
        // const selectedColumns = body.columns || []; // Selected columns from the request body

        const selectedColumns = ['base_explore.business_unit_po',
        'base_explore.po_id',];

        // Validate selected columns
        if (!selectedColumns || selectedColumns.length === 0) {
            throw new Error("No columns selected. Please select at least one column.");
        }

        // Validate the selected measure
        const allowedMeasures = [
            "base_explore.po_count",
            "base_explore.total_spend",
            "base_explore.volume",
            "base_explore.po_last_dispatched",
        ];
        if (!allowedMeasures.includes(selectedMeasure)) {
            throw new Error(`Invalid measure: ${selectedMeasure}`);
        }

        // Fetch the dashboard to get its current state
        const dashboard = await sdk.ok(sdk.dashboard(dashboardId));

        console.log('check 1');
        // Extract tiles from the dashboard
        const tiles = dashboard.dashboard_elements || [];
        const tileToUpdate = tiles.find(tile => tile.id === tileIdToUpdate);

        console.log('check 2');
        if (!tileToUpdate) {
            throw new Error(`Tile with ID ${tileIdToUpdate} not found.`);
        }

        // console.log("Tile fields before update:", tileToUpdate.query?.fields);

        // Ensure the query object exists
        if (!tileToUpdate.query) {
            tileToUpdate.query = {
                model: "supply_chain", 
                view: "all_pos_v1",    
                fields: [],            
            };
        }


        console.log('check 3');
        // Update the fields of the tile
        const updatedFields = [...selectedColumns];
        tileToUpdate.query.fields = updatedFields;

        console.log('check 4');
        // Update the result_maker.query.fields
        if (tileToUpdate.result_maker && tileToUpdate.result_maker.query) {
            tileToUpdate.result_maker.query.fields = updatedFields;
            console.log('check 5');
        }

        console.log('check 6');


        // Update expanded_share_url and url
        const updatedExpandedShareUrl = `https://lookerdev.northwell.edu/explore/supply_chain/all_pos_v1?fields=${updatedFields.join(",")}&sorts=base_explore.po_dt_date+desc&limit=5000&column_limit=50&vis=%7B%22show_view_names%22%3Afalse%2C%22show_row_numbers%22%3Atrue%2C%22truncate_column_names%22%3Afalse%2C%22hide_totals%22%3Afalse%2C%22hide_row_totals%22%3Afalse%2C%22table_theme%22%3A%22editable%22%2C%22limit_displayed_rows%22%3Afalse%2C%22enable_conditional_formatting%22%3Afalse%2C%22conditional_formatting_include_totals%22%3Afalse%2C%22conditional_formatting_include_nulls%22%3Afalse%2C%22type%22%3A%22table%22%2C%22defaults_version%22%3A1%7D&filter_config=%7B%7D&origin=share-expanded`;
        const updatedUrl = `/explore/supply_chain/all_pos_v1?fields=${updatedFields.join(",")}&sorts=base_explore.po_dt_date+desc&limit=5000&column_limit=50&vis=%7B%22show_view_names%22%3Afalse%2C%22show_row_numbers%22%3Atrue%2C%22truncate_column_names%22%3Afalse%2C%22hide_totals%22%3Afalse%2C%22hide_row_totals%22%3Afalse%2C%22table_theme%22%3A%22editable%22%2C%22limit_displayed_rows%22%3Afalse%2C%22enable_conditional_formatting%22%3Afalse%2C%22conditional_formatting_include_totals%22%3Afalse%2C%22conditional_formatting_include_nulls%22%3Afalse%2C%22type%22%3A%22table%22%2C%22defaults_version%22%3A1%7D&filter_config=%7B%7D`;

        if (tileToUpdate.query) {
            tileToUpdate.query.expanded_share_url = updatedExpandedShareUrl;
            tileToUpdate.query.url = updatedUrl;
            console.log('check 7');
        }

        if (tileToUpdate.result_maker && tileToUpdate.result_maker.query) {
            tileToUpdate.result_maker.query.expanded_share_url = updatedExpandedShareUrl;
            tileToUpdate.result_maker.query.url = updatedUrl;
            console.log('check 8');
        }

        console.log("Tile fields after update:", tileToUpdate.query?.fields);

        // Prepare the updated tile data
        const updatedTileData = {
            query: tileToUpdate.query, 
            result_maker: tileToUpdate.result_maker, 
        };

        // Save the updated tile back to the dashboard
        await sdk.ok(
            sdk.update_dashboard_element(tileIdToUpdate, updatedTileData)
        );


        console.log("Tile updated successfully!");

        // Update the dashboard to reflect changes
        await sdk.ok(sdk.update_dashboard(dashboardId, dashboard));
        console.log("Dashboard updated successfully!");

        // console.log("updated dashboard :", JSON.stringify(dashboard, null, 2));

        // Generate the embed URL with updated fields
        const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}?fields=${updatedFields.join(",")}`;
        console.log('embedurl is ', embedUrl);

        return NextResponse.json(
            { message: "Tile updated successfully!", embedUrl },
            { status: 200 }
        );
    } catch (error) {
        console.error("Error updating tile:", error);
        return NextResponse.json(
            { error: "Failed to update tile", details: error },
            { status: 500 }
        );
    }
}



// import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
// import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
// import { NextResponse } from 'next/server';

// // Custom Configuration for Looker SDK
// class CustomConfigReader extends NodeSettings {
//     constructor(settings: IApiSettings) {
//         super('', settings);
//     }

//     readConfig(): IApiSection {
//         return {
//             client_id: 'CRW4K2tTnY5NKNxQc9Cb', 
//             client_secret: 'G4k5hjMggDT6TdC3V5W66xSj', 
//         };
//     }
// }

// // Initialize Looker SDK
// const sdk = LookerNodeSDK.init40(
//     new CustomConfigReader({
//         base_url: 'https://lookerdev.northwell.edu', 
//         verify_ssl: false, // Optional: Disable SSL verification if needed
//         timeout: 60,
//     } as IApiSettings)
// );

// // Authenticate before making API calls
// async function authenticate() {
//     try {
//         const session = await sdk.authSession.login();

//         console.log("Looker SDK authenticated successfully!");
//     } catch (error) {
//         console.error("Looker Authentication Failed:", error);
//         throw error; // Stop execution if authentication fails
//     }
// };



// export async function GET(request: Request) {
//     try {

//         console.log('__________________________________________________________________________')
//         const { searchParams } = new URL(request.url);
//         const dashboardId = "Z16SeTxnSgfbm6PPMUGHjX"; 
//         const selectedMeasure = searchParams.get("measure") || "base_explore.po_count"; 
//         const selectedColumns = searchParams.getAll("columns");
//         // console.log('Selected measure:', selectedMeasure);
//         // console.log('Selected columns:', selectedColumns);

//         // Validate selected columns
//         if (!selectedColumns || selectedColumns.length === 0) {
//             throw new Error("No columns selected. Please select at least one column.");
//         }

//         // Validate the selected measure
//         const allowedMeasures = [
//             "base_explore.po_count",
//             "base_explore.total_spend",
//             "base_explore.volume",
//             "base_explore.po_last_dispatched",
//         ];
//         if (!allowedMeasures.includes(selectedMeasure)) {
//             throw new Error(`Invalid measure: ${selectedMeasure}`);
//         }

//         await authenticate();
//         const dashboard = await sdk.ok(sdk.dashboard(dashboardId));

//         // console.log('Dashboard ID:', dashboard.id);

//         // Extract default filters from the dashboard
//         const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
//             name: filter.name,
//             title: filter.title,
//             type: filter.type,
//             dimension: filter.dimension,
//             allow_multiple_values: filter.allow_multiple_values,
//             required: filter.required,
//         })) || [];

//         const model = 'supply_chain';
//         const view = 'all_pos_v1';

//         if (!model || !view) {
//             throw new Error("Model or View is missing.");
//         }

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

//         // console.log('Check 1');
//         // // Update the tile with selected columns
//         // const tileIdToUpdate = "69"; // Tile ID extracted from dashboard element
//         // const tiles = dashboard.dashboard_elements || [];
//         // const tileToUpdate = tiles.find(tile => tile.id === tileIdToUpdate);

//         // console.log('Check 2');
//         // if (!tileToUpdate) {
//         //     console.log('Tile does not exist');
//         //     throw new Error(`Tile with ID ${tileIdToUpdate} not found.`);
//         // }

//         // // console.log("Tile fields before update:", tileToUpdate.query?.fields);

//         // // Create a new query with selected fields
//         // const updatedFields = [...selectedColumns, selectedMeasure];
//         // const newQueryPayload = {
//         //     model: "supply_chain", 
//         //     view: "all_pos_v1",   
//         //     fields: updatedFields, // Use selected fields
            
//         // };

//         // const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));
//         // if (!newQuery.id) {
//         //     throw new Error("Failed to create a new query for the tile.");
//         // }

//         // // Assign the new query to the tile
//         // tileToUpdate.query = newQuery;
//         // tileToUpdate.query_id = newQuery.id; // Link the new query to the tile
//         // console.log("Tile fields after update:", updatedFields);

//         // // Update visualization type to table
//         // tileToUpdate.result_maker = {
//         //     ...tileToUpdate.result_maker,
//         //     vis_config: {
//         //         type: 'looker_grid', // Set visualization type to table
//         //     },
//         // };

//         // console.log('check 3');
//         // // Save the updated tile back to the dashboard
//         // await sdk.ok(
//         //     sdk.update_dashboard_element(
//         //       tileIdToUpdate, // dashboard_element_id
//         //       {
//         //         title: 'Purchase Orders',
//         //         type: 'looker_grid',
//         //         query: newQuery,
//         //         // result_maker: {
//         //         //   vis_config: {
//         //         //     type: 'looker_grid',
//         //         //   },
//         //         // },
//         //       }
//         //     )
//         //   );
          
          
//         // console.log('Check 6');

//         // // Update the dashboard with the modified tile
//         // await sdk.ok(sdk.update_dashboard("5", dashboard));
//         // console.log('Check 7');

//         // Combine default filters with their corresponding values
//         const filtersWithValues = defaultFilters.map(filter => {
//             const dimensionData = dimensionValuesMap.find(d => d.dimension === filter.dimension);
//             return {
//                 ...filter,
//                 values: dimensionData?.values || [],
//             };
//         });

//         // Construct the embed URL with query parameters
//         const filtersFromRequest = Object.fromEntries(searchParams.entries());
//         let queryParams = '';
//         const filterParams = Object.keys(filtersFromRequest).length > 0
//             ? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`
//             : '';
//         const filtersToHide = defaultFilters.map(filter => filter.name);
//         const hideFilterParams = filtersToHide
//             .filter(filter => filter != null)
//             .map(filter => `hide_filter=${filter.replace(/\s+/g, '+').replace(/\//g, '%2F')}`)
//             .join('&');
//         queryParams = filterParams ? `?${filterParams}&${hideFilterParams}` : `?${hideFilterParams}`;

//         const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}${queryParams}`;


        
//         // console.log('Dashboard elements:', dashboard.dashboard_elements?.map(el => ({ id: el.id, title: el.title })));
        
//         // const tile = dashboard.dashboard_elements?.find(t => t.id?.toString() === '69');
        
//         // console.log("Tile query after update:", JSON.stringify(tileToUpdate.query, null, 2));



//         return NextResponse.json({ embedUrl, filters: filtersWithValues }, { status: 200 });
//     } catch (error) {
//         console.error("Error fetching filter values:", error);
//         return NextResponse.json(
//             { error: "Failed to fetch filter values" },
//             { status: 500 }
//         );
//     }
// }
