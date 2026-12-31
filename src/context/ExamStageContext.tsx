/**
 * Exam Stage Context — Tracks which exam stage (CMCE/CCEE) the authenticated candidate is viewing.
 * Persisted to profile-scoped localStorage keys so Mayur and Sakshi remain completely isolated.
 */
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { ExamStage, EXAM_STAGES, ExamStageDefinition, getModulesByStage, ModuleDefinition } from '@/data/module-registry';
import { DEFAULT_LEGACY_OWNER_PROFILE_ID, ProfileId, getStageStorageKey } from '@/config/profiles.config';

const LEGACY_STAGE_STORAGE_KEY = 'itiss_selected_exam_stage';

interface ExamStageContextType {
  /** Currently selected exam stage (null = on homepage / selection screen) */
  currentStage: ExamStage | null;
  /** Set the active exam stage */
  setStage: (stage: ExamStage) => void;
  /** Clear stage selection (return to homepage) */
  clearStage: () => void;
  /** Get the definition for the current stage */
  stageDefinition: ExamStageDefinition | null;
  /** Get modules for the current stage */
  currentModules: ModuleDefinition[];
}

const ExamStageContext = createContext<ExamStageContextType | undefined>(undefined);

function readInitialStage(profileId: ProfileId): ExamStage | null {
  if (typeof window === 'undefined') return null;
  const scopedKey = getStageStorageKey(profileId);
  try {
    const stored = window.localStorage.getItem(scopedKey);
    if (stored === 'cmce' || stored === 'ccee') return stored;

    // One-time migration of legacy stage key exclusively to Mayur
    if (profileId === DEFAULT_LEGACY_OWNER_PROFILE_ID) {
      const legacy = window.localStorage.getItem(LEGACY_STAGE_STORAGE_KEY);
      if (legacy === 'cmce' || legacy === 'ccee') {
        window.localStorage.setItem(scopedKey, legacy);
        return legacy;
      }
    }
  } catch {
    // Ignore localStorage errors
  }
  return null;
}

export const ExamStageProvider: React.FC<{ profileId: ProfileId; children: React.ReactNode }> = ({
  profileId,
  children,
}) => {
  const [currentStage, setCurrentStage] = useState<ExamStage | null>(() => readInitialStage(profileId));

  // Persist to profile-specific localStorage key
  useEffect(() => {
    const scopedKey = getStageStorageKey(profileId);
    try {
      if (currentStage) {
        window.localStorage.setItem(scopedKey, currentStage);
      } else {
        window.localStorage.removeItem(scopedKey);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [profileId, currentStage]);

  const setStage = useCallback((stage: ExamStage) => {
    setCurrentStage(stage);
  }, []);

  const clearStage = useCallback(() => {
    setCurrentStage(null);
  }, []);

  const stageDefinition = currentStage ? EXAM_STAGES[currentStage] : null;
  const currentModules = currentStage ? getModulesByStage(currentStage) : [];

  return (
    <ExamStageContext.Provider value={{ currentStage, setStage, clearStage, stageDefinition, currentModules }}>
      {children}
    </ExamStageContext.Provider>
  );
};

export const useExamStage = (): ExamStageContextType => {
  const context = useContext(ExamStageContext);
  if (!context) {
    throw new Error('useExamStage must be used within an ExamStageProvider');
  }
  return context;
};
