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
    //   return session;
    } catch (error) {
      console.error("Looker Authentication Failed:", error);
      throw error; // Stop execution if authentication fails
    }
  }


  import { IWriteQuery } from '@looker/sdk'; // Import IWriteQuery
  
  export async function POST(request: Request) {
    try {
      console.log("📌 Incoming API Request");
      const { qid } = await request.json(); // Extract Query ID
  
      if (!qid) {
        console.error("❌ Missing QID");
        return NextResponse.json({ error: "Query ID is required" }, { status: 400 });
      }
  
      console.log(`🔍 Fetching Query Details for QID: ${qid}`);
  
      // Step 1: Authenticate Looker SDK
      await authenticate();
  
      // Step 2: Fetch Original Query Details
      const queryDetails = await sdk.ok(
        sdk.query(qid, "id,fields,model,view,filter_config")
      );
      console.log(" Original Query Details Fetched:", queryDetails);
  
      // Step 3: Validate Query Fields
      if (!queryDetails.fields || queryDetails.fields.length === 0) {
        console.error("❌ Query fields are missing or empty");
        return NextResponse.json({ error: "Query fields are missing or empty" }, { status: 400 });
      }
  

    // Step 4: Transform Filters
const filters = Object.entries(queryDetails.filter_config || {}).reduce((acc, [key, value]) => {
    // Define the type of `value`
    const filterType = value[0]?.type; // e.g., "!null", ">="
    
    // Ensure `values` is properly typed
    const filterValues = (value[0]?.values || [])
      .filter((v: { constant: any }) => v.constant !== undefined) // Filter out undefined constants
      .map((v: { constant: any }) => String(v.constant)); // Convert constants to strings
  
    if (filterType && filterValues.length > 0) {
      acc[key] = `${filterType}${filterValues.join(",")}`; // Remove the colon here
    }
  
    return acc;
  }, {} as Record<string, string>);
  
      // Prepare New Query Payload
      const fields = queryDetails.fields.slice(0, 4); // Keep only the first 4 fields
  
      const newQueryPayload: Partial<IWriteQuery> = {
        model: queryDetails.model,
        view: queryDetails.view,
        fields: fields, // Include only the first 4 fields
        filters: filters, // Properly serialized filters
        limit: "500", // Convert limit to a string
        sorts: [], // Optional: Specify sorting order
        
      };
      console.log(" Creating New Query with Payload:", JSON.stringify(newQueryPayload, null, 2));
  
      // Step 4: Create the New Query
      const newQueryResponse = await sdk.ok(sdk.create_query(newQueryPayload));
      console.log("New Query Created:", newQueryResponse);
  
      // Step 5: Validate New Query ID
      if (!newQueryResponse.id) {
        console.error(" New Query ID is missing");
        return NextResponse.json({ error: "Failed to create query" }, { status: 500 });
      }
  
      // Step 6: Run the Query
      const resultFormat = "json"; // Results will be returned in JSON format
      const queryResults = await sdk.ok(
        sdk.run_query({
          query_id: newQueryResponse.id!, // Non-null assertion
          result_format: resultFormat,
        })
      );
      console.log(" Query Results Fetched:", queryResults);
  
      // Return the query results as JSON
      return NextResponse.json(queryResults);
    } catch (error) {
      console.error("Error running Query:",  error);
      console.error("Validation Errors:", error || "No details available");
  
      // Ensure the error response is always valid JSON
      return NextResponse.json(
        { error: error || "Failed to run Query" },
        { status: 500 }
      );
    }
  }
