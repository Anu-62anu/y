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
    try {
        console.log('_______________________________________________________________________________________');
        const { searchParams } = new URL(request.url);
        // Get selected columns from request body
        
        const selectedColumns = searchParams.getAll("columns") || ['base_explore.business_unit_po', 'base_explore.po_id'];

        console.log('Selected Columns:', selectedColumns);

        // const selectedColumns = ['base_explore.business_unit_po', 'base_explore.po_id'];

        const originalDashboardId = "5";
        const targetFolderId = "30";
        const tileToModifyId = "69";

        console.log('check 1');

        // Step 1: Get original dashboard
        const originalDashboard = await sdk.ok(sdk.dashboard(originalDashboardId));
        const originalDashboardElements = await sdk.ok(sdk.dashboard_dashboard_elements(originalDashboardId));

        console.log('check 2');
        // Step 2: Clone the dashboard structure (basic metadata)
        const newDashboard = await sdk.ok(sdk.create_dashboard({
            title: `${originalDashboard.title} (Custom Copy)_${Date.now()}`,
            description: originalDashboard.description,
            folder_id: targetFolderId,
            
        }));

        console.log('check 3');
        // Step 3: Loop through tiles and re-create them on new dashboard
        for (const element of originalDashboardElements) {
            let queryIdToUse = element.query_id;

            console.log('in for loop, with element id ',element.id);
            // If this is the tile you want to modify
            if (element.id === tileToModifyId) {
                const originalQuery = await sdk.ok(sdk.query(element.query_id!));

                const {
                    id,           // Remove original query ID
                    client_id,    // Remove original client ID
                    slug,         // Optional: remove slug too
                    ...restOfOriginalQuery
                } = originalQuery;
                
                const newQuery = await sdk.ok(
                    sdk.create_query({
                        ...restOfOriginalQuery,
                        fields: selectedColumns,   // your modified columns
                        client_id: `custom_client_id_${Date.now()}`,  // optional: set a custom one if needed
                    })
                );
                
                console.log("New query created with ID:", newQuery.id);

                queryIdToUse = newQuery.id!;
                console.log('check 4');
            }

            // Prepare the dashboard element body
            const dashboardElementBody = {
                dashboard_id: newDashboard.id,
                type: element.type,
                title: element.title,
                subtitle_text: element.subtitle_text,
                body_text: element.body_text,
                query_id: queryIdToUse,
                look_id: element.id === tileToModifyId ? undefined : element.look_id,
                merge_result_id: element.merge_result_id,
                
            };

            // Log the dashboard element body for debugging
            console.log('Dashboard element body:', dashboardElementBody);

            // Create the dashboard element
            await sdk.ok(
                sdk.create_dashboard_element({
                  body: dashboardElementBody
                } )
              );

            console.log('check 5');
        }

        const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${newDashboard.slug || newDashboard.id}`;

        console.log('embedurl is ', embedUrl);
        return NextResponse.json({ embedUrl }, { status: 200 });

    }  catch (error: unknown) {
        let errorMessage = "An unknown error occurred";
        let validationErrors: string[] = [];
    
        if (error instanceof Error) {
            // Standard Error object
            errorMessage = error.message;
    
            // Try to get Looker SDK-style validation errors
            if ('errors' in error && Array.isArray(error.errors)) {
                validationErrors = error.errors.map((e: any) =>
                    e.message ? `Validation Error: ${e.message}` : `Unknown validation error`
                );
            }
        } else if (typeof error === 'object' && error !== null) {
            // Non-Error object with message
            if ('message' in error) {
                errorMessage = String(error.message);
            }
    
            if ('errors' in error && Array.isArray(error.errors)) {
                validationErrors = error.errors.map((e: any) =>
                    e.message ? `Validation Error: ${e.message}` : `Unknown validation error`
                );
            }
        } else {
            // Fallback for primitive types
            errorMessage = String(error);
        }
    
        console.error("Error Message:", errorMessage);
        if (validationErrors.length > 0) {
            console.error("Validation Errors:");
            validationErrors.forEach((msg, i) => {
                console.error(`  ${i + 1}. ${msg}`);
            });
        }
    
        return NextResponse.json(
            {
                error: errorMessage,
                validationErrors,
            },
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
