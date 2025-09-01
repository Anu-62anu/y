import { GoogleGenerativeAI } from '@google/generative-ai';
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function parseNaturalLanguageWithAI(
  query: string,
  nameToDimensionMap: Record<string, string>
): Promise<{
  apply_filters_status: boolean;
  filters: Record<string, string>;
}> {
  const prompt = `
You are a data assistant working with Looker dashboards.
Your job is to extract:
- Whether the user wants to apply filters (determine from context, including synonyms like "show", "view", "filter", "apply", "list", "find", "display", etc.)
- Which column/dimension they're referring to (handle misspellings by matching to the closest available column name)
- What value should be applied as a filter
- Process the input as a cumulative sequence of instructions. Combine all filter requests into a single set of filters.
- If the user says "remove all filters", "clear filters", "reset filters", or similar variants, set all available filters to null.
- Only extract 'voucher_id' when both "voucher" and "id" (or similar variants like "identification", "number") are explicitly mentioned together. If only "voucher" is mentioned (e.g., as a dashboard name), do not infer a 'voucher_id' filter.

Available Column Mappings:
${Object.entries(nameToDimensionMap)
  .map(([title, dimension]) => {
    if (title === 'Dept ID/Descr') {
      return `${title} → ${dimension} Always use "Dept ID/Descr" when the user mentions "department", "dept", "departement", "deprt", or similar variants `;
    } else if (title === 'department_info.dept_description') {
      return `${title} → ${dimension} (DO NOT USE this unless explicitly asked for "department_info.department description" and not related to filtering)`;
    } else if (title === 'Voucher ID') {
      return `${title} → ${dimension} use when voucher and id both given together or similar variants)`;
    } else {
      return `${title} → ${dimension}`;
    }
  })
  .join("\n")}
User Query: "${query}"
Respond in strict JSON only, with no explanations or markdown, like this:
{
  "apply_filters_status": true,
  "filters": {
    "<looker_dimension>": "<filter_value>"
  }
}
`;

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    let response = result.response.text().trim();
    response = response
      .replace(/```(?:json)?\s*/g, "")
      .replace(/```\s*$/g, "")
      .replace(/^[\s\n]+|[\s\n]+$/g, "");

    let parsed;
    try {
      parsed = JSON.parse(response);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        typeof parsed.apply_filters_status === "boolean" &&
        (parsed.filters === undefined || typeof parsed.filters === "object")
      ) {
        return {
          apply_filters_status: parsed.apply_filters_status,
          filters: parsed.filters || {},
        };
      } else {
        console.error("Invalid AI response structure:", response);
        return { apply_filters_status: false, filters: {} };
      }
    } catch (e) {
      console.error("Failed to parse AI response:", response, "Error:", e);
      return { apply_filters_status: false, filters: {} };
    }
  } catch (err) {
    console.error("Gemini API Error:", err);
    return { apply_filters_status: false, filters: {} };
  }
}
