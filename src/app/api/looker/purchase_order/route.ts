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

export async function GET(request: Request) {
    try {
        console.log('__________________________________________________________');
        // Parse query parameters from the request
        const { searchParams } = new URL(request.url);
        const filters = Object.fromEntries(searchParams.entries());

        await authenticate(); // Authenticate with Looker

        // Specify the Dashboard ID
        const dashboardId = "Z16SeTxnSgfbm6PPMUGHjX";

        // Fetch dashboard details
        const dashboard = await sdk.ok(sdk.dashboard(dashboardId));

        if (!dashboard) {
            return NextResponse.json({ error: "Dashboard not found" }, { status: 404 });
        }

        // console.log('dashboard filters are ', dashboard.dashboard_filters);

        // Extract filter names from dashboard.dashboard_filters
        const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
            name: filter.name,
            title: filter.title,
            type: filter.type,
            dimension: filter.dimension,
            allow_multiple_values: filter.allow_multiple_values,
            required: filter.required
        })) || [];

        // List of filters to hide (based on your requirements)
        const filtersToHide = defaultFilters.map(filter => filter.name);

        // Construct the embed URL with filters
        let queryParams = '';
        const filterParams = Object.keys(filters).length > 0 
            ? `${new URLSearchParams(filters).toString().replace(/%2B/g, '+')}` 
            : '';

        // Add hide_filter parameters for each filter to hide
        const hideFilterParams = filtersToHide
        .filter(filter => filter != null) // Ensure filter is not null or undefined
        .map(filter => `hide_filter=${filter.replace(/\s+/g, '+').replace(/\//g, '%2F')}`)
        .join('&');

        // Combine filterParams and hideFilterParams
        queryParams = filterParams ? `?${filterParams}&${hideFilterParams}` : `?${hideFilterParams}`;

        const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}${queryParams}`;

        console.log('embedUrl is ', embedUrl);

        // Return the embed URL and default filters
        return NextResponse.json({ embedUrl, defaultFilters }, { status: 200 });
    } catch (error) {
        console.error("Error fetching dashboard URL:", error);
        return NextResponse.json({ error: "Failed to fetch dashboard URL" }, { status: 500 });
    }
}
