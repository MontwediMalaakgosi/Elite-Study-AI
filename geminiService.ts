
import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";
import { Difficulty, QuizQuestion, Flashcard, StudyPlan, ChatMessage } from "../types";

// Helper to create a new GoogleGenAI instance right before making an API call
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// Identify topics from note content
export const identifyTopics = async (content: string): Promise<string[]> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Analyze these study notes and identify 4-6 specific key topics, chapters, or sub-themes suitable for a focused quiz. Return as a simple JSON array of strings. 
      Notes: ${content.substring(0, 10000)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    return JSON.parse(text);
  } catch (e) {
    console.error("Gemini identifyTopics Error:", e);
    return [];
  }
};

// Process YouTube Video using Search Grounding
export const processYouTubeVideo = async (url: string): Promise<{ title: string, content: string, topics: string[], sources?: any[] }> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Search Google to find the detailed content and description of the YouTube video at: ${url}.
      Based on your search results, provide:
      1. THE VIDEO TITLE (Preceded by "TITLE: ")
      2. 4 TO 6 KEY TOPICS (Preceded by "TOPICS: " and comma-separated)
      3. A COMPREHENSIVE STUDY SUMMARY of the educational material discussed in the video.
      
      Ensure you provide a high level of detail for the summary.`,
      config: {
        tools: [{ googleSearch: {} }],
      }
    });

    const text = response.text || '';
    if (!text || text.length < 20) {
       throw new Error("No response from AI or content too short to be useful.");
    }

    const lines = text.split('\n').filter(l => l.trim().length > 0);
    let title = "YouTube Study Asset";
    let topics: string[] = [];
    let content = text;
    let contentStartIndex = 0;

    for (let i = 0; i < Math.min(lines.length, 10); i++) {
      const line = lines[i].trim();
      if (line.match(/^TITLE:\s*(.*)/i)) {
        title = line.replace(/^TITLE:\s*/i, '').trim();
        contentStartIndex = Math.max(contentStartIndex, i + 1);
      } else if (line.match(/^TOPICS:\s*(.*)/i)) {
        const topicsStr = line.replace(/^TOPICS:\s*/i, '').trim();
        topics = topicsStr.split(',').map(t => t.trim()).filter(t => t.length > 0);
        contentStartIndex = Math.max(contentStartIndex, i + 1);
      } else if (i === 0 && !line.includes(':') && line.length < 150) {
        title = line.replace(/^#+\s*/, '').trim();
        contentStartIndex = Math.max(contentStartIndex, 1);
      }
    }

    if (topics.length === 0) {
      const topicsMatch = text.match(/(?:Topics|Themes|Key Points):\s*([^.\n]+)/i);
      if (topicsMatch) {
        topics = topicsMatch[1].split(',').map(t => t.trim()).filter(t => t.length > 0);
      }
    }

    content = lines.slice(contentStartIndex).join('\n').trim();
    if (!content) content = text;

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    return { title, content, topics, sources };
  } catch (e: any) {
    console.error("Gemini processYouTubeVideo Error:", e);
    throw new Error(e.message || "The AI tutor failed to synthesize the video. Please verify the URL is correct.");
  }
};

// Synthesize Raw Transcript into Study Note
export const synthesizeLecture = async (transcript: string): Promise<{ summary: string; arrangement: string; topics: string[] }> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Architect a highly structured Study Note from this raw lecture transcript. 
    1. Executive Summary (Concise overview)
    2. Hierarchical Outline (Detailed breakdown)
    3. Core Keywords (5 most important terms)
    
    Transcript: ${transcript}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          arrangement: { type: Type.STRING },
          topics: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["summary", "arrangement", "topics"]
      }
    }
  });
  
  return JSON.parse(response.text || '{}');
};

// Generate Podcast Script with custom speakers
export const generatePodcastScript = async (
  noteTitle: string, 
  noteContent: string, 
  mode: 'monologue' | 'debate',
  speakerA: string,
  speakerB?: string
): Promise<{ rawText: string, transcript: { speaker: string, text: string }[] }> => {
  const ai = getAI();
  const prompt = mode === 'monologue' 
    ? `Create a solo podcast script where a host named '${speakerA}' explains the following study material in an engaging, deep-dive way. 
       Note Title: ${noteTitle}
       Note Content: ${noteContent.substring(0, 10000)}
       Format: Return a JSON array of objects with 'speaker' and 'text' keys.`
    : `Create a podcast script where '${speakerA}' and '${speakerB}' have a lively academic debate and discussion about the following material.
       Note Title: ${noteTitle}
       Note Content: ${noteContent.substring(0, 10000)}
       Format: Return a JSON array of objects with 'speaker' and 'text' keys. Ensure the conversation flows naturally.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            speaker: { type: Type.STRING },
            text: { type: Type.STRING }
          },
          required: ["speaker", "text"]
        }
      }
    }
  });

  const transcript = JSON.parse(response.text || '[]');
  const rawText = transcript.map((s: any) => `${s.speaker}: ${s.text}`).join('\n');

  return { rawText, transcript };
};

// Generate Podcast Audio (TTS) with custom voices
export const generatePodcastAudio = async (
  script: string, 
  mode: 'monologue' | 'debate',
  voiceA: string,
  voiceB?: string,
  speakerA?: string,
  speakerB?: string
): Promise<string> => {
  const ai = getAI();
  
  const config: any = {
    responseModalities: [Modality.AUDIO],
  };

  if (mode === 'monologue') {
    config.speechConfig = {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName: voiceA },
      },
    };
  } else {
    config.speechConfig = {
      multiSpeakerVoiceConfig: {
        speakerVoiceConfigs: [
          { speaker: speakerA, voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } } },
          { speaker: speakerB, voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } } },
        ],
      },
    };
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: script }] }],
    config,
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio generated from TTS model.");
  return base64Audio;
};

// Get a quick character response for the "Hand Raise" feature
export const getPodcastInterruption = async (
  noteContent: string, 
  question: string, 
  speaker: string,
  voice: string
): Promise<{ text: string, audio: string }> => {
  const ai = getAI();
  
  // 1. Generate text response
  const textResponse = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are ${speaker}, a podcast host teaching about these notes: ${noteContent.substring(0, 5000)}. 
    A student just interrupted to ask: "${question}".
    Give a warm, concise response in character. Stay on topic.`,
  });

  const text = textResponse.text || "That's a great question, let me look into it.";

  // 2. Generate audio for the response
  const audioResponse = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
      },
    }
  });

  const audio = audioResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
  return { text, audio };
};

export const generateStudyPlan = async (goal: string, targetDate: string, notes: {title: string, mastery: number}[], level: number): Promise<StudyPlan> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `Create a personalized study roadmap. Goal: "${goal}", Target Date: ${targetDate}, User Current Level: ${level}, Available Material: ${JSON.stringify(notes)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          goal: { type: Type.STRING },
          targetDate: { type: Type.STRING },
          overallStrategy: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                topic: { type: Type.STRING },
                description: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
                estimatedMinutes: { type: Type.NUMBER },
                recommendedMode: { type: Type.STRING, enum: ["Quiz", "Flashcards", "Chat"] }
              },
              required: ["id", "topic", "description", "priority", "estimatedMinutes", "recommendedMode"]
            }
          }
        },
        required: ["goal", "targetDate", "overallStrategy", "steps"]
      }
    }
  });
  return JSON.parse(response.text || '{}');
};

export const generateQuiz = async (content: string, difficulty: Difficulty, topic?: string, count: number = 5): Promise<QuizQuestion[]> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Generate a ${count}-question multiple choice quiz based on these notes. Difficulty: ${difficulty}. Notes: ${content.substring(0, 15000)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctAnswer: { type: Type.INTEGER },
            explanation: { type: Type.STRING }
          },
          required: ["question", "options", "correctAnswer", "explanation"]
        }
      }
    }
  });
  return JSON.parse(response.text || '[]');
};

export const generateImprovementSummary = async (notes: string, wrongQuestions: {question: string, userAnswer: string, correctExplanation: string}[]): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Summarize study focus areas based on mistakes: ${JSON.stringify(wrongQuestions)}`,
  });
  return response.text || "Keep reviewing!";
};

export const generateFlashcards = async (content: string, topic?: string, count: number = 8): Promise<Flashcard[]> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Generate ${count} flashcards. Notes: ${content.substring(0, 15000)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            front: { type: Type.STRING },
            back: { type: Type.STRING }
          },
          required: ["front", "back"]
        }
      }
    }
  });
  return JSON.parse(response.text || '[]');
};

export const chatWithNotesStream = async (content: string, message: string, history: ChatMessage[] = [], image?: { data: string, mimeType: string }) => {
  const ai = getAI();
  const contents = history.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }]
  }));
  contents.push({ role: 'user', parts: [{ text: message }] });
  return await ai.models.generateContentStream({
    model: 'gemini-3-flash-preview',
    contents,
    config: { systemInstruction: `Tutor based on: ${content.substring(0, 20000)}` }
  });
};
