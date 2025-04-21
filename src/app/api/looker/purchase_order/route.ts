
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
};


export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const dashboardId = "Z16SeTxnSgfbm6PPMUGHjX"; 
        const selectedMeasure = searchParams.get("measure") || "base_explore.po_count"; 

        console.log('selected measure ', selectedMeasure);
        // Validate the selected measure
        const allowedMeasures = [
            "base_explore.po_count",
            "base_explore.total_spend",
            "base_explore.volume",
            "base_explore.po_last_dispatched",
        ];
        if (!allowedMeasures.includes(selectedMeasure)) {
            throw new Error(`Invalid measure: ${selectedMeasure}`);
        }

        await authenticate();
        const dashboard = await sdk.ok(sdk.dashboard(dashboardId));

        // Extract default filters from the dashboard
        const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
            name: filter.name,
            title: filter.title,
            type: filter.type,
            dimension: filter.dimension,
            allow_multiple_values: filter.allow_multiple_values,
            required: filter.required,
        })) || [];

        // Use hardcoded model and view since dashboard tiles may not always have them
        const model = 'supply_chain';
        const view = 'all_pos_v1';

        if (!model || !view) {
            throw new Error("Model or View is missing.");
        }

        // Fetch distinct values for each unique filter dimension
        const uniqueDimensions = [...new Set(defaultFilters.map(filter => filter.dimension))];
        // console.log('Unique Dimensions:', uniqueDimensions);

        const dimensionValuesMap = await Promise.all(
            uniqueDimensions.map(async (dimension) => {
                if (!dimension) return { dimension, values: [] };

                try {
                    const queryPayload = {
                        model,
                        view,
                        fields: [dimension, selectedMeasure], // Use the selected measure
                        sorts: [`${selectedMeasure} desc`], // Sort by the selected measure
                        limit: "5", // Limit to top 5 values
                    };

                    const query = await sdk.ok(sdk.create_query(queryPayload));
                    if (!query.id) {
                        throw new Error(`Query ID is undefined for dimension ${dimension}`);
                    }

                    const queryResult = await sdk.ok(sdk.run_query({ query_id: query.id, result_format: "json" }));

                    // console.log('Query Results:', queryResult);

                    // Parse the query result
                    const parsedValues = Array.isArray(queryResult) ? queryResult : [];
                    const allValues = parsedValues
                        .map((row: Record<string, any>) => ({
                            value: String(row[dimension]),
                            count: Number(row[selectedMeasure]) || 0, // Extract the selected measure
                        }))
                        .filter(({ value }) => value !== null && value !== undefined);

                    // Format the values as "value (count)"
                    const formattedValues = allValues.map(({ value, count }) => `${value} (${count})`);


                    return { dimension, values: formattedValues };
                } catch (queryError) {
                    console.error(`Error fetching values for dimension ${dimension}:`, queryError);
                    return { dimension, values: [] }; // Return empty values for missing views
                }
            })
        );

        // Combine default filters with their corresponding values
        const filtersWithValues = defaultFilters.map(filter => {
            const dimensionData = dimensionValuesMap.find(d => d.dimension === filter.dimension);
            return {
                ...filter,
                values: dimensionData?.values || [],
            };
        });

        // Construct the embed URL with query parameters
        const filtersFromRequest = Object.fromEntries(searchParams.entries());
        let queryParams = '';
        const filterParams = Object.keys(filtersFromRequest).length > 0
            ? `${new URLSearchParams(filtersFromRequest).toString().replace(/%2B/g, '+')}`
            : '';
        const filtersToHide = defaultFilters.map(filter => filter.name);
        const hideFilterParams = filtersToHide
            .filter(filter => filter != null)
            .map(filter => `hide_filter=${filter.replace(/\s+/g, '+').replace(/\//g, '%2F')}`)
            .join('&');
        queryParams = filterParams ? `?${filterParams}&${hideFilterParams}` : `?${hideFilterParams}`;

        const embedUrl = `https://lookerdev.northwell.edu/embed/dashboards/${dashboard.slug || dashboard.id}${queryParams}`;

        // console.log('filterwith values are ',filtersWithValues)

        return NextResponse.json({ embedUrl, filters: filtersWithValues }, { status: 200 });
    } catch (error) {
        console.error("Error fetching filter values:", error);
        return NextResponse.json(
            { error: "Failed to fetch filter values" },
            { status: 500 }
        );
    }
}
