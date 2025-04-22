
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
        throw error; 
    }
};


export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const dashboardId = "Z16SeTxnSgfbm6PPMUGHjX"; 
        const selectedMeasure = searchParams.get("measure") || "base_explore.po_count"; 
        const selectedColumns = searchParams.getAll("columns");
        console.log('selected measure ', selectedMeasure);
        console.log('selected columnns are ',selectedColumns);

        // Validate selected columns
        if (!selectedColumns || selectedColumns.length === 0) {
            throw new Error("No columns selected. Please select at least one column.");
        }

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

        console.log('dashboard is ', dashboard.id);
        const dashboardId1 = "5"; 

        // Extract default filters from the dashboard
        const defaultFilters = dashboard.dashboard_filters?.map(filter => ({
            name: filter.name,
            title: filter.title,
            type: filter.type,
            dimension: filter.dimension,
            allow_multiple_values: filter.allow_multiple_values,
            required: filter.required,
        })) || [];

        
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
                        fields: [dimension,  selectedMeasure], 
                        sorts: [`${selectedMeasure} desc`], 
                        limit: "5",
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

        console.log('check 1');
        // Update the tile with selected columns
        const tileIdToUpdate = "69";  // in testing phase, tile id extracted from console (dashboard element)
        const tiles = dashboard.dashboard_elements || [];
        const tileToUpdate = tiles.find(tile => tile.id === tileIdToUpdate);

        console.log('check 2');
        if (!tileToUpdate) {
            console.log('tile not exits')
            throw new Error(`Tile with ID ${tileIdToUpdate} not found.`);
        }

        // console.log("Tile to update:", JSON.stringify(tileToUpdate, null, 2));
        console.log("Tile fields before update:", tileToUpdate.query?.fields);
        // Ensure the query object exists
        if (!tileToUpdate.query) {
            tileToUpdate.query = {
                model: "supply_chain", 
                view: "all_pos_v1",   
                fields: [],           // Initialize fields as an empty array
            };
        }
        console.log('check 3');
        // Update the fields of the tile
        const updatedFields = [...selectedColumns, selectedMeasure];
        console.log('check 4');
        tileToUpdate.query.fields = updatedFields;
        console.log('check 5');
        console.log("Tile fields after update:", tileToUpdate.query?.fields);

        // Save the updated tile back to the dashboard
        await sdk.ok(sdk.update_dashboard_element(tileIdToUpdate, tileToUpdate));
        console.log('check 6');
        // console.log("Dashboard object before update:", JSON.stringify(dashboard, null, 2));
        try{
            
        await sdk.ok(sdk.update_dashboard(dashboardId1, dashboard));
        }
        catch (error){
            console.error('error in check 7 ', error);
        }
        console.log('check 7');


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
