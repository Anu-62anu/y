// import { NextApiRequest, NextApiResponse } from 'next';
// import { createLookerSDK } from '../../utils'; // Ensure this is the correct import 

// import { NextResponse } from 'next/server';

// // Named export for the GET method
// export async function GET(req: NextApiRequest, res: NextApiResponse) {
//   try {
//     // Initialize Looker SDK
//     const sdk = await createLookerSDK();
    
//     // Log the SDK instance to confirm initialization
//     console.log('Looker SDK Initialized:', sdk); 

//     // Optionally, log the Looker API version and base URL
//     console.log('Looker API Version:', sdk.versions);
//     // console.log('Looker Base URL:', sdk.base_url);

//     // Fetch all looks from Looker API (this is just for testing)
//     const looks = await sdk.ok(sdk.all_looks()); 
//     console.log('Fetched Looks:', looks); // Log the fetched data

//     // Send back the fetched looks as JSON
//     res.status(200).json({ data: looks });
//   } catch (error: unknown) {
//     if (error instanceof Error) {
//       console.error('Error fetching Looks:', error.message); 
//       res.status(500).json({ error: 'Failed to fetch Looks', details: error.message });
//     } else {
//       console.error('Unexpected error:', error); 
//       res.status(500).json({ error: 'Unexpected error occurred' });
//     }
//   }
// }


// import { NextResponse } from 'next/server';
// import { createLookerSDK } from '../../utils'; // Make sure the path is correct

// export async function GET() {
//   try {
//     // Initialize the Looker SDK
//     const sdk = await createLookerSDK();
//     console.log('Looker SDK Initialized:', sdk);

//     // Fetch all looks from Looker API
//     const looks = await sdk.ok(sdk.all_looks());
//     console.log('Fetched Looks:', looks); // Log the fetched looks

//     // Return looks as a JSON response
//     return NextResponse.json({ data: looks });
//   } catch (error) {
//     console.error('Error fetching Looks:', error);

//     // If error occurs, return a JSON response with the error details
//     return NextResponse.json({ error: 'Failed to fetch Looks', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
//   }
// }

import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';

/**
 * Custom configuration reader for Looker SDK
 */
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

// Initialize the Looker SDK
export const sdk = LookerNodeSDK.init40(
  new CustomConfigReader({
    base_url: 'https://lookerdev.northwell.edu',
  } as IApiSettings)
);


// ✅ Ensure authentication before use
async function authenticate() {
  try {
    await sdk.authSession.login();
    console.log("Looker SDK authenticated successfully!");
    console.log("Access Token:", sdk.authSession.getToken());
  } catch (error) {
    console.error("Authentication failed:", error);
  }
}


// export async function GET(request: Request) {
//   try {
//     // 🔹 Authenticate Looker SDK
//     await sdk.authSession.login();
//     console.log("Authenticated with Looker");

//     // 🖥️ Fetch Looker dashboard (ID: 1)
//     // const dashboard = await sdk.ok(sdk.dashboard("1", "all"));
//     const dashboard = await sdk.ok(sdk.all_dashboards("id,title"));

//     return NextResponse.json(dashboard);
//   } catch (error) {
//     console.error("Error fetching dashboard:", error);
//     return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
//   }
// }


export async function GET() {
  try {
    // Authenticate SDK
    await sdk.authSession.login();
    console.log("✅ Looker SDK authenticated");

    // Fetch ALL dashboards
    const dashboards = await sdk.ok(sdk.dashboard("1","title"));
    console.log("✅ Dashboards:", dashboards);

    // if (!dashboards || dashboards.length === 0) {
    //   console.warn("⚠️ No dashboards found.");
    //   return NextResponse.json({ error: "No dashboards found" }, { status: 404 });
    // }

    return NextResponse.json(dashboards);
  } catch (error) {
    console.error("❌ Error fetching dashboards:", error);
    return NextResponse.json({ error: "Failed to load dashboards" }, { status: 500 });
  }
}
