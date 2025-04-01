import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection,  } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { IWriteQuery } from '@looker/sdk';

// Custom Configuration for Looker SDK
class CustomConfigReader extends NodeSettings {
    constructor(settings: IApiSettings) {
        super('', settings);
    }

    readConfig(): IApiSection {
        return {
            client_id: '****', // please add client id
            client_secret: '****', // please add client secred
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

export async function POST(request: Request) {
    try {
        console.log("Incoming API Request");

        // Parse the request body
        const { qid, fields, limit,filters } = await request.json();
        console.log("Received Filters:", filters); 
        console.log('limit is ',limit)
        console.log('fields is  ', fields)

        if (!qid) {
            console.error("Missing QID in request body");
            return NextResponse.json({ error: "Query ID is required" }, { status: 400 });
        }

        console.log(`Running Query for QID: ${qid}`);
        await authenticate();

        // Fetch the original query details
        const originalQuery = await sdk.ok(sdk.query(qid));

        // Create a new query payload with updated fields and limit
        const newQueryPayload: Partial<IWriteQuery> = {
            model: originalQuery.model,
            view: originalQuery.view,
            fields: fields || originalQuery.fields, // Use selected fields or default fields
            filters: filters || originalQuery.filters,
            limit: limit?.toString() || originalQuery.limit, // Use user-specified limit or default limit
        };

        console.log("Applying Filters in Looker:", newQueryPayload.filters);

        // Create the new query
        const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));

        // Run the new query
        const queryResultsRaw = await sdk.ok(
            sdk.run_query({
                query_id: newQuery.id!,
                result_format: "json",
                apply_formatting: false,
                cache: false,
            })
        );

        // console.log("Filtered Query Results:", queryResultsRaw);
  

        console.log("Number of Rows:", queryResultsRaw.length);
        console.log(
        "Number of Columns:",
        queryResultsRaw.length > 0 ? Object.keys(queryResultsRaw[0]).length : 0
        );



        return NextResponse.json({ data: queryResultsRaw });
    } catch (error) {
        console.error("Error Running Query:", error);
        return NextResponse.json({ error: "Failed to run Query" }, { status: 500 });
    }
}
