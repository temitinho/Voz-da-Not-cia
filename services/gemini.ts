
import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY || '';

/**
 * Função utilitária para tentar novamente uma operação em caso de erro de servidor (500/503).
 */
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, delay = 2000): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const status = error.status || (error.message?.includes('500') ? 500 : error.message?.includes('503') ? 503 : 0);
      
      if (status === 500 || status === 503) {
        console.warn(`Erro de servidor (${status}). Tentativa ${i + 1} de ${maxRetries}...`);
        await new Promise(resolve => setTimeout(resolve, delay * (i + 1))); // Backoff exponencial simples
        continue;
      }
      throw error; // Se for outro erro (ex: 400), não tenta novamente
    }
  }
  throw lastError;
}

export const extractTextFromImage = async (base64Image: string, mimeType: string): Promise<string> => {
  return withRetry(async () => {
    const ai = new GoogleGenAI({ apiKey: API_KEY });
    
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image.split(',')[1] || base64Image,
            },
          },
          {
            text: "Extraia o texto desta imagem de notícia em português do Brasil. Retorne apenas o texto extraído, limpo, focado na manchete e no corpo do texto principal. Ignore propagandas e menus laterais."
          }
        ]
      },
      config: {
        temperature: 0.1,
      }
    });

    return response.text || "Não foi possível extrair o texto.";
  });
};

export const generateSpeech = async (text: string, voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' = 'Kore'): Promise<string> => {
  // O TTS pode falhar se o texto for excessivamente longo.
  // Para este app, vamos garantir que o texto seja enviado, mas com retry.
  return withRetry(async () => {
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    // Instrução curta para o modelo focar na narração
    const prompt = `Narração profissional em português brasileiro: ${text.slice(0, 5000)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("Falha ao gerar o áudio da narração.");
    }

    return base64Audio;
  });
};
