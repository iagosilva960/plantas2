
export interface SimilarPlant {
  commonName: string;
  scientificName: string;
  distinguishingFeature: string;
}

export interface PlantInfo {
  commonName: string;
  scientificName: string;
  description: string;
  careInstructions: {
    sunlight: string;
    water: string;
    soil: string;
  };
  habitat: string;
  lifeCycle: string;
  petToxicity: string;
  similarPlants: SimilarPlant[];
  commonPestsAndDiseases: string[];
  companionPlants: string[];
}

export interface DiseaseInfo {
  diseaseName: string;
  description: string;
  possibleCauses: string[];
  treatmentSuggestions: string[];
  isPlantDisease: boolean;
}

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}