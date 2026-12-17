import type { FileCategory } from './fileAsset';

export type ChecklistItemStatus = 'pending' | 'active' | 'completed';

export interface MetadataChecklistStep {
  id: string;
  label: string;
  status: ChecklistItemStatus;
}

export interface MetadataChecklistState {
  category: FileCategory;
  steps: MetadataChecklistStep[];
  isComplete: boolean;
}

const PHOTO_STEP_LABELS = [
  'Remove Camera Details & EXIF Tags',
  'Strip GPS & Location Coordinates',
  'Clear Capture Timestamp & Software Info',
] as const;

const VIDEO_STEP_LABELS = [
  'Remove Device & Encoder Details',
  'Strip Creation & Recording Timestamps',
  'Clear Container & Track Metadata',
] as const;

const DOCUMENT_STEP_LABELS = [
  'Remove Author & Creator Details',
  'Strip Title, Subject & Keywords',
  'Clear Producer, Revision & Tool Metadata',
] as const;

const getLabelsForCategory = (category: FileCategory): readonly string[] => {
  switch (category) {
    case 'photo':
      return PHOTO_STEP_LABELS;
    case 'video':
      return VIDEO_STEP_LABELS;
    case 'document':
      return DOCUMENT_STEP_LABELS;
  }
};

export const createMetadataChecklist = (
  category: FileCategory,
): MetadataChecklistState => {
  const labels = getLabelsForCategory(category);
  const steps: MetadataChecklistStep[] = labels.map((label, index) => ({
    id: `${category}-step-${index + 1}`,
    label,
    status: index === 0 ? 'active' : 'pending',
  }));

  return {
    category,
    steps,
    isComplete: steps.length === 0,
  };
};

export const completeMetadataChecklist = (
  category: FileCategory,
): MetadataChecklistState => {
  const labels = getLabelsForCategory(category);
  const steps: MetadataChecklistStep[] = labels.map((label, index) => ({
    id: `${category}-step-${index + 1}`,
    label,
    status: 'completed',
  }));

  return {
    category,
    steps,
    isComplete: true,
  };
};

export const advanceMetadataChecklist = (
  state: MetadataChecklistState,
): MetadataChecklistState => {
  if (state.isComplete) {
    return state;
  }

  const activeIndex = state.steps.findIndex(step => step.status === 'active');
  const targetIndex =
    activeIndex !== -1
      ? activeIndex
      : state.steps.findIndex(step => step.status === 'pending');

  if (targetIndex === -1) {
    return completeMetadataChecklist(state.category);
  }

  const nextSteps = state.steps.map((step, index) => {
    if (index <= targetIndex) {
      return { ...step, status: 'completed' as const };
    }
    if (index === targetIndex + 1) {
      return { ...step, status: 'active' as const };
    }
    return step;
  });

  return {
    ...state,
    steps: nextSteps,
    isComplete: nextSteps.every(step => step.status === 'completed'),
  };
};

export const resetMetadataChecklist = (
  state: MetadataChecklistState,
): MetadataChecklistState => createMetadataChecklist(state.category);
