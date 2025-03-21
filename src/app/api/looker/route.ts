import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';
import { NextResponse } from 'next/server';
import { IWriteQuery } from '@looker/sdk'; // Import IWriteQuery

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
//  Authenticate before making API calls
async function authenticate() {
    try {
      const session = await sdk.authSession.login();
      console.log("✅ Looker SDK authenticated successfully!");
    //   return session;
    } catch (error) {
      console.error("❌ Looker Authentication Failed:", error);
      throw error; // Stop execution if authentication fails
    }
  }
  export async function POST(request: Request) {
    try {
      console.log("📌 Incoming API Request");
  
      const { qid } = await request.json(); // Extract Query ID
      if (!qid) {
        console.error("❌ Missing QID");
        return NextResponse.json({ error: "Query ID is required" }, { status: 400 });
      }
  
      console.log(`🔍 Running Query for QID: ${qid}`);
  
      // Step 1: Authenticate Looker SDK
      await authenticate();
  
      // Step 2: Define Selected Columns
      const selectedFields = [
        "base_explore.item_id",
        "base_explore.vendor_name",
        "base_explore.vendor_catalog"
      ]; // Specify required columns
  
      // Step 3: Run the Query and Fetch Results (Limit to 100 rows)
      const queryResultsRaw = await sdk.ok(
        sdk.run_query({
          query_id: qid,
          result_format: "json",
          apply_formatting: false,
          cache: true,
        })
      );
  
      console.log("📥 Raw Query Results:", queryResultsRaw);
  
      // Step 4: Ensure `queryResultsRaw` is an array before processing
      const queryResults = Array.isArray(queryResultsRaw) ? queryResultsRaw : JSON.parse(queryResultsRaw);
  
      if (!Array.isArray(queryResults)) {
        console.error("❌ Unexpected query response format", queryResults);
        return NextResponse.json({ error: "Invalid query response format" }, { status: 500 });
      }
  
      // Step 5: Filter the Results & Add Index Column
      const filteredResults = queryResults.slice(0, 100).map((row: any, index: number) => {
        let newRow: Record<string, any> = { index: index + 1 }; // Add row index (1-based)
        selectedFields.forEach((field) => {
          newRow[field] = row[field] ?? "N/A"; // Fill missing values with "N/A"
        });
        return newRow;
      });
  
      console.log("Filtered Results:", filteredResults);
  
      // Step 6: Return Filtered Data
      return NextResponse.json({ data: filteredResults });
  
    } catch (error) {
      console.error("Error Running Query:", error);
      return NextResponse.json({ error: "Failed to run Query" }, { status: 500 });
    }
  }
  
