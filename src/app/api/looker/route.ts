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

        const { qid, fields, limit, filters, title,  } = await request.json();
        console.log('title, ', title)
        const folderId = "30";

        if (!qid || !title || !folderId) {
            return NextResponse.json({ error: "QID, Title, and Folder ID are required" }, { status: 400 });
        }

        if (!fields || fields.length === 0) {
            return NextResponse.json({ error: "At least one field is required" }, { status: 400 });
        }

        await authenticate();
        

        // Fetch all Looks in the specified folder
        const looks = await sdk.ok(sdk.folder_looks(folderId));
        console.log('fetched all looks')
        const existingLook = looks.find((look) => look.title === title);
        console.log('existing look is fetched ',existingLook)

        // Create or update the query
        const originalQuery = await sdk.ok(sdk.query(qid));

        

        const newQueryPayload = {
            model: originalQuery.model,
            view: originalQuery.view,
            fields: fields || originalQuery.fields,
            filters: filters || originalQuery.filters,
            limit: limit?.toString() || originalQuery.limit,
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
        }, { status: 200 });

    } catch (error) {
        console.error("Error Running Query or Creating Look:", error);
        return NextResponse.json({ error: error || "Failed to create/update Look" }, { status: 500 });
    }
}
