// vouchers/chat-handler.ts
import { parseNaturalLanguageWithAI } from './ParseWithAI';
import { ParsedParams } from './filter-utils';

export async function processChatInput(
  chatStatus: boolean,
  chatInput: string,
  nameToDimensionMap: Record<string, string>,
  filtersFromRequest: Record<string, string>
): Promise<{ parsedParams: ParsedParams; updatedFilters: Record<string, string> }> {
  let parsedParams: ParsedParams = {
    apply_filters_status: false,
    filters: {},
  };

  let updatedFilters = { ...filtersFromRequest };

  if (chatStatus && chatInput) {
    parsedParams = await parseNaturalLanguageWithAI(chatInput, nameToDimensionMap);
    console.log('parsedParams are ', parsedParams);
    
    if (parsedParams.apply_filters_status) {
      if (parsedParams.filters) {
        updatedFilters = { ...filtersFromRequest, ...parsedParams.filters };
      }
    }
  }

  return { parsedParams, updatedFilters };
}
