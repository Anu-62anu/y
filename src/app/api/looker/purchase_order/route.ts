import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { title } from 'process';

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

export async function GET(request: Request) {
    try {
      await authenticate(); // Authenticate with Looker
  
        const title = 'Purchase Orders'
      const [dashboard] = await sdk.ok(sdk.search_dashboards({ title }));
//   if (!dash) {
//     console.warn(`No dashboard titled "${title}" was found`);}
//     else{
//         console.log('found dashboard ', dash)
//     }

  
      // Fetch dashboard details
    //   const dashboard = await sdk.ok(sdk.dashboard(dashboardId));
  
      if (!dashboard) {
        return NextResponse.json({ error: "Dashboard not found" }, { status: 404 });
      }

      console.log('dashboard slug ', dashboard.slug)
  
      // Construct the embed URL
      const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}`;
  
      return NextResponse.json({ embedUrl }, { status: 200 });
    } catch (error) {
      console.error("Error fetching dashboard URL:", error);
      return NextResponse.json({ error: "Failed to fetch dashboard URL" }, { status: 500 });
    }
  }
