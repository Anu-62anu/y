// api/looker/route.ts
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { IWriteQuery } from '@looker/sdk';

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

export const sdk = LookerNodeSDK.init40(
    new CustomConfigReader({
        base_url: 'https://lookerdev.northwell.edu',
        verify_ssl: false,
        timeout: 60,
    } as IApiSettings)
);

async function authenticate() {
    try {
        await sdk.authSession.login();
    } catch (error) {
        throw error;
    }
}

async function getTopValuesForColumn(column: string, qid: string): Promise<Array<{ value: string; count: number }>> {
    try {
        const originalQuery = await sdk.ok(sdk.query(qid));

        // Query to get distinct values and their counts
        const queryPayload = {
            model: originalQuery.model,
            view: originalQuery.view,
            fields: [column, `count(${column})`], // Include the column and its count
            sorts: [`count(${column}) desc`], // Sort by count in descending order
            limit: "5000", 
            filters: {
                [column]: "-NULL", // Exclude NULL values
                "base_explore.fy": ">=2024" // Example filter
            },
            group_by: [column] // Group by the column to calculate counts
        };

        const query = await sdk.ok(sdk.create_query(queryPayload));
        const rawResults = await sdk.ok(sdk.run_query({
            query_id: query.id!,
            result_format: "json"
        }));

        // Debugging: Log raw results to inspect the structure
        console.log(`Raw results for column ${column}:`, rawResults);

        if (!Array.isArray(rawResults)) {
            console.error('Unexpected results format:', rawResults);
            return [];
        }

        // Map results to extract value and count
        const results = rawResults.map(row => ({
            value: String(row[column] ?? ''), // Column value
            count: Number(row[`count_${column.split('.').pop()}`] || row['count'] || 0) // Handle multiple naming conventions
        }));

        // Filter out NULL or empty values and sort by count
        return results
            .filter(item => item.value && item.value !== 'NULL')
            .sort((a, b) => b.count - a.count)
            .slice(0, 5); // Limit to top 5 values

    } catch (error) {
        console.error(`Error fetching top values for column ${column}:`, error);
        return [];
    }
}

export async function POST(request: Request) {
    try {
        const { qid, fields, limit, filters, title } = await request.json();
        const folderId = "30";

        if (!qid || !title || !folderId) {
            return NextResponse.json({ error: "QID, Title, and Folder ID are required" }, { status: 400 });
        }

        await authenticate();

        // Get top values for filters
        const fieldFilters: { [key: string]: any[] } = {};
        for (const field of fields) {
            fieldFilters[field] = await getTopValuesForColumn(field, qid);
        }

        // Merge filters with base filters
        const originalQuery = await sdk.ok(sdk.query(qid));
        const baseFilters = {
            "base_explore.descr60": "-NULL",
            "base_explore.fy": ">=2024"
        };

        const mergedFilters = {
            ...originalQuery.filters,
            ...baseFilters,
            ...filters
        };

        const newQueryPayload = {
            model: originalQuery.model,
            view: originalQuery.view,
            fields: fields,
            filters: mergedFilters,
            limit: limit?.toString() || originalQuery.limit,
        };

        const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));

        // Fetch all Looks in the specified folder
        const looks = await sdk.ok(sdk.folder_looks(folderId));
        console.log('fetched all looks')
        const existingLook = looks.find((look) => look.title === title);
        console.log('existing look is fetched ',)

        let look;
        if (existingLook && existingLook.id) {
            // Update the existing Look
            look = await sdk.ok(sdk.update_look(existingLook.id, {
                query_id: newQuery.id!,
                title: title,
                description: 'Auto-generated Look (updated)',
                folder_id: folderId,
            }));
            console.log("Look Updated Successfully:", look);
        } else {
            // Create a new Look
            look = await sdk.ok(sdk.create_look({
                title: title,
                query_id: newQuery.id!,
                description: 'Auto-generated Look',
                folder_id: '30',
            }));
            console.log("Look Created Successfully:", look);
        }

        const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${look.id}`;

        return NextResponse.json({
            lookId: look.id,
            embedUrl: embedUrl,
            message: existingLook ? "Look updated successfully" : "Look created successfully",
            fieldFilters // Return filter values
        }, { status: 200 });

    } catch (error) {
        return NextResponse.json({ error: error || "Failed to process request" }, { status: 500 });
    }
}
