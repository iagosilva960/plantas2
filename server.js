import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

// --- CONFIGURATION ---
const PORT = process.env.PORT || 8080;
const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.error("FATAL ERROR: API_KEY environment variable is not set.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' })); // for base64 images

// --- GEMINI LOGIC (moved from frontend) ---
const languageMap = {
  'pt-BR': 'Português do Brasil',
  'en-US': 'English',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'de-DE': 'Deutsch',
  'ja-JP': '日本語',
};

const plantSchema = {
  type: Type.OBJECT,
  properties: {
    commonName: { type: Type.STRING, description: "O nome comum da planta." },
    scientificName: { type: Type.STRING, description: "O nome científico (em latim) da planta." },
    description: { type: Type.STRING, description: "Uma breve descrição da planta, suas características e origem." },
    careInstructions: {
      type: Type.OBJECT,
      properties: {
        sunlight: { type: Type.STRING },
        water: { type: Type.STRING },
        soil: { type: Type.STRING },
      },
    },
    habitat: { type: Type.STRING },
    lifeCycle: { type: Type.STRING },
    petToxicity: { type: Type.STRING },
    similarPlants: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          commonName: { type: Type.STRING },
          scientificName: { type: Type.STRING },
          distinguishingFeature: { type: Type.STRING }
        },
      }
    },
    commonPestsAndDiseases: { type: Type.ARRAY, items: { type: Type.STRING } },
    companionPlants: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
};

const diseaseSchema = {
    type: Type.OBJECT,
    properties: {
        diseaseName: { type: Type.STRING },
        description: { type: Type.STRING },
        possibleCauses: { type: Type.ARRAY, items: { type: Type.STRING }},
        treatmentSuggestions: { type: Type.ARRAY, items: { type: Type.STRING }},
        isPlantDisease: { type: Type.BOOLEAN }
    },
};

const callGemini = async (prompt, base64Image, mimeType, schema) => {
    const imagePart = { inlineData: { data: base64Image, mimeType } };
    const textPart = { text: prompt };
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.3,
      }
    });

    return JSON.parse(response.text);
}


// --- API ENDPOINTS ---

app.post('/api/identify-plant', async (req, res) => {
  try {
    const { base64Image, mimeType, languageCode } = req.body;
    if (!base64Image || !mimeType || !languageCode) {
      return res.status(400).json({ message: 'Missing required parameters.' });
    }

    const languageName = languageMap[languageCode] || 'Português do Brasil';
    const prompt = `Identifique a planta nesta imagem. Forneça um perfil completo em ${languageName}, seguindo o schema. Se a identificação for impossível, retorne um objeto com 'commonName' como 'Não identificado'. A resposta DEVE estar em ${languageName}.`;

    const result = await callGemini(prompt, base64Image, mimeType, plantSchema);

    if (result && result.commonName !== 'Não identificado') {
      res.json(result);
    } else {
      res.status(404).json({ message: 'Could not identify the plant.' });
    }
  } catch (error) {
    console.error('Error in /api/identify-plant:', error);
    res.status(500).json({ message: 'An error occurred on the server.' });
  }
});

app.post('/api/diagnose-disease', async (req, res) => {
  try {
    const { base64Image, mimeType, languageCode } = req.body;
    if (!base64Image || !mimeType || !languageCode) {
      return res.status(400).json({ message: 'Missing required parameters.' });
    }
    
    const languageName = languageMap[languageCode] || 'Português do Brasil';
    const prompt = `Analise a imagem de uma planta para identificar doenças ou pragas. Siga o schema. Se não for uma planta doente, retorne 'isPlantDisease' como 'false'. A resposta DEVE estar em ${languageName}.`;
    
    const result = await callGemini(prompt, base64Image, mimeType, diseaseSchema);

    if (result && result.isPlantDisease) {
        res.json(result);
    } else {
        res.status(404).json({ message: 'Could not diagnose any disease.' });
    }
  } catch (error) {
    console.error('Error in /api/diagnose-disease:', error);
    res.status(500).json({ message: 'An error occurred on the server.' });
  }
});


// --- SERVE STATIC FILES ---
const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));

// For any other request, serve the index.html file
app.get('*', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
