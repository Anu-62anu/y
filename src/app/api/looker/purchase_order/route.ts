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
        console.log('__________________________________________________________');
        // Parse query parameters from the request
        const { searchParams } = new URL(request.url);

        const filters = Object.fromEntries(searchParams.entries());
        console.log('filters are ', filters);

        await authenticate(); // Authenticate with Looker

        // Specify the Dashboard ID
        const dashboardId = "Z16SeTxnSgfbm6PPMUGHjX";

        // Fetch dashboard details
        const dashboard = await sdk.ok(sdk.dashboard(dashboardId));

        if (!dashboard) {
            return NextResponse.json({ error: "Dashboard not found" }, { status: 404 });
        }

        // List of filters to hide (based on your requirements)
        const filtersToHide = [
            "Req ID",
            "PO ID",
            "Po Dt Date",
            "Item ID/Decription",
            "Vendor ID/Name",
            "Vendor Catalog",
            "Mfg Catalog",
            "Business Unit GL",
            "Dept ID/Descr",
            "Shipto ID"
        ];

        // Construct the embed URL with filters
        let queryParams = '';
        const filterParams = Object.keys(filters).length > 0 
            ? `${new URLSearchParams(filters).toString().replace(/%2B/g, '+')}` 
            : '';

        // Add hide_filter parameters for each filter to hide
        const hideFilterParams = filtersToHide
            .map(filter => `hide_filter=${filter.replace(/\s+/g, '+').replace(/\//g, '%2F')}`)
            .join('&');

        // Combine filterParams and hideFilterParams
        queryParams = filterParams ? `?${filterParams}&${hideFilterParams}` : `?${hideFilterParams}`;

        console.log('queryParam are with hide filters ', queryParams);
        const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}${queryParams}`;

        console.log('embedUrl is ', embedUrl);
        return NextResponse.json({ embedUrl }, { status: 200 });
    } catch (error) {
        console.error("Error fetching dashboard URL:", error);
        return NextResponse.json({ error: "Failed to fetch dashboard URL" }, { status: 500 });
    }
}
