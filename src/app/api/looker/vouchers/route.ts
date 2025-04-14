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
export const sdk = LookerNodeSDK.init40(
    new CustomConfigReader({
        base_url: 'https://lookerdev.northwell.edu', 
        verify_ssl: false, 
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

// Helper function to calculate top values using the selected measure
async function calculateTopValues(
    originalQuery: any,
    statsFields: string[],
    measure: string, // Single measure selected by the user
    filters: any,
    crossFilterEnabled: boolean
): Promise<Record<string, ColumnStatistics>> {
    const statsQueryPayload = {
        model: originalQuery.model,
        view: originalQuery.view,
        fields: [...statsFields, measure], // Include the selected measure
        filters: crossFilterEnabled ? filters : originalQuery.filters
    };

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

    // Calculate top values for each column in statsFields
    const stats: Record<string, ColumnStatistics> = {};
    statsFields.forEach((field: string) => {
        const countsByValue: Record<string, number> = {};

        parsedStatsResults.forEach((row: Record<string, any>) => {
            const value = String(row[field]); // Normalize value to string

            // Handle '$' prefix in 'base_explore.total_quantity' and 'base_explore.total_voucher_line_amount_exclude_freight'
            let measureValue = row[measure];
            if (typeof measureValue === "string" && measureValue.startsWith("$")) {
                measureValue = measureValue.slice(1); // Remove '$' prefix
            }
            const count = Number(measureValue); // Convert to number

            // Round off the count to 2 decimal places
            const roundedCount = Number(count.toFixed(2));

            if (countsByValue[value]) {
                countsByValue[value] += roundedCount; // Accumulate count
            } else {
                countsByValue[value] = roundedCount;
            }
        });

        // Sort by count and include all values
        const allValues = Object.entries(countsByValue)
            .sort(([, countA], [, countB]) => countB - countA) // Sort descending by count
            .map(([value, count]) => ({ value, count }));

        // Ensure allValues is always an array, even if empty
        stats[field] = { allValues };
    });

    return stats;
}
export async function POST(request: Request) {
    try {
        // Parse the incoming request body
        const { qid, title, fields, statsFields, filters, measure, crossFilterEnabled } = await request.json();

        console.log('Request Payload:', { qid, title, fields, statsFields, filters, measure, crossFilterEnabled });

        // Validate required fields
        if (!qid || !title) {
            return NextResponse.json({ error: "QID and Title are required" }, { status: 400 });
        }

        // if (!fields || fields.length === 0) {
        //     return NextResponse.json({ error: "At least one field is required for the Look/Table" }, { status: 400 });
        // }

        if (!measure) {
            return NextResponse.json({ error: "A measure must be selected for calculations" }, { status: 400 });
        }

        // Authenticate with Looker
        await authenticate();

        // Fetch the original query
        const originalQuery = await sdk.ok(sdk.query(qid));

        console.log('testing of fieldss ',originalQuery.fields);

        // Create a new query payload for the Look/Table
        const newQueryPayload = {
            model: originalQuery.model,
            view: originalQuery.view,
            fields: fields || originalQuery.fields,
            filters: filters || originalQuery.filters,
        };

        // Create the new query
        const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));

        // Check if a Look with the same title already exists in the folder
        const folderId = "30"; // Replace with your folder ID
        const looks = await sdk.ok(sdk.folder_looks(folderId));
        const existingLook = looks.find((look) => look.title === title);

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
                folder_id: folderId,
            }));
        }

        // Prepare statistics query and results
        let stats: Record<string, ColumnStatistics> = {};
        if (statsFields && statsFields.length > 0) {
            stats = await calculateTopValues(originalQuery, statsFields, measure, filters, crossFilterEnabled);
        }

        const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${look.id}`;

        return NextResponse.json({
            lookId: look.id,
            embedUrl: embedUrl,
            message: existingLook ? "Look updated successfully" : "Look created successfully",
            columnStatistics: stats, // Include stats in the response
            originalFields: originalQuery.fields || [],
        }, { status: 200 });
    } catch (error) {
        console.error("Error Running Query or Creating Look:", error);
        return NextResponse.json({ error: error || "Failed to create/update Look" }, { status: 500 });
    }
}
