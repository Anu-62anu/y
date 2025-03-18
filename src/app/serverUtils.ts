import { readFileSync } from "fs";
import ini from "ini";
import { IApiSettings, IApiSection } from "@looker/sdk-rtl";

// ✅ Ensure Looker config is correctly loaded
export const getLookerConfig = (): IApiSettings | null => {
  try {
    const config = ini.parse(readFileSync("./looker.ini", "utf-8")).Looker;

    return {
      base_url: String(config.base_url || ""),
      client_id: String(config.client_id || ""),
      client_secret: String(config.client_secret || ""),
      verify_ssl: config.verify_ssl !== "false",
      timeout: 120, // Default timeout (seconds)
      agentTag: "LookerApp",
      readConfig: (): IApiSection => ({}), // ✅ Returns an empty object
      isConfigured: () => !!config.base_url && !!config.client_id && !!config.client_secret,
    };
  } catch (error) {
    console.error("❌ Error reading looker.ini:", error);
    return null;
  }
};
