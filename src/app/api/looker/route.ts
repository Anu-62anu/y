import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { setTimeout } from 'timers/promises'; // Polyfill for timeout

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
export const sdk = LookerNodeSDK.init40(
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
}

// Define types for type safety
type TopValue = {
    value: string; // All values are normalized to strings
    count: number;
};

type ColumnStatistics = {
    allValues: TopValue[]; // Contains all unique values for a column
};


export async function POST(request: Request) {
    try {
        // Simulate a timeout using a polyfill
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(10000).then(() => reject(new Error("Request timed out")))
        );

        const responsePromise = (async () => {
            const { qid, fields, statsFields, filters, title, crossFilterEnabled } = await request.json();

            console.log('crossFilterEnabled:', crossFilterEnabled);
            const folderId = "30"; 

            // Validate required fields
            if (!qid || !title || !folderId) {
                return NextResponse.json({ error: "QID, Title, and Folder ID are required" }, { status: 400 });
            }

            // if (!fields || fields.length === 0) {
            //     return NextResponse.json({ error: "At least one field is required for the Look/Table" }, { status: 400 });
            // }

            await authenticate();

            
            // Create or update the query for the Look/Table
            const originalQuery = await sdk.ok(sdk.query(qid));
            const originalFields = originalQuery.fields || []; // Extract fields from the original query


            // Fetch all Looks in the specified folder
            const looks = await sdk.ok(sdk.folder_looks(folderId));
            const existingLook = looks.find((look) => look.title === title);


            const newQueryPayload = {
                model: originalQuery.model,
                view: originalQuery.view,
                fields: fields || originalQuery.fields,
                filters: filters || originalQuery.filters,
            };

            const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));

            let look;
            if (existingLook && existingLook.id) {
                // Update the existing Look
                look = await sdk.ok(sdk.update_look(existingLook.id, {
                    query_id: newQuery.id!,
                    title: title,
                    description: 'Auto-generated Look (updated)',
                    folder_id: folderId,
                }));
            } else {
                // Create a new Look
                look = await sdk.ok(sdk.create_look({
                    title: title,
                    query_id: newQuery.id!,
                    description: 'Auto-generated Look',
                    folder_id: '30',
                }));
            }

            // Optional: Calculate statistics only if statsFields are provided
            let stats: Record<string, ColumnStatistics> = {};
            if (statsFields && statsFields.length > 0) {
                // Create a separate query for statistics
                const statsQueryPayload = {
                    model: originalQuery.model,
                    view: originalQuery.view,
                    fields: statsFields,
                    filters: crossFilterEnabled ? filters : originalQuery.filters
                };
                console.log('_____________________________________')
                console.log('statsQueryPayload ',statsQueryPayload)

                const statsQuery = await sdk.ok(sdk.create_query(statsQueryPayload));

                // Fetch query results for statistics
                const statsQueryResults = await sdk.ok(sdk.run_query({
                    query_id: statsQuery.id!,
                    result_format: 'json', // Get results as JSON
                }));

                // Parse query results (if necessary)
                const parsedStatsResults = typeof statsQueryResults === "string"
                    ? JSON.parse(statsQueryResults) // Parse if it's a string
                    : statsQueryResults; // Use directly if it's already an object

                // console.log("Parsed Stats Results:", parsedStatsResults);

                // Calculate all top values for each column in statsFields
                stats = {};
                statsFields.forEach((field: string) => {
                    // Backend: When processing stats results
                const values = parsedStatsResults
                .map((row: Record<string, any>) => row[field])
                .filter((value: any) => value !== null && value !== undefined)
                .map((value: any) => String(value)); // Explicit string conversion

                    // console.log("Extracted Values for", field, ":", values);

                    const valueCounts: Record<string, number> = {};

                    values.forEach((value: any) => {
                        // Normalize numeric values to strings
                        const normalizedValue = typeof value === "number" ? value.toString() : value;
                        valueCounts[normalizedValue] = (valueCounts[normalizedValue] || 0) + 1;
                    });

                    // console.log("Value Counts for", field, ":", valueCounts);

                    // Sort by count and include all values
                    const allValues = Object.entries(valueCounts)
                        .sort(([, countA], [, countB]) => countB - countA) // Sort descending by count
                        .map(([value, count]) => ({ value, count }));

                    // Ensure allValues is always an array, even if empty
                    stats[field] = { allValues };
                });

                // console.log("Column All Values:", stats);
            }

            const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${look.id}`;

            return NextResponse.json({
                lookId: look.id,
                embedUrl: embedUrl,
                message: existingLook ? "Look updated successfully" : "Look created successfully",
                columnStatistics: stats, // Include stats in the response
                originalFields: originalFields,
            }, { status: 200 });
        })();

        return Promise.race([responsePromise, timeoutPromise]);
    } catch (error) {
        console.error("Error Running Query or Creating Look:", error);
        return NextResponse.json({ error: error || "Failed to create/update Look" }, { status: 500 });
    }
}
