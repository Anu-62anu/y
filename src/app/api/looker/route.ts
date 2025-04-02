import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { IWriteQuery } from '@looker/sdk';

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
export async function POST(request: Request) {
    try {
        console.log("Incoming API Request");

        // Parse the request body
        const { qid, fields, limit, filters, title,  } = await request.json();
        console.log("Received Filters:", filters);
        console.log('Fields:', fields);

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
            fields: fields || originalQuery.fields,  // Use selected fields or default fields
            filters: filters || originalQuery.filters,  // Apply filters if provided
            limit: limit?.toString() || originalQuery.limit,  // Set limit for the query
        };

        // console.log("Applying Filters in Looker:", newQueryPayload.filters);
        console.log("Creating Query with Payload:", newQueryPayload);

        // Create the new query
        const newQuery = await sdk.ok(sdk.create_query(newQueryPayload));
        // console.log("New Query Created:", newQuery);

        // Create a Look using the new query
        const look = await sdk.ok(sdk.create_look({
            title: title,  // Title for the Look
            query_id: newQuery.id!,  // Use the new query ID for the Look
            description: 'Auto-generated Look',  // Optional description
            folder_id: '30',  // Specify the space ID to save the Look in a specific folder
        }));

        //console.log("Look Created Successfully:", look);
        // Use the short_url for the Look's direct URL
        const lookUrl = look.short_url ? `https://lookerdev.northwell.edu${look.short_url}` : null;
        console.log('look url is ', lookUrl)

         // Construct the embed URL
        const embedUrl = `https://lookerdev.northwell.edu/embed/looks/${look.id}`;
        console.log('embedded url is ', embedUrl)
        if (!lookUrl) {
            throw new Error("Failed to generate Look URL");
        }

        // Return the Look details
        return NextResponse.json({
            lookId: look.id,
            //lookUrl: look.url,
            embedUrl: embedUrl,
            message: "Look created successfully",
        }, { status: 200 });

    } catch (error) {
        console.error("Error Running Query or Creating Look:", error);
        return NextResponse.json({ error: "Failed to create Look" }, { status: 500 });
    }
}
