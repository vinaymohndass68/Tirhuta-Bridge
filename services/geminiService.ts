
import { GoogleGenAI } from "@google/genai";
import { ScriptType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const transliterateText = async (
  text: string,
  source: ScriptType,
  target: ScriptType
): Promise<string> => {
  if (!text.trim()) return "";

  const modelName = 'gemini-3-flash-preview';
  
  const systemInstruction = `You are a world-class linguistic expert in Indo-Aryan scripts. 
  Your primary task is to transliterate text between Devanagari and Tirhuta (Maithili) script accurately.
  
  Rules:
  1. Maintain punctuation and formatting.
  2. Do not translate the meaning; only transliterate the characters based on their phonetic equivalents.
  3. Tirhuta script uses specific Unicode characters in the range U+11080 to U+110BF.
  4. If the input is in Devanagari, convert it to Tirhuta.
  5. If the input is in Tirhuta, convert it to Devanagari.
  6. Return ONLY the transliterated text without any explanations.`;

  const prompt = `Transliterate the following text from ${source} to ${target}:
  
  ${text}`;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    return response.text || "Transliteration failed.";
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    const errorMsg = error?.message || "";
    if (errorMsg.includes("429") || errorMsg.includes("RESOURCE_EXHAUSTED")) {
      throw new Error("API Quota Exhausted: You've reached the limit of requests. Please wait 60 seconds and try again.");
    }
    throw new Error("Failed to connect to the transliteration service.");
  }
};

export const vattezhuthuVision = async (base64Image: string): Promise<{ vattezhuthu: string, tamil: string, english: string }> => {
  const modelName = 'gemini-3-flash-preview';

  const systemInstruction = `You are a specialized expert in Ancient South Indian Epigraphy, specifically Vattezhuthu (the "round script").
  Your task is to analyze the provided image of handwritten or inscribed Vattezhuthu script and:
  1. Transcribe it into its digital Vattezhuthu script equivalent (using relevant Unicode characters if available, or archaic character representations).
  2. Transcribe it into modern digital Tamil text.
  3. Translate that Tamil text into fluent English.
  
  Format your response strictly as a JSON object:
  {
    "vattezhuthu": "The digital Vattezhuthu script characters here",
    "tamil": "The transcribed modern Tamil text here",
    "english": "The fluent English translation here"
  }`;

  const imagePart = {
    inlineData: {
      data: base64Image.split(',')[1],
      mimeType: 'image/jpeg',
    },
  };

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          parts: [
            imagePart,
            { text: "Identify the Vattezhuthu characters in this image, extract the digital Vattezhuthu script, transcribe them to modern Tamil, and translate the meaning to English." }
          ]
        }
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const data = JSON.parse(response.text || '{}');
    return {
      vattezhuthu: data.vattezhuthu || "Could not extract Vattezhuthu script.",
      tamil: data.tamil || "Could not recognize Tamil text.",
      english: data.english || "Could not generate translation."
    };
  } catch (error: any) {
    console.error("Gemini Vision Error:", error);
    throw new Error("Failed to analyze Vattezhuthu image. Please ensure the image is clear and try again.");
  }
};

export const universalScriptVision = async (base64Image: string): Promise<{ identifiedLanguage: string, transcription: string, translation: string }> => {
  const modelName = 'gemini-3-flash-preview';

  const systemInstruction = `You are a polyglot linguistic expert and paleography specialist. 
  You can recognize any script, whether ancient (e.g., Brahmi, Phoenician, Hieroglyphs) or modern (e.g., Cyrillic, Thai, Amharic).
  
  Your task:
  1. Identify the script and the most likely language in the provided image.
  2. Transcribe the script into its digital text equivalent in that language.
  3. Translate the transcribed text into English.
  
  Format your response strictly as a JSON object:
  {
    "identifiedLanguage": "Name of the script and language (e.g., Ancient Greek / Greek)",
    "transcription": "The digital transcription in the native language/script",
    "translation": "The fluent English translation"
  }`;

  const imagePart = {
    inlineData: {
      data: base64Image.split(',')[1],
      mimeType: 'image/jpeg',
    },
  };

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          parts: [
            imagePart,
            { text: "Identify the script and language in this image, transcribe it, and translate it to English." }
          ]
        }
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const data = JSON.parse(response.text || '{}');
    return {
      identifiedLanguage: data.identifiedLanguage || "Unknown Script/Language",
      transcription: data.transcription || "Could not transcribe text.",
      translation: data.translation || "Could not translate text."
    };
  } catch (error: any) {
    console.error("Universal Vision Error:", error);
    throw new Error("Failed to analyze image. Please ensure the text is visible and try again.");
  }
};
