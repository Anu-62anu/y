import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
// import { NextResponse } from 'next/server';
import { setTimeout } from 'timers/promises'; // Polyfill for timeout
import { NextRequest, NextResponse } from "next/server";
// import { authenticate, sdk } from "@/lib/looker"; 

// Custom Configuration for Looker SDK
class CustomConfigReader extends NodeSettings {
    constructor(settings: IApiSettings) {
        super('', settings);
    }

    readConfig(): IApiSection {
        return {
            client_id: 'CRW4K2tTnY5NKNxQc9Cb', // Replace with your Looker Client ID
            client_secret: 'G4k5hjMggDT6TdC3V5W66xSj', // Replace with your Looker Client Secret
        };
    }
}

// Initialize Looker SDK
export const sdk = LookerNodeSDK.init40(
    new CustomConfigReader({
        base_url: 'https://lookerdev.northwell.edu', // Replace with your Looker base URL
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
}

type TopValue = {
    value: string;
    count: number;
  };

  interface DashboardFilter {
    name: string;
    title: string;
    type: string;
    dimension: string | undefined;
    allow_multiple_values: boolean;
    required: boolean;
  }
  
  export async function POST(request: NextRequest) {
    console.log('_____________________________________________________________________________________________________');
    try {
      await authenticate();
  
      const url = new URL(request.url);
      const searchParams = url.searchParams;
      console.log('searchParams are  ',searchParams);
  
      const qid = "S1HwJS1NVYGEx9JP523mwn"; // Base query ID
      const folderId = "30"; // Folder where Looks are saved
      let originalLookId: string | undefined = "54"; // This allows reassignment

      if(!originalLookId){
//   console.log("Query looks valid:", await sdk.ok(sdk.query(qid)));
  const fetchedQuery = await sdk.ok(sdk.query(qid));
const persistedQuery = await sdk.ok(sdk.create_query(fetchedQuery));
      
        // Step 1: Get the Query
       let originalLook = await sdk.ok(sdk.create_look({
            title: 'new look created from qid',
            query_id: persistedQuery.id!,
            description: 'Auto-generated Look',
            folder_id: folderId,
        }));
      
        // Step 3: Set originalLookId for future use
        originalLookId = originalLook.id!;
        console.log('originalLookid is ',originalLookId)
    }
      
    const currentLookId = searchParams.get("look_id") || originalLookId;
      const dashboardUpdateStatus = searchParams.get("dashboard_update") === "true";
      const dashboardSavedStatus = searchParams.get("dashboard_saved") === "true";
      const switchDashboardStatus = searchParams.get("switch_dashboard") === "true";
      const saveWorkStatus = searchParams.get("save_work_status") === "true";

      console.log('current look id ',currentLookId);
      console.log('update status ',dashboardUpdateStatus, 'saved status ',dashboardSavedStatus, 'switch status ',switchDashboardStatus, ' saveworkstatus ',saveWorkStatus);
  
      const customName = searchParams.get("name");
      const selectedDashboardId = searchParams.get("selected_dashboard_id"); // Used when switching
  
      const selectedColumns = searchParams.getAll("columns");
      const selectedFilterDimensions = searchParams.getAll("filterDimensions");
      const filtersFromRequest: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (
        ![
          "look_id",
          "dashboard_update",
          "dashboard_saved",
          "switch_dashboard",
          "save_work_status",
          "name",
          "selected_dashboard_id",
          "columns",
          "filterDimensions"
        ].includes(key)
      ) {
        filtersFromRequest[key] = value;
      }
    }
      console.log('filters from request are ',filtersFromRequest);
      // Load original query
      const originalQuery = await sdk.ok(sdk.query(qid));
      const originalFields = originalQuery.fields || [];
  
      // Find existing Look
      const looks = await sdk.ok(sdk.folder_looks(folderId));
      const existingLook = looks.find(l => l.title === customName);
  
      let targetLookId = currentLookId;
  
      // Save the current look
      if (dashboardSavedStatus) {
        const newQuery = await sdk.ok(sdk.create_query({
          model: originalQuery.model,
          view: originalQuery.view,
          fields: selectedColumns.length > 0 ? selectedColumns : originalFields,
          filters: filtersFromRequest,
        }));
        console.log('newquery is for save dashboard ', newQuery);
  
        const newLook = await sdk.ok(sdk.create_look({
          title: customName,
          query_id: newQuery.id!,
          folder_id: folderId,
          description: "Auto-generated Look",
        }));
        console.log('target lookid ',targetLookId);
        targetLookId = newLook.id!;
        console.log('target lookid ',targetLookId);
      }


      // Update existing Look
      if (dashboardUpdateStatus) {
        const updatedQuery = await sdk.ok(sdk.create_query({
          model: originalQuery.model,
          view: originalQuery.view,
          fields: selectedColumns.length > 0 ? selectedColumns : originalFields,
          filters: filtersFromRequest,
        }));
        console.log('updated query is ', updatedQuery);
  
        await sdk.ok(sdk.update_look(targetLookId, {
          query_id: updatedQuery.id!,
          description: "Updated via API",
          folder_id: folderId,
        }));
      }

      console.log('********_______________________________________***************');
  console.log('now filter values part');
  
      // Switch Look
      if (switchDashboardStatus && selectedDashboardId ) {
        console.log('before switch currentDashboardId is ', currentLookId, ' and selectedDashboardID is ',selectedDashboardId);
        if(saveWorkStatus){
            const updatedQuery = await sdk.ok(sdk.create_query({
                model: originalQuery.model,
                view: originalQuery.view,
                fields: selectedColumns.length > 0 ? selectedColumns : originalFields,
                filters: filtersFromRequest,
              }));
        
              await sdk.ok(sdk.update_look(targetLookId, {
                query_id: updatedQuery.id!,
                description: "Updated via API",
                folder_id: folderId,
              }));
        }
        
        targetLookId = selectedDashboardId;
        console.log('after switch currentDashboardId is ', currentLookId, ' and selectedDashboardID is ',selectedDashboardId);
      }
  
      // Get filters and their values
      const look = await sdk.ok(sdk.look(targetLookId));
      const query = await sdk.ok(sdk.query(look.query_id!));
    //   console.log('query fields are ',query.fields);
  
      // Determine which dimensions to fetch values for
      const filterDimensions = selectedFilterDimensions.length > 0
        ? selectedFilterDimensions
        : query.fields as string[];

       
        console.log('selectedFilterDimensions are ',selectedFilterDimensions);
        // console.log('defaultFilters columns are ',defaultFilters);
       console.log('filter dimensions  ', filterDimensions);
  
       const statsQueryPayload = {
        model: query.model,
        view: query.view,
        fields: [...filterDimensions, "count(*)"],
        filters: query.filters || {},
        limit: "5",
      };
  
      const statsQuery = await sdk.ok(sdk.create_query(statsQueryPayload));
      const statsResults = await sdk.ok(
        sdk.run_query({ query_id: statsQuery.id!, result_format: "json" })
      );
      const parsedStatsResults = typeof statsResults === "string"
        ? JSON.parse(statsResults)
        : statsResults;
  
      // Aggregate top values per dimension
      const valueCountsMap: Record<string, Record<string, number>> = {};
      for (const dimension of filterDimensions) {
        valueCountsMap[dimension] = {};
      }
  
      parsedStatsResults.forEach((row: any) => {
        filterDimensions.forEach((dimension) => {
          const value = row[dimension];
          if (value !== null && value !== undefined) {
            const key = String(value);
            valueCountsMap[dimension][key] = (valueCountsMap[dimension][key] || 0) + 1;
          }
        });
      });
  
      const stats = filterDimensions.reduce((acc, dimension) => {
        const sortedValues = Object.entries(valueCountsMap[dimension])
          .sort(([, a], [, b]) => b - a)
          .map(([value, count]) => `${value} (${count})`);
  
        acc[dimension] = sortedValues;
        return acc;
      }, {} as Record<string, string[]>);
   
      // Final embed URL
      const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${targetLookId}`; 
      console.log('embedurl is ', embedUrl);
  
      // Fetch all Looks in folder to populate dropdown

    const looksInFolder = await sdk.ok(sdk.search_looks({ folder_id: folderId }));
    const dashboardListForUI = looksInFolder.map(look => ({
        id: look.id!,
        title: look.title!
    }));
    
    console.log('stats are ',stats);
      return NextResponse.json({
        embedUrl,
        filters: stats,
        lookId: targetLookId,
        dashboardList: dashboardListForUI,
        default_columns: originalFields,
      }, { status: 200 });
  
    } catch (error: any) {
      console.error("Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }  

// import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
// import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
// import { NextResponse } from 'next/server';
// import { setTimeout } from 'timers/promises'; // Polyfill for timeout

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
// export const sdk = LookerNodeSDK.init40(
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
// }

// // Define types for type safety
// type TopValue = {
//     value: string; // All values are normalized to strings
//     count: number;
// };

// type ColumnStatistics = {
//     allValues: TopValue[]; // Contains all unique values for a column
// };


// export async function POST(request: Request) {
//     try {
//         // Simulate a timeout using a polyfill
//         const timeoutPromise = new Promise((_, reject) =>
//             setTimeout(10000).then(() => reject(new Error("Request timed out")))
//         );

//         const responsePromise = (async () => {
//             const { qid, fields, statsFields, filters, title, crossFilterEnabled } = await request.json();

//             console.log('crossFilterEnabled:', crossFilterEnabled);
//             const folderId = "30"; 

//             // Validate required fields
//             if (!qid || !title || !folderId) {
//                 return NextResponse.json({ error: "QID, Title, and Folder ID are required" }, { status: 400 });
//             }

//             // if (!fields || fields.length === 0) {
//             //     return NextResponse.json({ error: "At least one field is required for the Look/Table" }, { status: 400 });
//             // }

//             await authenticate();

            
//             // Create or update the query for the Look/Table
//             const originalQuery = await sdk.ok(sdk.query(qid));
//             const originalFields = originalQuery.fields || []; // Extract fields from the original query


//             // Fetch all Looks in the specified folder
//             const looks = await sdk.ok(sdk.folder_looks(folderId));
//             const existingLook = looks.find((look) => look.title === title);


//             const newQueryPayload = {
//                 model: originalQuery.model,
//                 view: originalQuery.view,
//                 fields: fields || originalQuery.fields,
//                 filters: filters || originalQuery.filters,
//             };

//             const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));

//             let look;
//             if (existingLook && existingLook.id) {
//                 // Update the existing Look
//                 look = await sdk.ok(sdk.update_look(existingLook.id, {
//                     query_id: newQuery.id!,
//                     title: title,
//                     description: 'Auto-generated Look (updated)',
//                     folder_id: folderId,
//                 }));
//             } else {
//                 // Create a new Look
//                 look = await sdk.ok(sdk.create_look({
//                     title: title,
//                     query_id: newQuery.id!,
//                     description: 'Auto-generated Look',
//                     folder_id: '30',
//                 }));
//             }

//             // Optional: Calculate statistics only if statsFields are provided
//             let stats: Record<string, ColumnStatistics> = {};
//             if (statsFields && statsFields.length > 0) {
//                 // Create a separate query for statistics
//                 const statsQueryPayload = {
//                     model: originalQuery.model,
//                     view: originalQuery.view,
//                     fields: statsFields,
//                     filters: crossFilterEnabled ? filters : originalQuery.filters
//                 };
//                 console.log('_____________________________________')
//                 console.log('statsQueryPayload ',statsQueryPayload)

//                 const statsQuery = await sdk.ok(sdk.create_query(statsQueryPayload));

//                 // Fetch query results for statistics
//                 const statsQueryResults = await sdk.ok(sdk.run_query({
//                     query_id: statsQuery.id!,
//                     result_format: 'json', // Get results as JSON
//                 }));

//                 // Parse query results (if necessary)
//                 const parsedStatsResults = typeof statsQueryResults === "string"
//                     ? JSON.parse(statsQueryResults) // Parse if it's a string
//                     : statsQueryResults; // Use directly if it's already an object

//                 // console.log("Parsed Stats Results:", parsedStatsResults);

//                 // Calculate all top values for each column in statsFields
//                 stats = {};
//                 statsFields.forEach((field: string) => {
//                     // Backend: When processing stats results
//                 const values = parsedStatsResults
//                 .map((row: Record<string, any>) => row[field])
//                 .filter((value: any) => value !== null && value !== undefined)
//                 .map((value: any) => String(value)); // Explicit string conversion

//                     // console.log("Extracted Values for", field, ":", values);

//                     const valueCounts: Record<string, number> = {};

//                     values.forEach((value: any) => {
//                         // Normalize numeric values to strings
//                         const normalizedValue = typeof value === "number" ? value.toString() : value;
//                         valueCounts[normalizedValue] = (valueCounts[normalizedValue] || 0) + 1;
//                     });

//                     // console.log("Value Counts for", field, ":", valueCounts);

//                     // Sort by count and include all values
//                     const allValues = Object.entries(valueCounts)
//                         .sort(([, countA], [, countB]) => countB - countA) // Sort descending by count
//                         .map(([value, count]) => ({ value, count }));

//                     // Ensure allValues is always an array, even if empty
//                     stats[field] = { allValues };
//                 });

//                 // console.log("Column All Values:", stats);
//             }

//             const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${look.id}`;

//             return NextResponse.json({
//                 lookId: look.id,
//                 embedUrl: embedUrl,
//                 message: existingLook ? "Look updated successfully" : "Look created successfully",
//                 columnStatistics: stats, // Include stats in the response
//                 originalFields: originalFields,
//             }, { status: 200 });
//         })();

//         return Promise.race([responsePromise, timeoutPromise]);
//     } catch (error) {
//         console.error("Error Running Query or Creating Look:", error);
//         return NextResponse.json({ error: error || "Failed to create/update Look" }, { status: 500 });
//     }
// }
