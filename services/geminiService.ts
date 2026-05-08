import { GoogleGenAI, Type, Modality } from "@google/genai";
import { PhysicsTerm } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function fetchTermDetails(term: string): Promise<PhysicsTerm> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Cung cấp thông tin chi tiết cho thuật ngữ vật lý sau: "${term}". Hãy đảm bảo tên tiếng Việt trong kết quả trả về khớp chính xác với thuật ngữ được cung cấp. Cung cấp: 1. Tên tiếng Việt. 2. Bản dịch tiếng Anh. 3. Một lời giải thích ngắn gọn, súc tích bằng tiếng Việt theo phong cách bách khoa toàn thư. 4. Một lời giải thích tương tự bằng tiếng Anh. 5. Một câu mô tả ngắn gọn (image prompt) bằng tiếng Anh để tạo ra một hình ảnh minh họa cho thuật ngữ đó. Trả về kết quả dưới dạng một đối tượng JSON duy nhất.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vietnamese: {
              type: Type.STRING,
              description: 'Thuật ngữ hoặc cụm từ vật lý bằng tiếng Việt.',
            },
            english: {
              type: Type.STRING,
              description: 'Bản dịch tiếng Anh của thuật ngữ/cụm từ.',
            },
            explanation: {
              type: Type.STRING,
              description: 'Lời giải thích ngắn gọn, theo phong cách bách khoa toàn thư bằng tiếng Việt.'
            },
            explanation_en: {
              type: Type.STRING,
              description: 'Lời giải thích ngắn gọn, theo phong cách bách khoa toàn thư bằng tiếng Anh.'
            },
            image_prompt: {
              type: Type.STRING,
              description: 'Một câu mô tả ngắn gọn bằng tiếng Anh để tạo hình ảnh minh họa.'
            }
          },
          required: ["vietnamese", "english", "explanation", "explanation_en", "image_prompt"],
        },
      },
    });

    const jsonText = response.text.trim();
    const termDetails = JSON.parse(jsonText);
    return termDetails as PhysicsTerm;
  } catch (error) {
    console.error(`Error fetching details for term "${term}":`, error);
    throw new Error(`Không thể tìm thấy thông tin cho thuật ngữ "${term}". Vui lòng thử một thuật ngữ khác.`);
  }
}


export async function generateImageForTerm(prompt: string): Promise<string> {
  try {
    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: `A visually appealing, clear, and educational illustration for a physics encyclopedia. Style: minimalist, modern, with clear labels if necessary. Concept: ${prompt}`,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/png',
        aspectRatio: '16:9',
      },
    });

    if (response.generatedImages && response.generatedImages.length > 0) {
      const base64ImageBytes = response.generatedImages[0].image.imageBytes;
      return `data:image/png;base64,${base64ImageBytes}`;
    } else {
      throw new Error("No image was generated.");
    }
  } catch (error) {
    console.error("Error generating image:", error);
    throw new Error("Không thể tạo hình ảnh minh họa.");
  }
}

export async function generateSpeechForTerm(text: string): Promise<string> {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        // 'Kore' is a female voice. Other options include 'Puck', 'Charon', 'Fenrir', 'Zephyr'.
                        // The user requested a young female voice, 'Kore' is a good choice to try.
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
            return base64Audio;
        } else {
            throw new Error("No audio data was returned from the API.");
        }

    } catch (error) {
        console.error("Error generating speech:", error);
        throw new Error("Không thể tạo âm thanh.");
    }
}
