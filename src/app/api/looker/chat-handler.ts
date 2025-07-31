import { GoogleGenerativeAI } from '@google/generative-ai';
import { parseNaturalLanguageWithAI } from './ParseWithAI';
import { ParsedParams } from './types';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function processChatInput(
  chatStatus: boolean,
  chatInput: string,
  nameToDimensionMap: Record<string, string>
): Promise<ParsedParams> {
  let parsedParams: ParsedParams = {
    apply_filters_status: false,
    filters: {},
  };

  if (chatStatus && chatInput) {
    parsedParams = await parseNaturalLanguageWithAI(chatInput, nameToDimensionMap);
    console.log('parsedParams are ', parsedParams);
  }

  return parsedParams;
}
