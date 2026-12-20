import { describe, it, expect, beforeEach } from 'vitest';
import { completion, emptyProfile, loadProfile, saveProfile, uploadResume, loadResume, deleteResume } from './profileService';

describe('student profile', () => {
  beforeEach(() => localStorage.clear());
  it('calculates completion from filled fields and a resume', () => {
    expect(completion(emptyProfile, false)).toBe(0);
    expect(completion(Object.fromEntries(Object.keys(emptyProfile).map((key) => [key, 'Done'])), true)).toBe(100);
  });
  it('persists and restores profile changes', async () => {
    await saveProfile({ ...emptyProfile, name: 'Student', skills: 'React' });
    expect(await loadProfile()).toMatchObject({ name: 'Student', skills: 'React' });
  });
  it('rejects invalid resume files and removes an uploaded PDF', async () => {
    await expect(uploadResume(new File(['x'], 'resume.txt', { type: 'text/plain' }))).rejects.toThrow('PDF');
    await uploadResume(new File(['pdf'], 'resume.pdf', { type: 'application/pdf' }));
    expect((await loadResume()).name).toBe('resume.pdf');
    await deleteResume(); expect(await loadResume()).toBeNull();
  });
});
