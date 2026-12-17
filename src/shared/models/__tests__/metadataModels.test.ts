import {
  buildCleanFileName,
  detectFileCategory,
  formatFileSize,
  getFileExtension,
} from '../fileAsset';
import {
  advanceMetadataChecklist,
  completeMetadataChecklist,
  createMetadataChecklist,
  resetMetadataChecklist,
} from '../metadataChecklistModel';

describe('FileAsset helpers', () => {
  it('extracts lowercase file extensions and ignores dotfiles or extensionless names', () => {
    expect(getFileExtension('IMG_2026.JPG')).toBe('jpg');
    expect(getFileExtension('archive.tar.gz')).toBe('gz');
    expect(getFileExtension('README')).toBe('');
    expect(getFileExtension('.gitignore')).toBe('');
    expect(getFileExtension('photo.')).toBe('');
  });

  it('detects photo, video, and document categories from MIME type or extension', () => {
    expect(detectFileCategory('photo.jpg', 'image/jpeg')).toBe('photo');
    expect(detectFileCategory('clip.mov', 'video/quicktime')).toBe('video');
    expect(detectFileCategory('report.pdf', 'application/pdf')).toBe(
      'document',
    );
    expect(detectFileCategory('notes.txt')).toBe('document');
    expect(detectFileCategory('unknown_blob')).toBe('document');
  });

  it('builds sanitized output filenames while preserving extensions', () => {
    expect(buildCleanFileName('vacation.heic')).toBe('vacation_clean.heic');
    expect(buildCleanFileName('spec_doc')).toBe('spec_doc_clean');
    expect(buildCleanFileName('   ')).toBe('file_clean');
  });

  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(-10)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});

describe('MetadataChecklistModel', () => {
  it('initializes category-specific checklist steps with the first step active', () => {
    const photoChecklist = createMetadataChecklist('photo');
    expect(photoChecklist.isComplete).toBe(false);
    expect(photoChecklist.steps[0].status).toBe('active');
    expect(photoChecklist.steps[0].label).toContain('Camera Details');
    expect(photoChecklist.steps[1].status).toBe('pending');

    const docChecklist = createMetadataChecklist('document');
    expect(docChecklist.steps[0].label).toContain('Author');
  });

  it('advances checklist steps sequentially until complete and stays idempotent', () => {
    let checklist = createMetadataChecklist('video');
    const totalSteps = checklist.steps.length;

    for (let i = 0; i < totalSteps; i += 1) {
      expect(checklist.isComplete).toBe(false);
      checklist = advanceMetadataChecklist(checklist);
      expect(checklist.steps[i].status).toBe('completed');
    }

    expect(checklist.isComplete).toBe(true);
    expect(checklist.steps.every(step => step.status === 'completed')).toBe(
      true,
    );

    const afterComplete = advanceMetadataChecklist(checklist);
    expect(afterComplete).toEqual(checklist);
  });

  it('supports completing all steps at once and resetting back to initial state', () => {
    const completed = completeMetadataChecklist('photo');
    expect(completed.isComplete).toBe(true);
    expect(completed.steps.every(step => step.status === 'completed')).toBe(
      true,
    );

    const reset = resetMetadataChecklist(completed);
    expect(reset.isComplete).toBe(false);
    expect(reset.steps[0].status).toBe('active');
    expect(reset.steps[1].status).toBe('pending');
  });
});
