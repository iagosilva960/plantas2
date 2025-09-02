import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { ImageUploader } from './components/ImageUploader';
import { PlantInfoCard } from './components/PlantInfoCard';
import { DiseaseInfoCard } from './components/DiseaseInfoCard';
import { Loader } from './components/Loader';
import { getPlantInfoFromImage, getDiseaseInfoFromImage } from './services/geminiService';
import type { PlantInfo, DiseaseInfo, BeforeInstallPromptEvent } from './types';
import { Welcome } from './components/Welcome';
import { ErrorDisplay } from './components/ErrorDisplay';
import { useLanguage } from './contexts/LanguageContext';
import { LanguageSelector } from './components/LanguageSelector';
import { AddToHomeScreenButton } from './components/AddToHomeScreenButton';


export type AppMode = 'plant' | 'disease';

function App() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [plantInfo, setPlantInfo] = useState<PlantInfo | null>(null);
  const [diseaseInfo, setDiseaseInfo] = useState<DiseaseInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<AppMode>('plant');
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  
  const { language, t } = useLanguage();

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = () => {
    if (!installPromptEvent) {
      return;
    }
    installPromptEvent.prompt();
    installPromptEvent.userChoice.then(() => {
      setInstallPromptEvent(null);
    });
  };

  const handleImageChange = (file: File) => {
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPlantInfo(null);
    setDiseaseInfo(null);
    setError(null);
  };
  
  const handleModeChange = (newMode: AppMode) => {
    setMode(newMode);
    if(imageFile) {
        setPlantInfo(null);
        setDiseaseInfo(null);
        setError(null);
    }
  }

  const handleIdentifyClick = useCallback(async () => {
    if (!imageFile || !language) {
      setError(t('errorSelectImage'));
      return;
    }

    setIsLoading(true);
    setPlantInfo(null);
    setDiseaseInfo(null);
    setError(null);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(imageFile);
      reader.onloadend = async () => {
        const base64String = (reader.result as string).split(',')[1];
        const mimeType = imageFile.type;
        
        try {
          if (mode === 'plant') {
            const result = await getPlantInfoFromImage(base64String, mimeType, language);
            if (result && result.commonName && result.commonName !== 'Não identificado') {
              setPlantInfo(result);
            } else {
               setError(t('errorIdentify'));
            }
          } else { // mode === 'disease'
            const result = await getDiseaseInfoFromImage(base64String, mimeType, language);
             if (result && result.isPlantDisease) {
              setDiseaseInfo(result);
            } else {
              setError(t('errorDiagnose'));
            }
          }
        } catch (apiError) {
          console.error("Gemini API Error:", apiError);
          setError(t('errorApi'));
        } finally {
          setIsLoading(false);
        }
      };
      reader.onerror = () => {
        console.error("Error reading file");
        setError(t('errorReadFile'));
        setIsLoading(false);
      };
    } catch (e) {
      console.error("Error setting up file reader:", e);
      setError(t('errorUnexpected'));
      setIsLoading(false);
    }
  }, [imageFile, mode, language, t]);
  
  const handleReset = () => {
    setImageFile(null);
    setPreviewUrl(null);
    setPlantInfo(null);
    setDiseaseInfo(null);
    setError(null);
    setIsLoading(false);
  }

  if (!language) {
    return <LanguageSelector />;
  }

  return (
    <div className="min-h-screen bg-green-50 text-gray-800 font-sans flex flex-col items-center p-4">
      <Header />
      <main className="w-full max-w-2xl mx-auto flex-grow flex flex-col items-center justify-center space-y-6">
        <div className="bg-white rounded-2xl shadow-lg p-6 md:p-8 w-full transition-all duration-500">
          <ImageUploader
            onImageChange={handleImageChange}
            previewUrl={previewUrl}
            onIdentify={handleIdentifyClick}
            isLoading={isLoading}
            hasImage={!!imageFile}
            onReset={handleReset}
            mode={mode}
            onModeChange={handleModeChange}
          />
        </div>

        {isLoading && <Loader message={mode === 'plant' ? t('loaderIdentifying') : t('loaderDiagnosing')}/>}
        
        {error && !isLoading && <ErrorDisplay message={error} />}

        {plantInfo && !isLoading && mode === 'plant' && (
          <div className="w-full animate-fade-in">
            <PlantInfoCard plantInfo={plantInfo} />
          </div>
        )}
        
        {diseaseInfo && !isLoading && mode === 'disease' && (
          <div className="w-full animate-fade-in">
            <DiseaseInfoCard diseaseInfo={diseaseInfo} />
          </div>
        )}

        {!imageFile && !isLoading && !error && !plantInfo && <Welcome />}
      </main>
      <footer className="text-center p-4 text-sm text-green-700 w-full max-w-2xl mx-auto">
        {installPromptEvent && (
          <div className="mb-4">
            <AddToHomeScreenButton onInstall={handleInstallClick} />
          </div>
        )}
        <p>{t('footerText')}</p>
      </footer>
    </div>
  );
}

export default App;